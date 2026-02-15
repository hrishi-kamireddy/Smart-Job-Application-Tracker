from sqlalchemy import Column, Integer, String, DateTime, ForeignKey, JSON
from sqlalchemy.orm import relationship
from datetime import datetime
from ..database import Base

class Application(Base):
    __tablename__ = "applications"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    job_id = Column(Integer, ForeignKey("jobs.id"), nullable=False)
    applied_at = Column(DateTime, default=datetime.utcnow)
    status = Column(String, default="applied")
    cover_letter = Column(String, nullable=True)

    # Auto-filled info
    phone = Column(String, nullable=True)
    education = Column(String, nullable=True)
    work_experience = Column(String, nullable=True)
    skills = Column(JSON, default=list)

    user = relationship("User", back_populates="applications")
    job = relationship("Job", back_populates="applications")