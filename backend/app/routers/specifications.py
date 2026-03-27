import os
import asyncio
from datetime import datetime, timezone
from pathlib import Path

from bson import ObjectId
from fastapi import APIRouter, UploadFile, File, HTTPException
from fastapi.responses import FileResponse

from app.config import settings
from app.database import get_db
from app.models import SpecificationResponse, SpecificationDetail, SectionNode
from app.services.pdf_parser import parse_pdf_to_markdown, search_text_in_pdf
from app.services.requirement_extractor import extract_requirements

router = APIRouter(prefix="/api/specifications", tags=["specifications"])


def _serialize_tree(nodes: list[SectionNode]) -> list[dict]:
    return [_serialize_node(n) for n in nodes]


def _serialize_node(node: SectionNode) -> dict:
    return {
        "id": node.id,
        "section_number": node.section_number,
        "title": node.title,
        "is_hardware": node.is_hardware,
        "requirements": [r.model_dump() for r in node.requirements],
        "children": [_serialize_node(c) for c in node.children],
    }


def _deserialize_tree(data: list[dict]) -> list[SectionNode]:
    return [SectionNode(**_fix_node(d)) for d in data]


def _fix_node(d: dict) -> dict:
    d = dict(d)
    if "children" in d:
        d["children"] = [_fix_node(c) for c in d["children"]]
    return d


async def _process_specification(spec_id: str, pdf_path: str):
    """Background task: parse PDF → markdown → requirements, then save to MongoDB."""
    db = get_db()
    try:
        await db.specifications.update_one(
            {"_id": ObjectId(spec_id)},
            {"$set": {"status": "parsing", "progress": "Converting PDF to markdown..."}},
        )

        loop = asyncio.get_event_loop()
        markdown = await loop.run_in_executor(None, parse_pdf_to_markdown, pdf_path)

        await db.specifications.update_one(
            {"_id": ObjectId(spec_id)},
            {"$set": {
                "status": "extracting",
                "progress": "Extracting hardware requirements...",
                "markdown_content": markdown,
            }},
        )

        tree, total_count = await loop.run_in_executor(None, extract_requirements, markdown)

        await db.specifications.update_one(
            {"_id": ObjectId(spec_id)},
            {"$set": {
                "status": "completed",
                "progress": None,
                "requirement_tree": _serialize_tree(tree),
                "requirement_count": total_count,
            }},
        )

    except Exception as e:
        await db.specifications.update_one(
            {"_id": ObjectId(spec_id)},
            {"$set": {"status": "error", "error_message": str(e), "progress": None}},
        )


@router.post("/upload", response_model=SpecificationResponse)
async def upload_specification(file: UploadFile = File(...)):
    if not file.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Only PDF files are accepted")

    os.makedirs(settings.upload_dir, exist_ok=True)

    db = get_db()

    spec_doc = {
        "name": Path(file.filename).stem,
        "filename": file.filename,
        "upload_date": datetime.now(timezone.utc),
        "status": "uploading",
        "error_message": None,
        "markdown_content": "",
        "requirement_tree": [],
        "requirement_count": 0,
    }
    result = await db.specifications.insert_one(spec_doc)
    spec_id = str(result.inserted_id)

    pdf_path = os.path.join(settings.upload_dir, f"{spec_id}.pdf")
    with open(pdf_path, "wb") as f:
        content = await file.read()
        f.write(content)

    await db.specifications.update_one(
        {"_id": result.inserted_id},
        {"$set": {"pdf_path": pdf_path}},
    )

    asyncio.create_task(_process_specification(spec_id, pdf_path))

    return SpecificationResponse(
        id=spec_id,
        name=spec_doc["name"],
        filename=spec_doc["filename"],
        upload_date=spec_doc["upload_date"],
        status="uploading",
        requirement_count=0,
    )


@router.get("/", response_model=list[SpecificationResponse])
async def list_specifications():
    db = get_db()
    specs = []
    async for doc in db.specifications.find().sort("upload_date", -1):
        specs.append(SpecificationResponse(
            id=str(doc["_id"]),
            name=doc["name"],
            filename=doc["filename"],
            upload_date=doc["upload_date"],
            status=doc["status"],
            error_message=doc.get("error_message"),
            requirement_count=doc.get("requirement_count", 0),
        ))
    return specs


@router.get("/{spec_id}", response_model=SpecificationDetail)
async def get_specification(spec_id: str):
    db = get_db()
    doc = await db.specifications.find_one({"_id": ObjectId(spec_id)})
    if not doc:
        raise HTTPException(status_code=404, detail="Specification not found")

    tree_data = doc.get("requirement_tree", [])
    tree = _deserialize_tree(tree_data) if tree_data else []

    return SpecificationDetail(
        id=str(doc["_id"]),
        name=doc["name"],
        filename=doc["filename"],
        upload_date=doc["upload_date"],
        status=doc["status"],
        error_message=doc.get("error_message"),
        requirement_tree=tree,
        requirement_count=doc.get("requirement_count", 0),
    )


@router.get("/{spec_id}/status")
async def get_specification_status(spec_id: str):
    db = get_db()
    doc = await db.specifications.find_one(
        {"_id": ObjectId(spec_id)},
        {"status": 1, "progress": 1, "error_message": 1, "requirement_count": 1},
    )
    if not doc:
        raise HTTPException(status_code=404, detail="Specification not found")
    return {
        "status": doc["status"],
        "progress": doc.get("progress"),
        "error_message": doc.get("error_message"),
        "requirement_count": doc.get("requirement_count", 0),
    }


@router.get("/{spec_id}/pdf")
async def get_pdf(spec_id: str):
    db = get_db()
    doc = await db.specifications.find_one(
        {"_id": ObjectId(spec_id)}, {"pdf_path": 1}
    )
    if not doc or "pdf_path" not in doc:
        raise HTTPException(status_code=404, detail="PDF not found")

    pdf_path = doc["pdf_path"]
    if not os.path.exists(pdf_path):
        raise HTTPException(status_code=404, detail="PDF file missing from disk")

    return FileResponse(pdf_path, media_type="application/pdf")


@router.get("/{spec_id}/search")
async def search_in_pdf(spec_id: str, text: str):
    """Search for text in PDF and return location data for highlighting."""
    db = get_db()
    doc = await db.specifications.find_one(
        {"_id": ObjectId(spec_id)}, {"pdf_path": 1}
    )
    if not doc or "pdf_path" not in doc:
        raise HTTPException(status_code=404, detail="PDF not found")

    loop = asyncio.get_event_loop()
    results = await loop.run_in_executor(
        None, search_text_in_pdf, doc["pdf_path"], text
    )
    return {"results": results}


@router.delete("/{spec_id}")
async def delete_specification(spec_id: str):
    db = get_db()
    doc = await db.specifications.find_one({"_id": ObjectId(spec_id)})
    if not doc:
        raise HTTPException(status_code=404, detail="Specification not found")

    if "pdf_path" in doc and os.path.exists(doc["pdf_path"]):
        os.remove(doc["pdf_path"])

    await db.specifications.delete_one({"_id": ObjectId(spec_id)})
    return {"message": "Specification deleted"}
