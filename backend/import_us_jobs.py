"""Refresh a U.S.-focused catalog from employer feeds and Amazon Jobs.

Run from backend/: python import_us_jobs.py
"""

import json
import re
import time
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

from app.database import SessionLocal
from app.description import clean_job_description
from app.models import Job


JOBS_EVERY_HOUR = "https://jobseveryhour.com/api/v1"
AMAZON_SEARCH = "https://www.amazon.jobs/en/search.json"
MICROSOFT_SEARCH = "https://apply.careers.microsoft.com/api/pcsx/search"
USER_AGENT = "SmartTracker/1.0 (+personal job tracker)"
COMPANIES = {
    "Microsoft",
    "Google Operations Center",
    "NVIDIA",
    "Intel",
    "Boeing",
    "Northrop Grumman",
    "Texas Instruments",
    "SpaceX",
    "Hudson River Trading",
    "D-Wave Quantum",
}
CATEGORY_FEEDS = (
    "categories/engineering.json",
    "categories/finance.json",
    "categories/manufacturing.json",
    "categories/data-research.json",
    "locations/united-states.json",
    "locations/texas.json",
    "remote.json",
)
AMAZON_QUERIES = (
    "software engineer",
    "electrical engineer",
    "mechanical engineer",
    "quantitative",
    "hardware engineer",
    "embedded engineer",
    "data scientist",
    "robotics engineer",
    "finance",
    "research scientist",
)


def fetch_json(url):
    request = Request(url, headers={"User-Agent": USER_AGENT, "Accept": "application/json"})
    with urlopen(request, timeout=45) as response:
        return json.load(response)


def text_only(value):
    return clean_job_description(value)


def upsert(db, *, title, company, location, description, url):
    if not title or not company or not url:
        return False
    existing = db.query(Job).filter(Job.apply_url == url).first()
    values = {
        "title": title.strip(),
        "company": company.strip(),
        "location": (location or "Location not specified").strip(),
        "description": (description or "").strip()[:10000],
        "apply_url": url,
        "application_type": "external_link",
        "user_id": None,
    }
    if existing:
        for key, value in values.items():
            setattr(existing, key, value)
        return False
    db.add(Job(**values))
    return True


def looks_us_or_remote(job):
    location = (job.get("location") or "").upper()
    return bool(job.get("remote")) or "USA" in location or bool(re.search(r",\s*[A-Z]{2}(?:,|$)", location))


def import_jobs():
    db = SessionLocal()
    added = refreshed = skipped = 0
    try:
        directory = fetch_json(f"{JOBS_EVERY_HOUR}/index.json")
        feeds = directory.get("feeds", [])
        selected = [
            feed["feed"]
            for feed in feeds
            if feed.get("name", "").lower() in {f"jobs at {name}".lower() for name in COMPANIES}
        ]
        selected.extend(f"{JOBS_EVERY_HOUR}/{feed}" for feed in CATEGORY_FEEDS)
        selected_company_feeds = {url for url in selected if "/companies/" in url}
        source_limited = False

        for feed_url in dict.fromkeys(selected):
            try:
                payload = fetch_json(feed_url)
            except HTTPError as exc:
                if exc.code == 429:
                    source_limited = True
                    print(f"Jobs Every Hour rate limited this refresh at {feed_url}; continuing with Amazon.")
                    break
                print(f"Skipping feed {feed_url}: HTTP {exc.code}")
                continue
            except (URLError, TimeoutError, json.JSONDecodeError) as exc:
                print(f"Skipping feed {feed_url}: {exc}")
                continue

            for listing in payload.get("jobs", []):
                if feed_url not in selected_company_feeds and not looks_us_or_remote(listing):
                    skipped += 1
                    continue
                details = [listing.get("category"), f"Posted: {listing.get('posted')}" if listing.get("posted") else None]
                if listing.get("salary"):
                    details.append(f"Published pay: {listing['salary']}")
                if upsert(
                    db,
                    title=listing.get("title", ""),
                    company=listing.get("company", ""),
                    location=listing.get("location", ""),
                    description=" · ".join(item for item in details if item),
                    url=listing.get("url", ""),
                ):
                    added += 1
                else:
                    refreshed += 1
            db.commit()
            time.sleep(0.2)

        for keyword in AMAZON_QUERIES:
            params = urlencode({
                "base_query": keyword,
                "loc_query": "United States",
                "result_limit": 100,
                "offset": 0,
            })
            try:
                payload = fetch_json(f"{AMAZON_SEARCH}?{params}")
            except (HTTPError, URLError, TimeoutError, json.JSONDecodeError) as exc:
                print(f"Skipping Amazon search '{keyword}': {exc}")
                continue

            for listing in payload.get("jobs", []):
                location = listing.get("location") or ""
                if not location.startswith("US,"):
                    skipped += 1
                    continue
                path = listing.get("job_path") or ""
                if not path.startswith("/en/jobs/"):
                    skipped += 1
                    continue
                description = text_only(listing.get("description") or listing.get("description_short") or "")
                if listing.get("posted_date"):
                    description = f"Posted: {listing['posted_date']}\n\n{description}"
                if upsert(
                    db,
                    title=listing.get("title", ""),
                    company=listing.get("company_name") or "Amazon",
                    location=location,
                    description=description,
                    url=f"https://www.amazon.jobs{path}",
                ):
                    added += 1
                else:
                    refreshed += 1
            db.commit()
            time.sleep(0.2)

        # Microsoft Careers uses this public endpoint from its own search UI.
        # It is undocumented and may change or rate-limit, so skip it cleanly.
        microsoft_query = urlencode({
            "domain": "microsoft.com",
            "query": "",
            "location": "United States",
            "start": 0,
            "sort_by": "relevance",
        })
        try:
            microsoft = fetch_json(f"{MICROSOFT_SEARCH}?{microsoft_query}")
            positions = microsoft.get("data", {}).get("positions", [])
            for position in positions:
                path = position.get("positionUrl") or ""
                if not path.startswith("/careers/job/"):
                    skipped += 1
                    continue
                if upsert(
                    db,
                    title=position.get("name", ""),
                    company="Microsoft",
                    location="; ".join(position.get("locations", [])),
                    description=position.get("department", ""),
                    url=f"https://apply.careers.microsoft.com{path}",
                ):
                    added += 1
                else:
                    refreshed += 1
            db.commit()
        except (HTTPError, URLError, TimeoutError, json.JSONDecodeError) as exc:
            print(f"Skipping Microsoft's live search feed: {exc}")

        print(f"U.S. catalog refresh complete: {added} added, {refreshed} refreshed, {skipped} outside the selected scope.")
        if source_limited:
            print("Some Jobs Every Hour feeds were not reached; rerun after the provider limit resets.")
    finally:
        db.close()


if __name__ == "__main__":
    import_jobs()
