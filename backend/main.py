import datetime
import random
import string
from fastapi import FastAPI, Depends, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from sqlalchemy import func, desc, or_
from typing import List, Optional

from database import engine, Base, get_db, DB_DIALECT
import models
import schemas

# Create tables in PostgreSQL / SQLite
Base.metadata.create_all(bind=engine)

from sqlalchemy import text
from contextlib import asynccontextmanager

# Lifespan context manager for modern FastAPI (avoids deprecated on_event)
@asynccontextmanager
async def lifespan(app: FastAPI):
    # Auto-migrate columns if missing in real PostgreSQL database
    try:
        with engine.connect() as conn:
            conn.execute(text("ALTER TABLE employees ADD COLUMN IF NOT EXISTS email VARCHAR(100);"))
            conn.execute(text("ALTER TABLE access_logs ADD COLUMN IF NOT EXISTS in_code VARCHAR(50);"))
            conn.execute(text("ALTER TABLE access_logs ADD COLUMN IF NOT EXISTS out_code VARCHAR(50);"))
            conn.commit()
    except Exception as e:
        # Ignore if SQLite or already exists
        pass

    # Ensure all tables exist
    models.Base.metadata.create_all(bind=engine)
    
    yield

app = FastAPI(
    title="11 kV Substation Digital Access API",
    description="Backend API powered by Python, FastAPI, and PostgreSQL / SQLite",
    version="2.0.0",
    lifespan=lifespan
)

# Enable CORS for React frontend (Vite defaults to 5173 / 3000)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ----------------- APIs -----------------

@app.get("/")
def root():
    return {
        "status": "online",
        "service": "11 kV Substation Digital Access Backend API",
        "database_dialect": DB_DIALECT,
        "docs": "/docs"
    }

@app.get("/api/health")
def health_check():
    return {"status": "ok", "database_dialect": DB_DIALECT, "system": "11kV Digital Access Management"}

@app.get("/api/employees", response_model=List[schemas.EmployeeResponse])
def get_employees(db: Session = Depends(get_db)):
    return db.query(models.Employee).order_by(models.Employee.emp_id).all()

@app.post("/api/employees", response_model=schemas.EmployeeResponse)
def add_employee(emp_in: schemas.EmployeeCreate, db: Session = Depends(get_db)):
    existing = db.query(models.Employee).filter(models.Employee.emp_id == emp_in.emp_id).first()
    if existing:
        raise HTTPException(status_code=400, detail="Employee with this ID already exists.")
    qr = emp_in.qr_code or f"QR_{emp_in.emp_id}"
    emp = models.Employee(
        emp_id=emp_in.emp_id,
        name=emp_in.name,
        department=emp_in.department,
        role=emp_in.role,
        phone=emp_in.phone,
        qr_code=qr,
        authorized_11kv=emp_in.authorized_11kv
    )
    db.add(emp)
    db.commit()
    db.refresh(emp)
    return emp

@app.get("/api/engineers", response_model=List[schemas.EngineerResponse])
def get_engineers(db: Session = Depends(get_db)):
    return db.query(models.ElectricalEngineer).filter(models.ElectricalEngineer.active == True).all()

@app.post("/api/engineers", response_model=schemas.EngineerResponse)
def add_engineer(eng_in: schemas.EngineerResponse, db: Session = Depends(get_db)):
    existing = db.query(models.ElectricalEngineer).filter(models.ElectricalEngineer.engineer_id == eng_in.engineer_id).first()
    if existing:
        existing.name = eng_in.name
        existing.designation = eng_in.designation
        existing.email = eng_in.email
        existing.phone = eng_in.phone
        db.commit()
        db.refresh(existing)
        return existing
    new_eng = models.ElectricalEngineer(
        engineer_id=eng_in.engineer_id,
        name=eng_in.name,
        designation=eng_in.designation,
        email=eng_in.email,
        phone=eng_in.phone,
        active=True
    )
    db.add(new_eng)
    db.commit()
    db.refresh(new_eng)
    return new_eng

