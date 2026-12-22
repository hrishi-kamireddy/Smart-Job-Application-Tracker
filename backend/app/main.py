import os
import secrets
import hashlib
import json
import re
import time
from collections import defaultdict, deque
from datetime import datetime, timedelta
from threading import Lock
from fastapi import FastAPI, HTTPException, Depends, UploadFile, File, Query, Form, Request, Response
from pydantic import BaseModel
from .database import SessionLocal
from .description import clean_job_description
from .models import User, Job, Resume
from .auth import hash_password, verify_password, create_access_token, get_current_user
from sqlalchemy.orm import Session
from sqlalchemy import inspect, text, func
from .database import engine, Base
import fitz
from .matching import MATCH_ALGORITHM_VERSION, RECOMMENDATION_THRESHOLD, extract_keywords, match_score_calculation
from .skills import extract_skills, extract_education, extract_experience
from .models.application import Application
from .schemas import UserCreate, JobMatchResponse, ApplicationResponse, UserResponse
from fastapi.security import OAuth2PasswordRequestForm
from fastapi.middleware.cors import CORSMiddleware
from typing import List

app = FastAPI()
COOKIE_SECURE = os.getenv("COOKIE_SECURE", "true").lower() == "true"
rate_limit_hits = defaultdict(deque)
rate_limit_lock = Lock()

def enforce_rate_limit(request: Request, scope: str, max_requests: int, window_seconds: int):
    forwarded_for = request.headers.get("x-forwarded-for", "").split(",", 1)[0].strip()
    client_host = forwarded_for or (request.client.host if request.client else "unknown")
    key = f"{scope}:{client_host}"
    now = time.monotonic()
    with rate_limit_lock:
        hits = rate_limit_hits[key]
        while hits and now - hits[0] >= window_seconds:
            hits.popleft()
        if len(hits) >= max_requests:
            raise HTTPException(status_code=429, detail="Too many attempts. Please wait a little and try again.")
        hits.append(now)
        if len(rate_limit_hits) > 5000:
            for old_key, old_hits in list(rate_limit_hits.items()):
                while old_hits and now - old_hits[0] >= window_seconds:
                    old_hits.popleft()
                if not old_hits:
                    rate_limit_hits.pop(old_key, None)

def start_session(response: Response, email: str, remember_me: bool):
    max_age = 30 * 24 * 60 * 60 if remember_me else None
    token_minutes = 30 * 24 * 60 if remember_me else 60
    csrf_token = secrets.token_urlsafe(32)
    token = create_access_token({"sub": email, "csrf": csrf_token}, expires_minutes=token_minutes)
    response.set_cookie(
        key="smarttracker_session",
        value=token,
        max_age=max_age,
        httponly=True,
        secure=COOKIE_SECURE,
        samesite="lax",
        path="/",
    )
    return {"csrf_token": csrf_token}

origins = [origin.strip() for origin in os.getenv("FRONTEND_ORIGINS", "http://localhost:5173").split(",") if origin.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["*"],
)
if inspect(engine).has_table("users"):
    user_columns = {column["name"] for column in inspect(engine).get_columns("users")}
    with engine.begin() as connection:
        if "active_resume_id" not in user_columns:
            connection.execute(text("ALTER TABLE users ADD COLUMN active_resume_id INTEGER"))
        if "google_sub" not in user_columns:
            connection.execute(text("ALTER TABLE users ADD COLUMN google_sub VARCHAR"))
        if "recommended_cache" not in user_columns:
            connection.execute(text("ALTER TABLE users ADD COLUMN recommended_cache JSON"))
        if "recommended_cache_key" not in user_columns:
            connection.execute(text("ALTER TABLE users ADD COLUMN recommended_cache_key VARCHAR"))
        if "recommended_cache_updated_at" not in user_columns:
            connection.execute(text("ALTER TABLE users ADD COLUMN recommended_cache_updated_at TIMESTAMP"))
        connection.execute(text("CREATE UNIQUE INDEX IF NOT EXISTS ix_users_google_sub ON users (google_sub)"))
Base.metadata.create_all(bind=engine)

