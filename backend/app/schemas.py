from pydantic import BaseModel, EmailStr
from datetime import datetime
from typing import Optional

class UserCreate(BaseModel):
    email: EmailStr
    password: str

class UserResponse(BaseModel):
    id: int
    email: EmailStr
    created_at: datetime

class JobMatchResponse(BaseModel):
    id: int
    title: str
    company: str
    description: Optional[str] = None
    location: Optional[str] = None
    match_score: float
    apply_url: str = None
    application_type: str = None

class ApplicationResponse(BaseModel):
    application_id: int
    job_id: int
    job_title: str
    company: str
    apply_url: Optional[str] = None
    status: str
    applied_at: datetime

    class Config:
        from_attributes = True
