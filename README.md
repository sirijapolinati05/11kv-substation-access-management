# ⚡ 11 kV Electrical Room Digital Access Management System

**Full-Stack Implementation:** `React` + `TypeScript` + `Tailwind CSS` + `Python FastAPI` + `PostgreSQL`  
Strictly developed in accordance with the 11 kV Substation Safety Protocol and your PowerPoint presentation (**"QR Code Employee Attendance System with Supervisor Monitoring Dashboard.pptx"**).

---

## 🏗️ Architecture Overview

```
                      +---------------------------------------+
                      |   React + TypeScript + Tailwind UI   |
                      |   (Vite Server: Port 3000)            |
                      +-------------------+-------------------+
                                          |
                                          | HTTP REST / JSON
                                          v
                      +---------------------------------------+
                      |       Python FastAPI Backend          |
                      |       (Uvicorn Server: Port 8000)     |
                      +-------------------+-------------------+
                                          |
                                          | SQLAlchemy 2.0 ORM
                                          v
                      +---------------------------------------+
                      |         PostgreSQL Database           |
                      |   database: attendance-management     |
                      |   (Port 5432)                         |
                      +---------------------------------------+
```

---

## ⚙️ Prerequisites

1. **Python 3.10+** (Already installed on your machine)
2. **Node.js 18+ & npm** (Already installed on your machine)
3. **PostgreSQL** service running with:
   - User: `postgres`
   - Password: `YourPassword`
   - Database name: `attendance-management`

---

## 🗄️ Database Setup (PostgreSQL)

