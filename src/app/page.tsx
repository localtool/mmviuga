'use client';

import React, { useEffect, useState } from 'react';
import { useTeam } from '@/context/TeamContext';
import { supabase } from '@/lib/supabase';
import {
  LogIn,
  LogOut,
  Clock,
  CalendarClock,
  Activity,
  Palmtree,
  ShieldCheck,
  Radio,
} from 'lucide-react';

function formatTimeMV(isoString: string | null): string {
  if (!isoString) return '—';
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'Indian/Maldives',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(new Date(isoString));
}

function formatLiveClockMV(nowMs: number | null): { time: string; date: string } {
  if (!nowMs) return { time: '--:--', date: 'MALÉ, MV' };

  const date = new Date(nowMs);
  return {
    time: new Intl.DateTimeFormat('en-US', {
      timeZone: 'Indian/Maldives',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    }).format(date),
    date: new Intl.DateTimeFormat('en-US', {
      timeZone: 'Indian/Maldives',
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    })
      .format(date)
      .toUpperCase(),
  };
}

function formatDurationSince(
  isoString: string | null,
  nowMs: number | null,
): string {
  if (!isoString || !nowMs) return '';

  const elapsedMs = Math.max(0, nowMs - new Date(isoString).getTime());
  const totalMinutes = Math.floor(elapsedMs / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  if (hours === 0) return `${minutes}m`;
  return `${hours}h ${minutes}m`;
}

function isFridayDate(dateStr: string): boolean {
  const [year, month, day] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay() === 5;
}

function getTodayDateMV(nowMs: number | null): string {
  if (!nowMs) return '';
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Indian/Maldives',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(nowMs));
}

function formatShiftTime(timeStr: string): string {
  const [hourString, minuteString] = timeStr.split(':');
  const hour = Number(hourString);
  const suffix = hour >= 12 ? 'PM' : 'AM';
  const hour12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${hour12}:${minuteString} ${suffix}`;
}

function displayShiftRole(roleLabel: string): string {
  if (roleLabel === '__AUTO_SHIFT_1__') return 'Shift 1';
  if (roleLabel === '__AUTO_SHIFT_2__') return 'Shift 2';
  return roleLabel;
}

const QUICK_TAGS = [
  'Reply to DMs',
  'Update Page',
  'Manage Deliveries',
  'Standard Shift',
];

function DashboardSkeleton() {
  return (
    <div className="apple-portal space-y-6 font-['Plus_Jakarta_Sans',Avenir_Next,sans-serif]" aria-label="Loading dashboard" aria-busy="true">
      <div className="flex items-end justify-between border-b border-[#E1E7EF] pb-5">
        <div className="space-y-3">
          <div className="h-2.5 w-28 animate-pulse rounded bg-[#E1E7EF]" />
          <div className="h-8 w-44 animate-pulse rounded bg-[#EDF1F6]" />
          <div className="h-3 w-32 animate-pulse rounded bg-[#EDF1F6]" />
        </div>
        <div className="h-8 w-24 animate-pulse rounded bg-[#E1E7EF]" />
      </div>
      <div className="space-y-4 border-b border-[#E1E7EF] pb-5">
        <div className="h-3 w-40 animate-pulse rounded bg-[#E1E7EF]" />
        <div className="h-7 w-52 animate-pulse rounded bg-[#EDF1F6]" />
        <div className="h-10 w-full animate-pulse rounded bg-[#EDF1F6]" />
        <div className="h-12 w-full animate-pulse rounded bg-[#E1E7EF]" />
      </div>
      <div className="space-y-3">
        <div className="h-3 w-36 animate-pulse rounded bg-[#E1E7EF]" />
        <div className="grid grid-cols-2 gap-3">
          {Array.from({ length: 4 }, (_, index) => (
            <div key={index} className="h-20 animate-pulse rounded bg-[#EDF1F6]" />
          ))}
        </div>
      </div>
    </div>
  );
}

function statusLabel(status: string): string {
  if (status === 'checked_in') return 'On duty';
  if (status === 'on_leave') return 'On leave';
  return 'Off duty';
}

export default function HomePage() {
  const {
    shareholders,
    shifts,
    recentLogs,
    currentUser,
    loading,
    refreshAll,
  } = useTeam();

  const [submitting, setSubmitting] = useState(false);
  const [quickNote, setQuickNote] = useState('');
  const [nowMs, setNowMs] = useState<number | null>(null);

  useEffect(() => {
    const updateNow = () => setNowMs(Date.now());
    updateNow();

    const interval = setInterval(updateNow, 15000);
    return () => clearInterval(interval);
  }, []);

  const todayStr = getTodayDateMV(nowMs);
  const todaysShifts = todayStr
    ? shifts.filter((shift) => shift.shift_date === todayStr)
    : [];
  const isCompanyOffToday = todayStr ? isFridayDate(todayStr) : false;
  const isCheckedIn = currentUser?.current_status === 'checked_in';
  const liveClock = formatLiveClockMV(nowMs);

  const handleToggleCheckIn = async () => {
    if (!currentUser || submitting) return;

    setSubmitting(true);
    const nextAction = isCheckedIn ? 'check_out' : 'check_in';
    const nextStatus = isCheckedIn ? 'checked_out' : 'checked_in';
    const nowIso = new Date().toISOString();

    const [{ error: logError }, { error: userError }] = await Promise.all([
      supabase.from('time_logs').insert({
        shareholder_id: currentUser.id,
        action: nextAction,
        logged_at: nowIso,
        note: quickNote.trim() || null,
      }),
      supabase
        .from('shareholders')
        .update({
          current_status: nextStatus,
          last_status_at: nowIso,
        })
        .eq('id', currentUser.id),
    ]);

    if (!logError && !userError) {
      setQuickNote('');
      await refreshAll();
    }

    setSubmitting(false);
  };

  if (loading) return <DashboardSkeleton />;

  const checkedInCount = shareholders.filter(
    (shareholder) => shareholder.current_status === 'checked_in',
  ).length;

  const activeDuration = formatDurationSince(
    currentUser?.last_status_at || null,
    nowMs,
  );

  return (
    <main className="apple-portal space-y-6 font-['Plus_Jakarta_Sans',Avenir_Next,sans-serif] text-[#1E293B]">
      <header className="apple-glass flex items-end justify-between gap-4 rounded-[26px] px-4 py-4 sm:px-5">
        <div>
          <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.18em] text-[#64748B]">
            Operations / Overview
          </p>
          <h1 className="text-[28px] font-semibold leading-none tracking-[-0.04em] sm:text-[32px]">
            Duty overview
          </h1>
          <p className="mt-2 text-xs text-[#64748B]">{liveClock.date}</p>
        </div>

        <div className="shrink-0 text-right">
          <div className="flex items-center justify-end gap-1.5 text-[9px] font-bold uppercase tracking-[0.14em] text-[#8491A3]">
            <Radio className="h-3 w-3 text-[#64748B]" strokeWidth={1.8} />
            Malé local time
          </div>
          <p className="mt-1 font-['JetBrains_Mono',monospace] text-sm font-medium tabular-nums text-[#263449]">
            {liveClock.time} <span className="text-[10px] text-[#768397]">MVT</span>
          </p>
        </div>
      </header>

      {currentUser && (
        <section aria-labelledby="session-heading" className="apple-glass rounded-[26px] p-4 sm:p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#768397]">
                Your session
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex min-h-6 items-center gap-1.5 rounded px-2 text-[9px] font-bold uppercase tracking-[0.12em] ${
                    isCheckedIn
                      ? 'border border-[#B9E5CF] bg-[#E7F6EE] text-[#18794E]'
                      : 'border border-[#DCE4EE] bg-[#F4F7FB] text-[#526178]'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      isCheckedIn ? 'bg-[#22A06B]' : 'bg-[#8491A3]'
                    }`}
                  />
                  {isCheckedIn ? 'Active session' : 'Standby'}
                </span>
                <span className="text-[10px] text-[#8491A3]">Shareholder portal</span>
              </div>

              <h2 id="session-heading" className="mt-3 text-[22px] font-semibold leading-tight tracking-[-0.035em] sm:text-[26px]">
                {isCheckedIn
                  ? `On duty · ${activeDuration || 'Just now'}`
                  : currentUser.name}
              </h2>
              <p className="mt-1 text-xs leading-5 text-[#64748B]">
                {isCheckedIn
                  ? `Session started at ${formatTimeMV(currentUser.last_status_at)}`
                  : 'Record your duty start for partner visibility.'}
              </p>
            </div>

            <div
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/10 text-xs font-bold text-white"
              style={{ backgroundColor: currentUser.avatar_color || '#64748B' }}
              aria-label={`${currentUser.name} avatar`}
            >
              {currentUser.name
                .split(' ')
                .map((part: string) => part[0])
                .join('')
                .slice(0, 2)
                .toUpperCase()}
            </div>
          </div>

          <div className="mt-4">
            <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.14em] text-[#768397]">
              Duty focus
            </p>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_TAGS.map((tag) => {
                const selected = quickNote === tag;
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setQuickNote(selected ? '' : tag)}
                    aria-pressed={selected}
                    className={`min-h-8 rounded-xl border px-2.5 text-[10px] font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#55A8FF] ${
                      selected
                        ? 'border-[#0A84FF] bg-[#EAF3FF] text-[#006FE6]'
                        : 'border-[#DCE4EE] bg-[#F4F7FB] text-[#526178] hover:border-[#B8C4D3] hover:text-[#1E293B]'
                    }`}
                  >
                    {tag}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <input
              type="text"
              value={quickNote}
              onChange={(event) => setQuickNote(event.target.value)}
              placeholder="Add a duty note (optional)"
              aria-label="Optional duty note"
              className="min-h-11 min-w-0 flex-1 rounded-xl border border-[#DCE4EE] bg-[#FFFFFF] px-3 text-xs text-[#1E293B] outline-none transition placeholder:text-[#8491A3] focus:border-[#9BA8B8]"
            />
            <button
              type="button"
              disabled={submitting}
              onClick={handleToggleCheckIn}
              className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 shadow-[0_6px_16px_rgba(10,132,255,0.18)] text-xs font-bold uppercase tracking-[0.1em] text-white transition active:translate-y-px disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#55A8FF] sm:min-w-[190px] ${
                isCheckedIn
                  ? 'bg-[#0A84FF] hover:bg-[#006FE6]'
                  : 'bg-[#0A84FF] hover:bg-[#006FE6]'
              }`}
            >
              {isCheckedIn ? (
                <>
                  <LogOut className="h-4 w-4" strokeWidth={1.8} />
                  {submitting ? 'Ending session…' : 'End duty session'}
                </>
              ) : (
                <>
                  <LogIn className="h-4 w-4" strokeWidth={1.8} />
                  {submitting ? 'Starting session…' : 'Start duty session'}
                </>
              )}
            </button>
          </div>
        </section>
      )}

      <section aria-labelledby="presence-heading">
        <div className="flex items-end justify-between gap-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#64748B]" strokeWidth={1.7} />
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#768397]">
                Team status
              </p>
              <h2 id="presence-heading" className="mt-0.5 text-lg font-semibold tracking-[-0.03em]">
                Board presence
              </h2>
            </div>
          </div>
          <p className="font-['JetBrains_Mono',monospace] text-xs tabular-nums text-[#526178]">
            <span className="text-[#18794E]">{String(checkedInCount).padStart(2, '0')}</span>
            <span className="px-1 text-[#B8C4D3]">/</span>
            {String(shareholders.length).padStart(2, '0')}
            <span className="ml-1.5 text-[9px] tracking-[0.1em] text-[#8491A3]">ACTIVE</span>
          </p>
        </div>

        <div className="mt-3 grid grid-cols-1 gap-x-6 sm:grid-cols-2">
          {shareholders.map((person) => {
            const active = person.current_status === 'checked_in';
            const onLeave = person.current_status === 'on_leave';
            const duration = formatDurationSince(person.last_status_at, nowMs);
            const hasShiftToday = todaysShifts.some(
              (shift) => shift.shareholder_id === person.id,
            );

            return (
              <article
                key={person.id}
                className="flex min-w-0 items-center gap-3 border-t border-[#E1E7EF] py-3 transition-colors hover:bg-[#EEF4FB] sm:px-2"
              >
                <div
                  className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/10 text-[10px] font-bold text-white"
                  style={{ backgroundColor: person.avatar_color || '#64748B' }}
                  aria-hidden="true"
                >
                  {person.name.slice(0, 2).toUpperCase()}
                  <span
                    className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#F8FAFD] ${
                      active
                        ? 'bg-[#22A06B]'
                        : onLeave
                          ? 'bg-[#C58A24]'
                          : 'bg-[#94A3B8]'
                    }`}
                  />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex min-w-0 items-center gap-2">
                    <p className="truncate text-xs font-semibold text-[#263449]">
                      {person.name}
                    </p>
                    {hasShiftToday && (
                      <span className="shrink-0 rounded border border-[#DCE4EE] px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-[0.1em] text-[#526178]">
                        Scheduled
                      </span>
                    )}
                  </div>
                  <p
                    className={`mt-1 flex items-center gap-1.5 text-[10px] ${
                      active
                        ? 'text-[#18794E]'
                        : onLeave
                          ? 'text-[#9A6A16]'
                          : 'text-[#8491A3]'
                    }`}
                  >
                    {onLeave ? (
                      <Palmtree className="h-3 w-3" strokeWidth={1.7} />
                    ) : (
                      <span className={`h-1 w-1 rounded-full ${active ? 'bg-[#22A06B]' : 'bg-[#8491A3]'}`} />
                    )}
                    {active
                      ? `On duty · ${duration || formatTimeMV(person.last_status_at)}`
                      : statusLabel(person.current_status)}
                  </p>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <section aria-labelledby="schedule-heading" className="apple-glass rounded-[24px] p-4">
        <div className="mb-2 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CalendarClock className="h-4 w-4 text-[#64748B]" strokeWidth={1.7} />
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#768397]">
                Coverage
              </p>
              <h2 id="schedule-heading" className="mt-0.5 text-base font-semibold tracking-[-0.02em]">
                Today’s shifts
              </h2>
            </div>
          </div>
          <span className="font-['JetBrains_Mono',monospace] text-[10px] tabular-nums text-[#8491A3]">
            {todayStr || '—'}
          </span>
        </div>

        {isCompanyOffToday ? (
          <div className="border-y border-[#E8DDC6] bg-[#F8F3E8] px-3 py-3">
            <p className="text-xs font-semibold text-[#8A6418]">Friday — company-wide day off.</p>
            <p className="mt-1 text-[10px] leading-5 text-[#9A7A43]">
              No shifts are scheduled. {todaysShifts.length > 0
                ? 'Older shift records still exist for today; review them in Shift Roster.'
                : 'Everyone is off; there are no individual rest-day assignments.'}
            </p>
          </div>
        ) : todaysShifts.length === 0 ? (
          <p className="py-4 text-xs text-[#8491A3]">No shifts scheduled for today.</p>
        ) : (
          <div className="divide-y divide-[#E7ECF3]">
            {todaysShifts.map((shift) => {
              const person = shareholders.find(
                (shareholder) => shareholder.id === shift.shareholder_id,
              );

              return (
                <div
                  key={shift.id}
                  className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-3 transition-colors hover:bg-[#EEF4FB] sm:px-2"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: person?.avatar_color || '#64748B' }}
                    />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-[#263449]">
                        {person?.name || 'Shareholder'}
                      </p>
                      <p className="mt-0.5 truncate text-[10px] text-[#8491A3]">
                        {displayShiftRole(shift.role_label)}
                      </p>
                    </div>
                  </div>
                  <span className="whitespace-nowrap font-['JetBrains_Mono',monospace] text-[10px] tabular-nums text-[#475569]">
                    {formatShiftTime(shift.start_time)} – {formatShiftTime(shift.end_time)}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section aria-labelledby="activity-heading">
        <div className="mb-2 flex items-center gap-2">
          <Activity className="h-4 w-4 text-[#64748B]" strokeWidth={1.7} />
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#768397]">
              Audit trail
            </p>
            <h2 id="activity-heading" className="mt-0.5 text-base font-semibold tracking-[-0.02em]">
              Recent duty log
            </h2>
          </div>
        </div>

        {recentLogs.length === 0 ? (
          <p className="border-t border-[#E1E7EF] py-4 text-xs text-[#8491A3]">
            No duty activity recorded.
          </p>
        ) : (
          <div className="divide-y divide-[#E7ECF3] border-t border-[#E1E7EF]">
            {recentLogs.slice(0, 6).map((log) => {
              const person = shareholders.find(
                (shareholder) => shareholder.id === log.shareholder_id,
              );
              const isIn = log.action === 'check_in';

              return (
                <div
                  key={log.id}
                  className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 py-3 transition-colors hover:bg-[#EEF4FB] sm:px-2"
                >
                  <div className="flex min-w-0 items-start gap-2.5">
                    <span
                      className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${
                        isIn ? 'bg-[#22A06B]' : 'bg-[#8491A3]'
                      }`}
                    />
                    <div className="min-w-0">
                      <p className="text-xs leading-5 text-[#475569]">
                        <span className="font-semibold text-[#1E293B]">
                          {person?.name || 'Member'}
                        </span>
                        {' '}
                        {isIn ? 'started duty' : 'ended duty'}
                      </p>
                      {log.note && (
                        <p className="mt-1 truncate text-[10px] text-[#8491A3]">
                          Note: {log.note}
                        </p>
                      )}
                    </div>
                  </div>
                  <time className="whitespace-nowrap pt-0.5 font-['JetBrains_Mono',monospace] text-[10px] tabular-nums text-[#8491A3]">
                    {formatTimeMV(log.logged_at)}
                  </time>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}