#!/usr/bin/env python3
"""
JobsDB Hong Kong scraper — async, anti-bot aware, on-demand CLI.

Usage:
    python main.py --keyword "Software Engineer" --pages 3
    python main.py --keyword "Data Analyst" --pages 5 --deep --visible

Requirements: pip install -r requirements.txt && playwright install chromium
"""

from __future__ import annotations

import argparse
import asyncio
import json
import random
import re
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional
from urllib.parse import quote_plus, urljoin, urlparse

from bs4 import BeautifulSoup, Tag
from playwright.async_api import (
    Browser,
    BrowserContext,
    Page,
    TimeoutError as PlaywrightTimeout,
    async_playwright,
)
from pydantic import BaseModel, Field, HttpUrl, ValidationError

# ---------------------------------------------------------------------------
# Constants
# ---------------------------------------------------------------------------

BASE_URL = "https://hk.jobsdb.com"
SEARCH_PATH = "/jobs"

USER_AGENTS: list[str] = [
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36 Edg/125.0.0.0",
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_5) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15",
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
]

VIEWPORTS: list[dict[str, int]] = [
    {"width": 1920, "height": 1080},
    {"width": 1680, "height": 1050},
    {"width": 1440, "height": 900},
    {"width": 2560, "height": 1440},
]

DEFAULT_OUTPUT_DIR = Path("data")
DEFAULT_OUTPUT_FILE = "jobsdb_raw.json"

OUTPUT_DIR = DEFAULT_OUTPUT_DIR
OUTPUT_FILE = OUTPUT_DIR / DEFAULT_OUTPUT_FILE


# ---------------------------------------------------------------------------
# Pydantic schema
# ---------------------------------------------------------------------------

class JobPosting(BaseModel):
    job_id: str = Field(..., description="Extracted from the job URL")
    title: str = Field(..., description="Job title")
    company: str = Field(..., description="Company name")
    location: str = Field(default="Not Disclosed", description="Work location")
    salary: str = Field(default="Not Disclosed", description="Salary range if listed")
    job_url: str = Field(..., description="Direct link to the posting")
    scraped_at: str = Field(
        default_factory=lambda: datetime.now(timezone.utc).isoformat(),
        description="ISO 8601 timestamp of scraping",
    )
    description: Optional[str] = Field(
        default=None, description="Full job description (only when --deep)"
    )


# ---------------------------------------------------------------------------
# Utility helpers
# ---------------------------------------------------------------------------

def extract_job_id_from_url(url: str) -> str:
    """Extract job-id from a JobsDB URL (e.g. /job/123456 → 123456)."""
    # Try numeric ID from path segment
    m = re.search(r"/job/(\d+)", url)
    if m:
        return m.group(1)
    # Try query param
    m = re.search(r"[?&]jobId=(\d+)", url)
    if m:
        return m.group(1)
    # Fallback: hash the URL
    return urlparse(url).path.strip("/").replace("/", "_") or "unknown"


async def random_delay(min_s: float = 3.0, max_s: float = 6.0) -> None:
    await asyncio.sleep(random.uniform(min_s, max_s))


# ---------------------------------------------------------------------------
# Job card extractor (BeautifulSoup-based, multiple selector fallbacks)
# ---------------------------------------------------------------------------

SALARY_PATTERN = re.compile(
    r"(\$[\d,]+|HK\$?\s*[\d,]+|[\d,]+\s*per\s*(month|year|annum|hour|day))",
    re.IGNORECASE,
)

JOB_CARD_SELECTORS: list[str] = [
    "[data-automation='jobCard']",
    "article",
    "[data-testid='job-card']",
    "[class*='job-card']",
    "div[data-job-id]",
]

TITLE_SELECTORS: list[str] = [
    "[data-automation='jobTitle']",
    "a[data-automation='jobTitle']",
    "h1 a, h2 a, h3 a",
    "a[class*='title']",
    "a[class*='job-title']",
    "[class*='jobTitle'] a",
]

COMPANY_SELECTORS: list[str] = [
    "[data-automation='jobCompany']",
    "[data-automation='job-card-company']",
    "a[data-automation='jobCompany']",
    "[class*='company']",
    "[class*='job-company']",
]

LOCATION_SELECTORS: list[str] = [
    "[data-automation='jobLocation']",
    "[data-automation='job-card-location']",
    "[class*='location']",
    "[class*='job-location']",
]

