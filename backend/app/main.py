from fastapi import FastAPI, HTTPException, Depends, UploadFile, File
from pydantic import BaseModel
from .database import SessionLocal
from .models import User, Job
from .auth import hash_password, verify_password, create_access_token, get_current_user
from sqlalchemy.orm import Session
from .database import engine, Base
import fitz
from .matching import extract_keywords, keyword_overlap, match_score_calculation
from .skills import extract_skills, extract_education, extract_experience
from .models.application import Application
from .schemas import UserCreate, JobMatchResponse, ApplicationResponse, UserResponse
from fastapi.security import OAuth2PasswordRequestForm
from fastapi.middleware.cors import CORSMiddleware
from typing import List

app = FastAPI()
origins = [
    "http://localhost:5173",  # frontend URL
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["*"],
)
Base.metadata.create_all(bind=engine)

class Token(BaseModel):
    access_token: str
    token_type: str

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
    form_data: OAuth2PasswordRequestForm = Depends(),
    db: Session = Depends(get_db)
):
    print("Form Data:", form_data.username, form_data.password)
    db_user = db.query(User).filter(User.email == form_data.username).first()
    print("DB User:", db_user)

    if not db_user:
        raise HTTPException(status_code=401, detail="User not found")
    if not verify_password(form_data.password, db_user.hashed_password):
        print("Password mismatch")
        raise HTTPException(status_code=401, detail="Invalid credentials")

    token = create_access_token({"sub": db_user.email})
    return {"access_token": token, "token_type": "bearer"}



@app.post("/jobs")
def add_job(title: str, company: str, description: str = "", location: str = "", db: Session = Depends(get_db), current_user = Depends(get_current_user)):
    job = Job(
        title=title,
        company=company,
        description=description,
        location=location,
        user_id=current_user.id
    )
    db.add(job)
    db.commit()
    db.refresh(job)
    return {"message": "Job added successfully", "job_id": job.id}

@app.get("/jobs")

def get_jobs(db: Session = Depends(get_db), current_user=Depends(get_current_user), search: str = ""):
    query = db.query(Job)

    if search:
        query = query.filter(
            Job.title.ilike(f"%{search}%") |
            Job.company.ilike(f"%{search}%")
        )

    jobs = query.all()
    return jobs

@app.post("/resume/upload")
def resume_upload(file: UploadFile = File(...), db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    if file.content_type != "application/pdf":
        raise HTTPException(status_code=400, detail="Only PDF files are allowed")

    pdf_bytes = file.file.read()
    doc = fitz.open(stream=pdf_bytes, filetype="pdf")
    text = ""
    for page in doc:
        text += page.get_text()

    user_in_db = db.query(User).filter(User.id == current_user.id).first()
    if not user_in_db:
        raise HTTPException(status_code=404, detail="User not found")

    # Extract data
    skills_list = extract_skills(text)
    education_list = extract_education(text)
    experience_list = extract_experience(text)

    # Store resume text
    user_in_db.resume_text = text

    # Skills should work as-is (JSON column)
    user_in_db.skills = skills_list

    # Convert education list to string
    if education_list and len(education_list) > 0:
        user_in_db.education = education_list[0]
    else:
        user_in_db.education = "Not specified"

    # Convert experience list to string
    if experience_list and len(experience_list) > 0:
        user_in_db.work_experience = experience_list[0]
    else:
        user_in_db.work_experience = "Not specified"
    user_in_db.resume_filename = file.filename
    db.commit()
    db.refresh(user_in_db)

    return {"message": "Resume uploaded successfully"}


@app.get("/jobs/recommended", response_model=List[JobMatchResponse])
def recommended_jobs(search = "", db: Session = Depends(get_db), current_user = Depends(get_current_user)):
    if not current_user.resume_text:
        raise HTTPException(status_code=400, detail="Resume not uploaded")

    query = db.query(Job)

    if search:
        query = query.filter(
            Job.title.ilike(f"%{search}%") |
            Job.company.ilike(f"%{search}%") |
            Job.description.ilike(f"%{search}%")
        )

    jobs = query.all()
    results = []

    for job in jobs:
        score = match_score_calculation(current_user, job)

        if score < 5:
            continue

        results.append({
            "id": job.id,
            "title": job.title,
            "company": job.company,
            "match_score": score,
            "apply_url": job.apply_url,  # ← ADD THIS
            "application_type": job.application_type  # ← ADD THIS
        })

    return sorted(results, key=lambda x: x["match_score"], reverse=True)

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

