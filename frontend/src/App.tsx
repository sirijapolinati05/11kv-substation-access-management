import React, { useState, useEffect, useRef } from 'react';
import vedantaLogo from './vedanta_logo.png';
import { Html5Qrcode } from 'html5-qrcode';
import { 
  Zap,
  ShieldAlert, 
  ShieldCheck, 
  QrCode, 
  UserCheck, 
  DoorOpen, 
  Activity, 
  Contact, 
  FileSpreadsheet, 
  RefreshCw, 
  Camera, 
  Search, 
  Send, 
  CheckCircle2, 
  XCircle, 
  Clock, 
  Building, 
  User, 
  AlertTriangle,
  ChevronDown,
  Check,
  ExternalLink,
  Lock,
  LogOut,
  Shield,
  KeyRound,
  UserPlus,
  Trash2,
  Key,
  Users,
  ShieldAlert as AdminShield,
  Menu,
  ChevronLeft,
  ChevronRight,
  LayoutDashboard,
  Layers,
  X,
  Copy,
  ArrowRightLeft,
  Calendar as CalendarIcon,
  ChevronFirst,
  ChevronLast
} from 'lucide-react';
import QRCodeLib from 'qrcode';
import { Employee, Engineer, AccessLog, DashboardData, StaffMember } from './types';

// API Base URL: checks VITE_API_URL or defaults to your Render backend in production
const API_BASE_URL = (
  (import.meta as any).env?.VITE_API_URL || 
  (typeof window !== 'undefined' && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1' 
    ? 'https://one1kv-substation-access-management.onrender.com' 
    : '')
).replace(/\/$/, '');

const apiFetch = (path: string, options?: RequestInit) => {
  const url = path.startsWith('/api') ? `${API_BASE_URL}${path}` : path;
  return fetch(url, options);
};

// Formats UTC/server timestamp into localized "hh:mm am/pm, DD Mon YYYY, Day"
const formatRequestedAt = (dateStr?: string) => {
  if (!dateStr) return '--';
  // Ensure UTC parsing so local device timezone offset is automatically applied
  const cleanStr = dateStr.trim();
  const utcDateStr = cleanStr.endsWith('Z') || cleanStr.includes('+') ? cleanStr : `${cleanStr}Z`;
  const d = new Date(utcDateStr);
  if (isNaN(d.getTime())) {
    // Fallback attempt without appending Z if original string wasn't UTC ISO
    const fallbackD = new Date(cleanStr);
    if (isNaN(fallbackD.getTime())) return dateStr;
    const time = fallbackD.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true }).toLowerCase();
    const date = fallbackD.toLocaleDateString([], { day: '2-digit', month: 'short', year: 'numeric' });
    const day = fallbackD.toLocaleDateString([], { weekday: 'long' });
    return `${time}, ${date}, ${day}`;
  }
  const time = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true }).toLowerCase();
  const date = d.toLocaleDateString([], { day: '2-digit', month: 'short', year: 'numeric' });
  const day = d.toLocaleDateString([], { weekday: 'long' });
  return `${time}, ${date}, ${day}`;
};