# Preserve resumes already stored in the legacy single-resume user columns.
with SessionLocal() as migration_db:
    legacy_users = migration_db.query(User).filter(User.resume_text.isnot(None)).all()
    for legacy_user in legacy_users:
        existing_resume = migration_db.query(Resume).filter(
            Resume.user_id == legacy_user.id,
            Resume.filename == (legacy_user.resume_filename or "Resume.pdf"),
            Resume.resume_text == legacy_user.resume_text,
        ).first()
        if not existing_resume:
            migration_db.add(Resume(
                user_id=legacy_user.id,
                filename=legacy_user.resume_filename or "Resume.pdf",
                resume_text=legacy_user.resume_text,
                skills=legacy_user.skills or [],
                education=legacy_user.education,
                work_experience=legacy_user.work_experience,
                uploaded_at=legacy_user.created_at or datetime.utcnow(),
            ))
            migration_db.flush()
            existing_resume = migration_db.query(Resume).filter(
                Resume.user_id == legacy_user.id,
                Resume.filename == (legacy_user.resume_filename or "Resume.pdf"),
                Resume.resume_text == legacy_user.resume_text,
            ).first()
        if legacy_user.active_resume_id is None and existing_resume:
            legacy_user.active_resume_id = existing_resume.id
    migration_db.commit()

class Token(BaseModel):
    csrf_token: str

class GoogleLoginRequest(BaseModel):
    credential: str
    remember_me: bool = False

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

@app.post("/signup", response_model=dict)
def signup(user: UserCreate, db=Depends(get_db)):
    db_user = db.query(User).filter(User.email == user.email).first()
    if db_user:
        raise HTTPException(status_code=400, detail="Email already registered")
    hashed = hash_password(user.password)
    new_user = User(email=user.email, hashed_password=hashed)
    db.add(new_user)
    db.commit()
    db.refresh(new_user)
    return {"message": "User created successfully"}

@app.post("/login", response_model=Token)
def login(
    request: Request,
    response: Response,
    form_data: OAuth2PasswordRequestForm = Depends(),
    remember_me: bool = Form(False),
    db: Session = Depends(get_db)
):
    enforce_rate_limit(request, "password-login", 10, 15 * 60)
    db_user = db.query(User).filter(User.email == form_data.username).first()

    if not db_user:
        raise HTTPException(status_code=401, detail="Account not found. Check your email or create an account.")
    if not verify_password(form_data.password, db_user.hashed_password):
        raise HTTPException(status_code=401, detail="Incorrect password. Try again.")

    return start_session(response, db_user.email, remember_me)

@app.post("/auth/google", response_model=Token)
def google_login(payload: GoogleLoginRequest, request: Request, response: Response, db: Session = Depends(get_db)):
    enforce_rate_limit(request, "google-login", 20, 60)
    client_id = os.getenv("GOOGLE_CLIENT_ID")
    if not client_id:
        raise HTTPException(status_code=503, detail="Google sign-in is not configured yet.")

    try:
        from google.auth.transport.requests import Request as GoogleRequest
        from google.oauth2 import id_token
        identity = id_token.verify_oauth2_token(payload.credential, GoogleRequest(), client_id)
    except ImportError as error:
        print(f"Google sign-in dependency unavailable: {type(error).__name__}")
        raise HTTPException(status_code=503, detail="Google sign-in dependency is missing from the backend environment. Install backend requirements and restart it.")
    except ValueError as error:
        print(f"Google credential rejected: {type(error).__name__}: {error}")
        raise HTTPException(status_code=401, detail="Google rejected this sign-in token. Check that the frontend and backend use the same Client ID, then retry.")
    except Exception as error:
        print(f"Google credential verification failed: {type(error).__name__}")
        raise HTTPException(status_code=502, detail="Could not reach Google to verify sign-in. Check the backend connection and try again.")

    email = identity.get("email", "").strip().lower()
    google_sub = identity.get("sub")
    if not email or not google_sub or not identity.get("email_verified"):
        raise HTTPException(status_code=401, detail="Google did not provide a verified email address.")

    db_user = db.query(User).filter(User.google_sub == google_sub).first()
    if not db_user:
        db_user = db.query(User).filter(User.email == email).first()
        if db_user:
            db_user.google_sub = google_sub
        else:
            db_user = User(email=email, google_sub=google_sub, hashed_password=hash_password(secrets.token_urlsafe(40)))
            db.add(db_user)
        db.commit()
        db.refresh(db_user)

    return start_session(response, db_user.email, payload.remember_me)

