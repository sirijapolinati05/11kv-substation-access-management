-- 11 kV Electrical Room Access Control PostgreSQL Schema
-- Database: substation_11kv

CREATE TABLE IF NOT EXISTS employees (
    id SERIAL PRIMARY KEY,
    emp_id VARCHAR(50) UNIQUE NOT NULL,
    name VARCHAR(100) NOT NULL,
    department VARCHAR(100) NOT NULL,
    role VARCHAR(100) NOT NULL,
    phone VARCHAR(20),
    qr_code VARCHAR(100) UNIQUE NOT NULL,
    authorized_11kv BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS engineers (
    id SERIAL PRIMARY KEY,
    engineer_id VARCHAR(50) UNIQUE NOT NULL,
    name VARCHAR(100) NOT NULL,
    designation VARCHAR(150) NOT NULL,
    email VARCHAR(100),
    phone VARCHAR(20),
    active BOOLEAN DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS access_logs (
    id SERIAL PRIMARY KEY,
    emp_id VARCHAR(50) NOT NULL REFERENCES employees(emp_id),
    emp_name VARCHAR(100) NOT NULL,
    department VARCHAR(100) NOT NULL,
    purpose VARCHAR(100) NOT NULL,
    notes TEXT,
    engineer_id VARCHAR(50),
    engineer_name VARCHAR(100),
    engineer_status VARCHAR(20) DEFAULT 'PENDING',  -- PENDING, APPROVED, REJECTED
    engineer_remarks TEXT,
    approved_at TIMESTAMP WITHOUT TIME ZONE,
    security_status VARCHAR(20) DEFAULT 'WAITING',   -- WAITING, ALLOWED_INSIDE, EXITED, DENIED
    security_officer VARCHAR(100),
    entry_time TIMESTAMP WITHOUT TIME ZONE,
    exit_time TIMESTAMP WITHOUT TIME ZONE,
    created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW()
);

-- Seed Initial Personnel
INSERT INTO employees (emp_id, name, department, role, phone, qr_code, authorized_11kv)
VALUES 
('EMP1001', 'K. Suresh Reddy', 'Substation Maintenance', 'Senior Electrical Tech', '+91-9848011221', 'QR_EMP1001', TRUE),
('EMP1002', 'P. Anitha Devi', 'Testing & Commissioning', 'Protection Engineer', '+91-9848022332', 'QR_EMP1002', TRUE),
('EMP1003', 'M. Venkatesh', 'Preventive Maintenance', 'Substation Tech Grade-I', '+91-9848033443', 'QR_EMP1003', TRUE),
('EMP1004', 'T. Rajesh Kumar', 'Heavy Equipment Ops', 'Transformer Specialist', '+91-9848044554', 'QR_EMP1004', TRUE),
('EMP1005', 'G. Bhavani Shankar', 'Instrumentation & Control', 'SCADA Technician', '+91-9848055665', 'QR_EMP1005', TRUE),
('EMP9999', 'D. Unapproved Contractor', 'Housekeeping', 'Contract Worker', '+91-9848099887', 'QR_EMP9999', FALSE)
ON CONFLICT (emp_id) DO NOTHING;

-- Seed Authorized Electrical Engineers
INSERT INTO engineers (engineer_id, name, designation, email, phone, active)
VALUES 
('ENG501', 'Er. R. V. Ramanamurthy', 'Chief Executive Engineer (11kV O&M)', 'ramana.eng@powergrid.in', '+91-9440112233', TRUE),
('ENG502', 'Er. Sandhya Rani', 'Divisional Electrical Engineer (Safety)', 'sandhya.safe@powergrid.in', '+91-9440223344', TRUE)
ON CONFLICT (engineer_id) DO NOTHING;