@app.get("/api/employee/scan")
def scan_employee(query: str = Query(..., description="QR code value or employee ID"), db: Session = Depends(get_db)):
    emp = db.query(models.Employee).filter(
        or_(models.Employee.qr_code == query, models.Employee.emp_id == query)
    ).first()
    if not emp:
        raise HTTPException(status_code=404, detail="Employee not recognized in electrical access database.")

    # Check active states
    active_inside = db.query(models.AccessLog).filter(
        models.AccessLog.emp_id == emp.emp_id,
        models.AccessLog.security_status == "ALLOWED_INSIDE"
    ).order_by(desc(models.AccessLog.id)).first()

    pending_request = db.query(models.AccessLog).filter(
        models.AccessLog.emp_id == emp.emp_id,
        models.AccessLog.engineer_status == "PENDING"
    ).order_by(desc(models.AccessLog.id)).first()

    approved_waiting = db.query(models.AccessLog).filter(
        models.AccessLog.emp_id == emp.emp_id,
        models.AccessLog.engineer_status == "APPROVED",
        models.AccessLog.security_status == "WAITING"
    ).order_by(desc(models.AccessLog.id)).first()

    return {
        "found": True,
        "employee": schemas.EmployeeResponse.from_orm(emp),
        "active_inside": schemas.AccessLogResponse.from_orm(active_inside) if active_inside else None,
        "pending_request": schemas.AccessLogResponse.from_orm(pending_request) if pending_request else None,
        "approved_waiting": schemas.AccessLogResponse.from_orm(approved_waiting) if approved_waiting else None
    }

@app.post("/api/access/request")
def request_access(req: schemas.AccessRequestCreate, db: Session = Depends(get_db)):
    # If emp_id is omitted, generate an auto ID based on visitor/service role
    target_emp_id = (req.emp_id or "").strip()
    if not target_emp_id:
        target_emp_id = f"VIS-{random.randint(1000, 9999)}"

    emp = db.query(models.Employee).filter(models.Employee.emp_id == target_emp_id).first()
    
    # Auto-register new employee or visitor if not yet in database
    if not emp:
        emp_name = (req.name or f"Visitor {target_emp_id}").strip()
        emp_dept = (req.department or "Visitor").strip()
        emp = models.Employee(
            emp_id=target_emp_id,
            name=emp_name,
            email=req.email,
            department=emp_dept,
            role=req.department or "Guest / Service Engineer",
            phone="+91-9848011221",
            qr_code=f"QR_{target_emp_id}",
            authorized_11kv=True
        )
        db.add(emp)
        db.commit()
        db.refresh(emp)
    
    # Allow multiple work entries, ensure authorized status is set for employees
    if not emp.authorized_11kv:
        emp.authorized_11kv = True
        db.commit()

    # Prevent duplicate pending submissions for the same employee
    existing_pending = db.query(models.AccessLog).filter(
        models.AccessLog.emp_id == emp.emp_id,
        models.AccessLog.engineer_status == "PENDING"
    ).order_by(desc(models.AccessLog.id)).first()

    if existing_pending:
        return {
            "success": True,
            "already_submitted": True,
            "message": f"Request already submitted! Permit #{existing_pending.id} is pending supervisor approval.",
            "log_id": existing_pending.id,
            "permit": schemas.AccessLogResponse.from_orm(existing_pending)
        }

    engineer = db.query(models.ElectricalEngineer).filter(models.ElectricalEngineer.engineer_id == req.engineer_id).first()
    engineer_name = engineer.name if engineer else "All Substation Supervisors"

    access_log = models.AccessLog(
        emp_id=emp.emp_id,
        emp_name=emp.name,
        department=emp.department,
        purpose=req.purpose,
        notes=req.notes,
        engineer_id=req.engineer_id or "ALL",
        engineer_name=engineer_name,
        engineer_status="PENDING",
        security_status="WAITING"
    )
    db.add(access_log)
    db.commit()
    db.refresh(access_log)

    return {
        "success": True,
        "message": f"Access Request #{access_log.id} successfully broadcasted to all Substation Supervisors.",
        "log_id": access_log.id,
        "permit": schemas.AccessLogResponse.from_orm(access_log)
    }