SALARY_SELECTORS: list[str] = [
    "[data-automation='jobSalary']",
    "[data-automation='job-card-salary']",
    "[class*='salary']",
    "[class*='job-salary']",
]


def _first_el_text(card: Tag, selectors: list[str]) -> Optional[str]:
    """Return the stripped text of the first matching element in *card*."""
    for sel in selectors:
        el = card.select_one(sel)
        if el and el.get_text(strip=True):
            return el.get_text(" ", strip=True)
    return None


def _first_el_href(card: Tag, selectors: list[str]) -> Optional[str]:
    """Return the href of the first <a> that matches any selector."""
    for sel in selectors:
        el = card.select_one(sel)
        if el:
            href = el.get("href")
            if href and isinstance(href, str):
                return href
    # Try any <a> inside the card
    a_tag = card.find("a", href=True)
    if a_tag:
        return a_tag.get("href") or None
    return None


def _extract_salary(text: str) -> str:
    """Try to pull salary info from a text block."""
    m = SALARY_PATTERN.search(text)
    return m.group(1).strip() if m else "Not Disclosed"


def _extract_jobs_from_html(html: str) -> list[dict]:
    """Parse the full page HTML and return a list of raw job dicts."""
    soup = BeautifulSoup(html, "lxml")
    results: list[dict] = []

    # Find job cards — try multiple selectors
    cards: list[Tag] = []
    for sel in JOB_CARD_SELECTORS:
        found = soup.select(sel)
        if len(found) > 1:
            cards = found
            break

    if not cards:
        # Desperate fallback: grab any <a> that looks like a job link
        for a in soup.find_all("a", href=True):
            href = a["href"] if isinstance(a["href"], str) else ""
            if "/job/" in href or "jobId=" in href:
                cards.append(a)

    for card in cards:
        title = _first_el_text(card, TITLE_SELECTORS)
        if not title:
            continue

        raw_href = _first_el_href(card, TITLE_SELECTORS)
        if not raw_href:
            continue

        job_url = urljoin(BASE_URL, raw_href)
        job_id = extract_job_id_from_url(job_url)
        company = _first_el_text(card, COMPANY_SELECTORS) or "Not Disclosed"
        location = _first_el_text(card, LOCATION_SELECTORS) or "Not Disclosed"

        salary_text = _first_el_text(card, SALARY_SELECTORS)
        salary = _extract_salary(salary_text) if salary_text else "Not Disclosed"
        # Also try extracting salary from the full card text as a fallback
        if salary == "Not Disclosed":
            salary = _extract_salary(card.get_text(" ", strip=True))

        results.append(
            {
                "job_id": job_id,
                "title": title,
                "company": company,
                "location": location,
                "salary": salary,
                "job_url": job_url,
            }
        )

    return results


# ---------------------------------------------------------------------------
# Deep scrape: extract job description from individual job page
# ---------------------------------------------------------------------------

DESCRIPTION_SELECTORS: list[str] = [
    "[data-automation='jobDescription']",
    "[data-automation='jobAdDetails']",
    "[class*='job-description']",
    "[class*='job-details']",
    "[class*='description']",
    "div[data-testid*='description']",
]


async def _extract_job_description(page: Page, job_url: str) -> Optional[str]:
    """Navigate to *job_url* and extract the job description text."""
    try:
        await page.goto(job_url, wait_until="domcontentloaded", timeout=25_000)
        # Wait for description to appear
        for sel in DESCRIPTION_SELECTORS:
            try:
                await page.wait_for_selector(sel, timeout=6_000)
                el = await page.query_selector(sel)
                if el:
                    text = await el.inner_text()
                    return text.strip()
            except PlaywrightTimeout:
                continue

        # Fallback: grab the main content area
        content_selectors = ["main", "article", "[role='main']", "body"]
        for sel in content_selectors:
            el = await page.query_selector(sel)
            if el:
                text = await el.inner_text()
                if len(text) > 200:
                    return text.strip()

        return None
    except PlaywrightTimeout:
        print(f"  ⚠  Timeout loading job page: {job_url}")
        return None
    except Exception as exc:
        print(f"  ⚠  Error scraping job page {job_url}: {exc}")
        return None


# ---------------------------------------------------------------------------
# Main scraper class
# ---------------------------------------------------------------------------

