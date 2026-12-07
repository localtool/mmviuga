'use client';

import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import { getSavedShareholderId, setSavedShareholderId, clearSavedShareholderId } from '@/lib/auth';

const fetchShareholders = () =>
  supabase.from('shareholders').select('*').order('created_at', { ascending: true });
const fetchShifts = () =>
  supabase.from('shifts').select('*').order('shift_date', { ascending: true }).order('start_time', { ascending: true });
const fetchLeaves = () =>
  supabase.from('leaves').select('*').order('start_date', { ascending: false });
const fetchTimeLogs = () =>
  supabase.from('time_logs').select('*').order('logged_at', { ascending: false }).limit(20);

type Shareholder = NonNullable<Awaited<ReturnType<typeof fetchShareholders>>['data']>[number];
type Shift = NonNullable<Awaited<ReturnType<typeof fetchShifts>>['data']>[number];
type LeaveRequest = NonNullable<Awaited<ReturnType<typeof fetchLeaves>>['data']>[number];
type TimeLog = NonNullable<Awaited<ReturnType<typeof fetchTimeLogs>>['data']>[number];

interface TeamContextValue {
  shareholders: Shareholder[];
  shifts: Shift[];
  leaves: LeaveRequest[];
  recentLogs: TimeLog[];
  currentUser: Shareholder | null;
  loading: boolean;
  isSwitchingUser: boolean;
  loginWithPin: (shareholderId: string, pin: string) => boolean;
  openSwitchUser: () => void;
  closeSwitchUser: () => void;
  logout: () => void;
  refreshAll: () => Promise<void>;
}

const TeamContext = createContext<TeamContextValue | undefined>(undefined);

export function TeamProvider({ children }: { children: React.ReactNode }) {
  const [shareholders, setShareholders] = useState<Shareholder[]>([]);
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [leaves, setLeaves] = useState<LeaveRequest[]>([]);
  const [recentLogs, setRecentLogs] = useState<TimeLog[]>([]);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [isSwitchingUser, setIsSwitchingUser] = useState(false);

  const refreshAll = useCallback(async () => {
    const [shRes, shiftRes, leaveRes, logRes] = await Promise.all([
      fetchShareholders(),
      fetchShifts(),
      fetchLeaves(),
      fetchTimeLogs(),
    ]);

    if (shRes.data) setShareholders(shRes.data as Shareholder[]);
    if (shiftRes.data) setShifts(shiftRes.data as Shift[]);
    if (leaveRes.data) setLeaves(leaveRes.data as LeaveRequest[]);
    if (logRes.data) setRecentLogs(logRes.data as TimeLog[]);
    setLoading(false);
  }, []);

  useEffect(() => {
    const savedId = getSavedShareholderId();
    if (savedId) setCurrentUserId(savedId);

    refreshAll();

    if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }

    const channel = supabase
      .channel('mmviuga-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'shareholders' }, () => refreshAll())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'shifts' }, () => refreshAll())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'leaves' }, () => refreshAll())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'time_logs' }, () => refreshAll())
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [refreshAll]);

  const currentUser = shareholders.find((s) => s.id === currentUserId) || null;

  const loginWithPin = (shareholderId: string, pin: string): boolean => {
    const target = shareholders.find((s) => s.id === shareholderId);
    if (!target || target.pin_code !== pin) return false;
    setSavedShareholderId(shareholderId);
    setCurrentUserId(shareholderId);
    setIsSwitchingUser(false);
    return true;
  };

  const openSwitchUser = () => setIsSwitchingUser(true);

  const closeSwitchUser = () => {
    if (currentUser) setIsSwitchingUser(false);
  };

  const logout = () => {
    clearSavedShareholderId();
    setCurrentUserId(null);
    setIsSwitchingUser(false);
  };

  useEffect(() => {
    if (!loading && currentUserId && shareholders.length > 0 && !currentUser) {
      clearSavedShareholderId();
      setCurrentUserId(null);
    }
  }, [loading, currentUserId, shareholders, currentUser]);

  return (
    <TeamContext.Provider
      value={{
        shareholders,
        shifts,
        leaves,
        recentLogs,
        currentUser,
        loading,
        isSwitchingUser,
        loginWithPin,
        openSwitchUser,
        closeSwitchUser,
        logout,
        refreshAll,
      }}
    >
      {children}
    </TeamContext.Provider>
  );
}

export function useTeam() {
  const ctx = useContext(TeamContext);
  if (!ctx) throw new Error('useTeam must be used inside TeamProvider');
  return ctx;
}