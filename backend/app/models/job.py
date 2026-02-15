# backend/app/models/job.py
from sqlalchemy import Column, Integer, String, DateTime, Boolean
from sqlalchemy.sql.schema import ForeignKey
from sqlalchemy.orm import relationship

from ..database import Base
import datetime

class Job(Base):
    __tablename__ = "jobs"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String, nullable=False)
    company = Column(String, nullable=False)
    description = Column(String)
    location = Column(String)
    applied = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    apply_url = Column(String)
    apply_email = Column(String, nullable=True)
    application_type = Column(String, default="external_link")

    user_id = Column(Integer, ForeignKey("users.id"))
    user = relationship("User", back_populates="jobs")
    applications = relationship("Application", back_populates="job")