# Job Tracker — AI-Powered Job Application Tracker
A full-stack web application that uses AI to parse your resume, match you with relevant job listings, and track your entire application process in one place.

✨Features

📄 Resume Upload & AI Parsing — Upload your PDF resume and the app automatically extracts your skills, education, and work experience

🤖 Smart Job Matching — Jobs are scored and ranked based on how well they match your resume profile

⚡ Easy Apply — Apply to jobs in one click; external job links open in a new tab while your application is tracked automatically

📊 Application Tracking — View all your applications and update their status: Applied, Interview, Accepted, or Rejected

🔐 Secure Authentication — JWT-based signup and login system


🚀 Setup & Installation

Prerequisites:
Python 3.9+,
Node.js 18+,
npm

1. Clone the repository
   
     bashgit clone https://github.com/hrishi-kamireddy/job-tracker.git ->
cd job-tracker
2. Backend Setup
   
     bashcd backend ->
python3 -m venv venv ->
source venv/bin/activate  # Windows: venv\Scripts\activate ->
pip install -r requirements.txt ->
uvicorn app.main:app --reload --port 8001

Backend runs at http://localhost:8001

3. Frontend Setup
   
     Open a new terminal: ->
bashcd frontend ->
npm install ->
npm run dev

Frontend runs at http://localhost:5173
