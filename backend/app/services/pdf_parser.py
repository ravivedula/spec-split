import pymupdf4llm
import pymupdf
from pathlib import Path


def parse_pdf_to_markdown(pdf_path: str) -> str:
    """Convert PDF to markdown using pymupdf4llm with page markers for traceability."""
    chunks = pymupdf4llm.to_markdown(pdf_path, page_chunks=True, show_progress=False)

    parts = []
    for chunk in chunks:
        page_num = chunk["metadata"]["page_number"]
        parts.append(f"\n\n<!-- PAGE {page_num} -->\n\n")
        parts.append(chunk["text"])

    return "".join(parts)


def get_page_count(pdf_path: str) -> int:
    doc = pymupdf.open(pdf_path)
    count = len(doc)
    doc.close()
    return count


def search_text_in_pdf(pdf_path: str, search_text: str) -> list[dict]:
    """Search for text in PDF and return page numbers and bounding rectangles."""
    doc = pymupdf.open(pdf_path)
    results = []

    search_words = search_text.split()[:8]
    short_query = " ".join(search_words)

    for page_num in range(len(doc)):
        page = doc[page_num]
        text_instances = page.search_for(short_query)
        if text_instances:
            for inst in text_instances:
                results.append({
                    "page": page_num + 1,
                    "x0": inst.x0,
                    "y0": inst.y0,
                    "x1": inst.x1,
                    "y1": inst.y1,
                    "width": page.rect.width,
                    "height": page.rect.height,
                })
            break

    doc.close()
    return results