class JobsDBScraper:
    def __init__(
        self,
        keyword: str,
        pages: int = 1,
        headless: bool = True,
        deep: bool = False,
        output_dir: Path = DEFAULT_OUTPUT_DIR,
    ) -> None:
        self.keyword = keyword
        self.pages = max(1, pages)
        self.headless = headless
        self.deep = deep
        self.output_dir = output_dir
        self.output_file = output_dir / DEFAULT_OUTPUT_FILE

        self._browser: Optional[Browser] = None
        self._context: Optional[BrowserContext] = None
        self._deep_sem = asyncio.Semaphore(3)  # concurrency limit for deep scrapes

        self.output_dir.mkdir(parents=True, exist_ok=True)

    def _build_search_url(self, page_num: int) -> str:
        """Build the search URL for a given page number."""
        encoded_keyword = quote_plus(self.keyword)
        return f"{BASE_URL}{SEARCH_PATH}?keyword={encoded_keyword}&page={page_num}"

    # ------------------------------------------------------------------
    # Page-level scraping
    # ------------------------------------------------------------------

    async def _scrape_list_page(self, page_num: int) -> list[JobPosting]:
        """Scrape a single search results page; returns validated JobPosting list."""
        url = self._build_search_url(page_num)
        print(f"\n📄 Page {page_num} → {url}")

        page: Page = await self._context.new_page()  # type: ignore[union-attr]

        try:
            await page.goto(url, wait_until="domcontentloaded", timeout=40_000)

            # Wait for job cards to render
            card_loaded = False
            for sel in JOB_CARD_SELECTORS:
                try:
                    await page.wait_for_selector(sel, timeout=8_000)
                    card_loaded = True
                    break
                except PlaywrightTimeout:
                    continue

            if not card_loaded:
                # Try waiting a bit more and scrolling
                await asyncio.sleep(3)
                await page.evaluate("window.scrollTo(0, document.body.scrollHeight)")
                await asyncio.sleep(2)

            # Scroll to trigger lazy-load
            await page.evaluate("window.scrollTo(0, document.body.scrollHeight)")
            await asyncio.sleep(1.5)
            await page.evaluate("window.scrollTo(0, 0)")
            await asyncio.sleep(0.5)

            html = await page.content()
            raw_jobs = _extract_jobs_from_html(html)

            postings: list[JobPosting] = []
            for raw in raw_jobs:
                try:
                    posting = JobPosting(
                        job_id=raw["job_id"],
                        title=raw["title"],
                        company=raw["company"],
                        location=raw["location"],
                        salary=raw["salary"],
                        job_url=raw["job_url"],
                    )
                    postings.append(posting)
                except ValidationError as ve:
                    print(f"  ⚠  Skipping invalid job: {ve}")

            print(f"  ✓ Found {len(postings)} jobs on page {page_num}")
            return postings

        except PlaywrightTimeout:
            print(f"  ✗ Timeout loading page {page_num}")
            return []
        except Exception as exc:
            print(f"  ✗ Error on page {page_num}: {exc}")
            return []
        finally:
            await page.close()

    # ------------------------------------------------------------------
    # Deep scrape (job descriptions)
    # ------------------------------------------------------------------

    async def _deep_scrape_one(self, posting: JobPosting) -> JobPosting:
        """Visit a single job URL and extract the description."""
        async with self._deep_sem:
            page: Page = await self._context.new_page()  # type: ignore[union-attr]
            try:
                print(f"  🔍 Deep: {posting.title[:60]}...")
                description = await _extract_job_description(page, posting.job_url)
                if description:
                    posting.description = description
                await random_delay(2.0, 4.0)
            finally:
                await page.close()
        return posting

    async def _deep_scrape_batch(self, postings: list[JobPosting]) -> list[JobPosting]:
        """Run deep scrape concurrently (limited by semaphore)."""
        if not postings:
            return postings
        print(f"\n🕳  Deep-scraping {len(postings)} job pages...")
        tasks = [self._deep_scrape_one(p) for p in postings]
        results = await asyncio.gather(*tasks, return_exceptions=True)

        enriched: list[JobPosting] = []
        for item in results:
            if isinstance(item, JobPosting):
                enriched.append(item)
            else:
                print(f"  ⚠  Deep scrape task failed: {item}")
        return enriched

    # ------------------------------------------------------------------
    # Persistence
    # ------------------------------------------------------------------

    def _load_existing(self) -> list[dict]:
        """Load existing jobs from the output file (dedup key = job_id)."""
        if not self.output_file.exists():
            return []
        try:
            data = json.loads(self.output_file.read_text(encoding="utf-8"))
            return data if isinstance(data, list) else []
        except (json.JSONDecodeError, OSError):
            return []

    def _save_results(self, postings: list[JobPosting]) -> int:
        """Merge with existing file, deduplicate by job_id, save, return new count."""
        existing = self._load_existing()
        existing_ids = {item["job_id"] for item in existing}

        new_count = 0
        for p in postings:
            if p.job_id not in existing_ids:
                existing.append(p.model_dump())
                existing_ids.add(p.job_id)
                new_count += 1

        self.output_file.write_text(
            json.dumps(existing, ensure_ascii=False, indent=2), encoding="utf-8"
        )
        return new_count

    # ------------------------------------------------------------------
    # Orchestration
    # ------------------------------------------------------------------

    async def run(self) -> list[JobPosting]:
        """Main entry point — launch browser, scrape pages, save results."""
        print(f"\n{'=' * 60}")
        print(f"🚀 JobsDB HK Scraper")
        print(f"   Keyword : {self.keyword}")
        print(f"   Pages   : {self.pages}")
        print(f"   Deep    : {self.deep}")
        print(f"   Output  : {self.output_file.resolve()}")
        print(f"{'=' * 60}")

        all_postings: list[JobPosting] = []

        async with async_playwright() as pw:
            self._browser = await pw.chromium.launch(headless=self.headless)

            ua = random.choice(USER_AGENTS)
            vp = random.choice(VIEWPORTS)
            self._context = await self._browser.new_context(
                user_agent=ua,
                viewport=vp,
                locale="zh-HK",
                timezone_id="Asia/Hong_Kong",
            )
            # Set extra headers to look more like a real browser
            await self._context.set_extra_http_headers(
                {
                    "Accept-Language": "en-US,en;q=0.9,zh-HK;q=0.8,zh;q=0.7",
                    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
                    "Accept-Encoding": "gzip, deflate, br",
                }
            )

            try:
                for page_num in range(1, self.pages + 1):
                    postings = await self._scrape_list_page(page_num)
                    all_postings.extend(postings)

                    if page_num < self.pages:
                        await random_delay(3.0, 6.0)

                if self.deep and all_postings:
                    all_postings = await self._deep_scrape_batch(all_postings)

            finally:
                await self._context.close()
                await self._browser.close()

        new_count = self._save_results(all_postings)
        print(
            f"\n✅ Done! {new_count} new jobs saved → {self.output_file.resolve()}"
        )
        print(f"   Total jobs in file: {len(self._load_existing())}")
        return all_postings


