export interface Employee {
  id: number;
  emp_id: string;
  name: string;
  department: string;
  role: string;
  email?: string;
  phone?: string;
  qr_code: string;
  authorized_11kv: boolean;
  created_at?: string;
}

export interface Engineer {
  engineer_id: string;
  name: string;
  designation: string;
  email?: string;
  phone?: string;
}

export interface AccessLog {
  id: number;
  emp_id: string;
  emp_name: string;
  department: string;
  purpose: string;
  notes?: string;
  engineer_id?: string;
  engineer_name?: string;
  engineer_status: 'PENDING' | 'APPROVED' | 'REJECTED';
  engineer_remarks?: string;
  approved_at?: string;
  in_code?: string;
  out_code?: string;
  security_status: 'WAITING' | 'ALLOWED_INSIDE' | 'EXITED' | 'DENIED';
  security_officer?: string;
  entry_time?: string;
  exit_time?: string;
  created_at?: string;
}

export interface DashboardData {
  kpis: {
    currently_inside: number;
    pending_approvals: number;
    today_requests: number;
    total_exited: number;
    total_rejected: number;
  };
  purpose_stats: { name: string; count: number }[];
  dept_stats: { name: string; count: number }[];
  logs: AccessLog[];
}

export interface StaffMember {
  id?: number;
  staff_id: string;
  name: string;
  role: 'supervisor' | 'security';
  designation: string;
  email?: string;
  phone?: string;
  pin: string;
  active: boolean;
  created_at?: string;
}

