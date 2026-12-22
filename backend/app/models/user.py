from sqlalchemy import Column, Integer, String, DateTime, Text, JSON
from datetime import datetime
from ..database import Base
from sqlalchemy.orm import relationship

class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String, unique=True, index=True, nullable=False)
    hashed_password = Column(String, nullable=False)
    google_sub = Column(String, unique=True, index=True, nullable=True)
    recommended_cache = Column(JSON, nullable=True)
    recommended_cache_key = Column(String, nullable=True)
    recommended_cache_updated_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    resume_text = Column(Text, nullable=True)
    resume_filename = Column(String, nullable=True)
    active_resume_id = Column(Integer, nullable=True)

    phone = Column(String, nullable=True)
    education = Column(String, nullable=True)
    work_experience = Column(String, nullable=True)
    skills = Column(JSON, default=list)
    jobs = relationship("Job", back_populates="user")
    applications = relationship("Application", back_populates="user")
