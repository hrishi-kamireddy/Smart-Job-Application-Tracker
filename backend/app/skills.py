SKILLS = {
    "python", "java", "c++", "javascript", "typescript",
    "react", "node", "nodejs", "fastapi", "django", "flask",
    "sql", "postgresql", "mysql", "sqlite", "mongodb",
    "docker", "kubernetes",
    "aws", "gcp", "azure",
    "git", "linux", "html", "css",
    "pandas", "numpy", "scikit-learn", "tensorflow", "pytorch",
    "angular", "vue", "vuejs", "redux", "graphql",
    "rest", "api", "redis", "elasticsearch",
    "c#", "ruby", "go", "rust", "php", "swift", "kotlin",
    "jenkins", "circleci", "github", "gitlab"
}

import re


def extract_skills(text: str):
    if not text:
        return []

    # Convert to lowercase for matching
    text_lower = text.lower()

    # Split by any non-alphanumeric character
    words = re.findall(r"[a-zA-Z+#]+", text_lower)

    found_skills = set()

    # Method 1: Direct word matching
    for word in words:
        if word in SKILLS:
            found_skills.add(word)

    # Method 2: Substring matching in full text
    for skill in SKILLS:
        if skill in text_lower:
            found_skills.add(skill)

    # Method 3: Special cases
    special_cases = {
        "node.js": "nodejs",
        "node js": "nodejs",
        "vue.js": "vue",
        "c++": "c++",
        "cpp": "c++",
    }

    for pattern, skill_name in special_cases.items():
        if pattern in text_lower:
            found_skills.add(skill_name)

    result = sorted(list(found_skills))

    return result


def extract_education(text: str):
    if not text:
        return []

    education = []
    lines = text.split('\n')

    # Keywords that indicate education
    edu_keywords = [
        'bachelor', 'master', 'phd', 'doctorate', 'associate',
        'b.s.', 'm.s.', 'b.a.', 'm.a.', 'mba', 'ph.d.',
        'bs', 'ms', 'ba', 'ma', 'degree', 'university', 'college',
        'school'
    ]

    for i, line in enumerate(lines):
        line_lower = line.lower().strip()

        # Check if line contains education keywords
        if any(keyword in line_lower for keyword in edu_keywords):
            edu_entry = line.strip()

            # If next line exists and looks relevant, include it
            if i + 1 < len(lines):
                next_line = lines[i + 1].strip()
                if next_line and len(next_line) < 100:
                    edu_entry += " " + next_line

            if edu_entry and len(edu_entry) > 5:
                education.append(edu_entry)

    # Remove duplicates and return first 3
    education = list(dict.fromkeys(education))[:3]

    return education if education else ["Not specified"]


def extract_experience(text: str):
    if not text:
        return []

    experience = []
    lines = text.split('\n')

    # Look for EXPERIENCE section specifically
    in_experience_section = False
    exp_lines = []

    for line in lines:
        line_upper = line.upper().strip()

        # Detect EXPERIENCE section
        if 'EXPERIENCE' in line_upper:
            in_experience_section = True
            continue

        # Stop at next major section
        if in_experience_section and line_upper in ['EDUCATION', 'SKILLS', 'PROJECTS', 'AWARDS']:
            break

        # Collect lines in experience section
        if in_experience_section and line.strip():
            exp_lines.append(line.strip())

    # Group experience entries (company + title + dates)
    if exp_lines:
        # Take first 5 meaningful lines
        for exp_line in exp_lines[:5]:
            if len(exp_line) > 10:
                experience.append(exp_line)

    return experience if experience else ["Not specified"]