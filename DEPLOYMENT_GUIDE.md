# 🚀 Cloud Deployment Guide: Vercel + Render + NeonDB

Ee guide dwara meeru mee 11 kV Substation Access Management Website ni complete ga 3rd-party cloud platforms meeda free ga host chesukovachu:
- **Database**: [NeonDB](https://neon.tech/) (Serverless PostgreSQL)
- **Backend**: [Render](https://render.com/) (FastAPI Python)
- **Frontend**: [Vercel](https://vercel.com/) (React + Vite)

---

## 📌 STEP 1: NeonDB Setup (Cloud Database)

1. [https://neon.tech/](https://neon.tech/) ki velli free account create cheskondi.
2. **"Create Project"** click chesi project name ivvandi (e.g., `substation-db`).
3. Dashboard lo **Connection Details** kanipistundi:
   - Dropdown lo **SQLAlchemy** leda **Postgres** select cheskondi.
   - Connection string copy cheskondi. It looks like:
     ```
     postgresql://neondb_owner:password@ep-cool-sample.us-east-2.aws.neon.tech/neondb?sslmode=require
     ```
4. **Tables Auto-Creation**:
   - Manam code lo `lifespan` and `create_all` configure chesamu, so Render lo backend start avvagane tables (`employees`, `access_logs`, `electrical_engineers`, `system_staff`) anni automatic ga NeonDB lo create aipothayi!

---

## 📌 STEP 2: Render Setup (Backend Hosting)

1. [https://render.com/](https://render.com/) lo free account create cheskondi.
2. Mee code ni GitHub repository lo push cheyyandi (`git init`, `git add .`, `git commit -m "deploy"`, `git push`).
3. Render Dashboard lo **"New +"** -> **"Web Service"** click chesi mee GitHub repo connect cheyyandi.
4. Fill following details:
   - **Name**: `substation-access-backend`
   - **Region**: Singapore leda Ohio (Nearest to you)
   - **Branch**: `main`
   - **Root Directory**: *(empty ga vadileyandi)*
   - **Runtime**: `Python 3`
   - **Build Command**:
     ```bash
     pip install -r backend/requirements.txt
     ```
   - **Start Command**:
     ```bash
     uvicorn backend.main:app --host 0.0.0.0 --port $PORT
     ```
   - **Instance Type**: `Free`
5. **Environment Variables** section lo:
   - Key: `DATABASE_URL`
   - Value: *(Step 1 lo copy chesina NeonDB connection string)*
   - Key: `PYTHON_VERSION`
   - Value: `3.11.0`
6. **"Deploy Web Service"** click cheyyandi.
7. Deploy ayyaka, Render paina mee backend URL istundi (e.g. `https://substation-access-backend.onrender.com`).
   - Test cheyyadaniki browser lo `https://substation-access-backend.onrender.com/api/health` open cheste `{"status":"ok"}` ani vastundi.

---

## 📌 STEP 3: Vercel Setup (Frontend Hosting)

1. [https://vercel.com/](https://vercel.com/) lo login avvandi (Sign in with GitHub).
2. **"Add New..."** -> **"Project"** select chesi mee GitHub repo choose chesukondi.
3. Configuration settings:
   - **Framework Preset**: `Vite`
   - **Root Directory**: `frontend` *(Click Edit and select the `frontend` folder)*
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
4. **Environment Variables**:
   - Name: `VITE_API_URL`
   - Value: `https://substation-access-backend.onrender.com` *(Step 2 lo vachina Render backend URL, trailing slash lekunda)*
5. **"Deploy"** click cheyyandi.
6. 1-2 minutes lo mee live website ready aipothundi! Vercel live URL istundi (e.g. `https://substation-access.vercel.app`).

---

## 🔐 Original Configurations Preserved
Mee original local PostgreSQL configurations ni comments roopam lo preserve chesamu:
- [backend/.env](file:///c:/Users/adaba/Downloads/New%20folder/backend/.env):
  ```env
  # DATABASE_URL=postgresql+psycopg://postgres:Sirija2004@localhost:5432/attendance-management
  # HOST=0.0.0.0
  # PORT=8000
  ```
- [frontend/.env](file:///c:/Users/adaba/Downloads/New%20folder/frontend/.env):
  ```env
  # VITE_API_URL=
  ```
