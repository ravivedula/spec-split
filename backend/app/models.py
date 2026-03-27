from datetime import datetime
from typing import Optional
from pydantic import BaseModel, Field
from bson import ObjectId


class Requirement(BaseModel):
    req_id: str
    title: str
    description: str
    section_number: str
    section_title: str
    page_number: int
    source_text: str
    is_hardware: bool = True


class SectionNode(BaseModel):
    id: str
    section_number: str
    title: str
    is_hardware: bool = True
    requirements: list[Requirement] = []
    children: list["SectionNode"] = []


class SpecificationCreate(BaseModel):
    name: str
    filename: str


class SpecificationStatus(BaseModel):
    status: str
    progress: Optional[str] = None
    error_message: Optional[str] = None


class SpecificationResponse(BaseModel):
    id: str
    name: str
    filename: str
    upload_date: datetime
    status: str
    error_message: Optional[str] = None
    requirement_count: int = 0


class SpecificationDetail(BaseModel):
    id: str
    name: str
    filename: str
    upload_date: datetime
    status: str
    error_message: Optional[str] = None
    requirement_tree: list[SectionNode] = []
    requirement_count: int = 0
