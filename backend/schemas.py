from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime

class EmployeeBase(BaseModel):
    emp_id: str
    name: str
    department: str
    role: str
    email: Optional[str] = None
    phone: Optional[str] = None
    authorized_11kv: bool = True

class EmployeeCreate(EmployeeBase):
    qr_code: Optional[str] = None

class EmployeeResponse(EmployeeBase):
    id: int
    qr_code: str
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True

class EngineerResponse(BaseModel):
    engineer_id: str
    name: str
    designation: str
    email: Optional[str] = None
    phone: Optional[str] = None

    class Config:
        from_attributes = True

class AccessRequestCreate(BaseModel):
    emp_id: Optional[str] = None
    name: Optional[str] = None
    email: Optional[str] = None
    department: Optional[str] = None
    purpose: str
    engineer_id: str = "ENG501"
    notes: Optional[str] = None

class EngineerActionRequest(BaseModel):
    log_id: int
    action: str  # APPROVED or REJECTED
    remarks: Optional[str] = None
    engineer_name: Optional[str] = "Er. R. V. Ramanamurthy"

class SecurityGateScanRequest(BaseModel):
    emp_id: str
    security_officer: Optional[str] = "Havaldar B. Ramu (Gate A)"

class AccessLogResponse(BaseModel):
    id: int
    emp_id: str
    emp_name: str
    department: str
    purpose: str
    notes: Optional[str] = None
    engineer_id: Optional[str] = None
    engineer_name: Optional[str] = None
    engineer_status: str
    engineer_remarks: Optional[str] = None
    approved_at: Optional[datetime] = None
    in_code: Optional[str] = None
    out_code: Optional[str] = None
    security_status: str
    security_officer: Optional[str] = None
    entry_time: Optional[datetime] = None
    exit_time: Optional[datetime] = None
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True

class InCodeEntryRequest(BaseModel):
    in_code: str
    scanner_location: Optional[str] = "11 kV Switchyard Door Scanner"

class OutCodeExitRequest(BaseModel):
    out_code: str
    scanner_location: Optional[str] = "11 kV Room Exit Door Scanner"

class DashboardKPIS(BaseModel):
    currently_inside: int
    pending_approvals: int
    today_requests: int
    total_exited: int
    total_rejected: int

class CategoryCount(BaseModel):
    name: str
    count: int

class DashboardResponse(BaseModel):
    kpis: DashboardKPIS
    purpose_stats: List[CategoryCount]
    dept_stats: List[CategoryCount]
    logs: List[AccessLogResponse]

class StaffBase(BaseModel):
    staff_id: str
    name: str
    role: str  # 'supervisor'
    designation: str
    email: Optional[str] = None
    phone: Optional[str] = None
    pin: Optional[str] = "1234"
    active: bool = True

class StaffCreate(StaffBase):
    pass

class StaffResponse(StaffBase):
    id: int
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True

class StaffLoginRequest(BaseModel):
    role: str
    username_or_email: Optional[str] = None
    password: Optional[str] = None
    pin: Optional[str] = None
    staff_id: Optional[str] = None

