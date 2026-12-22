import math
import re
from collections import Counter

from .skills import extract_skills

MATCH_ALGORITHM_VERSION = "v2"
RECOMMENDATION_THRESHOLD = 20
STOPWORDS = {
    "the", "and", "a", "to", "of", "in", "for", "on", "with", "is", "that", "this", "as", "an", "are", "be",
    "you", "your", "our", "we", "they", "their", "will", "can", "may", "must", "from", "or", "at", "by",
    "job", "role", "position", "team", "work", "working", "experience", "years", "ability", "including", "required",
    "preferred", "responsibilities", "qualifications", "candidate", "company", "support", "strong", "plus", "within",
}


def extract_keywords(text: str):
    words = re.findall(r"[a-z][a-z0-9+#.]*", (text or "").lower())
    return Counter(word for word in words if len(word) > 2 and word not in STOPWORDS)


def keyword_overlap(a: Counter, b: Counter):
    return sum(min(a[word], b[word]) for word in a.keys() & b.keys())


def match_score_calculation(user, job, resume_keywords=None, resume_skills=None):
    """Return a stable 0–100 score from skill, title, and description evidence."""
    resume_keywords = resume_keywords if resume_keywords is not None else extract_keywords(user.resume_text)
    resume_terms = set(resume_keywords)
    resume_skills = {skill.casefold() for skill in (resume_skills if resume_skills is not None else (user.skills or []))}

    title_terms = set(extract_keywords(job.title))
    description_terms = set(extract_keywords(job.description))
    title_coverage = len(resume_terms & title_terms) / max(len(title_terms), 1)
    description_similarity = len(resume_terms & description_terms) / max(math.sqrt(len(resume_terms) * len(description_terms)), 1)

    job_skills = {skill.casefold() for skill in extract_skills(job.description or "")}
    if resume_skills:
        skill_coverage = len(resume_skills & job_skills) / len(resume_skills)
        score = 50 * skill_coverage + 30 * title_coverage + 20 * description_similarity
    else:
        score = 60 * title_coverage + 40 * description_similarity
    return round(min(score, 100), 1)
