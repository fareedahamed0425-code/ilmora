# ILMORA (`ilmoraa`)

<p align="center">
  <img src="https://img.shields.io/badge/React_19-20232A?style=for-the-badge&logo=react&logoColor=61DAFB" alt="React" />
  <img src="https://img.shields.io/badge/TypeScript-007ACC?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Vite-B73BFE?style=for-the-badge&logo=vite&logoColor=FFD62E" alt="Vite" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white" alt="Tailwind CSS" />
  <img src="https://img.shields.io/badge/FastAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white" alt="FastAPI" />
  <img src="https://img.shields.io/badge/Firebase-FFCA28?style=for-the-badge&logo=firebase&logoColor=black" alt="Firebase" />
  <img src="https://img.shields.io/badge/Supabase-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white" alt="Supabase" />
</p>

**ILMORA** is a psychology-aware academic assistant and productivity workspace designed to help students optimize their learning, manage exam stress, and build sustainable study habits.

Unlike traditional planners, ILMORA actively adapts to your focus profile, tracks your study consistency, and provides personalized AI coaching through an end-to-end encrypted (E2EE) FastAPI backend.

---

## Key Features

* **ILMORA Mentor**: A personalized intelligent coach offering actionable insights into your learning profile, academic diagnosis, and burnout/stress levels.
* **Productivity Workspace**: A centralized dashboard featuring daily agendas, study goal tracking, task lists, and upcoming exam countdowns.
* **Adaptive AI Planner**: Dynamically generates study roadmaps customized to your available time and current academic stress levels.
* **Note Archive & Simplifier**: Upload and process study materials with AI-powered summarization into digestible formats.
* **Strategies Toolbox**: Discover and implement proven learning frameworks like the Pomodoro technique, Feynman technique, and active recall.
* **Gamification & Streaks**: Build consistency through daily study streaks, unlock achievements, earn XP, and utilize Streak Freezes.
* **Mood & Stress Tracking**: Daily check-ins help the AI gauge your cognitive load and adjust recommendations accordingly.
* **End-to-End Encrypted API**: Profile and AI endpoints use session-based payload encryption (`X-E2EE-Session`) between the React client and FastAPI backend.

## Tech Stack

* **Frontend (`frontend/`)**: React 19, TypeScript, Vite, Tailwind CSS, Recharts, React Markdown, Lucide React
* **Backend (`backend/`)**: FastAPI, Uvicorn, Python 3.13, Cryptography (E2EE), Google Gemini API
* **Database**: Supabase (PostgreSQL + RLS)
* **Authentication**: Firebase Authentication (Client SDK + Admin SDK token verification)

## Project Structure

```text
.
├── backend/                # FastAPI API server, auth, E2EE & Gemini integration
│   ├── app/
│   ├── requirements.txt
│   └── .env.example
├── frontend/               # React + Vite + Tailwind CSS application
│   ├── components/
│   ├── services/
│   ├── public/
│   └── package.json
├── Dockerfile              # Backend container image
├── frontend/Dockerfile     # Frontend Nginx container image
├── docker-compose.yml      # Full-stack local orchestration
└── vercel.json             # Frontend Vercel deployment config
```

## Getting Started (Local Development)

### Prerequisites

* [Node.js](https://nodejs.org/) (v18 or higher)
* [Python](https://www.python.org/) (v3.11+ / 3.13 recommended)
* A [Google Gemini API Key](https://aistudio.google.com/app/apikey)
* A [Supabase](https://supabase.com/) project and [Firebase](https://firebase.google.com/) project

### 1. Clone the Repository

```bash
git clone https://github.com/fareedahamed0425-code/Ilmmora.git
cd Ilmmora
```

### 2. Backend Setup

1. Create and activate a virtual environment inside `backend/`:
   ```bash
   cd backend
   python -m venv .venv
   # Windows (PowerShell):
   .\.venv\Scripts\Activate.ps1
   # Windows (Git Bash):
   source .venv/Scripts/activate
   # macOS / Linux:
   source .venv/bin/activate
   ```
2. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```
3. Configure environment variables by copying [backend/.env.example](backend/.env.example) to `backend/.env`:
   ```env
   GEMINI_API_KEY=your_gemini_api_key_here
   GEMINI_MODEL=gemini-2.5-flash
   SUPABASE_URL=https://your-project.supabase.co
   SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key_here
   FIREBASE_PROJECT_ID=your_firebase_project_id
   FIREBASE_SERVICE_ACCOUNT_JSON=
   CORS_ORIGINS=http://localhost:3000,https://ilmora.fareedahamed.me
   ```
4. Start the backend server:
   ```bash
   uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
   ```

### 3. Frontend Setup

In a separate terminal:

```bash
cd frontend
npm install
npm run dev
```

The Vite dev server runs on `http://localhost:3000` and proxies `/api` requests to `http://127.0.0.1:8000`.

To build for production:

```bash
cd frontend
npm run build
```

## Running with Docker

### Full Stack (Docker Compose)

Make sure `backend/.env` is configured, then run from the repository root:

```bash
docker compose up --build
```

* Frontend: `http://localhost:3000`
* Backend API: `http://localhost:8000`

### Backend Container Only

```bash
docker build -t ilmoraa-backend .
docker run --env-file backend/.env -p 8000:8000 ilmoraa-backend
```

## Legal

By using ILMORA, you agree to our terms and conditions:
* [Terms of Service](frontend/public/policies/terms-of-service.md)
* [Privacy Policy](frontend/public/policies/privacy-policy.md)
* [Cookie Policy](frontend/public/policies/cookie-policy.md)

---
<div align="center">
  <b>Developed by B A FAREED AHAMED</b><br>
  <i>With care for the help in student performance</i><br><br>
  <a href="https://github.com/fareedahamed0425-code">GitHub</a> • <a href="https://fareedahamed.me/">Portfolio</a>
</div>