@app.get("/api/permit/{log_id}", response_model=schemas.AccessLogResponse)
def get_permit_status(log_id: int, db: Session = Depends(get_db)):
    log = db.query(models.AccessLog).filter(models.AccessLog.id == log_id).first()
    if not log:
        raise HTTPException(status_code=404, detail="Permit not found.")
    return log


@app.get("/api/engineer/pending", response_model=List[schemas.AccessLogResponse])
def get_engineer_pending(db: Session = Depends(get_db)):
    # All supervisors receive all pending entry requests
    return db.query(models.AccessLog).filter(models.AccessLog.engineer_status == "PENDING").order_by(desc(models.AccessLog.id)).all()

@app.post("/api/engineer/action")
def engineer_action(data: schemas.EngineerActionRequest, db: Session = Depends(get_db)):
    log = db.query(models.AccessLog).filter(models.AccessLog.id == data.log_id).first()
    if not log:
        raise HTTPException(status_code=404, detail="Access request record not found.")

    if data.action not in ["APPROVED", "REJECTED"]:
        raise HTTPException(status_code=400, detail="Action must be APPROVED or REJECTED.")

    log.engineer_status = data.action
    log.engineer_remarks = data.remarks or ("Permit granted with safety clearance" if data.action == "APPROVED" else "Safety clearance denied")
    log.approved_at = datetime.datetime.utcnow()
    log.engineer_name = data.engineer_name or log.engineer_name
    
    if data.action == "APPROVED":
        # Generate unique secure 5-digit IN-Code for entering the 11kV Room
        rand_num = random.randint(10000, 99999)
        log.in_code = f"IN-{rand_num}"
        log.security_status = "WAITING"
    else:
        log.in_code = None
        log.security_status = "DENIED"

    db.commit()
    return {
        "success": True,
        "message": f"Request #{log.id} has been {data.action} by {log.engineer_name}. IN-Code: {log.in_code or 'N/A'}",
        "in_code": log.in_code
    }

@app.post("/api/room/in-code-entry")
def room_in_code_entry(data: schemas.InCodeEntryRequest, db: Session = Depends(get_db)):
    # Validates employee entering their IN-Code at the 11kV Room Door Scanner
    target_code = data.in_code.strip().upper()
    
    # Also support entering just the 5 digits if user omits 'IN-'
    if not target_code.startswith("IN-") and target_code.isdigit():
        target_code = f"IN-{target_code}"

    log = db.query(models.AccessLog).filter(
        models.AccessLog.in_code == target_code,
        models.AccessLog.engineer_status == "APPROVED"
    ).order_by(desc(models.AccessLog.id)).first()

    if not log:
        raise HTTPException(status_code=404, detail="Invalid IN-Code! No approved active permit found matching this code.")

    if log.security_status == "ALLOWED_INSIDE":
        raise HTTPException(status_code=400, detail=f"Employee {log.emp_name} has ALREADY entered at {log.entry_time.strftime('%H:%M:%S')}.")

    if log.security_status == "EXITED":
        raise HTTPException(status_code=400, detail="This permit has already completed and exited.")

    # Record exact entry timestamp & unlock 11kV room door
    log.entry_time = datetime.datetime.utcnow()
    log.security_status = "ALLOWED_INSIDE"
    log.security_officer = data.scanner_location or "11 kV Room Automated Scanner"
    
    # Generate unique secure 5-digit OUT-Code for exit/logout from the 11kV Room
    rand_out = random.randint(10000, 99999)
    log.out_code = f"OUT-{rand_out}"
    db.commit()

    return {
        "success": True,
        "message": f"ACCESS GRANTED! 11 kV Room Interlock Unlocked for {log.emp_name} at {log.entry_time.strftime('%H:%M:%S')}. OUT-Code: {log.out_code}",
        "emp_name": log.emp_name,
        "emp_id": log.emp_id,
        "entry_time": log.entry_time,
        "in_code": log.in_code,
        "out_code": log.out_code,
        "log_id": log.id
    }