@app.post("/logout")
def logout(response: Response):
    response.delete_cookie(
        key="smarttracker_session",
        path="/",
        secure=COOKIE_SECURE,
        httponly=True,
        samesite="lax",
    )
    return {"message": "Logged out"}



@app.post("/jobs")
def add_job(title: str, company: str, description: str = "", location: str = "", db: Session = Depends(get_db), current_user = Depends(get_current_user)):
    job = Job(
        title=title,
        company=company,
        description=clean_job_description(description),
        location=location,
        user_id=current_user.id
    )
    db.add(job)
    db.commit()
    db.refresh(job)
    return {"message": "Job added successfully", "job_id": job.id}

@app.get("/jobs")
def get_jobs(
    db: Session = Depends(get_db),
    search: str = "",
    offset: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
):
    """Browse the shared job catalog without requiring a resume."""
    query = db.query(Job)

    if search:
        query = query.filter(
            Job.title.ilike(f"%{search}%") |
            Job.company.ilike(f"%{search}%") |
            Job.description.ilike(f"%{search}%")
        )

    jobs = query.order_by(Job.created_at.desc(), Job.id.desc()).offset(offset).limit(limit).all()
    for job in jobs:
        job.description = clean_job_description(job.description)
    return jobs

@app.post("/resume/upload")
def resume_upload(request: Request, file: UploadFile = File(...), db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    enforce_rate_limit(request, f"resume-upload:{current_user.id}", 10, 60 * 60)
    if file.content_type != "application/pdf":
        raise HTTPException(status_code=400, detail="Only PDF files are allowed")

    pdf_bytes = file.file.read(10 * 1024 * 1024 + 1)
    if len(pdf_bytes) > 10 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="Resume PDF must be 10 MB or smaller.")
    try:
        doc = fitz.open(stream=pdf_bytes, filetype="pdf")
    except (fitz.FileDataError, ValueError):
        raise HTTPException(status_code=400, detail="The uploaded file could not be read as a PDF.")
    if len(doc) > 50:
        doc.close()
        raise HTTPException(status_code=400, detail="Resume PDF must have 50 pages or fewer.")
    text = ""
    for page in doc:
        text += page.get_text()
    doc.close()

    user_in_db = db.query(User).filter(User.id == current_user.id).first()
    if not user_in_db:
        raise HTTPException(status_code=404, detail="User not found")

    normalized_text = re.sub(r"\s+", " ", text).strip().casefold()
    existing_resumes = db.query(Resume.resume_text).filter(Resume.user_id == user_in_db.id).yield_per(50)
    if any(re.sub(r"\s+", " ", saved_text or "").strip().casefold() == normalized_text for (saved_text,) in existing_resumes):
        raise HTTPException(status_code=409, detail="This resume has already been submitted.")

    # Extract data
    skills_list = extract_skills(text)
    education_list = extract_education(text)
    experience_list = extract_experience(text)

    education = education_list[0] if education_list else "Not specified"
    experience = experience_list[0] if experience_list else "Not specified"
    new_resume = Resume(
        user_id=user_in_db.id,
        filename=file.filename or "Resume.pdf",
        resume_text=text,
        skills=skills_list,
        education=education,
        work_experience=experience,
    )
    db.add(new_resume)
    db.flush()

    # The uploaded resume becomes active for recommendations. Re-uploading identical
    # content keeps server-side recommendations because the cache key is content based.
    resume_changed = user_in_db.resume_text != text or set(user_in_db.skills or []) != set(skills_list)
    user_in_db.resume_text = text
    user_in_db.active_resume_id = new_resume.id
    if resume_changed:
        user_in_db.recommended_cache = None
        user_in_db.recommended_cache_key = None
        user_in_db.recommended_cache_updated_at = None

    # Skills should work as-is (JSON column)
    user_in_db.skills = skills_list

    user_in_db.education = education
    user_in_db.work_experience = experience
    user_in_db.resume_filename = file.filename or "Resume.pdf"
    db.commit()
    db.refresh(user_in_db)

    db.refresh(new_resume)
    return {"message": "Resume uploaded successfully", "resume_id": new_resume.id}

