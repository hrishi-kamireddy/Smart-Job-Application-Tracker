"""Import current listings from Arbeitnow's free public job board API.

Run from the backend directory with: python import_jobs.py
The import is safe to repeat; listings are deduplicated by their source URL.
"""

import argparse
import json
import time
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from app.database import SessionLocal
from app.description import clean_job_description
from app.models import Job


API_URL = "https://www.arbeitnow.com/api/job-board-api"
REMOTEOK_URL = "https://remoteok.com/api"
def plain_text(value):
    return clean_job_description(value)


def get_page(page):
    request = Request(f"{API_URL}?page={page}", headers={"User-Agent": "SmartTracker/1.0 job catalog importer"})
    with urlopen(request, timeout=30) as response:
        return json.load(response)


def upsert_job(db, title, company, description, location, source_url):
    existing = db.query(Job).filter(Job.apply_url == source_url).first()
    values = {
        "title": title,
        "company": company,
        "description": description[:10000],
        "location": location,
        "apply_url": source_url,
        "application_type": "external_link",
        "user_id": None,
    }
    if existing:
        for key, value in values.items():
            setattr(existing, key, value)
        return False
    db.add(Job(**values))
    return True


def import_jobs(max_pages=None):
    db = SessionLocal()
    added = updated = skipped = 0
    page = 1
    rate_limit_note = None
    try:
        while max_pages is None or page <= max_pages:
            try:
                payload = get_page(page)
            except HTTPError as exc:
                if exc.code == 429:
                    rate_limit_note = f"Arbeitnow rate limited the import at page {page}; imported pages were saved."
                    break
                raise
            listings = payload.get("data", [])
            if not listings:
                break

            for listing in listings:
                source_url = listing.get("url")
                title = (listing.get("title") or "").strip()
                company = (listing.get("company_name") or "").strip()
                if not source_url or not title or not company:
                    skipped += 1
                    continue

                description = plain_text(listing.get("description", ""))
                tags = listing.get("tags") or []
                if tags:
                    description = f"{description}\n\nSkills and categories: {', '.join(tags)}".strip()
                location = (listing.get("location") or "Remote" if listing.get("remote") else listing.get("location") or "Location not specified")
                if upsert_job(db, title, company, description, location, source_url):
                    added += 1
                else:
                    updated += 1

            db.commit()
            if not payload.get("links", {}).get("next"):
                break
            page += 1
            time.sleep(0.15)

        request = Request(REMOTEOK_URL, headers={"User-Agent": "SmartTracker/1.0 job catalog importer"})
        with urlopen(request, timeout=30) as response:
            remote_jobs = json.load(response)
        for listing in remote_jobs:
            if not isinstance(listing, dict) or not listing.get("position"):
                continue
            source_url = listing.get("url")
            company = (listing.get("company") or "").strip()
            if not source_url or not company:
                skipped += 1
                continue
            description = plain_text(listing.get("description", ""))
            tags = listing.get("tags") or []
            if tags:
                description = f"{description}\n\nSkills and categories: {', '.join(tags)}".strip()
            if upsert_job(
                db,
                listing["position"].strip(),
                company,
                description,
                (listing.get("location") or "Remote").strip(),
                source_url,
            ):
                added += 1
            else:
                updated += 1
        db.commit()
    except (URLError, TimeoutError, json.JSONDecodeError) as exc:
        db.rollback()
        raise SystemExit(f"Job import stopped on page {page}: {exc}") from exc
    finally:
        db.close()
    print(f"Arbeitnow import complete: {added} added, {updated} refreshed, {skipped} skipped.")
    if rate_limit_note:
        print(rate_limit_note)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--max-pages", type=int, help="Limit pages for a small test import")
    args = parser.parse_args()
    import_jobs(args.max_pages)
