"""Clean HTML markup out of descriptions already stored in the job database.

Run from backend/ once after updating an existing catalog:
    python normalize_job_descriptions.py
"""

from app.database import SessionLocal
from app.description import clean_job_description
from app.models import Job


def main():
    db = SessionLocal()
    changed = 0
    try:
        for job in db.query(Job).yield_per(200):
            cleaned = clean_job_description(job.description)
            if cleaned != (job.description or ""):
                job.description = cleaned
                changed += 1
                if changed % 200 == 0:
                    db.commit()
        db.commit()
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()
    print(f"Cleaned HTML from {changed} job description(s).")


if __name__ == "__main__":
    main()
