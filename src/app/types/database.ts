export type ShareholderStatus = 'checked_in' | 'checked_out' | 'on_leave';
export type TimeLogAction = 'check_in' | 'check_out';
export type LeaveType = 'Vacation' | 'Sick' | 'Personal';
export type LeaveStatus = 'pending' | 'approved';

export interface Shareholder {
  id: string;
  name: string;
  avatar_color: string;
  pin_code: string;
  annual_leave_quota: number;
  current_status: ShareholderStatus;
  last_status_at: string | null;
  created_at: string;
}

export interface TimeLog {
  id: string;
  shareholder_id: string;
  action: TimeLogAction;
  logged_at: string;
  note: string | null;
}

export interface Shift {
  id: string;
  shareholder_id: string;
  shift_date: string;
  start_time: string;
  end_time: string;
  role_label: string;
  updated_by: string | null;
  created_at: string;
}

export interface LeaveRequest {
  id: string;
  shareholder_id: string;
  leave_type: LeaveType;
  start_date: string;
  end_date: string;
  days_count: number;
  reason: string | null;
  status: LeaveStatus;
  approved_by: string | null;
  created_at: string;
}