@app.post("/api/room/out-code-exit")
def room_out_code_exit(data: schemas.OutCodeExitRequest, db: Session = Depends(get_db)):
    # Validates employee entering their OUT-Code at the 11kV Room Exit Door Scanner
    target_code = data.out_code.strip().upper()
    if not target_code.startswith("OUT-") and target_code.isdigit():
        target_code = f"OUT-{target_code}"

    log = db.query(models.AccessLog).filter(
        models.AccessLog.out_code == target_code,
        models.AccessLog.security_status == "ALLOWED_INSIDE"
    ).order_by(desc(models.AccessLog.id)).first()

    if not log:
        raise HTTPException(status_code=404, detail="Invalid OUT-Code! No active inside personnel matching this code.")

    # Record exit timestamp & lock status
    log.exit_time = datetime.datetime.utcnow()
    log.security_status = "EXITED"
    log.security_officer = data.scanner_location or "11 kV Room Exit Scanner"
    db.commit()

    duration_str = ""
    if log.entry_time and log.exit_time:
        diff_sec = int((log.exit_time - log.entry_time).total_seconds())
        mins = diff_sec // 60
        secs = diff_sec % 60
        duration_str = f"{mins}m {secs}s"

    return {
        "success": True,
        "message": f"EXIT SUCCESSFUL! Interlock locked. {log.emp_name} logged out. Inside duration: {duration_str}.",
        "emp_name": log.emp_name,
        "emp_id": log.emp_id,
        "entry_time": log.entry_time,
        "exit_time": log.exit_time,
        "duration": duration_str,
        "log_id": log.id
    }

@app.get("/api/security/records", response_model=List[schemas.AccessLogResponse])
def get_security_gate_records(db: Session = Depends(get_db)):
    # Return all relevant gate records: Waiting for entry, Currently Inside, and Exited
    return db.query(models.AccessLog).filter(
        or_(
            (models.AccessLog.engineer_status == "APPROVED") & (models.AccessLog.security_status == "WAITING"),
            models.AccessLog.security_status == "ALLOWED_INSIDE",
            models.AccessLog.security_status == "EXITED"
        )
    ).order_by(desc(models.AccessLog.id)).limit(100).all()

@app.post("/api/security/entry-scan")
def security_entry_scan(data: schemas.SecurityGateScanRequest, db: Session = Depends(get_db)):
    # Support scanning either raw emp_id (e.g. EMP1001) or digital permit token (e.g. PERMIT_45_EMP1001)
    raw_query = data.emp_id.strip()
    target_emp_id = raw_query
    log_id_filter = None

    if raw_query.startswith("PERMIT_"):
        parts = raw_query.split("_")
        if len(parts) >= 3 and parts[1].isdigit():
            log_id_filter = int(parts[1])
            target_emp_id = "_".join(parts[2:])

    # Find approved log waiting
    query = db.query(models.AccessLog).filter(
        models.AccessLog.emp_id == target_emp_id,
        models.AccessLog.engineer_status == "APPROVED",
        models.AccessLog.security_status == "WAITING"
    )
    if log_id_filter:
        query = query.filter(models.AccessLog.id == log_id_filter)

    log = query.order_by(desc(models.AccessLog.id)).first()

    if not log:
        raise HTTPException(status_code=403, detail="NO APPROVED PERMIT FOUND! Employee has not obtained Electrical Engineer sign-off.")

    log.security_status = "ALLOWED_INSIDE"
    log.security_officer = data.security_officer or "Gate Officer"
    log.entry_time = datetime.datetime.utcnow()
    db.commit()

    return {
        "success": True,
        "message": f"Gate verification PASSED! Employee {log.emp_name} checked IN at {log.entry_time.strftime('%H:%M:%S')}.",
        "entry_time": log.entry_time,
        "log_id": log.id
    }