@app.get("/resumes")
def list_resumes(db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    resumes = db.query(Resume).filter(Resume.user_id == current_user.id).order_by(Resume.uploaded_at.desc(), Resume.id.desc()).all()
    return [{
        "id": resume.id,
        "filename": resume.filename,
        "skills": resume.skills or [],
        "education": resume.education or "Not specified",
        "work_experience": resume.work_experience or "Not specified",
        "uploaded_at": resume.uploaded_at.isoformat() if resume.uploaded_at else None,
        "active": resume.id == current_user.active_resume_id,
    } for resume in resumes]


@app.post("/resume/{resume_id}/activate")
def activate_resume(resume_id: int, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    resume = db.query(Resume).filter(Resume.id == resume_id, Resume.user_id == current_user.id).first()
    if not resume:
        raise HTTPException(status_code=404, detail="Resume not found")
    changed = current_user.resume_text != resume.resume_text or set(current_user.skills or []) != set(resume.skills or [])
    current_user.active_resume_id = resume.id
    current_user.resume_text = resume.resume_text
    current_user.resume_filename = resume.filename
    current_user.skills = resume.skills or []
    current_user.education = resume.education
    current_user.work_experience = resume.work_experience
    if changed:
        current_user.recommended_cache = None
        current_user.recommended_cache_key = None
        current_user.recommended_cache_updated_at = None
    db.commit()
    return {"message": "Resume selected for recommendations"}


@app.delete("/resume/{resume_id}")
def delete_resume(resume_id: int, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    resume = db.query(Resume).filter(Resume.id == resume_id, Resume.user_id == current_user.id).first()
    if not resume:
        raise HTTPException(status_code=404, detail="Resume not found")
    was_active = resume.id == current_user.active_resume_id
    db.delete(resume)
    if was_active:
        replacement = db.query(Resume).filter(Resume.user_id == current_user.id, Resume.id != resume_id).order_by(Resume.uploaded_at.desc(), Resume.id.desc()).first()
        current_user.resume_text = replacement.resume_text if replacement else None
        current_user.active_resume_id = replacement.id if replacement else None
        current_user.resume_filename = replacement.filename if replacement else None
        current_user.skills = replacement.skills if replacement else []
        current_user.education = replacement.education if replacement else None
        current_user.work_experience = replacement.work_experience if replacement else None
        current_user.recommended_cache = None
        current_user.recommended_cache_key = None
        current_user.recommended_cache_updated_at = None
    db.commit()
    return {"message": "Resume deleted"}


@app.get("/jobs/recommended", response_model=List[JobMatchResponse])
def recommended_jobs(
    search: str = "",
    offset: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    if not current_user.resume_text:
        raise HTTPException(status_code=400, detail="Resume not uploaded")

    normalized_search = search.strip()
    query = db.query(Job)

    if normalized_search:
        query = query.filter(
            Job.title.ilike(f"%{normalized_search}%") |
            Job.company.ilike(f"%{normalized_search}%") |
            Job.description.ilike(f"%{normalized_search}%")
        )

    latest_job_id = db.query(func.max(Job.id)).scalar()
    resume_fingerprint = hashlib.sha256((current_user.resume_text or "").encode("utf-8")).hexdigest()
    cache_key = hashlib.sha256(json.dumps({
        "algorithm": MATCH_ALGORITHM_VERSION,
        "resume": resume_fingerprint,
        "skills": sorted(current_user.skills or []),
        "search": normalized_search.casefold(),
        "latest_job_id": latest_job_id,
    }, sort_keys=True).encode("utf-8")).hexdigest()

    cache_is_fresh = (
        current_user.recommended_cache_key == cache_key
        and current_user.recommended_cache_updated_at is not None
        and current_user.recommended_cache_updated_at >= datetime.utcnow() - timedelta(minutes=60)
        and isinstance(current_user.recommended_cache, list)
    )

    if cache_is_fresh:
        ranked = current_user.recommended_cache
    else:
        resume_keywords = extract_keywords(current_user.resume_text)
        resume_skills = set(current_user.skills or [])
        ranked = []
        for job in query.yield_per(250):
            score = match_score_calculation(current_user, job, resume_keywords, resume_skills)
            if score >= RECOMMENDATION_THRESHOLD:
                ranked.append([job.id, score])
        ranked.sort(key=lambda item: (-item[1], item[0]))
        current_user.recommended_cache = ranked
        current_user.recommended_cache_key = cache_key
        current_user.recommended_cache_updated_at = datetime.utcnow()
        db.commit()

    page = ranked[offset:offset + limit]
    page_ids = [item[0] for item in page]
    jobs_by_id = {job.id: job for job in db.query(Job).filter(Job.id.in_(page_ids)).all()} if page_ids else {}
    return [{
        "id": job.id,
        "title": job.title,
        "company": job.company,
        "description": clean_job_description(job.description),
        "location": job.location,
        "match_score": score,
        "apply_url": job.apply_url,
        "application_type": job.application_type,
    } for job_id, score in page if (job := jobs_by_id.get(job_id)) is not None]

@app.post("/easy/apply")
def easy_apply(job_id: int, db: Session = Depends(get_db), current_user = Depends(get_current_user)):
    job = db.query(Job).filter(Job.id == job_id).first()
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")

    existing = db.query(Application).filter(Application.user_id == current_user.id, Application.job_id == job_id).first()
    if existing:
        raise HTTPException(status_code=400, detail="Already applied to this job")

    application = Application(
        user_id=current_user.id,
        job_id=job_id,
        phone=current_user.phone,
        education=current_user.education,
        work_experience=current_user.work_experience,
        skills=current_user.skills
    )

    db.add(application)
    db.commit()
    db.refresh(application)

    return {
        "message": "Application submitted successfully",
        "application_id": application.id,
        "status": application.status
    }

@app.get("/me")
def get_me(current_user=Depends(get_current_user)):
    return {
        "email": current_user.email,
        "has_resume": bool(current_user.resume_text),
        "skills": current_user.skills if current_user.skills else [],
        "education": current_user.education if current_user.education else "Not specified",
        "work_experience": current_user.work_experience if current_user.work_experience else "Not specified",
        "created_at": current_user.created_at.isoformat() if current_user.created_at else None,
        "resume_filename": current_user.resume_filename if current_user.resume_filename else "Resume.pdf"
    }

@app.get("/applications", response_model=List[ApplicationResponse])
def get_applications(
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    applications = (
        db.query(Application)
        .filter(Application.user_id == current_user.id)
        .all()
    )

    results = []

    for app in applications:
        results.append({
            "application_id": app.id,
            "job_id": app.job_id,
            "job_title": app.job.title,
            "company": app.job.company,
            "apply_url": app.job.apply_url,
            "status": app.status,
            "applied_at": app.applied_at
        })

    return results

class StatusUpdate(BaseModel):
    status: str


@app.patch("/applications/{application_id}/status")
def update_application_status(
        application_id: int,
        status_update: StatusUpdate,
        db: Session = Depends(get_db),
        current_user=Depends(get_current_user)
):
    """
    Update the status of an application
    """
    valid_statuses = ["applied", "interview", "accepted", "rejected"]
    if status_update.status.lower() not in valid_statuses:
        raise HTTPException(status_code=400, detail=f"Invalid status. Must be one of: {', '.join(valid_statuses)}")

    # Find the application
    application = db.query(Application).filter(
        Application.id == application_id,
        Application.user_id == current_user.id
    ).first()

    if not application:
        raise HTTPException(status_code=404, detail="Application not found")

    # Update status - ACCESS .status attribute
    application.status = status_update.status.lower()
    db.commit()
    db.refresh(application)

    return {
        "message": "Status updated successfully",
        "application_id": application.id,
        "new_status": application.status
    }

@app.post("/users", response_model=UserResponse)
def create_user(user: UserCreate, db: Session = Depends(get_db)):
    existing_user = db.query(User).filter(User.email == user.email).first()
    if existing_user:
        raise HTTPException(status_code=400, detail="User already exists")
    db_user = User(email=user.email, hashed_password=hash_password(user.password))
    db.add(db_user)
    db.commit()
    db.refresh(db_user)
    return db_user

