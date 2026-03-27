from pydantic_settings import BaseSettings
from pathlib import Path


class Settings(BaseSettings):
    mongodb_url: str = "mongodb://localhost:27017"
    database_name: str = "spec_split"
    upload_dir: str = str(Path(__file__).parent.parent / "uploads")
    max_upload_size_mb: int = 100

    # Sections to skip during requirement extraction (non-hardware)
    skip_section_keywords: list[str] = [
        "connector drawing",
        "connector mechanical",
        "mating interface dimension",
        "cable adapter",
        "environmental characteristics",
        "contact sequence",
        "connector pin assignment",
        "wire gauge",
        "wire length",
        "cable length",
        "preface",
        "notice",
        "document revision history",
        "intellectual property",
        "contact information",
        "contribution",
        "acknowledgement",
        "table of contents",
        "list of figures",
        "list of tables",
        "introduction",
        "definitions",
        "glossary",
        "acronyms",
        "conformance levels",
        "compliance",
    ]

    model_config = {"env_prefix": "SPEC_SPLIT_"}


settings = Settings()
