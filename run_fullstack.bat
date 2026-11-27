@echo off
title 11 kV Substation Access Management System [Full-Stack React + Python + Postgres]
echo =========================================================================
echo   11 kV Substation Access Management System
echo   Frontend : React (TypeScript + Tailwind CSS + Lucide Icons)
echo   Backend  : Python FastAPI + SQLAlchemy
echo   Database : PostgreSQL (with SQLite auto-fallback)
echo =========================================================================
echo.

echo [1/2] Starting Python FastAPI Backend on http://localhost:8000 ...
start "11kV Backend (FastAPI)" cmd /k "cd backend && python main.py"

echo [2/2] Starting React Frontend on http://localhost:3000 ...
start "11kV Frontend (React + Vite)" cmd /k "cd frontend && npm run dev"

timeout /t 3 /nobreak >nul
echo.
echo Opening Web Application in default browser...
start http://localhost:3000

echo System running successfully! Keep the backend & frontend command windows open.
pause
