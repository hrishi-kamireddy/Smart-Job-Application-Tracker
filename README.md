# JobTrack AI

A full stack job tracker with account sign-in, resume parsing, job matching, and application tracking.

## Run locally

Requirements: Python 3.10+, Node.js 18+, and npm.

### Backend

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
uvicorn app.main:app --reload --port 8001
```

The API and interactive docs are at `http://localhost:8001` and `http://localhost:8001/docs`.

### Frontend

In another terminal:

```bash
cd frontend
npm ci
npm run dev
```

Open `http://localhost:5173`. The frontend can browse the job catalog without a resume. Uploading a PDF switches the list to resume matched jobs.

### Login options

Email login has an optional **Remember me for 30 days** checkbox. Without it, the login lasts for one hour in the current browser session. Google sign-in is supported and uses free Google Identity Services, but requires a Google OAuth web client ID:

1. Create a Web application OAuth client in Google Cloud Console and add `http://localhost:5173` plus your deployed frontend origin under **Authorized JavaScript origins**.
2. Set `VITE_GOOGLE_CLIENT_ID` in the frontend build environment.
3. Set the same value as `GOOGLE_CLIENT_ID` in the backend environment.

Google sign-in stays hidden until the frontend client ID is configured. The backend verifies Google credentials before creating or linking an account.

## Populate and refresh the job catalog

The importer pulls current listings from the public [Arbeitnow job API](https://www.arbeitnow.com/blog/job-board-api), which aggregates employer postings and currently focuses on Europe, and the [Remote OK feed](https://remoteok.com/faq), which provides remote listings. Run it from the backend directory:

```bash
source .venv/bin/activate
python import_jobs.py
```

It can be run again later to refresh listings and add new ones. Existing postings are updated by their source URL. Each listing links back to its source posting. Arbeitnow's API is updated hourly; schedule the import daily to avoid hitting the provider's request limit.

When upgrading an existing database that contains HTML descriptions, run `python normalize_job_descriptions.py` once from `backend/`. New imports and API responses are cleaned automatically.

For a larger U.S. catalog, run:

```bash
source .venv/bin/activate
python import_us_jobs.py
```

This imports U.S. engineering, finance, manufacturing, research, Texas, and remote feeds from [Jobs Every Hour](https://jobseveryhour.com/api/), plus available employer feeds such as Microsoft, NVIDIA, Intel, Boeing, Northrop Grumman, Texas Instruments, SpaceX, Hudson River Trading, and D-Wave Quantum. It also searches Amazon's official jobs feed for software, electrical, mechanical, quantitative, hardware, embedded, data, robotics, finance, and research roles. A small first-party Microsoft Careers search feed is included, though its endpoint is undocumented and may change. Jobs Every Hour asks for a link back to its listing and no more than one fetch per feed per hour; the app links to each source posting.

Google Careers currently blocks automated retrieval of its job results path in its `robots.txt`, and the public aggregator does not expose a Google employer feed, so Google LLC postings are not imported automatically. Google Operations Center roles are included when available.

## Deployment settings

Set these environment variables in the hosting platform:

- `SECRET_KEY`: a long, randomly generated secret used for login tokens.
- `DATABASE_URL`: a persistent SQLAlchemy database URL. PostgreSQL URLs should use `postgresql+psycopg://...`; SQLite is the local default.
- `FRONTEND_ORIGINS`: comma-separated deployed frontend origins, for example `https://app.example.com`.
- `COOKIE_SECURE=true`: require secure HTTPS cookies in the deployed backend. Local development defaults to secure cookies as well; set `COOKIE_SECURE=false` only if your local browser cannot use secure localhost cookies.
- `GOOGLE_CLIENT_ID`: Google OAuth web client ID used by the backend to verify Google sign-ins.
- `VITE_GOOGLE_CLIENT_ID`: the same Google OAuth web client ID, available to the frontend at build time.

The frontend proxies `/api/*` through Vercel to the Render backend so login cookies remain first-party. Password and Google sign-in use an `HttpOnly` session cookie; browser JavaScript only stores a CSRF token, not the session token. Login attempts and resume uploads are rate-limited, and resume uploads are limited to 10 MB and 50 pages. Users can delete their saved resume text and extracted profile from the dashboard.

Deploy the backend as an ASGI service using `uvicorn app.main:app --host 0.0.0.0 --port $PORT` (or the platform's equivalent). Deploy the frontend as a static Vite build with `npm run build`, and configure the host to serve `index.html` for client-side routes.
