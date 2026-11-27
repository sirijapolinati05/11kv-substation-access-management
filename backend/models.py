import datetime
from sqlalchemy import Column, Integer, String, Boolean, DateTime, Text, ForeignKey
from sqlalchemy.orm import relationship
from database import Base

class Employee(Base):
    __tablename__ = "employees"

    id = Column(Integer, primary_key=True, index=True)
    emp_id = Column(String(50), unique=True, index=True, nullable=False)
    name = Column(String(100), nullable=False)
    department = Column(String(100), nullable=False)
    role = Column(String(100), nullable=False)
    email = Column(String(100), nullable=True)
    phone = Column(String(20), nullable=True)
    qr_code = Column(String(100), unique=True, nullable=False)
    authorized_11kv = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    access_logs = relationship("AccessLog", back_populates="employee")

class ElectricalEngineer(Base):
    __tablename__ = "engineers"

    id = Column(Integer, primary_key=True, index=True)
    engineer_id = Column(String(50), unique=True, index=True, nullable=False)
    name = Column(String(100), nullable=False)
    designation = Column(String(150), nullable=False)
    email = Column(String(100), nullable=True)
    phone = Column(String(20), nullable=True)
    active = Column(Boolean, default=True)

class AccessLog(Base):
    __tablename__ = "access_logs"

    id = Column(Integer, primary_key=True, index=True)
    emp_id = Column(String(50), ForeignKey("employees.emp_id"), nullable=False)
    emp_name = Column(String(100), nullable=False)
    department = Column(String(100), nullable=False)
    purpose = Column(String(100), nullable=False)  # Electrical inspection, Preventive maintenance, Breakdown maintenance, Panel checking, Testing work
    notes = Column(Text, nullable=True)
    
    # Approval & Gate Entry Stage
    engineer_id = Column(String(50), nullable=True)
    engineer_name = Column(String(100), nullable=True)
    engineer_status = Column(String(20), default="PENDING")  # PENDING, APPROVED, REJECTED
    engineer_remarks = Column(Text, nullable=True)
    approved_at = Column(DateTime, nullable=True)
    in_code = Column(String(50), nullable=True)  # Generated on approval: e.g. "IN-74928"
    out_code = Column(String(50), nullable=True)  # Generated on room entry: e.g. "OUT-93821"

    # Security Verification & Timestamping Stage
    security_status = Column(String(20), default="WAITING")  # WAITING, ALLOWED_INSIDE, EXITED, DENIED
    security_officer = Column(String(100), nullable=True)
    entry_time = Column(DateTime, nullable=True)
    exit_time = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    employee = relationship("Employee", back_populates="access_logs")

class SystemStaff(Base):
    __tablename__ = "system_staff"

    id = Column(Integer, primary_key=True, index=True)
    staff_id = Column(String(50), unique=True, index=True, nullable=False)
    name = Column(String(100), nullable=False)
    role = Column(String(50), nullable=False)  # 'supervisor'
    designation = Column(String(150), nullable=False)
    email = Column(String(100), nullable=True)
    phone = Column(String(20), nullable=True)
    pin = Column(String(50), nullable=False, default="1234")
    active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