# ---------------------------------------------------------------------------
# CLI
# ---------------------------------------------------------------------------

def parse_args(argv: Optional[list[str]] = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="JobsDB Hong Kong scraper — async, anti-bot aware.",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog="""
Examples:
  python main.py --keyword "Software Engineer" --pages 3
  python main.py --keyword "Data Analyst" --pages 2 --deep
  python main.py -k "Marketing Manager" -p 5 --deep --visible
        """,
    )

    parser.add_argument(
        "-k", "--keyword",
        required=True,
        help="Job keyword / title to search for (e.g. 'Software Engineer')",
    )
    parser.add_argument(
        "-p", "--pages",
        type=int,
        default=1,
        help="Number of search result pages to scrape (default: 1)",
    )
    parser.add_argument(
        "--deep",
        action="store_true",
        help="Visit each job page to extract the full description",
    )
    parser.add_argument(
        "--visible",
        action="store_true",
        help="Run browser in visible (non-headless) mode",
    )
    parser.add_argument(
        "-o", "--output-dir",
        type=Path,
        default=DEFAULT_OUTPUT_DIR,
        help=f"Output directory (default: {DEFAULT_OUTPUT_DIR})",
    )

    return parser.parse_args(argv)


async def main_async(args: argparse.Namespace) -> None:
    scraper = JobsDBScraper(
        keyword=args.keyword,
        pages=args.pages,
        headless=not args.visible,
        deep=args.deep,
        output_dir=args.output_dir,
    )
    await scraper.run()


def main(argv: Optional[list[str]] = None) -> None:
    args = parse_args(argv)
    asyncio.run(main_async(args))


if __name__ == "__main__":
    main()
