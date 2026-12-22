import re
from .skills import extract_skills
from collections import Counter
from sqlalchemy.sql.functions import current_user

STOPWORDS = {"the", "and", "a", "to", "of", "in", "for", "on", "with",
    "is", "that", "this", "as", "an", "are", "be"}
def extract_keywords(text: str):
    if not text:
        return Counter()
    words = re.findall(r"[a-zA-Z]+", text.lower())
    keywords = [w for w in words if w not in STOPWORDS and len(w) > 2]
    return Counter(keywords)
def keyword_overlap(a: Counter, b: Counter):
    return sum(min(a[word], b[word]) for word in a if word in b)
def match_score_calculation(user, job, resume_keywords=None, resume_skills=None):
    TITLE_WEIGHT = 2.0
    SKILLS_WEIGHT = 1.5
    DESCRIPTION_WEIGHT = 1.0
    if resume_keywords is None:
        resume_keywords = extract_keywords(user.resume_text)
    if resume_skills is None:
        resume_skills = set(user.skills or [])
    title_keywords = extract_keywords(job.title)
    description_keywords = extract_keywords(job.description)
    title_score = keyword_overlap(resume_keywords, title_keywords)
    description_score = keyword_overlap(resume_keywords, description_keywords)
    skills_match = resume_skills & set(extract_skills(job.description or ""))
    skills_bonus = len(skills_match)
    weighted = title_score * TITLE_WEIGHT + description_score * DESCRIPTION_WEIGHT + skills_bonus * SKILLS_WEIGHT
    score = round((weighted / max(len(resume_keywords), 1)) * 100, 2)
    return score