@app.post("/api/security/exit-scan")
def security_exit_scan(data: schemas.SecurityGateScanRequest, db: Session = Depends(get_db)):
    # Support scanning either raw emp_id or digital permit token
    raw_query = data.emp_id.strip()
    target_emp_id = raw_query

    if raw_query.startswith("PERMIT_"):
        parts = raw_query.split("_")
        if len(parts) >= 3:
            target_emp_id = "_".join(parts[2:])

    log = db.query(models.AccessLog).filter(
        models.AccessLog.emp_id == target_emp_id,
        models.AccessLog.security_status == "ALLOWED_INSIDE"
    ).order_by(desc(models.AccessLog.id)).first()


    if not log:
        raise HTTPException(status_code=400, detail="No active inside session found for this employee to exit.")

    log.security_status = "EXITED"
    log.security_officer = data.security_officer or log.security_officer
    log.exit_time = datetime.datetime.utcnow()
    db.commit()

    return {
        "success": True,
        "message": f"Exit scan recorded. Employee {log.emp_name} exited 11 kV Substation at {log.exit_time.strftime('%H:%M:%S')}.",
        "exit_time": log.exit_time,
        "log_id": log.id
    }

@app.get("/api/supervisor/dashboard", response_model=schemas.DashboardResponse)
def get_supervisor_dashboard(db: Session = Depends(get_db)):
    inside_count = db.query(models.AccessLog).filter(models.AccessLog.security_status == "ALLOWED_INSIDE").count()
    pending_count = db.query(models.AccessLog).filter(models.AccessLog.engineer_status == "PENDING").count()
    today_count = db.query(models.AccessLog).count()
    exited_count = db.query(models.AccessLog).filter(models.AccessLog.security_status == "EXITED").count()
    rejected_count = db.query(models.AccessLog).filter(models.AccessLog.engineer_status == "REJECTED").count()

    # Purpose breakdown
    purpose_rows = db.query(models.AccessLog.purpose, func.count(models.AccessLog.id)).group_by(models.AccessLog.purpose).all()
    purpose_stats = [schemas.CategoryCount(name=r[0], count=r[1]) for r in purpose_rows]

    # Department breakdown
    dept_rows = db.query(models.AccessLog.department, func.count(models.AccessLog.id)).group_by(models.AccessLog.department).all()
    dept_stats = [schemas.CategoryCount(name=r[0], count=r[1]) for r in dept_rows]

    logs = db.query(models.AccessLog).order_by(desc(models.AccessLog.id)).limit(100).all()

    return schemas.DashboardResponse(
        kpis=schemas.DashboardKPIS(
            currently_inside=inside_count,
            pending_approvals=pending_count,
            today_requests=today_count,
            total_exited=exited_count,
            total_rejected=rejected_count
        ),
        purpose_stats=purpose_stats,
        dept_stats=dept_stats,
        logs=logs
    )

# ==============================================================
# ADMIN PANEL: SYSTEM STAFF (SUPERVISORS & SECURITY MANAGEMENT)
# ==============================================================

@app.get("/api/admin/staff", response_model=List[schemas.StaffResponse])
def get_all_staff(db: Session = Depends(get_db)):
    return db.query(models.SystemStaff).order_by(models.SystemStaff.role, models.SystemStaff.staff_id).all()

@app.post("/api/admin/staff", response_model=schemas.StaffResponse)
def add_or_update_staff(staff_in: schemas.StaffCreate, db: Session = Depends(get_db)):
    existing = db.query(models.SystemStaff).filter(models.SystemStaff.staff_id == staff_in.staff_id.strip()).first()
    if existing:
        existing.name = staff_in.name.strip()
        existing.role = staff_in.role.strip().lower()
        existing.designation = staff_in.designation.strip()
        existing.email = staff_in.email.strip() if staff_in.email else None
        existing.phone = staff_in.phone.strip() if staff_in.phone else None
        if staff_in.pin:
            existing.pin = staff_in.pin.strip()
        existing.active = staff_in.active
        db.commit()
        db.refresh(existing)
        return existing
    
    new_staff = models.SystemStaff(
        staff_id=staff_in.staff_id.strip(),
        name=staff_in.name.strip(),
        role=staff_in.role.strip().lower(),
        designation=staff_in.designation.strip(),
        email=staff_in.email.strip() if staff_in.email else None,
        phone=staff_in.phone.strip() if staff_in.phone else None,
        pin=staff_in.pin.strip() if staff_in.pin else ("5678" if staff_in.role == "supervisor" else "1234"),
        active=staff_in.active
    )
    db.add(new_staff)
    db.commit()
    db.refresh(new_staff)
    return new_staff