export default function App() {
  // Check if accessed directly via mobile scan form mode: ?mode=form
  const isMobileFormMode = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('mode') === 'form';

  // Authentication & Role-Based Access State
  // Roles: null (Guest/Login screen), 'admin', 'supervisor'
  // Sidebar Navigation State (collapsible sidebar instead of top badges)
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  // Authentication & Role-Based Access State
  // 2 Distinct Roles: 'admin', 'supervisor'
  const [currentUserRole, setCurrentUserRole] = useState<'admin' | 'supervisor' | null>(() => {
    const saved = localStorage.getItem('substation_user_role');
    return (saved === 'admin' || saved === 'supervisor') ? saved : null;
  });
  const [loginRoleInput, setLoginRoleInput] = useState<'admin' | 'supervisor'>('admin');
  const [loginUsernameInput, setLoginUsernameInput] = useState('');
  const [loginPasswordInput, setLoginPasswordInput] = useState('');
  const [showStaffLoginModal, setShowStaffLoginModal] = useState(false);
  const [loginError, setLoginError] = useState('');

  const [activeTab, setActiveTab] = useState<'engineer' | 'dashboard' | 'badges' | 'authorized_engineers' | 'admin'>(() => {
    const savedRole = localStorage.getItem('substation_user_role');
    const savedTab = localStorage.getItem('substation_active_tab') as any;
    if (savedTab && ['engineer', 'dashboard', 'badges', 'authorized_engineers', 'admin'].includes(savedTab)) {
      return savedTab;
    }
    return savedRole === 'supervisor' ? 'engineer' : 'admin';
  });
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'danger' | 'warning' | 'info' } | null>(null);

  // Scan & Request state
  const [employees, setEmployees] = useState<Employee[]>([]);
  // Save activeTab to localStorage so page refresh preserves or defaults appropriately
  useEffect(() => {
    localStorage.setItem('substation_active_tab', activeTab);
  }, [activeTab]);
  const [engineers, setEngineers] = useState<Engineer[]>([]);
  const [scanInput, setScanInput] = useState('');
  const [selectedEmp, setSelectedEmp] = useState<Employee | null>(null);
  
  // Editable employee details for entry
  // Submitted permit pass state (shown on mobile after form submission)
  const [submittedPermit, setSubmittedPermit] = useState<AccessLog | null>(null);
  const employeePassQRRef = useRef<HTMLCanvasElement | null>(null);

  const [empForm, setEmpForm] = useState(() => {
    try {
      const saved = localStorage.getItem('last_substation_employee');
      if (saved) {
        return JSON.parse(saved);
      }
    } catch (e) {}
    return {
      emp_id: '',
      name: '',
      email: '',
      department: 'Substation Maintenance'
    };
  });

  const [empStatusInfo, setEmpStatusInfo] = useState<{
    active_inside: AccessLog | null;
    pending_request: AccessLog | null;
    approved_waiting: AccessLog | null;
  } | null>(null);
  const [selectedPurpose, setSelectedPurpose] = useState('Electrical inspection');
  const [selectedEngineerId, setSelectedEngineerId] = useState('ENG501');
  const [taskNotes, setTaskNotes] = useState('');
  const [isSubmittingAccessRequest, setIsSubmittingAccessRequest] = useState(false);

  // Custom Dropdown Open States
  const [isPurposeDropdownOpen, setIsPurposeDropdownOpen] = useState(false);
  const [isDeptDropdownOpen, setIsDeptDropdownOpen] = useState(false);
  const [isEngineerDropdownOpen, setIsEngineerDropdownOpen] = useState(false);
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement | null>(null);

  const deptDropdownRef = useRef<HTMLDivElement | null>(null);
  const purposeDropdownRef = useRef<HTMLDivElement | null>(null);
  const engineerDropdownRef = useRef<HTMLDivElement | null>(null);

  // Close any open dropdown when clicking/touching anywhere outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node;
      if (deptDropdownRef.current && !deptDropdownRef.current.contains(target)) {
        setIsDeptDropdownOpen(false);
      }
      if (purposeDropdownRef.current && !purposeDropdownRef.current.contains(target)) {
        setIsPurposeDropdownOpen(false);
      }
      if (engineerDropdownRef.current && !engineerDropdownRef.current.contains(target)) {
        setIsEngineerDropdownOpen(false);
      }
      if (profileMenuRef.current && !profileMenuRef.current.contains(target)) {
        setIsProfileMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
    };
  }, []);

  const purposeOptions = [
    { value: 'Electrical inspection', label: 'Electrical inspection' },
    { value: 'Preventive maintenance', label: 'Preventive maintenance' },
    { value: 'Breakdown maintenance', label: 'Breakdown maintenance' },
    { value: 'Panel checking', label: 'Panel checking' },
    { value: 'Testing work', label: 'Testing work' },
  ];

  const departmentOptions = [
    'Substation Maintenance',
    'Testing & Commissioning',
    'Preventive Maintenance',
    'Heavy Equipment Ops',
    'Instrumentation & Control',
    'Housekeeping'
  ];

  // Engineer desk state
  const [pendingRequests, setPendingRequests] = useState<AccessLog[]>([]);
  const [engineerRemarks, setEngineerRemarks] = useState<{ [key: number]: string }>({});

  // Security Gate state
  const [gateScanInput, setGateScanInput] = useState('');
  const [gateRecords, setGateRecords] = useState<AccessLog[]>([]);

  // Supervisor Dashboard state
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [logFilter, setLogFilter] = useState('');
  const [logDateFilter, setLogDateFilter] = useState('');
  const [logCurrentPage, setLogCurrentPage] = useState(1);
  const [showCalendarPicker, setShowCalendarPicker] = useState(false);
  const [calendarViewDate, setCalendarViewDate] = useState(() => new Date());
  const calendarRef = useRef<HTMLDivElement>(null);

  // Close calendar popover on click outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (calendarRef.current && !calendarRef.current.contains(e.target as Node)) {
        setShowCalendarPicker(false);
      }
    };
    if (showCalendarPicker) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showCalendarPicker]);

  // Admin Panel & Staff Management State
  const [staffList, setStaffList] = useState<StaffMember[]>([]);
  const [adminSubTab, setAdminSubTab] = useState<'staff' | 'employees'>('staff');
  const [adminStaffRoleFilter, setAdminStaffRoleFilter] = useState<'all' | 'supervisor'>('all');
  const [adminSearchQuery, setAdminSearchQuery] = useState('');
  const [showAddStaffModal, setShowAddStaffModal] = useState(false);
  const [selectedStaffDetail, setSelectedStaffDetail] = useState<StaffMember | null>(null);
  const [selectedEmployeeDetail, setSelectedEmployeeDetail] = useState<Employee | null>(null);
  const [newStaffForm, setNewStaffForm] = useState({
    staff_id: '',
    name: '',
    role: 'supervisor' as 'supervisor',
    designation: '',
    email: '',
    phone: '',
    pin: '5678',
    active: true
  });
  const [currentUserProfile, setCurrentUserProfile] = useState<{
    name: string;
    staff_id: string;
    role: string;
    designation: string;
  } | null>(() => {
    const saved = localStorage.getItem('substation_user_profile');
    return saved ? JSON.parse(saved) : null;
  });

  // ID Badges state & Add modal
  const [showAddModal, setShowAddModal] = useState(false);

  // New Engineer Modal State
  const [showAddEngineerModal, setShowAddEngineerModal] = useState(false);
  const [newEngineerForm, setNewEngineerForm] = useState({
    engineer_id: '',
    name: '',
    designation: '',
    email: '',
    phone: ''
  });
  const [newEmpForm, setNewEmpForm] = useState({
    emp_id: '',
    name: '',
    email: '',
    department: 'Substation Maintenance',
    role: '',
    phone: '',
    authorized_11kv: true
  });

  // Role-Based Login Handler (Supports 2 distinct roles: Admin, Supervisor with Username/Email & Password)
  const handleRoleLogin = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setLoginError('');

    const username = loginUsernameInput.trim();
    const pwd = loginPasswordInput.trim();

    if (!username || !pwd) {
      setLoginError('Please enter both your Username/Email/Staff ID and Password.');
      return;
    }

    // Auto-detect role from credentials:
    // If username is admin, admin email, adm-*, or password is admin password -> 'admin', else default to 'supervisor'
    const lowerUser = username.toLowerCase();
    const isAdminUser = ['admin', 'admin@substation.gov', 'admin@substation.gov.in', 'adm-001', 'administrator'].includes(lowerUser) || lowerUser.startsWith('adm');
    const isAdminPwd = ['admin123', 'admin', 'password', '9999'].includes(pwd);
    const detectedRole = (isAdminUser || isAdminPwd) ? 'admin' : 'supervisor';

    try {
      const res = await apiFetch('/api/auth/staff-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          role: detectedRole,
          username_or_email: username,
          password: pwd
        })
      });

      if (res.ok) {
        const data = await res.json();
        const role = data.role as 'admin' | 'supervisor';
        setCurrentUserRole(role);
        localStorage.setItem('substation_user_role', role);
        if (data.staff) {
          const profile = {
            name: data.staff.name,
            staff_id: data.staff.staff_id,
            role: data.staff.role,
            designation: data.staff.designation
          };
          setCurrentUserProfile(profile);
          localStorage.setItem('substation_user_profile', JSON.stringify(profile));
        } else {
          const defaultProf = role === 'admin'
            ? { name: 'System Administrator', staff_id: 'ADM-001', role: 'admin', designation: 'Substation Administrator' }
            : { name: 'Substation Supervisor', staff_id: 'SUP-001', role: 'supervisor', designation: 'Electrical Supervisor' };
          setCurrentUserProfile(defaultProf);
          localStorage.setItem('substation_user_profile', JSON.stringify(defaultProf));
        }

        if (role === 'admin') {
          setActiveTab('admin');
          showNotification('Signed in as Administrator (Staff & Personnel Management)', 'success');
          loadStaff();
        } else {
          setActiveTab('engineer');
          showNotification('Signed in as Supervisor (Permit Approvals & Monitoring)', 'success');
          loadEngineerRequests();
          loadDashboard();
          loadEngineers();
        }
        setShowStaffLoginModal(false);
        setLoginUsernameInput('');
        setLoginPasswordInput('');
        return;
      } else {
        const err = await res.json();
        setLoginError(err.detail || 'Authentication failed. Please verify credentials.');
        return;
      }
    } catch (err) {
      console.warn("Backend auth call fallback to local check", err);
    }

    // Local fallback in case backend is offline
    if (isAdminUser && isAdminPwd) {
      setCurrentUserRole('admin');
      localStorage.setItem('substation_user_role', 'admin');
      const defaultProf = { name: 'System Administrator', staff_id: 'ADM-001', role: 'admin', designation: 'Substation Chief Admin' };
      setCurrentUserProfile(defaultProf);
      localStorage.setItem('substation_user_profile', JSON.stringify(defaultProf));
      setActiveTab('admin');
      loadStaff();
      setShowStaffLoginModal(false);
      showNotification('Signed in as Administrator (Staff Management)', 'success');
      return;
    }

    const isSupervisorPwd = ['5678', 'supervisor123', 'password'].includes(pwd);
    if (isSupervisorPwd) {
      setCurrentUserRole('supervisor');
      localStorage.setItem('substation_user_role', 'supervisor');
      const defaultProf = { name: 'Substation Supervisor', staff_id: username.toUpperCase() || 'SUP-001', role: 'supervisor', designation: 'Electrical Supervisor' };
      setCurrentUserProfile(defaultProf);
      localStorage.setItem('substation_user_profile', JSON.stringify(defaultProf));
      setActiveTab('engineer');
      loadEngineerRequests();
      loadDashboard();
      setShowStaffLoginModal(false);
      showNotification('Signed in as Supervisor', 'success');
      return;
    }

    setLoginError('Invalid Username/ID or Password. Please check your credentials.');
  };

  const handleRoleLogout = () => {
    setCurrentUserRole(null);
    setCurrentUserProfile(null);
    localStorage.removeItem('substation_user_role');
    localStorage.removeItem('substation_user_profile');
    setLoginUsernameInput('');
    setLoginPasswordInput('');
    setLoginError('');
    setShowStaffLoginModal(false);
    setActiveTab('admin');
    showNotification('Logged out successfully.', 'success');
  };

  // Door Scanner Terminal State (IN-Code Entry & OUT-Code Exit)
  const [showDoorScannerModal, setShowDoorScannerModal] = useState(false);
  const [doorScannerMode, setDoorScannerMode] = useState<'IN' | 'OUT'>('IN');
  const [doorScannerCodeInput, setDoorScannerCodeInput] = useState('');
  const [doorScanResult, setDoorScanResult] = useState<{ success: boolean; message: string; timestamp?: string; duration?: string } | null>(null);

  // Live Camera Scanner State
  const [showCameraModal, setShowCameraModal] = useState(false);
  const [cameraTargetMode, setCameraTargetMode] = useState<'request' | 'gate'>('request');
  const qrScannerRef = useRef<Html5Qrcode | null>(null);

  // Station Entry QR Code Display on Main Screen (Employee scans with their phone)
  const mainStationQRRef = useRef<HTMLCanvasElement | null>(null);
  // Station Entry QR Code Display on Login & Main Screen (Employee scans with phone)
  const loginStationQRRef = useRef<HTMLCanvasElement | null>(null);

  // Generate Employee Unique Access Permit QR Code on Mobile
  useEffect(() => {
    if (submittedPermit && employeePassQRRef.current) {
      // Unique token format: PERMIT_{logId}_{empId}
      const permitToken = `PERMIT_${submittedPermit.id}_${submittedPermit.emp_id}`;
      QRCodeLib.toCanvas(employeePassQRRef.current, permitToken, {
        width: 220,
        margin: 1.5,
        color: { dark: '#0284c7', light: '#ffffff' }
      }, (err) => {
        if (err) console.error("Employee Pass QR render error:", err);
      });
    }
  }, [submittedPermit]);

  // Polling to update permit status (PENDING -> APPROVED / REJECTED / ALLOWED_INSIDE / EXITED)
  useEffect(() => {
    if (!submittedPermit) return;
    const interval = setInterval(async () => {
      try {
        const res = await apiFetch(`/api/permit/${submittedPermit.id}`);
        if (res.ok) {
          const updated = await res.json();
          if (
            updated &&
            (updated.engineer_status !== submittedPermit.engineer_status ||
             updated.security_status !== submittedPermit.security_status ||
             updated.in_code !== submittedPermit.in_code ||
             updated.out_code !== submittedPermit.out_code)
          ) {
            setSubmittedPermit(updated);
          }
        }
      } catch (err) {
        // ignore polling errors
      }
    }, 2000);
    return () => clearInterval(interval);
  }, [submittedPermit]);

  // Live timer for currently inside duration
  const [insideSeconds, setInsideSeconds] = useState(0);
  useEffect(() => {
    if (!submittedPermit || submittedPermit.security_status !== 'ALLOWED_INSIDE' || !submittedPermit.entry_time) {
      return;
    }
    const updateTimer = () => {
      const entryMs = new Date(submittedPermit.entry_time!).getTime();
      const nowMs = Date.now();
      const diffSec = Math.max(0, Math.floor((nowMs - entryMs) / 1000));
      setInsideSeconds(diffSec);
    };
    updateTimer();
    const interval = setInterval(updateTimer, 1000);
    return () => clearInterval(interval);
  }, [submittedPermit?.security_status, submittedPermit?.entry_time]);

  const formatTimer = (totalSec: number) => {
    const hours = Math.floor(totalSec / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    if (hours > 0) {
      return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    }
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  // Generate Station QR Code on Login Page & Main Screen
  useEffect(() => {
    // When deployed on Vercel or any live domain, use the current origin with https://
    // This ensures any mobile phone scanning the QR code opens the access form directly!
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const mobileEntryUrl = `${origin}/?mode=form`;

    // Render for login page QR (compact size to prevent vertical scroll)
    if (!currentUserRole && loginStationQRRef.current) {
      QRCodeLib.toCanvas(loginStationQRRef.current, mobileEntryUrl, {
        width: 190,
        margin: 1,
        color: { dark: '#0284c7', light: '#ffffff' }
      }, (err) => {
        if (err) console.error("Login Station QR render error:", err);
      });
    }
  }, [currentUserRole]);

  const startCameraScanner = (mode: 'request' | 'gate' = 'request') => {
    setCameraTargetMode(mode);
    setShowCameraModal(true);
  };

  const stopCameraScanner = () => {
    if (qrScannerRef.current) {
      qrScannerRef.current.stop().then(() => {
        qrScannerRef.current?.clear();
        qrScannerRef.current = null;
        setShowCameraModal(false);
      }).catch((e) => {
        console.error("Error stopping scanner", e);
        setShowCameraModal(false);
      });
    } else {
      setShowCameraModal(false);
    }
  };

  useEffect(() => {
    if (showCameraModal) {
      const timer = setTimeout(() => {
        const scannerElement = document.getElementById('camera-qr-reader');
        if (scannerElement) {
          const scanner = new Html5Qrcode('camera-qr-reader');
          qrScannerRef.current = scanner;
          scanner.start(
            { facingMode: 'environment' },
            {
              fps: 10,
              qrbox: { width: 250, height: 250 }
            },
            (decodedText) => {
              showNotification(`QR Detected: ${decodedText}`, 'success');
              if (cameraTargetMode === 'request') {
                setScanInput(decodedText);
                lookupEmployee(decodedText);
              } else {
                setGateScanInput(decodedText);
              }
              stopCameraScanner();
            },
            () => {
              // Ignore background scanning frames
            }
          ).catch((err) => {
            console.error("Camera access failed", err);
            showNotification(`Camera access denied or unavailable: ${err}`, 'danger');
            setShowCameraModal(false);
          });
        }
      }, 300);

      return () => clearTimeout(timer);
    }
  }, [showCameraModal, cameraTargetMode]);

  const showNotification = (message: string, type: 'success' | 'danger' | 'warning' | 'info' = 'info') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  // Initial data loading
  useEffect(() => {
    loadEmployees();
    loadEngineers();
    loadEngineerRequests();
    loadGateRecords();
    loadDashboard();
  }, []);

  const loadStaff = async () => {
    try {
      const res = await apiFetch('/api/admin/staff');
      if (res.ok) {
        const data = await res.json();
        setStaffList(data);
      }
    } catch (e) {
      console.error("Failed to load staff list", e);
    }
  };

  const handleSaveStaff = async () => {
    if (!newStaffForm.staff_id || !newStaffForm.name || !newStaffForm.designation) {
      showNotification('Please fill in Staff ID, Full Name, and Designation', 'warning');
      return;
    }
    try {
      const res = await apiFetch('/api/admin/staff', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newStaffForm)
      });
      if (res.ok) {
        const saved = await res.json();
        showNotification(`Staff member ${saved.name} (${saved.role.toUpperCase()}) saved successfully!`, 'success');
        setShowAddStaffModal(false);
        setNewStaffForm({
          staff_id: '',
          name: '',
          role: 'supervisor',
          designation: '',
          email: '',
          phone: '',
          pin: '5678',
          active: true
        });
        loadStaff();
      } else {
        const err = await res.json();
        showNotification(err.detail || 'Could not save staff member', 'danger');
      }
    } catch (e) {
      showNotification('Error saving staff member', 'danger');
    }
  };

  const handleDeleteStaff = async (staffId: string, name: string) => {
    if (!window.confirm(`Are you sure you want to remove staff member ${name} (${staffId})?`)) return;
    try {
      const res = await apiFetch(`/api/admin/staff/${encodeURIComponent(staffId)}`, {
        method: 'DELETE'
      });
      if (res.ok) {
        showNotification(`Staff member ${name} removed successfully!`, 'success');
        loadStaff();
      } else {
        const err = await res.json();
        showNotification(err.detail || 'Failed to remove staff member', 'danger');
      }
    } catch (e) {
      showNotification('Error deleting staff member', 'danger');
    }
  };

  const handleDeleteEmployee = async (empId: string, name: string) => {
    if (!window.confirm(`Are you sure you want to delete employee record ${name} (${empId})?`)) return;
    try {
      const res = await apiFetch(`/api/admin/employees/${encodeURIComponent(empId)}`, {
        method: 'DELETE'
      });
      if (res.ok) {
        showNotification(`Employee ${name} deleted successfully!`, 'success');
        loadEmployees();
      } else {
        const err = await res.json();
        showNotification(err.detail || 'Failed to delete employee', 'danger');
      }
    } catch (e) {
      showNotification('Error deleting employee', 'danger');
    }
  };

  const loadEmployees = async () => {
    try {
      const res = await apiFetch('/api/employees');
      if (res.ok) {
        const data = await res.json();
        setEmployees(data);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const loadEngineers = async () => {
    try {
      const res = await apiFetch('/api/engineers');
      if (res.ok) {
        const data = await res.json();
        setEngineers(data);
        if (data.length > 0) setSelectedEngineerId(data[0].engineer_id);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const loadEngineerRequests = async () => {
    try {
      const res = await apiFetch('/api/engineer/pending');
      if (res.ok) {
        const data = await res.json();
        setPendingRequests(data);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const loadGateRecords = async () => {
    try {
      const res = await apiFetch('/api/security/records');
      if (res.ok) {
        const data = await res.json();
        setGateRecords(data);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const loadDashboard = async () => {
    try {
      const res = await apiFetch('/api/supervisor/dashboard');
      if (res.ok) {
        const data = await res.json();
        setDashboard(data);
      }
    } catch (e) {
      console.error(e);
    }
  };

  // Lookup employee by ID or QR code
  const lookupEmployee = async (queryVal?: string, silentNew: boolean = false) => {
    const q = queryVal || scanInput.trim() || empForm.emp_id.trim();
    if (!q) {
      if (!silentNew) showNotification('Please enter Employee ID or scan QR code', 'warning');
      return;
    }
    try {
      const res = await apiFetch(`/api/employee/scan?query=${encodeURIComponent(q)}`);
      if (!res.ok) {
        // If not found, do not block the user! Allow them to enter details as a new employee.
        setSelectedEmp(null);
        setEmpStatusInfo(null);
        if (!silentNew) {
          showNotification('New Employee ID detected. Please fill in your name and details to register!', 'info');
        }
        return;
      }
      const data = await res.json();
      setSelectedEmp(data.employee);
      setEmpForm({
        emp_id: data.employee.emp_id,
        name: data.employee.name,
        email: data.employee.email || '',
        department: data.employee.department
      });
      try {
        localStorage.setItem('last_substation_employee', JSON.stringify({
          emp_id: data.employee.emp_id,
          name: data.employee.name,
          email: data.employee.email || '',
          department: data.employee.department
        }));
      } catch (e) {}
      setEmpStatusInfo({
        active_inside: data.active_inside,
        pending_request: data.pending_request,
        approved_waiting: data.approved_waiting
      });
      setScanInput(data.employee.emp_id);
      showNotification(`Loaded profile: ${data.employee.name}`, 'info');
    } catch (e) {
      showNotification('Server communication failure', 'danger');
    }
  };

  // Submit Access Request
  const handleAccessRequestSubmit = async () => {
    if (isSubmittingAccessRequest) return;

    const targetEmpId = empForm.emp_id.trim() || selectedEmp?.emp_id;
    if (!targetEmpId) {
      showNotification('Please enter Employee ID or scan QR code first', 'warning');
      return;
    }
    if (!empForm.name.trim()) {
      showNotification('Please enter Employee Name', 'warning');
      return;
    }

    setIsSubmittingAccessRequest(true);
    try {
      const res = await apiFetch('/api/access/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          emp_id: targetEmpId,
          name: empForm.name.trim(),
          email: empForm.email.trim(),
          department: empForm.department,
          purpose: selectedPurpose,
          engineer_id: selectedEngineerId,
          notes: taskNotes
        })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        if (data.already_submitted) {
          showNotification(data.message || 'Request already submitted! Please wait for supervisor approval.', 'warning');
        } else {
          showNotification(data.message, 'success');
        }
        if (data.permit) {
          setSubmittedPermit(data.permit);
        } else {
          setSubmittedPermit({
            id: data.log_id || Date.now(),
            emp_id: targetEmpId,
            emp_name: empForm.name.trim(),
            department: empForm.department,
            purpose: selectedPurpose,
            notes: taskNotes,
            engineer_id: selectedEngineerId,
            engineer_name: engineers.find(e => e.engineer_id === selectedEngineerId)?.name || 'Authorized Engineer',
            engineer_status: 'PENDING',
            security_status: 'WAITING',
            created_at: new Date().toISOString()
          });
        }
        // Save user profile for automatic auto-fill next time
        try {
          localStorage.setItem('last_substation_employee', JSON.stringify({
            emp_id: targetEmpId,
            name: empForm.name.trim(),
            email: empForm.email.trim(),
            department: empForm.department
          }));
        } catch (e) {}

        lookupEmployee(targetEmpId, true);
        loadEmployees();
        loadEngineerRequests();
      } else {
        showNotification(data.detail || data.message || 'Request failed', 'danger');
      }
    } catch (e) {
      showNotification('Failed to submit approval request', 'danger');
    } finally {
      setIsSubmittingAccessRequest(false);
    }
  };

  // Engineer action
  const handleEngineerAction = async (logId: number, action: 'APPROVED' | 'REJECTED') => {
    const remarks = engineerRemarks[logId] || (action === 'APPROVED' ? 'Approved. Strict PPE adherence.' : 'Denied high-voltage access');
    try {
      const res = await apiFetch('/api/engineer/action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          log_id: logId,
          action: action,
          remarks: remarks
        })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        showNotification(data.message, action === 'APPROVED' ? 'success' : 'danger');
        loadEngineerRequests();
        loadGateRecords();
        loadDashboard();
      } else {
        showNotification(data.detail || 'Action failed', 'danger');
      }
    } catch (e) {
      showNotification('Action failed', 'danger');
    }
  };

  // Security Entry Scan
  const handleGateEntryScan = async (empIdTarget?: string) => {
    const empId = empIdTarget || gateScanInput.trim();
    if (!empId) {
      showNotification('Scan or enter employee ID badge', 'warning');
      return;
    }
    try {
      const res = await apiFetch('/api/security/entry-scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ emp_id: empId })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        showNotification(data.message, 'success');
        setGateScanInput('');
        loadGateRecords();
        loadDashboard();
      } else {
        showNotification(data.detail || data.message || 'Gate verification denied', 'danger');
      }
    } catch (e) {
      showNotification('Gate entry failed', 'danger');
    }
  };

  // Security Exit Scan
  const handleGateExitScan = async (empIdTarget?: string) => {
    const empId = empIdTarget || gateScanInput.trim();
    if (!empId) {
      showNotification('Scan or enter employee ID badge', 'warning');
      return;
    }
    try {
      const res = await apiFetch('/api/security/exit-scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ emp_id: empId })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        showNotification(data.message, 'warning');
        setGateScanInput('');
        loadGateRecords();
        loadDashboard();
      } else {
        showNotification(data.detail || data.message || 'Exit record failed', 'danger');
      }
    } catch (e) {
      showNotification('Exit recording failed', 'danger');
    }
  };

  // Save new employee
  const handleSaveEmployee = async () => {
    if (!newEmpForm.emp_id || !newEmpForm.name || !newEmpForm.role) {
      showNotification('Please fill in required fields', 'warning');
      return;
    }
    try {
      const res = await apiFetch('/api/employees', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newEmpForm)
      });
      const data = await res.json();
      if (res.ok) {
        showNotification(`Employee ${data.name} registered successfully!`, 'success');
        setShowAddModal(false);
        loadEmployees();
      } else {
        showNotification(data.detail || 'Could not save employee', 'danger');
      }
    } catch (e) {
      showNotification('Error creating employee', 'danger');
    }
  };

  // Export CSV (Date-wise logs or template if empty)
  const exportCSV = () => {
    const headers = ['Permit ID', 'Date', 'Emp ID', 'Emp Name', 'Dept', 'Purpose', 'Notes', 'Engineer', 'Engineer Status', 'IN-Code', 'Login / Entry Time', 'OUT-Code', 'Logout / Exit Time', 'Gate Status'];
    const logs = dashboard?.logs || [];
    
    // If no logs, download the CSV template with header
    const rows = logs.length > 0 ? logs.map(l => {
      const dateStr = l.entry_time ? new Date(l.entry_time).toLocaleDateString() : l.created_at ? new Date(l.created_at).toLocaleDateString() : 'N/A';
      return [
        l.id,
        `"${dateStr}"`,
        `"${l.emp_id}"`,
        `"${l.emp_name}"`,
        `"${l.department}"`,
        `"${l.purpose}"`,
        `"${(l.notes||'').replace(/"/g, '""')}"`,
        `"${l.engineer_name||''}"`,
        l.engineer_status,
        `"${l.in_code||''}"`,
        `"${l.entry_time ? new Date(l.entry_time).toLocaleString() : ''}"`,
        `"${l.out_code||''}"`,
        `"${l.exit_time ? new Date(l.exit_time).toLocaleString() : ''}"`,
        l.security_status
      ];
    }) : [];

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    const fileName = logs.length > 0
      ? `11kV_Substation_Access_Logs_${new Date().toISOString().slice(0, 10)}.csv`
      : `11kV_Substation_Access_Template.csv`;
    link.setAttribute('download', fileName);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showNotification(logs.length > 0 ? 'Exported access logs successfully' : 'Downloaded access logs CSV template', 'info');
  };

  // Standalone Mobile Form View (When employee scans Station QR code with their mobile phone)
  if (isMobileFormMode) {
    // If the employee already submitted the form, display their Personalized Digital Gate Pass with unique QR code
    if (submittedPermit) {
      const isApproved = submittedPermit.engineer_status === 'APPROVED';
      const isRejected = submittedPermit.engineer_status === 'REJECTED';
      const isPending = submittedPermit.engineer_status === 'PENDING';

      return (
        <div className="min-h-screen bg-gradient-to-br from-sky-100/70 via-white to-sky-100/50 text-slate-800 flex flex-col font-sans p-3 sm:p-6">
          <div className="hazard-stripe h-2 w-full rounded-full mb-4"></div>

          <div className="max-w-md mx-auto w-full bg-white border border-sky-300 rounded-2xl shadow-2xl p-5 sm:p-6 flex flex-col items-center text-center space-y-4">
            
            {/* Header Badge */}
            <div className="w-full flex items-center justify-between border-b border-sky-100 pb-3">
              <span className="badge-3d-danger text-[9px] font-black tracking-widest uppercase px-2 py-0.5 font-mono">
                11 kV DIGITAL ACCESS PERMIT
              </span>
              <span className="text-xs font-mono font-bold text-sky-700 bg-sky-50 px-2.5 py-0.5 rounded border border-sky-200">
                Pass #{submittedPermit.id}
              </span>
            </div>

            {/* Approval Status Badge */}
            <div className="w-full">
              {isApproved && (
                <div className="bg-emerald-50 border border-emerald-300 rounded-xl p-3 text-emerald-800 flex items-center justify-center gap-2">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                  <div className="text-left">
                    <div className="font-black text-xs uppercase tracking-wider">PERMIT APPROVED BY SUPERVISOR</div>
                    <div className="text-[11px] text-emerald-700 font-medium">Use the IN-Code or Door Scanner below to enter the 11 kV Room</div>
                  </div>
                </div>
              )}
              {isPending && (
                <div className="bg-amber-50 border border-amber-300 rounded-xl p-3 text-amber-800 flex items-center justify-center gap-2 animate-pulse">
                  <Clock className="w-5 h-5 text-amber-600 shrink-0" />
                  <div className="text-left">
                    <div className="font-black text-xs uppercase tracking-wider">Awaiting Supervisor Approval</div>
                    <div className="text-[11px] text-amber-700 font-medium">Broadcasted to all Substation Supervisors</div>
                  </div>
                </div>
              )}
              {isRejected && (
                <div className="bg-rose-50 border border-rose-300 rounded-xl p-3 text-rose-800 flex items-center justify-center gap-2">
                  <XCircle className="w-5 h-5 text-rose-600 shrink-0" />
                  <div className="text-left">
                    <div className="font-black text-xs uppercase tracking-wider">PERMIT REJECTED</div>
                    <div className="text-[11px] text-rose-700 font-medium">Access denied by Substation Supervisor</div>
                  </div>
                </div>
              )}
            </div>

            {/* Approved Access Card: Dynamic IN-Code -> OUT-Code & Live Timer */}
            {isApproved && (
              <div className="w-full bg-gradient-to-br from-sky-900 via-slate-900 to-sky-950 text-white rounded-2xl p-4 shadow-xl border border-sky-400 space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-white/10">
                  <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-sky-300 flex items-center gap-1">
                    <Zap className="w-3.5 h-3.5 text-amber-400 animate-pulse" /> 11 kV Room Digital Interlock
                  </span>
                  <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full uppercase border ${
                    submittedPermit.security_status === 'ALLOWED_INSIDE'
                      ? 'bg-amber-500/20 text-amber-300 border-amber-400/40 animate-pulse'
                      : submittedPermit.security_status === 'EXITED'
                      ? 'bg-slate-700 text-slate-300 border-slate-600'
                      : 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40'
                  }`}>
                    {submittedPermit.security_status === 'ALLOWED_INSIDE'
                      ? '● CURRENTLY INSIDE'
                      : submittedPermit.security_status === 'EXITED'
                      ? 'EXIT COMPLETED'
                      : 'AUTHORIZED TO ENTER'}
                  </span>
                </div>

                {/* If Not Entered Yet: Show IN-Code */}
                {submittedPermit.security_status !== 'ALLOWED_INSIDE' && submittedPermit.security_status !== 'EXITED' && (
                  <>
                    <div className="text-center py-2 bg-white/5 rounded-xl border border-white/10">
                      <div className="text-[10px] uppercase tracking-wider text-slate-300 font-medium">Your 11 kV Room IN-Code</div>
                      <div className="text-3xl font-black font-mono tracking-widest text-amber-300 mt-1 select-all">
                        {submittedPermit.in_code || `IN-${submittedPermit.id}89`}
                      </div>
                      <p className="text-[10px] text-sky-200 mt-1">
                        Enter this IN-Code at the door scanner to unlock and enter the 11 kV Room.
                      </p>
                    </div>

                    {/* Entry Action Button to Simulate Door Scan */}
                    <div className="space-y-1.5">
                      <button
                        onClick={async () => {
                          const codeToSubmit = submittedPermit.in_code || `IN-${submittedPermit.id}89`;
                          try {
                            const res = await apiFetch('/api/room/in-code-entry', {
                              method: 'POST',
                              headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify({ in_code: codeToSubmit })
                            });
                            const data = await res.json();
                            if (res.ok) {
                              showNotification(data.message || '11 kV Room Unlocked! Entry Timestamp recorded.', 'success');
                              loadDashboard();
                              const pRes = await apiFetch(`/api/permit/${submittedPermit.id}`);
                              if (pRes.ok) {
                                const updated = await pRes.json();
                                setSubmittedPermit(updated);
                              }
                            } else {
                              showNotification(data.detail || 'Entry verification failed', 'danger');
                            }
                          } catch (err) {
                            showNotification('Network error recording entry', 'danger');
                          }
                        }}
                        className="w-full py-2.5 rounded-xl font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition shadow-md btn-3d-primary text-white hover:opacity-95"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Punch IN-Code at Room Door Scanner</span>
                      </button>
                    </div>
                  </>
                )}

                {/* Once Entered (ALLOWED_INSIDE): Code changes to OUT-Code & Live Timer displays! */}
                {submittedPermit.security_status === 'ALLOWED_INSIDE' && (
                  <div className="space-y-3">
                    {/* Live Duration Timer */}
                    <div className="p-3 bg-amber-500/10 border border-amber-400/40 rounded-xl text-center space-y-1">
                      <div className="flex items-center justify-center gap-1.5 text-amber-300 text-[11px] font-bold uppercase tracking-wider">
                        <Clock className="w-4 h-4 animate-spin text-amber-400" />
                        <span>Time Spent Inside 11 kV Room</span>
                      </div>
                      <div className="text-3xl font-mono font-black text-amber-400 tracking-wider">
                        {formatTimer(insideSeconds)}
                      </div>
                      <div className="text-[10px] text-slate-300">
                        Entry logged at: {submittedPermit.entry_time ? new Date(submittedPermit.entry_time).toLocaleTimeString() : 'Active'}
                      </div>
                    </div>

                    {/* Dynamic OUT-Code */}
                    <div className="text-center py-2.5 bg-rose-500/10 rounded-xl border border-rose-400/40">
                      <div className="text-[10px] uppercase tracking-wider text-rose-300 font-bold">
                        Your 11 kV Room OUT-Code (Logout Code)
                      </div>
                      <div className="text-3xl font-black font-mono tracking-widest text-white mt-1 select-all">
                        {submittedPermit.out_code || `OUT-${submittedPermit.id}73`}
                      </div>
                      <p className="text-[10px] text-slate-300 mt-1">
                        Punch this OUT-Code at the door exit terminal to exit room &amp; stop session.
                      </p>
                    </div>

                    {/* Exit/Logout Action Button to Simulate Door Exit Scan */}
                    <button
                      onClick={async () => {
                        const codeToSubmit = submittedPermit.out_code || `OUT-${submittedPermit.id}73`;
                        try {
                          const res = await apiFetch('/api/room/out-code-exit', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ out_code: codeToSubmit })
                          });
                          const data = await res.json();
                          if (res.ok) {
                            showNotification(data.message || 'Exit recorded successfully!', 'success');
                            loadDashboard();
                            const pRes = await apiFetch(`/api/permit/${submittedPermit.id}`);
                            if (pRes.ok) {
                              const updated = await pRes.json();
                              setSubmittedPermit(updated);
                            }
                          } else {
                            showNotification(data.detail || 'Exit verification failed', 'danger');
                          }
                        } catch (err) {
                          showNotification('Network error recording exit', 'danger');
                        }
                      }}
                      className="w-full py-2.5 rounded-xl font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition shadow-md bg-rose-600 hover:bg-rose-700 text-white"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>Punch OUT-Code &amp; Logout of Room</span>
                    </button>
                  </div>
                )}

                {/* Once Exited */}
                {submittedPermit.security_status === 'EXITED' && (
                  <div className="p-3 bg-emerald-500/15 border border-emerald-400/40 rounded-xl text-center space-y-1">
                    <div className="text-emerald-300 font-bold text-xs flex items-center justify-center gap-1">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" /> Session Complete (Logged Out)
                    </div>
                    <div className="text-[11px] text-slate-200">
                      Entered: {submittedPermit.entry_time ? new Date(submittedPermit.entry_time).toLocaleTimeString() : '-'} | Exited: {submittedPermit.exit_time ? new Date(submittedPermit.exit_time).toLocaleTimeString() : '-'}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Unique Employee QR Code Canvas (Masked until Approved) */}
            <div className="my-2 p-4 bg-gradient-to-b from-sky-50 to-white rounded-2xl border-2 border-dashed border-sky-300 shadow-inner flex flex-col items-center relative w-full">
              <div className="p-2 bg-white rounded-xl shadow-md border border-slate-200 relative overflow-hidden">
                {/* The canvas QR - blurred and dimmed when not approved */}
                <canvas ref={employeePassQRRef} className={`w-48 h-48 rounded-lg block transition duration-300 ${!isApproved ? 'blur-md opacity-20 select-none pointer-events-none' : ''}`} />

                {/* Mask Overlay when Pending or Rejected */}
                {!isApproved && (
                  <div className="absolute inset-0 bg-slate-900/65 backdrop-blur-sm rounded-xl flex flex-col items-center justify-center p-3 text-center text-white select-none">
                    <div className="p-2.5 rounded-full bg-slate-800/90 border border-amber-400/40 mb-2 shadow-lg">
                      <Lock className="w-6 h-6 text-amber-400 animate-pulse" />
                    </div>
                    <span className="font-black text-xs tracking-wider uppercase text-amber-300">
                      QR CODE MASKED
                    </span>
                    <span className="text-[10px] text-slate-200 mt-1.5 max-w-[155px] leading-tight">
                      {isRejected ? 'Permit was rejected. QR remains locked.' : 'Unlocks automatically once any Substation Supervisor approves your permit'}
                    </span>
                  </div>
                )}
              </div>

              {isApproved ? (
                <div className="mt-2 flex items-center gap-1.5 text-[11px] font-mono text-sky-800 font-bold bg-sky-100 px-3 py-1 rounded-full border border-sky-300">
                  <CheckCircle2 className="w-3.5 h-3.5 text-sky-600" />
                  <span>
                    {submittedPermit.security_status === 'ALLOWED_INSIDE'
                      ? `OUT-CODE (EXIT): ${submittedPermit.out_code || `OUT-${submittedPermit.id}73`}`
                      : submittedPermit.security_status === 'EXITED'
                      ? 'SESSION COMPLETED'
                      : `IN-CODE (ENTRY): ${submittedPermit.in_code || `IN-${submittedPermit.id}89`}`}
                  </span>
                </div>
              ) : (
                <div className="mt-2 flex items-center gap-1.5 text-[10px] font-semibold text-amber-800 bg-amber-100 px-3 py-1 rounded-full border border-amber-200">
                  <Clock className="w-3 h-3 text-amber-600 animate-spin" />
                  <span>Waiting for Supervisor Sign-off</span>
                </div>
              )}
            </div>

            {/* Employee Details Summary Card */}
            <div className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-left text-xs space-y-2">
              <div className="flex justify-between items-center pb-1.5 border-b border-slate-200">
                <span className="text-slate-500">Employee ID:</span>
                <span className="font-mono font-bold text-slate-900">{submittedPermit.emp_id}</span>
              </div>
              <div className="flex justify-between items-center pb-1.5 border-b border-slate-200">
                <span className="text-slate-500">Employee Name:</span>
                <span className="font-bold text-slate-900">{submittedPermit.emp_name}</span>
              </div>
              <div className="flex justify-between items-center pb-1.5 border-b border-slate-200">
                <span className="text-slate-500">Department:</span>
                <span className="font-medium text-slate-800">{submittedPermit.department}</span>
              </div>
              <div className="flex justify-between items-center pb-1.5 border-b border-slate-200">
                <span className="text-slate-500">Purpose of Entry:</span>
                <span className="font-medium text-slate-800">{submittedPermit.purpose}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500">Authorized Supervisor:</span>
                <span className="font-medium text-sky-800">{submittedPermit.engineer_name || 'All Substation Supervisors'}</span>
              </div>
            </div>

            <p className="text-[11px] text-slate-500">
              When approved, use your unique IN-Code at the 11 kV Room physical access scanner.
            </p>

            {/* Actions */}
            <div className="w-full pt-2 flex items-center gap-2">
              <button
                onClick={() => {
                  setSubmittedPermit(null);
                  setEmpForm({ emp_id: '', name: '', email: '', department: 'Substation Maintenance' });
                  setTaskNotes('');
                }}
                className="w-full py-2.5 btn-3d-light text-slate-700 font-bold text-xs flex items-center justify-center gap-1.5"
              >
                Submit New Request
              </button>
            </div>
          </div>
        </div>
      );
    }
    return (
      <div className="min-h-screen bg-gradient-to-br from-sky-100/70 via-white to-sky-100/50 text-slate-800 flex flex-col font-sans p-3 sm:p-6">
        <div className="hazard-stripe h-2 w-full rounded-full mb-4"></div>
        
        {/* Global Toast for mobile */}
        {toast && (
          <div className="fixed top-4 left-4 right-4 z-50">
            <div
              className={`p-3 rounded-xl border shadow-xl flex items-center gap-2 text-xs text-white ${
                toast.type === 'success' ? 'bg-emerald-600' : toast.type === 'danger' ? 'bg-rose-600' : 'bg-sky-900'
              }`}
            >
              <Zap className="w-4 h-4 shrink-0" />
              <span>{toast.message}</span>
            </div>
          </div>
        )}

        <div className="max-w-lg mx-auto w-full bg-white border border-sky-200 rounded-2xl shadow-xl p-5 sm:p-6 space-y-4">
          <div className="border-b border-sky-100 pb-3 flex items-center justify-between">
            <div>
              <div className="badge-3d-danger text-[9px] font-black tracking-widest uppercase px-2 py-0.5 font-mono inline-block mb-1">
                DANGER: 11,000 VOLTS
              </div>
              <h2 className="text-lg font-bold text-slate-900 flex items-center gap-1.5">
                <Zap className="w-5 h-5 text-amber-500" /> 11 kV Substation Access Request
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Mobile Entry Self-Registration Portal
              </p>
            </div>
            <a 
              href="/" 
              className="text-[11px] font-bold text-sky-700 bg-sky-50 px-2.5 py-1.5 rounded-lg border border-sky-200"
            >
              Full Portal
            </a>
          </div>

          {/* Form Fields */}
          <div className="space-y-3.5 text-xs">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Employee ID <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={empForm.emp_id}
                onChange={e => {
                  const val = e.target.value;
                  setEmpForm(prev => ({ ...prev, emp_id: val }));
                  if (val.trim().length >= 3) {
                    lookupEmployee(val, true);
                  }
                }}
                onBlur={() => {
                  if (empForm.emp_id) lookupEmployee(empForm.emp_id);
                }}
                placeholder="e.g. EMP1001"
                className="w-full inset-3d border border-slate-300/80 rounded-md px-3.5 py-2.5 text-sm text-slate-900 font-mono focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Full Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={empForm.name}
                onChange={e => setEmpForm({ ...empForm, name: e.target.value })}
                placeholder="e.g. K. Suresh Reddy"
                className="w-full inset-3d border border-slate-300/80 rounded-md px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Email ID
              </label>
              <input
                type="email"
                value={empForm.email}
                onChange={e => setEmpForm({ ...empForm, email: e.target.value })}
                placeholder="e.g. suresh.reddy@powergrid.in"
                className="w-full inset-3d border border-slate-300/80 rounded-md px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none"
              />
            </div>

            {/* Department Custom Dropdown */}
            <div className="relative" ref={deptDropdownRef}>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Department <span className="text-red-500">*</span>
              </label>
              <button
                type="button"
                onClick={() => setIsDeptDropdownOpen(!isDeptDropdownOpen)}
                className="w-full inset-3d border border-slate-300/80 hover:border-sky-400 rounded-md px-3.5 py-2.5 text-sm text-slate-800 flex items-center justify-between focus:outline-none transition"
              >
                <div className="flex items-center gap-2">
                  <Building className="w-4 h-4 text-sky-600" />
                  <span className="font-medium text-slate-900">{empForm.department}</span>
                </div>
                <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${isDeptDropdownOpen ? 'rotate-180 text-sky-600' : ''}`} />
              </button>

              {isDeptDropdownOpen && (
                <div className="absolute left-0 right-0 top-full mt-1.5 bg-white border border-sky-200 rounded-xl shadow-xl z-30 py-1.5 overflow-hidden">
                  {departmentOptions.map(dept => (
                    <div
                      key={dept}
                      onClick={() => {
                        setEmpForm({ ...empForm, department: dept });
                        setIsDeptDropdownOpen(false);
                      }}
                      className={`px-3.5 py-2.5 text-xs flex items-center justify-between cursor-pointer transition ${
                        empForm.department === dept ? 'bg-sky-50 text-sky-800 font-bold' : 'text-slate-700 hover:bg-sky-50/60'
                      }`}
                    >
                      <span>{dept}</span>
                      {empForm.department === dept && <Check className="w-4 h-4 text-sky-600" />}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Purpose of Entry Custom Dropdown */}
            <div className="relative" ref={purposeDropdownRef}>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Purpose of Entry <span className="text-red-500">*</span>
              </label>
              <button
                type="button"
                onClick={() => setIsPurposeDropdownOpen(!isPurposeDropdownOpen)}
                className="w-full inset-3d border border-slate-300/80 hover:border-sky-400 rounded-md px-3.5 py-2.5 text-left flex items-center justify-between focus:outline-none transition"
              >
                <span className="text-sm font-semibold text-slate-900 truncate">
                  {selectedPurpose}
                </span>
                <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform duration-200 shrink-0 ${isPurposeDropdownOpen ? 'rotate-180 text-sky-600' : ''}`} />
              </button>

              {isPurposeDropdownOpen && (
                <div className="absolute left-0 right-0 top-full mt-1.5 bg-white border border-sky-200 rounded-xl shadow-xl z-30 py-1.5 overflow-hidden">
                  {purposeOptions.map(option => (
                    <div
                      key={option.value}
                      onClick={() => {
                        setSelectedPurpose(option.value);
                        setIsPurposeDropdownOpen(false);
                      }}
                      className={`px-3.5 py-2.5 text-xs flex items-center justify-between cursor-pointer transition ${
                        selectedPurpose === option.value ? 'bg-sky-50 text-sky-900 font-bold' : 'text-slate-700 hover:bg-sky-50/60'
                      }`}
                    >
                      <span>{option.label}</span>
                      {selectedPurpose === option.value && <Check className="w-4 h-4 text-sky-600" />}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Request broadcasts automatically to all Substation Supervisors */}
            <div className="p-2.5 rounded-lg bg-sky-50/80 border border-sky-200 text-sky-800 text-xs flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-sky-600 shrink-0" />
              <span>Request will be instantly broadcasted to all Substation Supervisors for approval.</span>
            </div>

            {/* Status alerts if any */}
            {submittedPermit && submittedPermit.engineer_status === 'PENDING' && (
              <div className="p-3 rounded-lg bg-amber-50 border border-amber-300 text-amber-900 text-xs flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                <span className="font-semibold">Notice: You have already submitted Permit #{submittedPermit.id}. It is currently pending supervisor approval.</span>
              </div>
            )}
            {selectedEmp && !selectedEmp.authorized_11kv && (
              <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-300 text-amber-900 text-xs flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>Notice: High-voltage authorization renewal required upon entry sign-off.</span>
              </div>
            )}
            {empStatusInfo?.active_inside && (
              <div className="p-2.5 rounded-lg bg-sky-50 border border-sky-300 text-sky-900 text-xs flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-sky-600 shrink-0" />
                <span>Notice: Active inside substation. Submitting will register another operational task.</span>
              </div>
            )}

            {/* Task Description Notes (Optional) */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center justify-between">
                <span>Task Description / Bay Notes</span>
                <span className="text-[10px] text-slate-400 font-normal">Optional</span>
              </label>
              <textarea
                rows={2}
                value={taskNotes}
                onChange={e => setTaskNotes(e.target.value)}
                placeholder="e.g. Bay 4 breaker maintenance, insulation inspection... (Optional)"
                className="w-full inset-3d border border-slate-300/80 rounded-md px-3 py-2 text-xs text-slate-800 focus:outline-none"
              />
            </div>
          </div>

          {/* Submit Button */}
          <div className="pt-3 border-t border-sky-100">
            <button
              onClick={handleAccessRequestSubmit}
              disabled={!empForm.emp_id.trim() || isSubmittingAccessRequest}
              className={`w-full py-3 font-bold text-xs flex items-center justify-center gap-2 ${
                empForm.emp_id.trim() && !isSubmittingAccessRequest
                  ? 'btn-3d-primary text-white cursor-pointer'
                  : 'bg-slate-200 text-slate-400 rounded-md cursor-not-allowed border border-slate-300'
              }`}
            >
              <Send className={`w-4 h-4 ${isSubmittingAccessRequest ? 'animate-spin' : ''}`} />
              <span>{isSubmittingAccessRequest ? 'Submitting Request...' : 'Submit Approval Request'}</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ROLE-BASED LOGIN & STATION QR KIOSK (No-scroll, compact viewport-fitted layout)
  if (!currentUserRole) {
    return (
      <div className="h-screen w-screen overflow-hidden bg-gradient-to-br from-sky-100/80 via-white to-sky-50 text-slate-800 flex flex-col font-sans selection:bg-sky-500 selection:text-white justify-between">
        {/* High Voltage Danger Top Stripe */}
        <div className="hazard-stripe h-2 w-full shrink-0"></div>

        {/* Global Toast for Login Screen (Clean Bottom-Right Notification) */}
        {toast && (
          <div className="fixed bottom-5 right-5 z-50 pointer-events-none animate-in fade-in slide-in-from-bottom-2">
            <div
              className={`p-3.5 rounded-xl border shadow-2xl flex items-center gap-3 text-xs max-w-md ${
                toast.type === 'success'
                  ? 'bg-emerald-600 border-emerald-400 text-white'
                  : toast.type === 'danger'
                  ? 'bg-rose-600 border-rose-400 text-white'
                  : toast.type === 'warning'
                  ? 'bg-amber-600 border-amber-300 text-white'
                  : 'bg-sky-900 border-sky-700 text-white'
              }`}
            >
              {toast.type === 'success' && <CheckCircle2 className="w-5 h-5 shrink-0" />}
              {toast.type === 'danger' && <AlertTriangle className="w-5 h-5 shrink-0" />}
              {toast.type === 'warning' && <AlertTriangle className="w-5 h-5 shrink-0" />}
              {toast.type === 'info' && <CheckCircle2 className="w-5 h-5 shrink-0" />}
              <span className="font-semibold">{toast.message}</span>
            </div>
          </div>
        )}

        {/* Compact Top Navbar */}
        <header className="kiosk-header bg-white/95 backdrop-blur-md border-b border-sky-200 px-4 sm:px-6 py-1.5 sm:py-2 flex items-center justify-between shrink-0 shadow-sm">
          <div className="flex items-center gap-3">
            <img src={vedantaLogo} alt="Vedanta Logo" className="h-8 sm:h-10 w-auto object-contain shrink-0" />
            <div>
              <div className="flex items-center gap-1.5">
                <span className="badge-3d-danger text-[8px] font-black tracking-widest uppercase px-1.5 py-0.2 font-mono">
                  DANGER: 11,000 VOLTS
                </span>
                <span className="text-[10px] text-sky-700 font-mono hidden sm:inline flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block animate-ping"></span>
                  Substation Interlock Active
                </span>
              </div>
              <h1 className="text-xs sm:text-sm font-bold text-slate-900 tracking-tight leading-tight">
                11 kV Electrical Room Access Management
              </h1>
            </div>
          </div>

        </header>

        {/* Main Center Area: Compact Centered Card that guarantees NO SCROLL */}
        <main className="flex-1 w-full max-w-sm sm:max-w-md mx-auto px-3 sm:px-4 py-1 sm:py-3 flex flex-col items-center justify-center min-h-0 overflow-y-auto">
          
          {/* Centered Compact Employee QR Card */}
          <div className="kiosk-card w-full bg-white text-slate-800 rounded-xl p-3 sm:p-4 shadow-lg border border-sky-300 card-3d flex flex-col items-center text-center">
            
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-sky-100 text-sky-800 text-[10px] sm:text-[11px] font-bold uppercase tracking-wider mb-0.5">
              <QrCode className="w-3 h-3 text-sky-600 animate-pulse" /> 11 kV Substation Access Kiosk
            </div>

            <h2 className="text-sm sm:text-base font-black text-slate-900 tracking-tight">
              Scan to Request Entry
            </h2>
            <p className="text-[10px] sm:text-[11px] text-slate-500 max-w-xs">
              Scan QR code with your phone camera to open access form
            </p>

            {/* Compact Station QR Canvas */}
            <div className="kiosk-qr-container my-1.5 sm:my-2 p-1.5 sm:p-2 bg-gradient-to-b from-sky-50 to-white rounded-lg border border-dashed border-sky-300 shadow-inner flex flex-col items-center">
              <div className="p-1 bg-white rounded-md shadow-sm border border-slate-200">
                <canvas ref={loginStationQRRef} className="kiosk-qr-canvas w-28 h-28 sm:w-32 sm:h-32 rounded block" />
              </div>
              <div className="mt-1 flex items-center gap-1 text-[9px] sm:text-[10px] font-semibold text-sky-700 bg-sky-50 px-2 py-0.5 rounded-full border border-sky-200">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping"></span>
                <span>11 kV Digital Gate Pass Portal</span>
              </div>
            </div>

            {/* Compact Steps */}
            <div className="kiosk-steps w-full bg-slate-50 border border-slate-200 rounded-lg p-1.5 sm:p-2 text-left space-y-0.5 sm:space-y-1 text-[10px] sm:text-[11px] text-slate-600 mb-1">
              <div className="flex items-center gap-1.5">
                <span className="w-3.5 h-3.5 rounded-full bg-sky-600 text-white flex items-center justify-center font-bold text-[8px] shrink-0">1</span>
                <span>Scan QR with phone camera</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-3.5 h-3.5 rounded-full bg-sky-600 text-white flex items-center justify-center font-bold text-[8px] shrink-0">2</span>
                <span>Fill Employee ID, Name &amp; Purpose</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-3.5 h-3.5 rounded-full bg-sky-600 text-white flex items-center justify-center font-bold text-[8px] shrink-0">3</span>
                <span>Engineer approves to unmask permit QR</span>
              </div>
            </div>
          </div>

          {/* Action buttons underneath the QR Card */}
          <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
            <button
              onClick={() => { setShowDoorScannerModal(true); setDoorScanResult(null); setDoorScannerCodeInput(''); setDoorScannerMode('IN'); }}
              className="kiosk-btn px-3 py-1.5 btn-3d-success text-white text-xs font-bold flex items-center gap-1.5 rounded-lg shadow-md transition cursor-pointer"
              title="11 kV Room Physical Door Scanner (IN / OUT)"
            >
              <QrCode className="w-3.5 h-3.5 text-white" />
              <span>11 kV Room Door Scanner (IN / OUT)</span>
            </button>
            <button
              onClick={() => { setShowStaffLoginModal(true); setLoginError(''); }}
              className="kiosk-btn px-3 py-1.5 btn-3d-primary text-white text-xs font-bold flex items-center gap-1.5 rounded-lg shadow-md transition border border-sky-400 cursor-pointer"
            >
              <KeyRound className="w-3.5 h-3.5 text-white" />
              <span>Admin &amp; Staff Login</span>
            </button>
          </div>
          <span className="text-[9px] sm:text-[10px] text-slate-500 mt-1 font-medium text-center">
            Technicians punch their approved IN-Code to enter and OUT-Code to exit &amp; logout.
          </span>
        </main>

        {/* Modal Dialog for 11kV Room Door Scanner (Vedanta Themed UI from user reference) */}
        {showDoorScannerModal && (
          <div className="fixed inset-0 bg-slate-900/75 backdrop-blur-md z-50 flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
            <div className="bg-white rounded-lg max-w-xl w-full p-5 sm:p-6 shadow-2xl relative border border-slate-200 overflow-hidden font-sans">
              
              {/* Top Close Button */}
              <button
                onClick={() => setShowDoorScannerModal(false)}
                className="absolute right-4 top-4 text-slate-400 hover:text-slate-700 p-1 rounded-full hover:bg-slate-100 transition z-10 cursor-pointer"
              >
                <XCircle className="w-5 h-5" />
              </button>

              {/* Header with Vedanta Branding & Title */}
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
                <div className="flex items-center gap-3">
                  {/* Vedanta Logo */}
                  <img src={vedantaLogo} alt="Vedanta Logo" className="h-10 sm:h-12 w-auto object-contain shrink-0" />

                  {/* Vertical Divider */}
                  <div className="h-8 w-px bg-slate-300 mx-1"></div>

                  {/* Substation Title */}
                  <div>
                    <h3 className="text-base sm:text-lg font-black text-slate-900 leading-tight">11 kV Room Door Scanner</h3>
                    <p className="text-[11px] text-slate-500 font-medium">Physical Entry &amp; Exit Keypad Terminal</p>
                  </div>
                </div>
              </div>

              {/* Mode Selector Tabs (Pill Buttons: ENTRY vs EXIT) */}
              <div className="grid grid-cols-2 gap-3 mb-4">
                <button
                  type="button"
                  onClick={() => { setDoorScannerMode('IN'); setDoorScanResult(null); }}
                  className={`py-2.5 px-4 rounded-lg text-xs sm:text-sm font-extrabold transition-all flex items-center justify-center gap-2 shadow-sm cursor-pointer ${
                    doorScannerMode === 'IN'
                      ? 'bg-[#00407a] text-white shadow-md shadow-sky-900/20'
                      : 'bg-slate-100/90 hover:bg-slate-200 text-[#00407a] border border-slate-200/80'
                  }`}
                >
                  <ArrowRightLeft className="w-4 h-4" />
                  <span>ENTRY (IN-Code)</span>
                </button>
                <button
                  type="button"
                  onClick={() => { setDoorScannerMode('OUT'); setDoorScanResult(null); }}
                  className={`py-2.5 px-4 rounded-lg text-xs sm:text-sm font-extrabold transition-all flex items-center justify-center gap-2 shadow-sm cursor-pointer ${
                    doorScannerMode === 'OUT'
                      ? 'bg-[#00407a] text-white shadow-md shadow-sky-900/20'
                      : 'bg-slate-100/90 hover:bg-slate-200 text-[#00407a] border border-slate-200/80'
                  }`}
                >
                  <LogOut className="w-4 h-4" />
                  <span>EXIT (OUT-Code)</span>
                </button>
              </div>

              {/* Status Banner with Dark Curvature & Worker Outline */}
              <div className="relative overflow-hidden rounded-lg bg-gradient-to-r from-[#0c1f2d] via-[#102a3a] to-[#0c1f2d] text-white p-4 shadow-inner mb-4 border border-slate-800">
                <div className="relative z-10 flex items-start gap-3">
                  <div className={`w-6 h-6 rounded-md flex items-center justify-center font-bold text-xs shrink-0 ${
                    doorScannerMode === 'IN' ? 'bg-[#76b82a] text-slate-900' : 'bg-rose-500 text-white'
                  }`}>
                    {doorScannerMode === 'IN' ? 'i' : '!'}
                  </div>
                  <div>
                    <h4 className="text-xs sm:text-sm font-black uppercase tracking-wider text-[#98d447]">
                      {doorScannerMode === 'IN' ? 'ENTRY INTERLOCK READY' : 'EXIT LOGOUT INTERLOCK READY'}
                    </h4>
                    <p className="text-[11px] sm:text-xs text-slate-300 mt-1 leading-relaxed max-w-sm">
                      {doorScannerMode === 'IN'
                        ? 'Enter approved IN-Code (e.g. IN-74928) to unlock 11kV Room & record entry timestamp.'
                        : 'Enter OUT-Code (e.g. OUT-83912) to logout of room & record exit timestamp.'}
                    </p>
                  </div>
                </div>

                {/* Worker Silhouette / Safety Graphic in background */}
                <div className="absolute right-3 -bottom-2 opacity-25 pointer-events-none">
                  <ShieldCheck className="w-24 h-24 text-emerald-400" />
                </div>
              </div>

              {/* Form Input Section */}
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!doorScannerCodeInput.trim()) return;
                  try {
                    const endpoint = doorScannerMode === 'IN' ? '/api/room/in-code-entry' : '/api/room/out-code-exit';
                    const payload = doorScannerMode === 'IN'
                      ? { in_code: doorScannerCodeInput.trim() }
                      : { out_code: doorScannerCodeInput.trim() };

                    const res = await fetch(endpoint, {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify(payload)
                    });
                    const data = await res.json();
                    if (res.ok && data.success) {
                      setDoorScanResult({
                        success: true,
                        message: data.message,
                        timestamp: data.entry_time || data.exit_time ? new Date(data.exit_time || data.entry_time).toLocaleString() : new Date().toLocaleString(),
                        duration: data.duration
                      });
                      showNotification(data.message, 'success');
                      loadDashboard();
                    } else {
                      setDoorScanResult({
                        success: false,
                        message: data.detail || `Access Denied: Invalid ${doorScannerMode}-Code`
                      });
                    }
                  } catch (err) {
                    setDoorScanResult({
                      success: false,
                      message: 'Connection error communicating with Door Interlock'
                    });
                  }
                }}
                className="space-y-4"
              >
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-black text-slate-800 uppercase tracking-wider mb-2">
                    <KeyRound className="w-4 h-4 text-slate-600" />
                    <span>PUNCH {doorScannerMode === 'IN' ? 'IN-CODE (ENTRY)' : 'OUT-CODE (EXIT)'}</span>
                  </div>
                  <div className="relative flex items-center">
                    <div className="absolute left-3.5 text-slate-400">
                      <QrCode className="w-5 h-5" />
                    </div>
                    <input
                      type="text"
                      autoFocus
                      value={doorScannerCodeInput}
                      onChange={e => setDoorScannerCodeInput(e.target.value.toUpperCase())}
                      placeholder={doorScannerMode === 'IN' ? 'ENTER E.G. IN-74928' : 'ENTER E.G. OUT-83912'}
                      className="w-full bg-slate-50 border-2 border-slate-300 hover:border-emerald-500 focus:border-emerald-600 rounded-lg pl-11 pr-4 py-2.5 text-sm sm:text-base font-mono font-black text-slate-800 placeholder-slate-400 focus:outline-none transition uppercase tracking-widest shadow-inner"
                    />
                  </div>
                </div>

                {doorScanResult && (
                  <div className={`p-3 rounded-lg border text-xs ${
                    doorScanResult.success ? 'bg-emerald-50 border-emerald-300 text-emerald-800' : 'bg-rose-50 border-rose-300 text-rose-800'
                  }`}>
                    <div className="font-bold flex items-center gap-1.5">
                      {doorScanResult.success ? <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" /> : <XCircle className="w-4 h-4 text-rose-600 shrink-0" />}
                      <span>{doorScanResult.message}</span>
                    </div>
                    {doorScanResult.timestamp && (
                      <div className="text-[10px] text-emerald-700 font-mono mt-1">
                        {doorScannerMode === 'IN' ? 'Entry Timestamp Logged:' : 'Exit Timestamp Logged:'} {doorScanResult.timestamp}
                        {doorScanResult.duration && ` (Total Inside: ${doorScanResult.duration})`}
                      </div>
                    )}
                  </div>
                )}

                {/* Big Green Vedanta Gradient Action Button with Lock and Arrow */}
                <button
                  type="submit"
                  className="w-full py-3 px-6 rounded-lg bg-gradient-to-r from-[#2e7d32] via-[#43a047] to-[#2e7d32] hover:from-[#1b5e20] hover:to-[#2e7d32] text-white font-black text-xs sm:text-sm uppercase tracking-wider flex items-center justify-between shadow-md hover:shadow-lg transition-all cursor-pointer"
                >
                  <div className="flex items-center gap-2 mx-auto">
                    <Lock className="w-4 h-4 text-white" />
                    <span>{doorScannerMode === 'IN' ? 'VERIFY IN-CODE & UNLOCK ROOM' : 'VERIFY OUT-CODE & COMPLETE LOGOUT'}</span>
                  </div>
                  <ChevronRight className="w-5 h-5 text-white/90 shrink-0" />
                </button>
              </form>

              {/* Bottom Footer Safety Commitments */}
              <div className="mt-6 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between text-[11px] text-slate-600 font-semibold gap-2">
                <div className="flex items-center gap-1.5 text-emerald-700">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Safety First</span>
                </div>
                <div className="flex items-center gap-1.5 text-slate-600">
                  <ShieldCheck className="w-3.5 h-3.5 text-sky-600" />
                  <span>Together for a Better Tomorrow</span>
                </div>
                <div className="flex items-center gap-1.5 text-emerald-700">
                  <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                  <span>Sustainable Mining</span>
                </div>
              </div>

              {/* Bottom Decorative Wave */}
              <div className="absolute bottom-0 left-0 right-0 h-1.5 bg-gradient-to-r from-emerald-500 via-sky-600 to-[#004b87]"></div>
            </div>
          </div>
        )}

        {/* Modal Dialog for Staff Login */}
        {showStaffLoginModal && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-50 flex items-center justify-center p-4 sm:p-6 overflow-y-auto">
            <div className="bg-white border border-sky-300 rounded-xl max-w-md md:max-w-lg w-full p-6 sm:p-8 shadow-2xl relative card-3d">
              {/* Close Button */}
              <button
                onClick={() => setShowStaffLoginModal(false)}
                className="absolute right-4 top-4 text-slate-400 hover:text-slate-600 p-1.5 rounded-full hover:bg-slate-100 transition cursor-pointer"
              >
                <XCircle className="w-5 h-5" />
              </button>

              <div className="flex items-center gap-3.5 mb-2.5">
                <img src={vedantaLogo} alt="Vedanta Logo" className="h-9 sm:h-11 w-auto object-contain shrink-0" />
                <div>
                  <h3 className="text-lg sm:text-xl font-black text-slate-900 leading-tight">Substation Management Login</h3>
                  <p className="text-xs text-slate-500">Sign in with Username/Email/Staff ID &amp; Password/PIN</p>
                </div>
              </div>

              {/* Notice */}
              <div className="my-3 p-2.5 bg-sky-50 border border-sky-200 rounded-lg text-sky-900 text-xs flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 shrink-0 text-[#78be20]" />
                <span>Enter your credentials to access <strong>Supervisor Console or Admin Control</strong>.</span>
              </div>

              <form onSubmit={handleRoleLogin} className="space-y-4 mt-3">
                {/* Username or Staff ID Input */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    Username, Staff ID, or Email
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                    <input
                      type="text"
                      autoFocus
                      value={loginUsernameInput}
                      onChange={e => setLoginUsernameInput(e.target.value)}
                      placeholder="e.g. admin, SUP-01, or name"
                      className="w-full inset-3d border border-slate-300/90 focus:border-sky-500 rounded-lg pl-10 pr-3.5 py-2.5 text-xs sm:text-sm text-slate-900 placeholder-slate-400 focus:outline-none transition font-sans bg-white"
                    />
                  </div>
                </div>

                {/* Password / PIN Input */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    Password / PIN
                  </label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                    <input
                      type="password"
                      value={loginPasswordInput}
                      onChange={e => setLoginPasswordInput(e.target.value)}
                      placeholder="Enter login password or PIN"
                      className="w-full inset-3d border border-slate-300/90 focus:border-sky-500 rounded-lg pl-10 pr-3.5 py-2.5 text-xs sm:text-sm text-slate-900 placeholder-slate-400 focus:outline-none transition font-sans bg-white"
                    />
                  </div>
                </div>

                {loginError && (
                  <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-300 text-rose-700 text-xs flex items-center gap-2">
                    <XCircle className="w-4 h-4 shrink-0 text-rose-500" />
                    <span>{loginError}</span>
                  </div>
                )}

                {/* Submit Login Button */}
                <button
                  type="submit"
                  className="w-full py-3 btn-3d-primary text-white font-bold text-xs sm:text-sm uppercase tracking-wider flex items-center justify-center gap-2 rounded-lg mt-3 cursor-pointer shadow-md"
                >
                  <Lock className="w-4 h-4" /> Enter Substation Dashboard
                </button>
              </form>
            </div>
          </div>
        )}

      </div>
    );
  }

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-hidden bg-gradient-to-br from-slate-50 via-sky-50/40 to-emerald-50/30 text-slate-800 flex flex-col font-sans selection:bg-[#003366] selection:text-white">
      {/* High-Voltage Caution Stripe */}
      <div className="hazard-stripe h-2.5 w-full"></div>

      {/* Top Header - Clean, responsive, with mobile hamburger toggle and profile */}
      <header className="bg-white/95 backdrop-blur-md border-b border-sky-200/80 shadow-sm sticky top-0 z-40 w-full shrink-0">
        <div className="w-full pl-0 pr-3 sm:pr-6 lg:pr-8 py-2 sm:py-2.5 flex items-center justify-between gap-2 sm:gap-4">
          
          {/* Left: Hamburger Button (for mobile) & Branding */}
          <div className="flex items-center space-x-2 sm:space-x-3 shrink-0 min-w-0">
            <button
              onClick={() => { setIsMobileSidebarOpen(!isMobileSidebarOpen); setIsSidebarCollapsed(false); }}
              className="md:hidden p-1.5 text-slate-500 hover:text-slate-800 transition"
              title="Toggle Menu Sidebar"
            >
              <Menu className="w-5 h-5" />
            </button>

            <button
              onClick={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
              className="hidden md:flex p-1.5 text-slate-500 hover:text-slate-800 transition items-center justify-center cursor-pointer"
              title={isSidebarCollapsed ? "Expand Sidebar" : "Close Sidebar"}
            >
              <X className="w-5 h-5" />
            </button>

            <img src={vedantaLogo} alt="Vedanta Logo" className="h-12 sm:h-14 md:h-16 w-auto object-contain shrink-0" />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="badge-3d-danger text-[8px] sm:text-[9px] font-black tracking-widest uppercase px-1.5 py-0.2 font-mono shrink-0">
                  11,000 VOLTS
                </span>
                <span className="text-[10px] sm:text-[11px] text-sky-700 font-medium hidden lg:inline-flex items-center gap-1 font-mono truncate">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block animate-ping"></span>
                  Live Access Interlock Active
                </span>
              </div>
              <h1 className="text-xs sm:text-sm lg:text-base font-bold tracking-tight text-slate-900 truncate">
                11 kV Electrical Room Access
              </h1>
            </div>
          </div>

          {/* Center: Current Active Module Pill Indicator */}
          <div className="flex-1 flex justify-center min-w-0 px-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-sky-50/90 border border-sky-200 text-xs font-bold text-sky-900 shadow-sm">
              {activeTab === 'admin' && (
                <>
                  <AdminShield className="w-3.5 h-3.5 text-purple-600" />
                  <span>Supervisor Staff &amp; Employee Management</span>
                </>
              )}
              {activeTab === 'engineer' && (
                <>
                  <UserCheck className="w-3.5 h-3.5 text-sky-600" />
                  <span>Engineer Approvals Desk</span>
                  {pendingRequests.length > 0 && (
                    <span className="badge-3d-danger text-[8px] px-1.5 py-0.2 font-bold animate-pulse">
                      {pendingRequests.length} Pending
                    </span>
                  )}
                </>
              )}
              {activeTab === 'dashboard' && (
                <>
                  <Activity className="w-3.5 h-3.5 text-amber-500" />
                  <span>Analytics &amp; KPI Dashboard</span>
                </>
              )}
              {activeTab === 'badges' && (
                <>
                  <Contact className="w-3.5 h-3.5 text-sky-600" />
                  <span>Employee ID Badges &amp; QR</span>
                </>
              )}
              {activeTab === 'authorized_engineers' && (
                <>
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Authorized Signing Engineers</span>
                </>
              )}
            </div>
          </div>

          {/* Right Corner: Prominent Profile & 1-Click Logout (Always visible at any zoom) */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0" ref={profileMenuRef}>
            {/* Clickable Profile Card / Trigger */}
            <button
              onClick={() => setIsProfileMenuOpen(!isProfileMenuOpen)}
              className="flex items-center gap-1.5 sm:gap-2 p-1 sm:px-2 sm:py-1 rounded-xl bg-white hover:bg-sky-50 border border-sky-200 shadow-sm transition group"
              title="Click to view Profile Details"
            >
              <div className="relative">
                <div className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center font-bold text-xs shadow-inner ${
                  currentUserRole === 'admin' ? 'bg-purple-600 text-white border-2 border-purple-300' : 'bg-sky-600 text-white border-2 border-sky-300'
                }`}>
                  <User className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                </div>
                <span className="absolute -bottom-0.5 -right-0.5 w-2 h-2 bg-emerald-500 rounded-full border border-white"></span>
              </div>

              <div className="text-left hidden md:block max-w-[130px] lg:max-w-[160px]">
                <div className="text-xs font-bold text-slate-900 group-hover:text-sky-700 transition flex items-center gap-0.5 leading-tight truncate">
                  <span className="truncate">
                    {currentUserProfile ? currentUserProfile.name : (currentUserRole === 'admin' ? 'System Administrator' : 'Supervisor')}
                  </span>
                  <ChevronDown className={`w-3 h-3 text-slate-400 shrink-0 transition-transform duration-200 ${isProfileMenuOpen ? 'rotate-180 text-sky-600' : ''}`} />
                </div>
                <div className="text-[9px] text-slate-500 font-medium truncate">
                  {currentUserProfile ? `${currentUserProfile.role.toUpperCase()} (${currentUserProfile.staff_id})` : (currentUserRole === 'admin' ? 'ADMIN (ADM-001)' : 'SUPERVISOR (ENG501)')}
                </div>
              </div>
            </button>

            {/* Profile Dropdown Dialog */}
            {isProfileMenuOpen && (
              <div className="absolute right-0 top-full mt-2 w-64 bg-white border border-sky-200 rounded-2xl shadow-2xl z-50 py-3 px-3.5 animate-in fade-in slide-in-from-top-2 duration-150">
                <div className="flex items-center gap-3 pb-3 border-b border-sky-100">
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-white shadow-md ${
                    currentUserRole === 'admin' ? 'bg-purple-600' : 'bg-sky-600'
                  }`}>
                    <User className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-black text-slate-900 truncate">
                      {currentUserProfile ? currentUserProfile.name : (currentUserRole === 'admin' ? 'System Administrator' : 'Supervisor')}
                    </div>
                    <div className="text-[10px] text-slate-500 font-mono">
                      {currentUserRole === 'admin' ? 'ADM-001 • Master Authority' : 'ENG501 • Level-3 Auth'}
                    </div>
                    <span className={`inline-block mt-1 text-[9px] font-black uppercase px-2 py-0.2 rounded-full border ${
                      currentUserRole === 'admin'
                        ? 'bg-purple-100 text-purple-800 border-purple-300'
                        : 'bg-sky-100 text-sky-800 border-sky-300'
                    }`}>
                      {currentUserRole === 'admin' ? 'Administrator (Full Access)' : 'Supervisor Role'}
                    </span>
                  </div>
                </div>

                <div className="py-2.5 space-y-1.5 text-[11px] text-slate-600">
                  <div className="flex justify-between items-center py-0.5">
                    <span className="text-slate-400">Department:</span>
                    <span className="font-semibold text-slate-800">
                      {currentUserRole === 'admin' ? 'System Governance' : 'Substation Operations'}
                    </span>
                  </div>
                  <div className="flex justify-between items-center py-0.5">
                    <span className="text-slate-400">Designation:</span>
                    <span className="font-semibold text-slate-800">
                      {currentUserProfile ? currentUserProfile.designation : (currentUserRole === 'admin' ? 'Substation Chief Admin' : 'Executive Engineer')}
                    </span>
                  </div>
                  <div className="flex justify-between items-center py-0.5">
                    <span className="text-slate-400">Active Zone:</span>
                    <span className="font-semibold text-emerald-600">11 kV Switchyard Portal</span>
                  </div>
                </div>

                <div className="pt-2.5 border-t border-sky-100">
                  <button
                    onClick={() => {
                      setIsProfileMenuOpen(false);
                      handleRoleLogout();
                    }}
                    className="w-full py-2 btn-3d-danger text-white text-xs font-bold flex items-center justify-center gap-2 rounded-xl cursor-pointer shadow-sm"
                  >
                    <LogOut className="w-4 h-4" /> Sign Out from Substation
                  </button>
                </div>
              </div>
            )}
          </div>

        </div>
      </header>

      {/* Global Toast */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 pointer-events-none">
          <div
            className={`p-3.5 rounded-xl border shadow-2xl flex items-center gap-3 text-xs max-w-md ${
              toast.type === 'success'
                ? 'bg-emerald-600 border-emerald-400 text-white'
                : toast.type === 'danger'
                ? 'bg-rose-600 border-rose-400 text-white'
                : toast.type === 'warning'
                ? 'bg-amber-600 border-amber-300 text-white'
                : 'bg-sky-900 border-sky-700 text-white'
            }`}
          >
            {toast.type === 'success' && <CheckCircle2 className="w-5 h-5 shrink-0" />}
            {toast.type === 'danger' && <AlertTriangle className="w-5 h-5 shrink-0" />}
            {toast.type === 'warning' && <AlertTriangle className="w-5 h-5 shrink-0" />}
            {toast.type === 'info' && <Zap className="w-5 h-5 shrink-0" />}
            <span className="font-semibold">{toast.message}</span>
          </div>
        </div>
      )}

      {/* Application Body with Left Navigation Sidebar & Main Content */}
      <div className="flex-1 flex overflow-hidden w-full relative">
        
        {/* Left Navigation Sidebar */}
        <aside
          className={`bg-white border-r border-sky-200/90 shadow-sm flex flex-col justify-between transition-all duration-300 z-30 shrink-0 ${
            isSidebarCollapsed ? 'w-16' : 'w-64'
          } ${
            isMobileSidebarOpen 
              ? 'fixed inset-y-0 left-0 top-[52px] z-50 shadow-2xl flex' 
              : 'hidden md:flex'
          }`}
        >
          {/* Top of Sidebar: Menu Navigation Links */}
          <div className="p-3 space-y-4 overflow-y-auto">
            {!isSidebarCollapsed && (
              <div className="px-2 py-1 flex items-center justify-between">
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 font-mono">
                  Navigation Menu
                </span>
                <span className="text-[9px] font-bold text-sky-700 bg-sky-50 px-2 py-0.5 rounded-full border border-sky-200">
                  {currentUserRole === 'admin' ? 'Administrator' : 'Supervisor'}
                </span>
              </div>
            )}

            <nav className="space-y-4">
              
              {/* ================================================================ */}
              {/* 1. ADMIN MODULE (ONLY VISIBLE TO ADMIN ROLE)                     */}
              {/* Focused strictly on adding/managing Supervisors & Master Records */}
              {/* ================================================================ */}
              {currentUserRole === 'admin' && (
                <div className="space-y-1">
                  {!isSidebarCollapsed && (
                    <div className="px-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-purple-700 flex items-center gap-1.5">
                      <AdminShield className="w-3.5 h-3.5 text-purple-600" />
                      <span>Staff Management</span>
                    </div>
                  )}

                  {/* All Staff (Supervisors) */}
                  <button
                    onClick={() => {
                      setActiveTab('admin');
                      setAdminSubTab('staff');
                      setAdminStaffRoleFilter('all');
                      loadStaff();
                      setIsMobileSidebarOpen(false);
                    }}
                    className={`w-full flex items-center ${isSidebarCollapsed ? 'justify-center p-2' : 'gap-3 px-3 py-2.5'} rounded-lg font-bold text-xs transition relative cursor-pointer ${
                      activeTab === 'admin' && adminStaffRoleFilter === 'all'
                        ? 'bg-sky-50 text-sky-800 border border-sky-300 shadow-xs'
                        : 'text-slate-600 hover:bg-sky-50/70 hover:text-sky-800'
                    }`}
                    title="All Personnel"
                  >
                    <div className={`p-1.5 rounded-md shrink-0 ${activeTab === 'admin' && adminStaffRoleFilter === 'all' ? 'bg-sky-600 text-white shadow-xs' : 'bg-purple-100 text-purple-700'}`}>
                      <Users className="w-4 h-4" />
                    </div>
                    {!isSidebarCollapsed && (
                      <div className="text-left flex-1 min-w-0">
                        <div className="truncate">All Staff Records</div>
                        <div className={`text-[10px] font-normal truncate ${activeTab === 'admin' && adminStaffRoleFilter === 'all' ? 'text-sky-600 font-medium' : 'text-slate-400'}`}>
                          {staffList.length} Total Personnel
                        </div>
                      </div>
                    )}
                  </button>

                  {/* Supervisors Management */}
                  <button
                    onClick={() => {
                      setActiveTab('admin');
                      setAdminSubTab('staff');
                      setAdminStaffRoleFilter('supervisor');
                      loadStaff();
                      setIsMobileSidebarOpen(false);
                    }}
                    className={`w-full flex items-center ${isSidebarCollapsed ? 'justify-center p-2' : 'gap-3 px-3 py-2.5'} rounded-lg font-bold text-xs transition relative cursor-pointer ${
                      activeTab === 'admin' && adminStaffRoleFilter === 'supervisor'
                        ? 'bg-sky-50 text-sky-800 border border-sky-300 shadow-xs'
                        : 'text-slate-600 hover:bg-sky-50/70 hover:text-sky-800'
                    }`}
                    title="Supervisors Management"
                  >
                    <div className={`p-1.5 rounded-md shrink-0 ${activeTab === 'admin' && adminStaffRoleFilter === 'supervisor' ? 'bg-sky-600 text-white shadow-xs' : 'bg-sky-100 text-sky-700'}`}>
                      <ShieldCheck className="w-4 h-4" />
                    </div>
                    {!isSidebarCollapsed && (
                      <div className="text-left flex-1 min-w-0">
                        <div className="truncate">Supervisors</div>
                        <div className={`text-[10px] font-normal truncate ${activeTab === 'admin' && adminStaffRoleFilter === 'supervisor' ? 'text-sky-600 font-medium' : 'text-slate-400'}`}>
                          {staffList.filter(s => s.role === 'supervisor').length} Supervisors Active
                        </div>
                      </div>
                    )}
                  </button>
                </div>
              )}

              {/* ================================================================ */}
              {/* SUPERVISOR MODULE (ONLY VISIBLE TO SUPERVISOR ROLE)              */}
              {/* ================================================================ */}
              {currentUserRole === 'supervisor' && (
                <div className="space-y-1">
                  {!isSidebarCollapsed && (
                    <div className="px-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-sky-800 flex items-center gap-1.5">
                      <Activity className="w-3.5 h-3.5 text-sky-600" />
                      <span>Supervisor Center</span>
                    </div>
                  )}

                  {/* Supervisor Approvals */}
                  <button
                    onClick={() => {
                      setActiveTab('engineer');
                      loadEngineerRequests();
                      setIsMobileSidebarOpen(false);
                    }}
                    className={`w-full flex items-center ${isSidebarCollapsed ? 'justify-center p-2' : 'gap-3 px-3 py-2'} rounded-lg font-bold text-xs transition relative cursor-pointer ${
                      activeTab === 'engineer'
                        ? 'bg-[#003366] text-white shadow-md'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-[#003366]'
                    }`}
                    title="Supervisor Approvals"
                  >
                    <div className={`p-1.5 rounded-md shrink-0 ${activeTab === 'engineer' ? 'bg-[#78be20] text-slate-900 shadow-xs' : 'bg-slate-100 text-[#003366]'}`}>
                      <UserCheck className="w-4 h-4" />
                    </div>
                    {!isSidebarCollapsed && (
                      <div className="text-left flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <span className="truncate">Permit Approvals</span>
                          {pendingRequests.length > 0 && (
                            <span className="badge-3d-danger text-[9px] px-1.5 py-0.2 font-black animate-pulse">
                              {pendingRequests.length}
                            </span>
                          )}
                        </div>
                        <div className={`text-[10px] font-normal truncate ${activeTab === 'engineer' ? 'text-sky-200 font-medium' : 'text-slate-400'}`}>
                          Work Permit Sign-off
                        </div>
                      </div>
                    )}
                  </button>

                  {/* Supervisor Analytics & Dashboard */}
                  <button
                    onClick={() => {
                      setActiveTab('dashboard');
                      loadDashboard();
                      setIsMobileSidebarOpen(false);
                    }}
                    className={`w-full flex items-center ${isSidebarCollapsed ? 'justify-center p-2' : 'gap-3 px-3 py-2'} rounded-lg font-bold text-xs transition relative cursor-pointer ${
                      activeTab === 'dashboard'
                        ? 'bg-[#003366] text-white shadow-md'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-[#003366]'
                    }`}
                    title="Supervisor Analytics"
                  >
                    <div className={`p-1.5 rounded-md shrink-0 ${activeTab === 'dashboard' ? 'bg-[#78be20] text-slate-900 shadow-xs' : 'bg-amber-100 text-amber-700'}`}>
                      <Activity className="w-4 h-4" />
                    </div>
                    {!isSidebarCollapsed && (
                      <div className="text-left flex-1 min-w-0">
                        <div className="truncate">Supervisor Analytics</div>
                        <div className={`text-[10px] font-normal truncate ${activeTab === 'dashboard' ? 'text-sky-200 font-medium' : 'text-slate-400'}`}>
                          KPIs &amp; Shift Stats
                        </div>
                      </div>
                    )}
                  </button>

                  {/* ID Badges & QR */}
                  <button
                    onClick={() => {
                      setActiveTab('badges');
                      setIsMobileSidebarOpen(false);
                    }}
                    className={`w-full flex items-center ${isSidebarCollapsed ? 'justify-center p-2' : 'gap-3 px-3 py-2'} rounded-lg font-bold text-xs transition relative cursor-pointer ${
                      activeTab === 'badges'
                        ? 'bg-[#003366] text-white shadow-md'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-[#003366]'
                    }`}
                    title="Employee ID Badges"
                  >
                    <div className={`p-1.5 rounded-md shrink-0 ${activeTab === 'badges' ? 'bg-[#78be20] text-slate-900 shadow-xs' : 'bg-slate-100 text-[#003366]'}`}>
                      <Contact className="w-4 h-4" />
                    </div>
                    {!isSidebarCollapsed && (
                      <div className="text-left flex-1 min-w-0">
                        <div className="truncate">ID Badges &amp; QR</div>
                        <div className={`text-[10px] font-normal truncate ${activeTab === 'badges' ? 'text-sky-200 font-medium' : 'text-slate-400'}`}>
                          Employee Access Cards
                        </div>
                      </div>
                    )}
                  </button>

                  {/* Authorized Engineers */}
                  <button
                    onClick={() => {
                      setActiveTab('authorized_engineers');
                      loadEngineers();
                      setIsMobileSidebarOpen(false);
                    }}
                    className={`w-full flex items-center ${isSidebarCollapsed ? 'justify-center p-2' : 'gap-3 px-3 py-2'} rounded-lg font-bold text-xs transition relative cursor-pointer ${
                      activeTab === 'authorized_engineers'
                        ? 'bg-[#003366] text-white shadow-md'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-[#003366]'
                    }`}
                    title="Authorized Engineers"
                  >
                    <div className={`p-1.5 rounded-md shrink-0 ${activeTab === 'authorized_engineers' ? 'bg-[#78be20] text-slate-900 shadow-xs' : 'bg-emerald-100 text-emerald-700'}`}>
                      <ShieldCheck className="w-4 h-4" />
                    </div>
                    {!isSidebarCollapsed && (
                      <div className="text-left flex-1 min-w-0">
                        <div className="truncate">Authorized Engineers</div>
                        <div className={`text-[10px] font-normal truncate ${activeTab === 'authorized_engineers' ? 'text-sky-200 font-medium' : 'text-slate-400'}`}>
                          Permit Authorities
                        </div>
                      </div>
                    )}
                  </button>
                </div>
              )}
            </nav>
          </div>

          {/* Bottom of Sidebar: Compact Substation Status & Quick Toggle */}
          {!isSidebarCollapsed && (
            <div className="p-3 border-t border-sky-100 bg-sky-50/50 space-y-2">
              <div className="p-2.5 bg-white border border-sky-200 rounded-lg shadow-xs">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
                  <div className="w-2 h-2 rounded-full bg-emerald-500 animate-ping"></div>
                  <span>11 kV Interlock Active</span>
                </div>
                <div className="text-[10px] text-slate-500 mt-0.5">
                  Gate scanner &amp; safety rules verified.
                </div>
              </div>
            </div>
          )}
        </aside>

        {/* Mobile Sidebar Backdrop Overlay */}
        {isMobileSidebarOpen && (
          <div 
            onClick={() => setIsMobileSidebarOpen(false)}
            className="md:hidden fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-40 top-[52px]"
          />
        )}

        {/* Scrollable Main Content Viewport */}
        <div className="flex-1 overflow-y-auto flex flex-col justify-between">
          <main className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-6 flex-1 w-full space-y-4 sm:space-y-6">

        {/* ============================================================== */}
        {/* TAB 2: AUTHORIZED ELECTRICAL ENGINEER APPROVAL DESK */}
        {/* ============================================================== */}
        {activeTab === 'engineer' && (
          <div className="space-y-6">
            <div className="bg-gradient-to-r from-sky-100 via-white to-sky-50 p-5 rounded-lg border border-sky-200 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="badge-3d-sky px-2.5 py-0.5 text-xs font-mono font-bold rounded">
                    SUBSTATION SUPERVISORS CONSOLE
                  </span>
                  <span className="text-xs text-slate-500">Live Permit Queue: Broadcasted to all Supervisors</span>
                </div>
                <h2 className="text-xl font-bold text-slate-900 mt-1 flex items-center gap-2">
                  <UserCheck className="w-5 h-5 text-sky-600" /> Pending High-Voltage Access Requests
                </h2>
                <p className="text-sm text-slate-600">
                  Any active supervisor can review and approve. Upon approval, an exclusive 11 kV Room IN-Code is issued to the technician.
                </p>
              </div>
              <button
                onClick={loadEngineerRequests}
                className="px-3.5 py-2 rounded-none bg-white hover:bg-sky-50 text-sky-800 border border-sky-300 text-xs font-semibold flex items-center gap-2 transition shadow-sm cursor-pointer"
                title="Refresh Permit Approvals Queue"
              >
                <RefreshCw className="w-4 h-4 text-sky-600" /> Refresh Queue
              </button>
            </div>

            {pendingRequests.length === 0 ? (
              <div className="bg-white border border-sky-200 rounded-lg p-12 text-center shadow-sm">
                <ShieldCheck className="w-12 h-12 text-emerald-600 mx-auto mb-2" />
                <h4 className="text-base font-bold text-slate-800">No Pending Approvals</h4>
                <p className="text-xs text-slate-500 mt-1">All 11 kV Substation entry requests have been reviewed.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {pendingRequests.map(req => (
                  <div key={req.id} className="bg-white border border-sky-200 rounded-2xl p-5 shadow-sm space-y-4">
                    <div className="flex items-start justify-between">
                      <div>
                        <span className="badge-3d-sky text-[10px] font-mono px-2 py-0.5 font-bold">
                          PERMIT {req.id}
                        </span>
                        <h3 className="text-base font-bold text-slate-900 mt-1">{req.emp_name}</h3>
                        <p className="text-xs text-sky-700 font-mono font-semibold">{req.emp_id} &bull; {req.department}</p>
                      </div>
                      <span className="badge-3d-light px-2.5 py-1 text-[11px] font-bold uppercase">
                        {req.purpose}
                      </span>
                    </div>

                    <div className="bg-sky-50/70 p-3 rounded-xl border border-sky-100 text-xs space-y-1">
                      <div className="text-slate-600">
                        <strong className="text-slate-800">Requested at:</strong> {formatRequestedAt(req.created_at)}
                      </div>
                      <div className="text-slate-600">
                        <strong className="text-slate-800">Work Details:</strong> {req.notes || 'Routine high-voltage operation'}
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Engineer Safety Instructions / Remarks
                      </label>
                      <input
                        type="text"
                        value={engineerRemarks[req.id] || ''}
                        onChange={e => setEngineerRemarks({ ...engineerRemarks, [req.id]: e.target.value })}
                        placeholder="e.g. Approved. Wear dielectric gloves (Class 2) and arc flash shield."
                        className="w-full inset-3d border border-slate-300/80 px-3 py-2 text-xs text-slate-800 focus:outline-none"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3 pt-2 border-t border-sky-100">
                      <button
                        onClick={() => handleEngineerAction(req.id, 'APPROVED')}
                        className="w-full py-2.5 btn-3d-success text-white font-bold text-xs flex items-center justify-center gap-1.5 rounded-lg shadow-sm cursor-pointer"
                      >
                        <CheckCircle2 className="w-4 h-4" /> Approve Access
                      </button>
                      <button
                        onClick={() => handleEngineerAction(req.id, 'REJECTED')}
                        className="w-full py-2.5 btn-3d-danger text-white font-bold text-xs flex items-center justify-center gap-1.5 rounded-lg shadow-sm cursor-pointer"
                      >
                        <XCircle className="w-4 h-4" /> Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}


        {/* ============================================================== */}
        {/* TAB 4: SUPERVISOR MONITORING DASHBOARD (PPT ALIGNED) */}
        {/* ============================================================== */}
        {activeTab === 'dashboard' && dashboard && (
          <div className="space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white border border-sky-200 p-5 rounded-lg shadow-sm">
              <div>
                <div className="flex items-center gap-2">
                  <span className="badge-3d-sky text-xs uppercase font-bold tracking-widest px-2 py-0.5 font-mono">
                    SUPERVISOR CONTROL CENTER
                  </span>
                  <span className="text-xs text-slate-500 font-mono">Real-time Safety &amp; Access Log</span>
                </div>
                <h2 className="text-xl font-bold text-slate-900 mt-1">Supervisor Control Center &amp; Access Analytics</h2>
                <p className="text-xs text-slate-500">
                  Live counts by shift, high-risk flags, entry purpose distribution, and complete digital record storage.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={exportCSV}
                  className="px-3.5 py-2 rounded-none bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-300 text-xs font-semibold flex items-center gap-2 transition shadow-sm cursor-pointer"
                  title="Download CSV report (or template if empty)"
                >
                  <FileSpreadsheet className="w-4 h-4 text-sky-600" /> Export CSV
                </button>
                <button
                  onClick={loadDashboard}
                  className="px-3.5 py-2 rounded-none bg-sky-600 hover:bg-sky-700 text-white font-bold text-xs flex items-center gap-2 transition shadow-sm cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4" /> Refresh
                </button>
              </div>
            </div>

            {/* KPI Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 sm:gap-3.5">
              <div className="stat-card-3d-sky p-4">
                <div className="text-[11px] font-bold uppercase tracking-wider text-sky-800 flex items-center justify-between">
                  <span>Currently Inside</span>
                  <span className="w-2 h-2 rounded-full bg-red-500 animate-ping"></span>
                </div>
                <div className="text-2xl font-black text-slate-900 mt-2">{dashboard.kpis.currently_inside}</div>
                <p className="text-[10px] text-red-600 mt-1 font-semibold">Active inside high-voltage bay</p>
              </div>
              <div className="stat-card-3d-sky p-4">
                <div className="text-[11px] font-bold uppercase tracking-wider text-sky-800 flex items-center justify-between">
                  <span>Pending Engineer</span>
                  <Clock className="w-3.5 h-3.5 text-amber-600" />
                </div>
                <div className="text-2xl font-black text-slate-900 mt-2">{dashboard.kpis.pending_approvals}</div>
                <p className="text-[10px] text-amber-700 mt-1 font-semibold">Awaiting electrical sign-off</p>
              </div>
              <div className="stat-card-3d-sky p-4">
                <div className="text-[11px] font-bold uppercase tracking-wider text-sky-800 flex items-center justify-between">
                  <span>Total Permits</span>
                  <Activity className="w-3.5 h-3.5 text-sky-700" />
                </div>
                <div className="text-2xl font-black text-slate-900 mt-2">{dashboard.kpis.today_requests}</div>
                <p className="text-[10px] text-sky-800 mt-1 font-semibold">Work orders registered</p>
              </div>
              <div className="stat-card-3d-sky p-4">
                <div className="text-[11px] font-bold uppercase tracking-wider text-sky-800 flex items-center justify-between">
                  <span>Total Exited</span>
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                </div>
                <div className="text-2xl font-black text-slate-900 mt-2">{dashboard.kpis.total_exited}</div>
                <p className="text-[10px] text-emerald-700 mt-1 font-semibold">Safe exit recorded</p>
              </div>
              <div className="stat-card-3d-sky p-4">
                <div className="text-[11px] font-bold uppercase tracking-wider text-sky-800 flex items-center justify-between">
                  <span>Permits Rejected</span>
                  <XCircle className="w-3.5 h-3.5 text-rose-500" />
                </div>
                <div className="text-2xl font-black text-slate-900 mt-2">{dashboard.kpis.total_rejected}</div>
                <p className="text-[10px] text-rose-700 mt-1 font-semibold">Safety condition denied</p>
              </div>
            </div>

            {/* Purpose & Dept Distribution */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-white border border-sky-200 p-5 rounded-lg shadow-sm">
                <h3 className="text-sm font-bold text-slate-900 mb-3 flex items-center justify-between">
                  <span>Purpose of Entry Distribution</span>
                  <Zap className="w-4 h-4 text-amber-500" />
                </h3>
                <div className="space-y-3">
                  {dashboard.purpose_stats.map(p => {
                    const total = dashboard.purpose_stats.reduce((a, b) => a + b.count, 0) || 1;
                    const pct = Math.round((p.count / total) * 100);
                    return (
                      <div key={p.name}>
                        <div className="flex justify-between text-xs text-slate-700 mb-1 font-medium">
                          <span>{p.name}</span>
                          <span className="font-mono text-sky-700 font-bold">{p.count} ({pct}%)</span>
                        </div>
                        <div className="w-full progress-track-3d h-3">
                          <div className="progress-bar-3d-sky h-full" style={{ width: `${pct}%` }}></div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="bg-white border border-sky-200 p-5 rounded-lg shadow-sm">
                <h3 className="text-sm font-bold text-slate-900 mb-3 flex items-center justify-between">
                  <span>Department Workforce Access</span>
                  <Building className="w-4 h-4 text-sky-600" />
                </h3>
                <div className="space-y-3">
                  {dashboard.dept_stats.map(d => {
                    const total = dashboard.dept_stats.reduce((a, b) => a + b.count, 0) || 1;
                    const pct = Math.round((d.count / total) * 100);
                    return (
                      <div key={d.name}>
                        <div className="flex justify-between text-xs text-slate-700 mb-1 font-medium">
                          <span>{d.name}</span>
                          <span className="font-mono text-sky-700 font-bold">{d.count} ({pct}%)</span>
                        </div>
                        <div className="w-full progress-track-3d h-3">
                          <div className="progress-bar-3d-sky h-full" style={{ width: `${pct}%` }}></div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Access Logs Table with Date-wise Audit Filter */}
            <div className="bg-white border border-sky-200 rounded-lg p-5 shadow-sm space-y-4">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-emerald-600" /> Digital Record Storage - Date-Wise Substation Access History
                  </h3>
                  <p className="text-xs text-slate-500">Every user's login date, entry time, and logout exit time stored with exact audit timestamps.</p>
                </div>
                
                {/* Search & Date Filter Controls with Custom Styled Calendar Picker */}
                <div className="flex flex-row items-center gap-2 flex-nowrap">
                  <div className="relative shrink-0" ref={calendarRef}>
                    <div className="flex items-center gap-1.5 bg-sky-50 px-2.5 py-1 rounded-lg border border-sky-200 text-xs shadow-sm h-8">
                      <CalendarIcon className="w-3.5 h-3.5 text-[#003366] shrink-0" />
                      <span className="font-semibold text-slate-700 whitespace-nowrap text-[11px]">Filter Date:</span>
                      
                      <button
                        type="button"
                        onClick={() => {
                          if (logDateFilter) {
                            const [y, m, d] = logDateFilter.split('-').map(Number);
                            setCalendarViewDate(new Date(y, m - 1, d));
                          }
                          setShowCalendarPicker(!showCalendarPicker);
                        }}
                        className="bg-white hover:bg-sky-50/80 border border-slate-300 rounded px-2 py-0.5 text-[11px] text-slate-800 font-mono font-medium flex items-center gap-1 transition cursor-pointer shadow-inner whitespace-nowrap"
                      >
                        {logDateFilter ? (
                          <span className="text-[#003366] font-bold">{logDateFilter}</span>
                        ) : (
                          <span className="text-slate-400">DD/MM/YYYY</span>
                        )}
                        <ChevronDown className="w-3 h-3 text-slate-500" />
                      </button>

                      {logDateFilter && (
                        <button
                          onClick={() => {
                            setLogDateFilter('');
                            setLogCurrentPage(1);
                          }}
                          className="w-4 h-4 flex items-center justify-center text-[10px] text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-full transition font-bold"
                          title="Clear Date Filter"
                        >
                          ✕
                        </button>
                      )}
                    </div>

                    {/* Custom Compact Styled Calendar Dropdown */}
                    {showCalendarPicker && (
                      <div className="absolute right-0 mt-1.5 z-50 bg-white border border-sky-200 rounded-xl shadow-2xl p-3 w-56 text-slate-800 animate-in fade-in duration-150">
                        {/* Month & Year Header with Controls */}
                        <div className="flex items-center justify-between mb-2 pb-1.5 border-b border-slate-100">
                          <button
                            type="button"
                            onClick={() => {
                              setCalendarViewDate(new Date(calendarViewDate.getFullYear(), calendarViewDate.getMonth() - 1, 1));
                            }}
                            className="p-1 hover:bg-sky-100 rounded-md text-slate-600 transition"
                            title="Previous Month"
                          >
                            <ChevronLeft className="w-3.5 h-3.5" />
                          </button>
                          
                          <div className="font-bold text-xs text-[#003366]">
                            {calendarViewDate.toLocaleDateString([], { month: 'short', year: 'numeric' })}
                          </div>

                          <button
                            type="button"
                            onClick={() => {
                              setCalendarViewDate(new Date(calendarViewDate.getFullYear(), calendarViewDate.getMonth() + 1, 1));
                            }}
                            className="p-1 hover:bg-sky-100 rounded-md text-slate-600 transition"
                            title="Next Month"
                          >
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {/* Weekday Names */}
                        <div className="grid grid-cols-7 gap-0.5 text-center font-bold text-[10px] text-slate-400 mb-1.5 font-mono">
                          {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((w, idx) => (
                            <div key={w} className={idx === 0 || idx === 6 ? 'text-rose-500/80' : ''}>
                              {w}
                            </div>
                          ))}
                        </div>

                        {/* Calendar Day Grid (Compact) */}
                        <div className="grid grid-cols-7 gap-0.5 text-[11px]">
                          {(() => {
                            const year = calendarViewDate.getFullYear();
                            const month = calendarViewDate.getMonth();
                            const firstDayIndex = new Date(year, month, 1).getDay();
                            const daysInMonth = new Date(year, month + 1, 0).getDate();
                            const today = new Date();
                            const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

                            const blanks = Array.from({ length: firstDayIndex }, (_, i) => i);
                            const days = Array.from({ length: daysInMonth }, (_, i) => i + 1);

                            return (
                              <>
                                {blanks.map(b => (
                                  <div key={`blank-${b}`} className="h-6 w-6" />
                                ))}
                                {days.map(dayNum => {
                                  const formattedDateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
                                  const isSelected = logDateFilter === formattedDateStr;
                                  const isToday = formattedDateStr === todayStr;

                                  return (
                                    <button
                                      key={dayNum}
                                      type="button"
                                      onClick={() => {
                                        setLogDateFilter(formattedDateStr);
                                        setLogCurrentPage(1);
                                        setShowCalendarPicker(false);
                                      }}
                                      className={`h-6 w-6 mx-auto rounded-md font-medium text-[11px] flex items-center justify-center transition cursor-pointer ${
                                        isSelected
                                          ? 'bg-[#003366] text-white font-bold shadow-sm'
                                          : isToday
                                          ? 'border border-[#78be20] text-[#003366] font-bold bg-[#78be20]/10 hover:bg-[#78be20]/20'
                                          : 'hover:bg-sky-100 text-slate-700'
                                      }`}
                                    >
                                      {dayNum}
                                    </button>
                                  );
                                })}
                              </>
                            );
                          })()}
                        </div>

                        {/* Quick Action Footer: Today & Clear */}
                        <div className="flex items-center justify-between mt-2 pt-1.5 border-t border-slate-100 text-[11px] font-semibold">
                          <button
                            type="button"
                            onClick={() => {
                              const today = new Date();
                              const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
                              setLogDateFilter(todayStr);
                              setCalendarViewDate(today);
                              setLogCurrentPage(1);
                              setShowCalendarPicker(false);
                            }}
                            className="text-[#003366] hover:underline"
                          >
                            Today
                          </button>
                          {logDateFilter && (
                            <button
                              type="button"
                              onClick={() => {
                                setLogDateFilter('');
                                setLogCurrentPage(1);
                                setShowCalendarPicker(false);
                              }}
                              className="text-rose-600 hover:underline"
                            >
                              Clear
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  <input
                    type="text"
                    value={logFilter}
                    onChange={e => {
                      setLogFilter(e.target.value);
                      setLogCurrentPage(1);
                    }}
                    placeholder="Search Emp ID, name, purpose..."
                    className="inset-3d border border-slate-300/80 px-3 py-1 text-xs text-slate-800 placeholder-slate-400 focus:outline-none rounded-lg h-8 w-56 sm:w-64"
                  />
                </div>
              </div>

              {(() => {
                const filteredLogs = dashboard.logs.filter(l => {
                  const matchesText =
                    l.emp_name.toLowerCase().includes(logFilter.toLowerCase()) ||
                    l.emp_id.toLowerCase().includes(logFilter.toLowerCase()) ||
                    l.purpose.toLowerCase().includes(logFilter.toLowerCase());

                  if (!matchesText) return false;

                  if (logDateFilter) {
                    const logDate = l.entry_time
                      ? new Date(l.entry_time).toISOString().slice(0, 10)
                      : l.created_at
                      ? new Date(l.created_at).toISOString().slice(0, 10)
                      : '';
                    return logDate === logDateFilter;
                  }
                  return true;
                });

                const pageSize = 15;
                const totalRows = filteredLogs.length;
                const totalPages = Math.ceil(totalRows / pageSize) || 1;
                const activePage = Math.min(Math.max(logCurrentPage, 1), totalPages);
                const startIndex = (activePage - 1) * pageSize;
                const paginatedLogs = filteredLogs.slice(startIndex, startIndex + pageSize);

                return (
                  <>
                    <div className="overflow-x-auto rounded-lg border border-sky-100">
                      <table className="w-full text-left text-xs text-slate-700 whitespace-nowrap">
                        <thead className="bg-sky-50 text-slate-600 font-mono text-[11px] uppercase tracking-wider border-b border-sky-200">
                          <tr>
                            <th className="p-3 whitespace-nowrap">Permit ID</th>
                            <th className="p-3 whitespace-nowrap">Date</th>
                            <th className="p-3 whitespace-nowrap">Emp ID</th>
                            <th className="p-3 whitespace-nowrap">Employee Name</th>
                            <th className="p-3 whitespace-nowrap">Department</th>
                            <th className="p-3 whitespace-nowrap">Purpose</th>
                            <th className="p-3 whitespace-nowrap">Engineer Approval</th>
                            <th className="p-3 whitespace-nowrap">Login / Entry Time</th>
                            <th className="p-3 whitespace-nowrap">Logout / Exit Time</th>
                            <th className="p-3 whitespace-nowrap">Gate Officer</th>
                            <th className="p-3 whitespace-nowrap">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-sky-100">
                          {paginatedLogs.length === 0 ? (
                            <tr>
                              <td colSpan={11} className="p-8 text-center text-slate-400">
                                No substation access records found matching the filter criteria.
                              </td>
                            </tr>
                          ) : (
                            paginatedLogs.map(log => {
                              const entryDate = log.entry_time
                                ? new Date(log.entry_time).toLocaleDateString()
                                : log.created_at
                                ? new Date(log.created_at).toLocaleDateString()
                                : '--';

                              const entryTimeStr = log.entry_time
                                ? new Date(log.entry_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
                                : '--';

                              const exitTimeStr = log.exit_time
                                ? new Date(log.exit_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
                                : '--';

                              return (
                                <tr key={log.id} className="hover:bg-sky-50/60 transition">
                                  <td className="p-3 font-mono text-slate-500 font-bold whitespace-nowrap">{log.id}</td>
                                  <td className="p-3 font-mono font-bold text-sky-800 whitespace-nowrap">
                                    <span className="bg-sky-100/80 px-2 py-0.5 rounded text-[11px]">{entryDate}</span>
                                  </td>
                                  <td className="p-3 font-mono text-sky-700 font-bold whitespace-nowrap">{log.emp_id}</td>
                                  <td className="p-3 font-medium text-slate-900 whitespace-nowrap">
                                    <span className="font-bold">{log.emp_name}</span>
                                  </td>
                                  <td className="p-3 text-slate-600 whitespace-nowrap">{log.department}</td>
                                  <td className="p-3 text-slate-800 font-semibold whitespace-nowrap">{log.purpose}</td>
                                  <td className="p-3 whitespace-nowrap">
                                    <div className="flex items-center gap-2">
                                      <span
                                        className={`px-2 py-0.5 text-[10px] font-bold shrink-0 ${
                                          log.engineer_status === 'APPROVED'
                                            ? 'badge-3d-success'
                                            : log.engineer_status === 'REJECTED'
                                            ? 'badge-3d-danger'
                                            : 'badge-3d-warning'
                                        }`}
                                      >
                                        {log.engineer_status}
                                      </span>
                                      {log.engineer_name && (
                                        <span className="text-[11px] text-slate-600 font-medium whitespace-nowrap">({log.engineer_name})</span>
                                      )}
                                    </div>
                                  </td>
                                  <td className="p-3 font-mono text-slate-700 whitespace-nowrap">
                                    {log.entry_time ? (
                                      <span className="text-emerald-700 font-bold bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                                        {entryTimeStr}
                                      </span>
                                    ) : (
                                      '--'
                                    )}
                                  </td>
                                  <td className="p-3 font-mono text-slate-700 whitespace-nowrap">
                                    {log.exit_time ? (
                                      <span className="text-rose-700 font-bold bg-rose-50 px-2 py-0.5 rounded border border-rose-200">
                                        {exitTimeStr}
                                      </span>
                                    ) : (
                                      '--'
                                    )}
                                  </td>
                                  <td className="p-3 text-slate-500 whitespace-nowrap">{log.security_officer || '--'}</td>
                                  <td className="p-3 whitespace-nowrap">
                                    <span
                                      className={`px-2 py-0.5 text-[10px] font-bold inline-block ${
                                        log.security_status === 'ALLOWED_INSIDE'
                                          ? 'badge-3d-danger animate-pulse'
                                          : log.security_status === 'EXITED'
                                          ? 'badge-3d-success'
                                          : log.security_status === 'DENIED'
                                          ? 'badge-3d-danger'
                                          : 'badge-3d-light'
                                      }`}
                                    >
                                      {log.security_status}
                                    </span>
                                  </td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>

                    {/* Pagination Controls - 15 Rows per page */}
                    <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-sky-100 text-xs text-slate-600">
                      <div className="flex items-center gap-2">
                        <span>
                          Showing <strong className="text-slate-900">{totalRows === 0 ? 0 : startIndex + 1}</strong> to{' '}
                          <strong className="text-slate-900">{Math.min(startIndex + pageSize, totalRows)}</strong> of{' '}
                          <strong className="text-slate-900">{totalRows}</strong> records (15 per page)
                        </span>
                      </div>

                      {totalPages > 1 && (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setLogCurrentPage(1)}
                            disabled={activePage === 1}
                            className={`p-1.5 rounded border text-xs transition ${
                              activePage === 1
                                ? 'border-slate-200 text-slate-300 cursor-not-allowed bg-slate-50'
                                : 'border-sky-200 text-slate-700 hover:bg-sky-50 hover:border-sky-300'
                            }`}
                            title="First Page"
                          >
                            <ChevronFirst className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={() => setLogCurrentPage(prev => Math.max(prev - 1, 1))}
                            disabled={activePage === 1}
                            className={`px-2.5 py-1 rounded border text-xs font-medium transition flex items-center gap-1 ${
                              activePage === 1
                                ? 'border-slate-200 text-slate-300 cursor-not-allowed bg-slate-50'
                                : 'border-sky-200 text-slate-700 hover:bg-sky-50 hover:border-sky-300'
                            }`}
                          >
                            <ChevronLeft className="w-3.5 h-3.5" /> Previous
                          </button>

                          {/* Page Numbers */}
                          <div className="flex items-center gap-1 px-1">
                            {Array.from({ length: totalPages }, (_, i) => i + 1)
                              .filter(p => p === 1 || p === totalPages || Math.abs(p - activePage) <= 1)
                              .map((pageNum, idx, arr) => {
                                const showEllipsis = idx > 0 && pageNum - arr[idx - 1] > 1;
                                return (
                                  <React.Fragment key={pageNum}>
                                    {showEllipsis && <span className="px-1 text-slate-400">...</span>}
                                    <button
                                      type="button"
                                      onClick={() => setLogCurrentPage(pageNum)}
                                      className={`w-7 h-7 rounded text-xs font-bold transition ${
                                        pageNum === activePage
                                          ? 'bg-[#003366] text-white shadow-sm'
                                          : 'hover:bg-sky-50 text-slate-700 border border-transparent hover:border-sky-200'
                                      }`}
                                    >
                                      {pageNum}
                                    </button>
                                  </React.Fragment>
                                );
                              })}
                          </div>

                          <button
                            type="button"
                            onClick={() => setLogCurrentPage(prev => Math.min(prev + 1, totalPages))}
                            disabled={activePage === totalPages}
                            className={`px-2.5 py-1 rounded border text-xs font-medium transition flex items-center gap-1 ${
                              activePage === totalPages
                                ? 'border-slate-200 text-slate-300 cursor-not-allowed bg-slate-50'
                                : 'border-sky-200 text-slate-700 hover:bg-sky-50 hover:border-sky-300'
                            }`}
                          >
                            Next <ChevronRight className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={() => setLogCurrentPage(totalPages)}
                            disabled={activePage === totalPages}
                            className={`p-1.5 rounded border text-xs transition ${
                              activePage === totalPages
                                ? 'border-slate-200 text-slate-300 cursor-not-allowed bg-slate-50'
                                : 'border-sky-200 text-slate-700 hover:bg-sky-50 hover:border-sky-300'
                            }`}
                            title="Last Page"
                          >
                            <ChevronLast className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  </>
                );
              })()}
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* TAB 5: ID BADGES WITH QR CODES */}
        {/* ============================================================== */}
        {activeTab === 'badges' && (
          <div className="space-y-6">
            <div className="bg-white border border-sky-200 p-5 rounded-lg flex flex-col md:flex-row items-start md:items-center justify-between gap-4 shadow-sm">
              <div>
                <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                  <Contact className="w-5 h-5 text-sky-600" /> Employee QR Identity Cards
                </h2>
                <p className="text-sm text-slate-600 mt-1">
                  Unique scannable QR tokens mapped to personnel competence records for high-voltage testing &amp; maintenance.
                </p>
              </div>
              <button
                onClick={() => setShowAddModal(true)}
                className="px-4 py-2.5 btn-3d-primary text-white text-xs font-bold flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer shadow-sm rounded-lg"
              >
                <UserCheck className="w-4 h-4 shrink-0" />
                <span className="whitespace-nowrap">Add New Employee</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {employees.map(emp => (
                <BadgeCard
                  key={emp.emp_id}
                  emp={emp}
                  onScanSimulate={(id) => {
                    lookupEmployee(id);
                  }}
                />
              ))}
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* ADMIN PANEL: SYSTEM STAFF & ALL EMPLOYEE RECORDS MASTER VIEW   */}
        {/* ============================================================== */}
        {activeTab === 'admin' && (
          <div className="space-y-6 animate-in fade-in duration-200">
            {/* Top Admin Header */}
            <div className="bg-white border border-sky-200 p-5 rounded-2xl shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="badge-3d-danger px-2 py-0.5 text-xs font-mono font-bold">
                    SYSTEM ADMINISTRATOR CONSOLE
                  </span>
                  <span className="text-xs text-slate-500 font-mono">11 kV Substation Governance</span>
                </div>
                <h2 className="text-xl font-black text-slate-900 flex items-center gap-2">
                  <AdminShield className="w-5 h-5 text-purple-600" /> Personnel Administration: Supervisors &amp; Master Directory
                </h2>
                <p className="text-xs text-slate-600 mt-1">
                  System Administrator console to onboard, configure login PIN credentials, and manage all Substation Supervisors.
                </p>
              </div>

              {/* Action Buttons: single line, side-by-side */}
              <div className="flex items-center gap-2 shrink-0">
                {adminSubTab === 'staff' ? (
                  <button
                    onClick={() => setShowAddStaffModal(true)}
                    className="px-4 py-2.5 btn-3d-primary text-white text-xs font-bold flex items-center gap-2 cursor-pointer shadow-md whitespace-nowrap"
                  >
                    <UserPlus className="w-4 h-4" /> Add Supervisor
                  </button>
                ) : (
                  <button
                    onClick={() => setShowAddModal(true)}
                    className="px-4 py-2.5 btn-3d-primary text-white text-xs font-bold flex items-center gap-2 cursor-pointer shadow-md whitespace-nowrap"
                  >
                    <UserPlus className="w-4 h-4" /> Register New Employee
                  </button>
                )}
                <button
                  onClick={() => { loadStaff(); loadEmployees(); showNotification('Admin data refreshed', 'info'); }}
                  className="p-1.5 text-slate-400 hover:text-sky-600 active:rotate-180 transition-all duration-300 cursor-pointer shrink-0"
                  title="Refresh Admin Data"
                >
                  <RefreshCw className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* KPI Metrics Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div className="bg-white border border-sky-300 rounded-2xl p-4 shadow-sm flex items-center justify-between">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Supervisors</div>
                  <div className="text-2xl font-black text-sky-700 mt-1">
                    {staffList.filter(s => s.role === 'supervisor' && s.active).length}
                  </div>
                  <div className="text-[10px] text-slate-400 mt-0.5">Permit Issuing Authorities</div>
                </div>
                <div className="p-3 rounded-2xl bg-sky-50 text-sky-600">
                  <ShieldCheck className="w-6 h-6" />
                </div>
              </div>

              <div className="bg-white border border-purple-300 rounded-2xl p-4 shadow-sm flex items-center justify-between">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Registered Staff</div>
                  <div className="text-2xl font-black text-purple-700 mt-1">
                    {employees.length}
                  </div>
                  <div className="text-[10px] text-slate-400 mt-0.5">Total Employee Records</div>
                </div>
                <div className="p-3 rounded-2xl bg-purple-50 text-purple-600">
                  <Users className="w-6 h-6" />
                </div>
              </div>

              <div className="bg-white border border-amber-300 rounded-2xl p-4 shadow-sm flex items-center justify-between">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">11kV Certified</div>
                  <div className="text-2xl font-black text-amber-600 mt-1">
                    {employees.filter(e => e.authorized_11kv).length}
                  </div>
                  <div className="text-[10px] text-slate-400 mt-0.5">High-Voltage Certified</div>
                </div>
                <div className="p-3 rounded-2xl bg-amber-50 text-amber-600">
                  <Zap className="w-6 h-6" />
                </div>
              </div>
            </div>

            {/* Admin Sub Navigation Tabs & Search Bar */}
            <div className="bg-white border border-sky-200 p-3 sm:p-4 rounded-2xl shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 sm:gap-2 bg-sky-50/90 p-1 rounded-xl border border-sky-200 text-xs font-semibold overflow-x-auto no-scrollbar shrink-0">
                <button
                  onClick={() => setAdminSubTab('staff')}
                  className={`px-3.5 py-2 rounded-lg transition flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                    adminSubTab === 'staff'
                      ? 'btn-3d-primary text-white shadow-sm'
                      : 'text-slate-700 hover:text-sky-800'
                  }`}
                >
                  <Key className="w-3.5 h-3.5 shrink-0" />
                  <span className="whitespace-nowrap">Staff Management (Supervisors)</span>
                </button>
                <button
                  onClick={() => setAdminSubTab('employees')}
                  className={`px-3.5 py-2 rounded-lg transition flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                    adminSubTab === 'employees'
                      ? 'btn-3d-primary text-white shadow-sm'
                      : 'text-slate-700 hover:text-sky-800'
                  }`}
                >
                  <Contact className="w-3.5 h-3.5 shrink-0" />
                  <span className="whitespace-nowrap">All Employee Records Master</span>
                </button>
              </div>

              {/* Search */}
              <div className="flex items-center gap-2 shrink-0">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 absolute left-3 top-3 text-slate-400" />
                  <input
                    type="text"
                    value={adminSearchQuery}
                    onChange={e => setAdminSearchQuery(e.target.value)}
                    placeholder={adminSubTab === 'staff' ? "Search supervisor name, ID, PIN..." : "Search employee ID, name, dept..."}
                    className="inset-3d border border-slate-300/80 pl-8 pr-3 py-2 rounded-lg text-xs text-slate-800 focus:outline-none w-56 sm:w-64"
                  />
                </div>
              </div>
            </div>

            {/* TAB 1: SYSTEM STAFF MANAGEMENT (SUPERVISORS) */}
            {adminSubTab === 'staff' && (
              <div className="flex flex-col lg:flex-row gap-5 items-start w-full">
                {/* Left Side: Table */}
                <div className={`bg-white border border-sky-200 rounded-2xl shadow-sm overflow-hidden transition-all duration-300 min-w-0 ${selectedStaffDetail ? 'lg:flex-1' : 'w-full'}`}>
                  <div className="px-5 py-4 border-b border-sky-100 flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                        <Key className="w-4 h-4 text-sky-600" /> Configured Substation Supervisors
                      </h3>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Click on any row to open the employee profile card on the right side.
                      </p>
                    </div>
                    <span className="text-xs font-mono font-bold text-sky-800 bg-sky-50 px-2.5 py-1 rounded-lg border border-sky-200 shrink-0">
                      Total: {staffList.filter(s => s.role === 'supervisor').length} Active
                    </span>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs whitespace-nowrap">
                      <thead className="bg-sky-50/80 border-b border-sky-200/60 font-bold uppercase tracking-wider text-slate-700 text-[10px] whitespace-nowrap">
                        <tr>
                          <th className="px-4 py-3 whitespace-nowrap">Staff ID</th>
                          <th className="px-4 py-3 whitespace-nowrap">Full Name</th>
                          <th className="px-4 py-3 whitespace-nowrap">System Role</th>
                          <th className="px-4 py-3 whitespace-nowrap">Designation</th>
                          <th className="px-4 py-3 whitespace-nowrap">Contact</th>
                          <th className="px-4 py-3 whitespace-nowrap">Login PIN</th>
                          <th className="px-4 py-3 whitespace-nowrap">Status</th>
                          <th className="px-4 py-3 text-right whitespace-nowrap">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-sky-100 font-medium">
                        {staffList
                          .filter(s => adminStaffRoleFilter === 'all' || s.role === adminStaffRoleFilter)
                          .filter(s => {
                            if (!adminSearchQuery.trim()) return true;
                            const q = adminSearchQuery.toLowerCase();
                            return s.staff_id.toLowerCase().includes(q) ||
                              s.name.toLowerCase().includes(q) ||
                              s.designation.toLowerCase().includes(q) ||
                              (s.phone && s.phone.toLowerCase().includes(q)) ||
                              (s.email && s.email.toLowerCase().includes(q)) ||
                              s.pin.includes(q);
                          })
                          .map(staff => {
                            const isSelected = selectedStaffDetail?.staff_id === staff.staff_id;
                            return (
                              <tr
                                key={staff.staff_id}
                                onClick={() => setSelectedStaffDetail(isSelected ? null : staff)}
                                className={`cursor-pointer transition select-none ${
                                  isSelected
                                    ? 'bg-sky-100/90 border-l-4 border-l-sky-600 shadow-xs'
                                    : 'hover:bg-slate-50'
                                }`}
                              >
                                <td className="px-4 py-3.5 font-mono font-bold text-sky-700 whitespace-nowrap">
                                  {staff.staff_id}
                                </td>
                                <td className="px-4 py-3.5 font-bold text-slate-900 whitespace-nowrap">
                                  <div className="flex items-center gap-2.5 whitespace-nowrap">
                                    <div className="w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs text-white shadow-sm shrink-0 bg-sky-600">
                                      {staff.name.charAt(0)}
                                    </div>
                                    <span className="whitespace-nowrap">{staff.name}</span>
                                  </div>
                                </td>
                                <td className="px-4 py-3.5 whitespace-nowrap">
                                  <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase px-2 py-0.5 rounded-full border whitespace-nowrap bg-sky-100 text-sky-800 border-sky-300">
                                    <ShieldCheck className="w-3 h-3 text-sky-600" />
                                    {staff.role}
                                  </span>
                                </td>
                                <td className="px-4 py-3.5 text-slate-700 whitespace-nowrap">
                                  {staff.designation}
                                </td>
                                <td className="px-4 py-3.5 text-slate-600 text-[11px] whitespace-nowrap">
                                  {staff.phone ? (
                                    <span className="font-mono">{staff.phone}</span>
                                  ) : (
                                    staff.email ? <span>{staff.email}</span> : <span className="text-slate-400">-</span>
                                  )}
                                </td>
                                <td className="px-4 py-3.5 font-mono font-bold text-slate-800 whitespace-nowrap">
                                  <span className="bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                                    {staff.pin}
                                  </span>
                                </td>
                                <td className="px-4 py-3.5 whitespace-nowrap">
                                  <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold border whitespace-nowrap ${
                                    staff.active
                                      ? 'bg-sky-50 text-sky-700 border-sky-300 shadow-xs'
                                      : 'bg-slate-100 text-slate-600 border-slate-300'
                                  }`}>
                                    <span className={`w-1.5 h-1.5 rounded-full ${staff.active ? 'bg-sky-500 animate-pulse' : 'bg-slate-400'}`}></span>
                                    {staff.active ? 'Active' : 'Disabled'}
                                  </span>
                                </td>
                                <td className="px-4 py-3.5 text-right whitespace-nowrap" onClick={e => e.stopPropagation()}>
                                  <button
                                    onClick={() => handleDeleteStaff(staff.staff_id, staff.name)}
                                    className="p-2 btn-3d-danger text-white rounded-lg inline-flex items-center justify-center cursor-pointer transition hover:opacity-90 shadow-sm"
                                    title="Delete staff profile"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        {staffList.length === 0 && (
                          <tr>
                            <td colSpan={8} className="px-4 py-8 text-center text-slate-400">
                              No supervisor records loaded yet. Click "Add Supervisor" to add staff.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Right Side: Profile Card (Sky & Slate Theme) */}
                {selectedStaffDetail && (
                  <div className="w-full lg:w-[360px] xl:w-[380px] shrink-0 bg-white border border-sky-200 rounded-3xl shadow-xl overflow-hidden transition-all duration-300 animate-in fade-in slide-in-from-right-4">
                    {/* Top Sky Gradient Banner with Action Buttons */}
                    <div className="bg-gradient-to-br from-sky-600 via-sky-700 to-slate-800 p-4 pb-12 relative flex items-center justify-end gap-2 text-white">
                      <button
                        onClick={() => handleDeleteStaff(selectedStaffDetail.staff_id, selectedStaffDetail.name)}
                        className="px-3 py-1 bg-white text-rose-600 rounded-full text-xs font-bold flex items-center gap-1 shadow-sm hover:bg-rose-50 transition cursor-pointer"
                        title="Delete Personnel"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete</span>
                      </button>
                      <button
                        onClick={() => setSelectedStaffDetail(null)}
                        className="w-7 h-7 bg-white text-slate-600 hover:text-slate-900 rounded-full flex items-center justify-center shadow-sm transition cursor-pointer"
                        title="Close Card"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    {/* Centered Circular Avatar overlapping banner */}
                    <div className="flex flex-col items-center px-6 -mt-10 relative z-10 text-center">
                      <div className="w-20 h-20 rounded-full border-4 border-white shadow-lg bg-sky-100 flex items-center justify-center text-sky-800 text-2xl font-black">
                        {selectedStaffDetail.name.charAt(0)}
                      </div>

                      <h3 className="text-base font-black text-slate-900 mt-2.5">
                        {selectedStaffDetail.name}
                      </h3>
                      <p className="text-xs text-slate-500 font-medium">
                        {selectedStaffDetail.designation}
                      </p>
                      <span className="text-[11px] font-mono font-bold text-sky-700 mt-0.5">
                        {selectedStaffDetail.staff_id}
                      </span>

                      {/* Status / Timestamp Pill */}
                      <div className="w-full mt-3 bg-sky-50/80 border border-sky-200/70 rounded-xl py-2 px-3 text-center">
                        <div className="text-[10px] text-sky-900 font-medium">
                          System Role: <span className="font-bold uppercase tracking-wider">{selectedStaffDetail.role}</span>
                        </div>
                        <div className="text-[9px] text-sky-600 font-mono mt-0.5">
                          Status: {selectedStaffDetail.active ? 'Active & Authorized' : 'Disabled'}
                        </div>
                      </div>
                    </div>

                    {/* Personal Information Details List */}
                    <div className="p-5 pt-4 space-y-3 text-xs">
                      <div className="text-xs font-black text-slate-900 pb-1 border-b border-slate-100">
                        Personal information
                      </div>

                      <div className="flex items-center justify-between text-slate-600 py-0.5">
                        <span className="text-slate-400 font-medium">Email</span>
                        <div className="flex items-center gap-1.5 font-medium text-slate-800">
                          <span>{selectedStaffDetail.email || 'supervisor@substation.gov'}</span>
                          <button
                            onClick={() => {
                              navigator.clipboard.writeText(selectedStaffDetail.email || 'supervisor@substation.gov');
                              showNotification('Copied email to clipboard', 'info');
                            }}
                            className="text-slate-400 hover:text-sky-600"
                            title="Copy email"
                          >
                            <Copy className="w-3 h-3" />
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-slate-600 py-0.5">
                        <span className="text-slate-400 font-medium">Contact</span>
                        <span className="font-mono font-medium text-slate-800">{selectedStaffDetail.phone || '+91-9876789654'}</span>
                      </div>

                      <div className="flex items-center justify-between text-slate-600 py-0.5">
                        <span className="text-slate-400 font-medium">Staff ID</span>
                        <div className="flex items-center gap-1.5 font-mono font-bold text-slate-800">
                          <span>{selectedStaffDetail.staff_id}</span>
                          <button
                            onClick={() => {
                              navigator.clipboard.writeText(selectedStaffDetail.staff_id);
                              showNotification('Copied Staff ID', 'info');
                            }}
                            className="text-slate-400 hover:text-sky-600"
                            title="Copy Staff ID"
                          >
                            <Copy className="w-3 h-3" />
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-slate-600 py-0.5">
                        <span className="text-slate-400 font-medium">Login PIN</span>
                        <div className="flex items-center gap-1.5 font-mono font-bold text-slate-800">
                          <span className="bg-slate-100 px-2 py-0.5 rounded border border-slate-200">{selectedStaffDetail.pin}</span>
                          <button
                            onClick={() => {
                              navigator.clipboard.writeText(selectedStaffDetail.pin);
                              showNotification('Copied PIN to clipboard', 'info');
                            }}
                            className="text-slate-400 hover:text-sky-600"
                            title="Copy PIN"
                          >
                            <Copy className="w-3 h-3" />
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-slate-600 py-0.5">
                        <span className="text-slate-400 font-medium">Substation Portal</span>
                        <span className="font-medium text-slate-800">11 kV Switchyard Control</span>
                      </div>

                      <div className="flex items-center justify-between text-slate-600 py-0.5">
                        <span className="text-slate-400 font-medium">Authorization</span>
                        <span className="font-bold text-sky-700 bg-sky-50 px-2 py-0.5 rounded border border-sky-200 text-[10px]">
                          Permit Issuing Desk
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* TAB 2: ALL EMPLOYEE RECORDS MASTER DIRECTORY */}
            {adminSubTab === 'employees' && (
              <div className="flex flex-col lg:flex-row gap-5 items-start w-full">
                {/* Left Side: Table */}
                <div className={`bg-white border border-sky-200 rounded-2xl shadow-sm overflow-hidden transition-all duration-300 min-w-0 ${selectedEmployeeDetail ? 'lg:flex-1' : 'w-full'}`}>
                  <div className="px-5 py-4 border-b border-sky-100 flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                        <Contact className="w-4 h-4 text-sky-600" /> Master Employee Access Directory
                      </h3>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Click on any employee row to open the complete digital profile card on the right side.
                      </p>
                    </div>
                    <span className="text-xs font-mono font-bold text-sky-800 bg-sky-50 px-2.5 py-1 rounded-lg border border-sky-200 shrink-0">
                      Total: {employees.length} Records
                    </span>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs whitespace-nowrap">
                      <thead className="bg-sky-50/80 border-b border-sky-200/60 font-bold uppercase tracking-wider text-slate-700 text-[10px] whitespace-nowrap">
                        <tr>
                          <th className="px-4 py-3 whitespace-nowrap">Emp ID</th>
                          <th className="px-4 py-3 whitespace-nowrap">Employee Name</th>
                          <th className="px-4 py-3 whitespace-nowrap">Department</th>
                          <th className="px-4 py-3 whitespace-nowrap">Role / Designation</th>
                          <th className="px-4 py-3 whitespace-nowrap">Phone</th>
                          <th className="px-4 py-3 whitespace-nowrap">11kV Certification</th>
                          <th className="px-4 py-3 whitespace-nowrap">QR Token</th>
                          <th className="px-4 py-3 text-right whitespace-nowrap">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-sky-100 font-medium">
                        {employees
                          .filter(emp => {
                            if (!adminSearchQuery.trim()) return true;
                            const q = adminSearchQuery.toLowerCase();
                            return emp.emp_id.toLowerCase().includes(q) ||
                              emp.name.toLowerCase().includes(q) ||
                              emp.department.toLowerCase().includes(q) ||
                              emp.role.toLowerCase().includes(q) ||
                              (emp.phone && emp.phone.toLowerCase().includes(q));
                          })
                          .map(emp => {
                            const isSelected = selectedEmployeeDetail?.emp_id === emp.emp_id;
                            return (
                              <tr
                                key={emp.emp_id}
                                onClick={() => setSelectedEmployeeDetail(isSelected ? null : emp)}
                                className={`cursor-pointer transition select-none ${
                                  isSelected
                                    ? 'bg-sky-100/90 border-l-4 border-l-purple-600 shadow-xs'
                                    : 'hover:bg-slate-50'
                                }`}
                              >
                                <td className="px-4 py-3.5 font-mono font-bold text-sky-700 whitespace-nowrap">
                                  {emp.emp_id}
                                </td>
                                <td className="px-4 py-3.5 font-bold text-slate-900 whitespace-nowrap">
                                  <div className="flex items-center gap-2.5 whitespace-nowrap">
                                    <div className="w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs text-white shadow-sm shrink-0 bg-purple-600">
                                      {emp.name.charAt(0)}
                                    </div>
                                    <span className="whitespace-nowrap">{emp.name}</span>
                                  </div>
                                </td>
                                <td className="px-4 py-3.5 text-slate-700 whitespace-nowrap">
                                  {emp.department}
                                </td>
                                <td className="px-4 py-3.5 text-slate-700 whitespace-nowrap">
                                  {emp.role}
                                </td>
                                <td className="px-4 py-3.5 font-mono text-slate-600 text-[11px] whitespace-nowrap">
                                  {emp.phone || '-'}
                                </td>
                                <td className="px-4 py-3.5 whitespace-nowrap">
                                  <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-0.5 rounded-full whitespace-nowrap ${
                                    emp.authorized_11kv ? 'badge-3d-success' : 'badge-3d-danger'
                                  }`}>
                                    {emp.authorized_11kv ? <Check className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
                                    {emp.authorized_11kv ? '11kV Certified' : 'Unauthorized'}
                                  </span>
                                </td>
                                <td className="px-4 py-3.5 font-mono text-[10px] text-slate-500 whitespace-nowrap">
                                  {emp.qr_code}
                                </td>
                                <td className="px-4 py-3.5 text-right whitespace-nowrap" onClick={e => e.stopPropagation()}>
                                  <button
                                    onClick={() => handleDeleteEmployee(emp.emp_id, emp.name)}
                                    className="p-2 btn-3d-danger text-white rounded-lg inline-flex items-center justify-center cursor-pointer transition hover:opacity-90 shadow-sm"
                                    title="Delete employee record"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        {employees.length === 0 && (
                          <tr>
                            <td colSpan={8} className="px-4 py-8 text-center text-slate-400">
                              No employee records found. Click "Register New Employee" to add one.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Right Side: Employee Profile Card (Sky & Purple Theme) */}
                {selectedEmployeeDetail && (
                  <div className="w-full lg:w-[360px] xl:w-[380px] shrink-0 bg-white border border-purple-200 rounded-3xl shadow-xl overflow-hidden transition-all duration-300 animate-in fade-in slide-in-from-right-4">
                    {/* Top Purple-Sky Gradient Banner with Action Buttons */}
                    <div className="bg-gradient-to-br from-purple-700 via-indigo-700 to-sky-700 p-4 pb-12 relative flex items-center justify-end gap-2 text-white">
                      <button
                        onClick={() => handleDeleteEmployee(selectedEmployeeDetail.emp_id, selectedEmployeeDetail.name)}
                        className="px-3 py-1 bg-white text-rose-600 rounded-full text-xs font-bold flex items-center gap-1 shadow-sm hover:bg-rose-50 transition cursor-pointer"
                        title="Delete Employee Record"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete</span>
                      </button>
                      <button
                        onClick={() => setSelectedEmployeeDetail(null)}
                        className="w-7 h-7 bg-white text-slate-600 hover:text-slate-900 rounded-full flex items-center justify-center shadow-sm transition cursor-pointer"
                        title="Close Card"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    {/* Centered Circular Avatar overlapping banner */}
                    <div className="flex flex-col items-center px-6 -mt-10 relative z-10 text-center">
                      <div className="w-20 h-20 rounded-full border-4 border-white shadow-lg bg-purple-100 flex items-center justify-center text-purple-800 text-2xl font-black">
                        {selectedEmployeeDetail.name.charAt(0)}
                      </div>

                      <h3 className="text-base font-black text-slate-900 mt-2.5">
                        {selectedEmployeeDetail.name}
                      </h3>
                      <p className="text-xs text-slate-500 font-medium">
                        {selectedEmployeeDetail.role} &bull; {selectedEmployeeDetail.department}
                      </p>
                      <span className="text-[11px] font-mono font-bold text-purple-700 mt-0.5">
                        {selectedEmployeeDetail.emp_id}
                      </span>

                      {/* Status / Timestamp Pill */}
                      <div className="w-full mt-3 bg-sky-50/80 border border-sky-200/70 rounded-xl py-2 px-3 text-center">
                        <div className="text-[10px] text-sky-900 font-medium">
                          11kV Certification: <span className="font-bold">{selectedEmployeeDetail.authorized_11kv ? 'High-Voltage Certified' : 'Low-Voltage Only'}</span>
                        </div>
                        <div className="text-[9px] text-sky-600 font-mono mt-0.5">
                          Department: {selectedEmployeeDetail.department}
                        </div>
                      </div>
                    </div>

                    {/* Personal Information Details List */}
                    <div className="p-5 pt-4 space-y-3 text-xs">
                      <div className="text-xs font-black text-slate-900 pb-1 border-b border-slate-100">
                        Personal information
                      </div>

                      <div className="flex items-center justify-between text-slate-600 py-0.5">
                        <span className="text-slate-400 font-medium">Email</span>
                        <div className="flex items-center gap-1.5 font-medium text-slate-800">
                          <span>{selectedEmployeeDetail.email || 'employee@substation.gov'}</span>
                          <button
                            onClick={() => {
                              navigator.clipboard.writeText(selectedEmployeeDetail.email || 'employee@substation.gov');
                              showNotification('Copied email to clipboard', 'info');
                            }}
                            className="text-slate-400 hover:text-sky-600"
                            title="Copy email"
                          >
                            <Copy className="w-3 h-3" />
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-slate-600 py-0.5">
                        <span className="text-slate-400 font-medium">Contact</span>
                        <span className="font-mono font-medium text-slate-800">{selectedEmployeeDetail.phone || '+91-9848011221'}</span>
                      </div>

                      <div className="flex items-center justify-between text-slate-600 py-0.5">
                        <span className="text-slate-400 font-medium">Employee ID</span>
                        <div className="flex items-center gap-1.5 font-mono font-bold text-slate-800">
                          <span>{selectedEmployeeDetail.emp_id}</span>
                          <button
                            onClick={() => {
                              navigator.clipboard.writeText(selectedEmployeeDetail.emp_id);
                              showNotification('Copied Employee ID', 'info');
                            }}
                            className="text-slate-400 hover:text-sky-600"
                            title="Copy Employee ID"
                          >
                            <Copy className="w-3 h-3" />
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-slate-600 py-0.5">
                        <span className="text-slate-400 font-medium">QR Token</span>
                        <div className="flex items-center gap-1.5 font-mono font-bold text-slate-800">
                          <span className="bg-slate-100 px-2 py-0.5 rounded border border-slate-200">{selectedEmployeeDetail.qr_code}</span>
                          <button
                            onClick={() => {
                              navigator.clipboard.writeText(selectedEmployeeDetail.qr_code);
                              showNotification('Copied QR token to clipboard', 'info');
                            }}
                            className="text-slate-400 hover:text-sky-600"
                            title="Copy QR token"
                          >
                            <Copy className="w-3 h-3" />
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-slate-600 py-0.5">
                        <span className="text-slate-400 font-medium">Work Area</span>
                        <span className="font-medium text-slate-800">11 kV Feeder &amp; Transformer Yard</span>
                      </div>

                      <div className="flex items-center justify-between text-slate-600 py-0.5">
                        <span className="text-slate-400 font-medium">Certification</span>
                        <span className={`font-bold px-2 py-0.5 rounded border text-[10px] ${
                          selectedEmployeeDetail.authorized_11kv ? 'bg-sky-50 text-sky-700 border-sky-200' : 'bg-rose-50 text-rose-700 border-rose-200'
                        }`}>
                          {selectedEmployeeDetail.authorized_11kv ? 'High Voltage Certified' : 'Uncertified'}
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* ============================================================== */}
        {/* TAB 6: AUTHORIZED ELECTRICAL ENGINEERS MANAGEMENT */}
        {/* ============================================================== */}
        {activeTab === 'authorized_engineers' && (
          <div className="space-y-6">
            <div className="bg-white border border-sky-200 p-5 rounded-lg flex flex-col md:flex-row items-start md:items-center justify-between gap-4 shadow-sm">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="badge-3d-sky px-2 py-0.5 text-xs font-mono font-bold">
                    OFFICIAL SIGNING AUTHORITY
                  </span>
                  <span className="text-xs text-slate-500 font-mono">11 kV Work Permit Issuing Officers</span>
                </div>
                <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                  <UserCheck className="w-5 h-5 text-sky-600" /> Authorized Electrical Engineers
                </h2>
                <p className="text-xs text-slate-600 mt-1">
                  All engineers listed here will directly appear in the <strong className="text-sky-800">"Authorized Electrical Engineer for Approval"</strong> dropdown on the access request form.
                </p>
              </div>
              <button
                onClick={() => setShowAddEngineerModal(true)}
                className="px-4 py-2.5 btn-3d-primary text-white text-xs font-bold flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer shadow-sm rounded-lg"
              >
                <UserCheck className="w-4 h-4 shrink-0" />
                <span className="whitespace-nowrap">Add Authorized Engineer</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {engineers.map(eng => (
                <div
                  key={eng.engineer_id}
                  className="bg-white border border-sky-200 rounded-lg p-5 shadow-sm hover:shadow-md transition flex flex-col justify-between relative overflow-hidden"
                >
                  <div className="absolute top-0 right-0 left-0 hazard-stripe h-1.5"></div>
                  <div className="mt-2 space-y-3">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-12 rounded-lg bg-sky-50 border border-sky-200 flex items-center justify-center text-sky-600 shadow-sm">
                          <UserCheck className="w-6 h-6" />
                        </div>
                        <div>
                          <span className="badge-3d-success text-[10px] font-mono px-2 py-0.5 font-bold">
                            LEVEL-3 PERMIT AUTHORITY
                          </span>
                          <h3 className="text-base font-bold text-slate-900 mt-1">{eng.name}</h3>
                          <p className="text-xs text-sky-700 font-mono font-semibold">{eng.engineer_id}</p>
                        </div>
                      </div>
                    </div>

                    <div className="bg-sky-50/50 p-3 rounded-lg border border-sky-100 text-xs space-y-1.5">
                      <div className="text-slate-700">
                        <strong className="text-slate-900">Designation:</strong> {eng.designation}
                      </div>
                      {eng.email && (
                        <div className="text-slate-600 truncate">
                          <strong className="text-slate-900">Email:</strong> {eng.email}
                        </div>
                      )}
                      {eng.phone && (
                        <div className="text-slate-600 font-mono">
                          <strong className="text-slate-900">Phone:</strong> {eng.phone}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-sky-100 flex items-center justify-between text-xs">
                    <span className="text-emerald-700 font-bold flex items-center gap-1 text-[11px]">
                      <Check className="w-3.5 h-3.5 text-emerald-600" /> Active in Form Dropdown
                    </span>
                    <button
                      onClick={() => {
                        setSelectedEngineerId(eng.engineer_id);
                        showNotification(`Selected ${eng.name} for Access Approval!`, 'info');
                      }}
                      className="px-3 py-1 btn-3d-light text-slate-700 font-bold text-[11px]"
                    >
                      Select in Form
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

      </main>

      {/* Modal for Adding New Supervisor Staff */}
      {showAddStaffModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-sky-200 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-sky-100 pb-3">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <AdminShield className="w-5 h-5 text-purple-600" /> Onboard New Substation Supervisor
              </h3>
              <button onClick={() => setShowAddStaffModal(false)} className="text-slate-400 hover:text-slate-600">
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-700 mb-1 font-semibold">
                  Staff Role
                </label>
                <div className="bg-sky-50/80 p-2 rounded-xl border border-sky-200 flex items-center gap-2 text-sky-800 font-bold">
                  <ShieldCheck className="w-4 h-4 text-sky-600" />
                  <span>Substation Supervisor (Permit Issuing Authority)</span>
                </div>
              </div>

              <div>
                <label className="block text-slate-700 mb-1 font-semibold">
                  Staff ID <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={newStaffForm.staff_id}
                  onChange={e => setNewStaffForm({ ...newStaffForm, staff_id: e.target.value })}
                  placeholder="e.g. SUP-503"
                  className="w-full inset-3d border border-slate-300/80 rounded-lg px-3 py-2 text-slate-800 font-mono focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-700 mb-1 font-semibold">
                  Full Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={newStaffForm.name}
                  onChange={e => setNewStaffForm({ ...newStaffForm, name: e.target.value })}
                  placeholder="e.g. Er. K. V. Sharma"
                  className="w-full inset-3d border border-slate-300/80 rounded-lg px-3 py-2 text-slate-800 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-700 mb-1 font-semibold">
                  Designation <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={newStaffForm.designation}
                  onChange={e => setNewStaffForm({ ...newStaffForm, designation: e.target.value })}
                  placeholder="e.g. Assistant Executive Engineer (11kV)"
                  className="w-full inset-3d border border-slate-300/80 rounded-lg px-3 py-2 text-slate-800 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-slate-700 mb-1 font-semibold">
                    Login PIN <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={newStaffForm.pin}
                    onChange={e => setNewStaffForm({ ...newStaffForm, pin: e.target.value })}
                    placeholder="e.g. 1234 or 5678"
                    className="w-full inset-3d border border-slate-300/80 rounded-lg px-3 py-2 text-slate-800 font-mono focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 mb-1 font-semibold">Phone Number</label>
                  <input
                    type="text"
                    value={newStaffForm.phone}
                    onChange={e => setNewStaffForm({ ...newStaffForm, phone: e.target.value })}
                    placeholder="e.g. +91-9876543210"
                    className="w-full inset-3d border border-slate-300/80 rounded-lg px-3 py-2 text-slate-800 font-mono focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-700 mb-1 font-semibold">Email ID (Optional)</label>
                <input
                  type="email"
                  value={newStaffForm.email}
                  onChange={e => setNewStaffForm({ ...newStaffForm, email: e.target.value })}
                  placeholder="e.g. staff@powergrid.in"
                  className="w-full inset-3d border border-slate-300/80 rounded-lg px-3 py-2 text-slate-800 focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="staff-active-check"
                  checked={newStaffForm.active}
                  onChange={e => setNewStaffForm({ ...newStaffForm, active: e.target.checked })}
                  className="text-sky-600 rounded"
                />
                <label htmlFor="staff-active-check" className="text-slate-700 font-semibold cursor-pointer">
                  Account Active (Enabled for Substation Login)
                </label>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-sky-100">
              <button
                onClick={() => setShowAddStaffModal(false)}
                className="px-4 py-2 rounded-xl bg-slate-100 text-slate-600 text-xs font-semibold hover:bg-slate-200 transition"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveStaff}
                className="px-4 py-2.5 rounded-xl btn-3d-primary text-white text-xs font-bold shadow-sm transition"
              >
                Save Staff Profile
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal for Registering New Employee */}
      {showAddModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-sky-200 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-sky-100 pb-3">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Contact className="w-5 h-5 text-sky-600" /> Register Employee for 11 kV Substation
              </h3>
              <button onClick={() => setShowAddModal(false)} className="text-slate-400 hover:text-slate-600">
                <XCircle className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-600 mb-1 font-semibold">Employee ID</label>
                <input
                  type="text"
                  value={newEmpForm.emp_id}
                  onChange={e => setNewEmpForm({ ...newEmpForm, emp_id: e.target.value })}
                  placeholder="e.g. EMP1006"
                  className="w-full inset-3d border border-slate-300/80 px-3 py-2 text-slate-800 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-slate-600 mb-1 font-semibold">Full Name</label>
                <input
                  type="text"
                  value={newEmpForm.name}
                  onChange={e => setNewEmpForm({ ...newEmpForm, name: e.target.value })}
                  placeholder="e.g. K. Ravi Teja"
                  className="w-full inset-3d border border-slate-300/80 px-3 py-2 text-slate-800 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-slate-600 mb-1 font-semibold">Email ID</label>
                <input
                  type="email"
                  value={newEmpForm.email}
                  onChange={e => setNewEmpForm({ ...newEmpForm, email: e.target.value })}
                  placeholder="e.g. ravi.teja@powergrid.in"
                  className="w-full inset-3d border border-slate-300/80 px-3 py-2 text-slate-800 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-slate-600 mb-1 font-semibold">Department</label>
                <select
                  value={newEmpForm.department}
                  onChange={e => setNewEmpForm({ ...newEmpForm, department: e.target.value })}
                  className="w-full inset-3d border border-slate-300/80 px-3 py-2 text-slate-800 focus:outline-none"
                >
                  <option value="Substation Maintenance">Substation Maintenance</option>
                  <option value="Testing & Commissioning">Testing & Commissioning</option>
                  <option value="Preventive Maintenance">Preventive Maintenance</option>
                  <option value="Heavy Equipment Ops">Heavy Equipment Ops</option>
                  <option value="Instrumentation & Control">Instrumentation & Control</option>
                  <option value="Safety & Audit">Safety & Audit</option>
                </select>
              </div>
              <div>
                <label className="block text-slate-600 mb-1 font-semibold">Role / Job Title</label>
                <input
                  type="text"
                  value={newEmpForm.role}
                  onChange={e => setNewEmpForm({ ...newEmpForm, role: e.target.value })}
                  placeholder="e.g. Relay Test Engineer"
                  className="w-full inset-3d border border-slate-300/80 px-3 py-2 text-slate-800 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-slate-600 mb-1 font-semibold">Phone Number</label>
                <input
                  type="text"
                  value={newEmpForm.phone}
                  onChange={e => setNewEmpForm({ ...newEmpForm, phone: e.target.value })}
                  placeholder="e.g. +91-9876543210"
                  className="w-full inset-3d border border-slate-300/80 px-3 py-2 text-slate-800 focus:outline-none"
                />
              </div>
              <div className="flex items-center gap-2 pt-2">
                <input
                  type="checkbox"
                  id="new-auth-check"
                  checked={newEmpForm.authorized_11kv}
                  onChange={e => setNewEmpForm({ ...newEmpForm, authorized_11kv: e.target.checked })}
                  className="text-sky-600 focus:ring-0 rounded"
                />
                <label htmlFor="new-auth-check" className="text-slate-700 font-semibold cursor-pointer">
                  Certified for 11 kV Substation Access
                </label>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-sky-100">
              <button
                onClick={() => setShowAddModal(false)}
                className="px-4 py-2 rounded-xl bg-slate-100 text-slate-600 text-xs font-semibold hover:bg-slate-200 transition"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveEmployee}
                className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold shadow-sm transition"
              >
                Register Employee
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal for Adding New Authorized Electrical Engineer */}
      {showAddEngineerModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-sky-200 rounded-xl max-w-md w-full p-5 sm:p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-sky-100 pb-3">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <UserCheck className="w-5 h-5 text-sky-600" /> Add Authorized Electrical Engineer
              </h3>
              <button onClick={() => setShowAddEngineerModal(false)} className="text-slate-400 hover:text-slate-600">
                <XCircle className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-600 mb-1 font-semibold">Engineer ID <span className="text-red-500">*</span></label>
                <input
                  type="text"
                  value={newEngineerForm.engineer_id}
                  onChange={e => setNewEngineerForm({ ...newEngineerForm, engineer_id: e.target.value })}
                  placeholder="e.g. ENG503"
                  className="w-full inset-3d border border-slate-300/80 px-3 py-2 text-slate-800 rounded-md focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-slate-600 mb-1 font-semibold">Engineer Full Name <span className="text-red-500">*</span></label>
                <input
                  type="text"
                  value={newEngineerForm.name}
                  onChange={e => setNewEngineerForm({ ...newEngineerForm, name: e.target.value })}
                  placeholder="e.g. Er. K. V. S. N. Murthy"
                  className="w-full inset-3d border border-slate-300/80 px-3 py-2 text-slate-800 rounded-md focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-slate-600 mb-1 font-semibold">Designation / Role <span className="text-red-500">*</span></label>
                <input
                  type="text"
                  value={newEngineerForm.designation}
                  onChange={e => setNewEngineerForm({ ...newEngineerForm, designation: e.target.value })}
                  placeholder="e.g. Executive Engineer (Substation Protection & Safety)"
                  className="w-full inset-3d border border-slate-300/80 px-3 py-2 text-slate-800 rounded-md focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-slate-600 mb-1 font-semibold">Official Email ID</label>
                <input
                  type="email"
                  value={newEngineerForm.email}
                  onChange={e => setNewEngineerForm({ ...newEngineerForm, email: e.target.value })}
                  placeholder="e.g. murthy.eng@powergrid.in"
                  className="w-full inset-3d border border-slate-300/80 px-3 py-2 text-slate-800 rounded-md focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-slate-600 mb-1 font-semibold">Phone Number</label>
                <input
                  type="text"
                  value={newEngineerForm.phone}
                  onChange={e => setNewEngineerForm({ ...newEngineerForm, phone: e.target.value })}
                  placeholder="e.g. +91-9440334455"
                  className="w-full inset-3d border border-slate-300/80 px-3 py-2 text-slate-800 rounded-md focus:outline-none"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-sky-100">
              <button
                onClick={() => setShowAddEngineerModal(false)}
                className="px-4 py-2 btn-3d-light text-slate-700 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                onClick={async () => {
                  if (!newEngineerForm.engineer_id || !newEngineerForm.name || !newEngineerForm.designation) {
                    showNotification('Please fill in Engineer ID, Name, and Designation', 'warning');
                    return;
                  }
                  try {
                    const res = await apiFetch('/api/engineers', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify(newEngineerForm)
                    });
                    const data = await res.json();
                    if (res.ok) {
                      showNotification(`Engineer ${data.name} added! Now available in Approval dropdown.`, 'success');
                      setShowAddEngineerModal(false);
                      setNewEngineerForm({ engineer_id: '', name: '', designation: '', email: '', phone: '' });
                      loadEngineers();
                    } else {
                      showNotification(data.detail || 'Could not save engineer', 'danger');
                    }
                  } catch (e) {
                    showNotification('Error creating engineer', 'danger');
                  }
                }}
                className="px-4 py-2 btn-3d-primary text-white text-xs font-bold"
              >
                Add Engineer to Authority List
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Live Webcam QR Scanner Modal */}
      {showCameraModal && (
        <div className="fixed inset-0 bg-slate-900/70 backdrop-blur-sm z-50 flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white border border-sky-300 rounded-2xl max-w-sm sm:max-w-md w-full p-4 sm:p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-sky-100 pb-3">
              <div className="flex items-center gap-2">
                <Camera className="w-5 h-5 text-sky-600 animate-pulse" />
                <h3 className="text-base font-bold text-slate-900">
                  {cameraTargetMode === 'request' ? 'Scan Employee QR Badge' : 'Gate Check-In / Exit QR Scan'}
                </h3>
              </div>
              <button 
                onClick={stopCameraScanner}
                className="text-slate-400 hover:text-slate-700 p-1 rounded-lg hover:bg-slate-100 transition"
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            <div className="text-xs text-slate-500 text-center">
              Hold the printed ID badge or employee QR screen inside the viewfinder.
            </div>

            {/* Video preview viewport */}
            <div className="rounded-2xl overflow-hidden border-2 border-sky-400 shadow-inner bg-slate-950 relative aspect-square w-full max-w-[280px] sm:max-w-[320px] mx-auto flex items-center justify-center">
              <div id="camera-qr-reader" className="w-full h-full"></div>
            </div>

            <div className="flex justify-between items-center pt-2 border-t border-sky-100 text-xs">
              <span className="text-slate-400 font-mono">11 kV Optical Scanner</span>
              <button
                onClick={stopCameraScanner}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold transition"
              >
                Close Camera
              </button>
            </div>
          </div>
        </div>
      )}

        {/* Footer */}
        <footer className="bg-white border-t border-sky-200 py-4 text-center text-xs text-slate-500 shadow-inner mt-6">
          <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
            <span>11 kV Substation Digital Access System &bull; Safety &amp; Interlock Management</span>
            <span className="text-slate-600 font-medium">High-Voltage Electrical Safety &amp; Compliance</span>
          </div>
        </footer>
      </div>
    </div>
  </div>
  );
}

// Badge Card with Canvas QR Rendering
function BadgeCard({ emp, onScanSimulate }: { emp: Employee; onScanSimulate: (id: string) => void }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (canvasRef.current) {
      QRCodeLib.toCanvas(canvasRef.current, emp.qr_code, {
        width: 80,
        margin: 1,
        color: { dark: '#0284c7', light: '#ffffff' }
      }, (err) => {
        if (err) console.error(err);
      });
    }
  }, [emp.qr_code]);

  return (
    <div className="bg-white border border-sky-200 rounded-lg p-5 shadow-sm hover:shadow-md transition flex flex-col justify-between relative overflow-hidden">
      <div className="absolute top-0 right-0 left-0 hazard-stripe h-1.5"></div>
      <div className="flex items-start justify-between mt-2">
        <div>
          <span
            className={`text-[10px] font-mono px-2 py-0.5 font-bold ${
              emp.authorized_11kv
                ? 'badge-3d-success'
                : 'badge-3d-danger'
            }`}
          >
            {emp.authorized_11kv ? '11kV CERTIFIED' : 'UNAUTHORIZED'}
          </span>
          <h3 className="text-base font-bold text-slate-900 mt-1.5">{emp.name}</h3>
          <p className="text-xs text-sky-700 font-mono font-semibold">{emp.emp_id}</p>
          <p className="text-xs text-slate-600">{emp.role}</p>
          <p className="text-xs text-slate-500 flex items-center gap-1 mt-1">
            <Building className="w-3.5 h-3.5 text-sky-600" /> {emp.department}
          </p>
        </div>
        <div className="bg-white p-2 rounded-md shrink-0 border border-sky-100 shadow-sm">
          <canvas ref={canvasRef} />
        </div>
      </div>

      <div className="mt-4 pt-3 border-t border-sky-100 flex items-center justify-between text-xs">
        <span className="text-slate-500 font-mono text-[10px]">QR: {emp.qr_code}</span>
        <button
          onClick={() => onScanSimulate(emp.emp_id)}
          className="px-3 py-1 btn-3d-primary text-white font-bold text-[11px] flex items-center gap-1"
        >
          <QrCode className="w-3.5 h-3.5" /> Scan Badge
        </button>
      </div>
    </div>
  );
}
