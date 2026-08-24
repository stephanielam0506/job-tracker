#!/usr/bin/env python3
"""FastAPI wrapper for the JobsDB scraper — serves the web UI and API."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Optional

from fastapi import FastAPI, Query
from fastapi.responses import FileResponse, HTMLResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from main import JobsDBScraper, DEFAULT_OUTPUT_DIR, DEFAULT_OUTPUT_FILE

app = FastAPI(title="JobsDB HK Scraper")

DATA_DIR = DEFAULT_OUTPUT_DIR
DATA_FILE = DATA_DIR / DEFAULT_OUTPUT_FILE

# Ensure data dir exists
DATA_DIR.mkdir(parents=True, exist_ok=True)


# ---------------------------------------------------------------------------
# Request / Response models
# ---------------------------------------------------------------------------

class SearchRequest(BaseModel):
    keyword: str = Field(..., min_length=1, description="Job keyword to search")
    pages: int = Field(default=1, ge=1, le=10, description="Number of pages")
    deep: bool = Field(default=False, description="Also scrape full job descriptions")


# ---------------------------------------------------------------------------
# Routes
# ---------------------------------------------------------------------------

@app.get("/", response_class=HTMLResponse)
async def index():
    """Serve the frontend UI."""
    html_path = Path(__file__).parent / "templates" / "index.html"
    if html_path.exists():
        return html_path.read_text(encoding="utf-8")
    return HTMLResponse("<h1>templates/index.html not found</h1>", status_code=404)


@app.post("/api/search")
async def search(req: SearchRequest):
    """Run the scraper and return fresh results."""
    scraper = JobsDBScraper(
        keyword=req.keyword,
        pages=req.pages,
        headless=True,
        deep=req.deep,
        output_dir=DATA_DIR,
    )
    postings = await scraper.run()
    return {"total": len(postings), "jobs": [p.model_dump() for p in postings]}


@app.get("/api/jobs")
async def list_cached(
    keyword: Optional[str] = Query(default=None, description="Filter by keyword in title"),
):
    """Return all jobs already saved in the JSON cache."""
    if not DATA_FILE.exists():
        return {"total": 0, "jobs": []}

    jobs: list[dict] = json.loads(DATA_FILE.read_text(encoding="utf-8"))
    if keyword:
        kw = keyword.lower()
        jobs = [
            j
            for j in jobs
            if kw in j.get("title", "").lower() or kw in j.get("company", "").lower()
        ]
    return {"total": len(jobs), "jobs": jobs}
