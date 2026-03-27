# Spec Split - Hardware Specification Parser

A web-based tool for extracting granular hardware requirements from specification PDFs (e.g., HDMI, PCIe, USB specs). The generated requirements can be consumed by hardware design teams for creating RTL sub-blocks.

## Architecture

- **Backend**: FastAPI + Pydantic + MongoDB (via Motor async driver)
- **Frontend**: React + Material UI + TypeScript
- **PDF Parser**: pymupdf4llm (AI-enhanced PDF-to-markdown converter)

## Features

- Upload specification PDFs and automatically extract hardware requirements
- Hierarchical requirements tree organized by spec sections
- Non-hardware sections (mechanical connectors, wire lengths, etc.) are filtered out
- Unique requirement IDs (e.g., `REQ-4.2.4-003`) for traceability
- No duplicate requirements within each sub-block
- Split-view: requirements tree (left) + PDF viewer (right)
- Click a requirement to scroll and highlight the source text in the PDF
- Search/filter requirements in the tree

## Prerequisites

- Python 3.11+
- Node.js 18+
- MongoDB 6+

## Setup

### Backend

```bash
cd backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

### Frontend

```bash
cd frontend
npm install
npm start
```

Open http://localhost:3000 in your browser.

## Usage

1. Open the app and drag-and-drop (or browse) a specification PDF
2. Wait for parsing and requirement extraction to complete
3. Browse the hierarchical requirements tree on the left panel
4. Click any requirement to view its source context in the PDF on the right
5. Use the search bar to filter requirements by ID, text, or keywords

## Project Structure

```
spec_split/
├── backend/
│   ├── app/
│   │   ├── main.py                    # FastAPI application
│   │   ├── config.py                  # Settings and skip-section keywords
│   │   ├── database.py                # MongoDB connection (Motor)
│   │   ├── models.py                  # Pydantic models
│   │   ├── routers/
│   │   │   └── specifications.py      # API endpoints
│   │   └── services/
│   │       ├── pdf_parser.py          # PDF → Markdown (pymupdf4llm)
│   │       └── requirement_extractor.py  # Markdown → Requirements tree
│   ├── uploads/                       # Stored PDF files
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── App.tsx                    # Router and layout
│   │   ├── pages/
│   │   │   ├── UploadPage.tsx         # PDF upload + spec list
│   │   │   └── SpecViewer.tsx         # Split-view main page
│   │   ├── components/
│   │   │   ├── RequirementsTree.tsx    # Hierarchical tree widget
│   │   │   └── PdfViewer.tsx          # PDF renderer with highlighting
│   │   ├── services/api.ts            # API client
│   │   └── types/index.ts            # TypeScript interfaces
│   └── package.json
└── README.md
```