Your configured PostgreSQL database connection string is set inside [`backend/.env`](file:///c:/Users/adaba/Downloads/New%20folder/backend/.env):
```env
DATABASE_URL=postgresql+psycopg://postgres:Sirija2004@localhost:5432/attendance-management
```

### Create the Database in PostgreSQL:
If you haven't created the `attendance-management` database yet in pgAdmin or psql, run:
```sql
CREATE DATABASE "attendance-management";
```

> **Note on Auto-fallback:** If PostgreSQL is temporarily not running, the backend seamlessly switches to an embedded SQLite database (`attendance_management.db`) so your development is never interrupted. As soon as PostgreSQL is active, it connects directly!

---

## 🚀 How to Run the Project (Step-by-Step)

### 🌟 Quickest Option: 1-Click Launch (Windows)
Simply double-click the included batch launcher:
👉 [`run_fullstack.bat`](file:///c:/Users/adaba/Downloads/New%20folder/run_fullstack.bat)

This will:
1. Start the **FastAPI Backend** in its own command window (`http://localhost:8000`).
2. Start the **React Frontend** in its own command window (`http://localhost:3000`).
3. Automatically launch your browser directly to the web dashboard.

---

### 💻 Manual Option: Running Backend & Frontend in Terminals

#### Step 1: Start the Python Backend
Open a PowerShell or Terminal window:
```powershell
cd "c:\Users\adaba\Downloads\New folder\backend"

# Install backend dependencies (if needed)
pip install -r requirements.txt

# Run the FastAPI server
python main.py
```
- **Backend URL:** `http://localhost:8000`
- **Interactive Swagger API Docs:** [http://localhost:8000/docs](http://localhost:8000/docs)

---

#### Step 2: Start the React Frontend
Open a **second** PowerShell or Terminal window:
```powershell
cd "c:\Users\adaba\Downloads\New folder\frontend"

# Start the Vite development server
npm run dev
```
- **Frontend Web App URL:** 👉 **[http://localhost:3000](http://localhost:3000)**

---

## 📋 End-to-End Operational Workflow (Problem Statement Alignment)

### 1. Scan QR Code / ID Card
- Scan physical ID or select from the pre-loaded quick personnel simulator (`EMP1001`, `EMP1002`, `EMP1003`, etc.).
- **High-Voltage Gate Interlock:** If an uncertified worker tries to enter (e.g. housekeeping contractor `EMP9999`), the system rejects access immediately with **"ACCESS BLOCKED: Not certified for 11 kV zones"**.

### 2. Enter Employee Details
- Automatically retrieved:
  - **Employee Name**
  - **Employee ID**
  - **Department**
  - **Role & Safety Certification**

### 3. Purpose of Entry Selection (5 Standard Options)
- ⚡ **Electrical inspection**
- 🛠️ **Preventive maintenance**
- 🚨 **Breakdown maintenance**
- 🎛️ **Panel checking**
- 🧪 **Testing work**

### 4. Approval Request to Authorized Electrical Engineer
- Dispatched to senior electrical engineers (`Er. R. V. Ramanamurthy` or `Er. Sandhya Rani`).
- Engineer views request on their dedicated desk, inspects risk level, inputs safety/PPE instructions, and clicks **Approve** or **Reject**.

### 5. Access Verification by Security
- Security Gate Checkpoint displays only engineer-approved permits.
- Security officer verifies badge identity before unlocking physical 11 kV gate.

### 6. Automatic Entry & Exit Recording (Dual Timestamps)
- **Check-IN Scan:** Records arrival timestamp (`entry_time`) and marks the personnel as **INSIDE 11kV**.
- **Exit Scan:** On departure, scanning records exit timestamp (`exit_time`) and closes the session.
- Duplicate entries are locked out until an exit scan occurs.

### 7. Supervisor Control Center & Digital Record Storage (PPT Slide 8 & 9)
- **Live Monitoring:** Real-time counts of employees inside, pending engineer actions, completed exits, and safety denials.
- **Categorical Breakdown:** Purpose of entry and department workforce distribution bars.
- **Complete Audit Trail:** Searchable table with one-click **Export CSV** for compliance, safety audits, and payroll checks.

### 8. Employee QR Identity Cards (PPT Slide 4 & 6)
- Digital ID cards with live renderable QR codes matching each employee's unique token.

---

## 👥 Demo Pre-Loaded Accounts & Test IDs

| Emp ID | Name | Department | Role | 11 kV Certified |
| :--- | :--- | :--- | :--- | :---: |
| **EMP1001** | K. Suresh Reddy | Substation Maintenance | Senior Electrical Tech | ✅ YES |
| **EMP1002** | P. Anitha Devi | Testing & Commissioning | Protection Engineer | ✅ YES |
| **EMP1003** | M. Venkatesh | Preventive Maintenance | Substation Tech Grade-I | ✅ YES |
| **EMP1004** | T. Rajesh Kumar | Heavy Equipment Ops | Transformer Specialist | ✅ YES |
| **EMP1005** | G. Bhavani Shankar | Instrumentation & Control | SCADA Technician | ✅ YES |
| **EMP9999** | D. Unapproved Contractor | Housekeeping | Contract Worker | ❌ **BLOCKED** |

### Authorized Electrical Engineers:
- **ENG501**: Er. R. V. Ramanamurthy (*Chief Executive Engineer - 11kV O&M*)
- **ENG502**: Er. Sandhya Rani (*Divisional Electrical Engineer - Safety & Audit*)

---

## 📁 Project Directory Structure
```
c:\Users\adaba\Downloads\New folder\
├── run_fullstack.bat            # 1-Click launcher for both backend & frontend
├── README.md                    # Complete technical setup guide
├── backend/
│   ├── .env                     # PostgreSQL Database credentials & configuration
│   ├── database.py              # PostgreSQL SQLAlchemy engine + auto fallback
│   ├── models.py                # Database tables (Employees, Engineers, AccessLogs)
│   ├── schemas.py               # Pydantic data validation schemas
│   ├── main.py                  # FastAPI server & REST API endpoints
│   ├── requirements.txt         # Python dependencies
│   └── schema.sql               # Pure SQL schema for PostgreSQL
└── frontend/
    ├── package.json             # React, TypeScript, Tailwind, Lucide dependencies
    ├── vite.config.ts           # Vite server configuration & API proxy
    ├── tailwind.config.js       # Tailwind CSS theme configuration
    ├── tsconfig.json            # TypeScript compiler configuration
    ├── index.html               # Frontend HTML root
    └── src/
        ├── App.tsx              # Full application UI (5 tabs, interlocks, dashboard)
        ├── types.ts             # TypeScript interfaces for API models
        ├── main.tsx             # React DOM root entry
        └── index.css            # Tailwind & hazard styling
```