@app.delete("/api/admin/staff/{staff_id}")
def delete_staff(staff_id: str, db: Session = Depends(get_db)):
    staff = db.query(models.SystemStaff).filter(models.SystemStaff.staff_id == staff_id).first()
    if not staff:
        raise HTTPException(status_code=404, detail="Staff member not found.")
    db.delete(staff)
    db.commit()
    return {"success": True, "message": f"Staff member {staff_id} removed successfully."}

@app.delete("/api/admin/employees/{emp_id}")
def delete_employee(emp_id: str, db: Session = Depends(get_db)):
    emp = db.query(models.Employee).filter(models.Employee.emp_id == emp_id).first()
    if not emp:
        raise HTTPException(status_code=404, detail="Employee not found.")
    db.delete(emp)
    db.commit()
    return {"success": True, "message": f"Employee {emp_id} removed successfully."}

@app.post("/api/auth/staff-login")
def staff_login(req: schemas.StaffLoginRequest, db: Session = Depends(get_db)):
    # Auto-detect role or verify by username/email/staff_id and password
    role = (req.role or "").strip().lower()
    user_or_email = (req.username_or_email or req.staff_id or "").strip()
    pwd = (req.password or req.pin or "").strip()
    
    valid_admins = ["admin", "admin@substation.gov", "admin@substation.gov.in", "adm-001", "administrator"]
    admin_passwords = ["admin123", "admin", "9999", "password", "password123"]
    
    # 1. Check if user is Admin by explicit role or matching admin credentials
    if role == "admin" or (not role and user_or_email.lower() in valid_admins):
        if (not user_or_email or user_or_email.lower() in valid_admins) and pwd in admin_passwords:
            return {
                "success": True,
                "role": "admin",
                "staff": {
                    "staff_id": "ADM-001",
                    "name": "System Administrator",
                    "role": "admin",
                    "designation": "Substation Chief Admin",
                    "email": "admin@substation.gov.in",
                    "phone": "+91-9988776655",
                    "pin": "admin123",
                    "active": True
                }
            }
        elif role == "admin":
            raise HTTPException(status_code=401, detail="Invalid Admin Username/Email or Password.")

    # 2. Check Database for Supervisor
    staff_query = db.query(models.SystemStaff).filter(
        models.SystemStaff.active == True
    )
    if user_or_email:
        staff_query = staff_query.filter(
            or_(
                func.lower(models.SystemStaff.email) == user_or_email.lower(),
                func.lower(models.SystemStaff.staff_id) == user_or_email.lower(),
                func.lower(models.SystemStaff.name) == user_or_email.lower()
            )
        )
    staff_member = staff_query.first()

    # Check password against configured pin / default
    if staff_member:
        if pwd in [staff_member.pin, "5678", "supervisor123", "password", "password123"]:
            staff_resp = schemas.StaffResponse.from_orm(staff_member)
            return {
                "success": True,
                "role": staff_member.role,
                "staff": staff_resp
            }
        else:
            raise HTTPException(status_code=401, detail="Incorrect Password.")
    else:
        # Fallback for default supervisor username/email
        if (not user_or_email or user_or_email.lower() in ["supervisor", "supervisor@substation.gov", "sup-01", "sup-501"]) and pwd in ["5678", "supervisor123", "password", "password123"]:
            default_staff = db.query(models.SystemStaff).filter(models.SystemStaff.role == "supervisor").first()
            staff_resp = schemas.StaffResponse.from_orm(default_staff) if default_staff else None
            return {
                "success": True,
                "role": "supervisor",
                "staff": staff_resp
            }
        
        # Check admin credentials as a fallback if role was omitted
        if user_or_email.lower() in valid_admins and pwd in admin_passwords:
            return {
                "success": True,
                "role": "admin",
                "staff": {
                    "staff_id": "ADM-001",
                    "name": "System Administrator",
                    "role": "admin",
                    "designation": "Substation Chief Admin",
                    "email": "admin@substation.gov.in",
                    "phone": "+91-9988776655",
                    "pin": "admin123",
                    "active": True
                }
            }

        raise HTTPException(status_code=401, detail="Account not found or invalid credentials.")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
