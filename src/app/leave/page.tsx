'use client';

import React, { useEffect, useState } from 'react';
import { useTeam } from '@/context/TeamContext';
import { supabase } from '@/lib/supabase';
import {
  Palmtree,
  Plus,
  Check,
  Trash2,
  X,
  CalendarRange,
} from 'lucide-react';

function formatMaldivesDate(date: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Indian/Maldives',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

function calcInclusiveDays(startStr: string, endStr: string): number {
  if (!startStr || !endStr) return 1;

  const [startYear, startMonth, startDay] = startStr.split('-').map(Number);
  const [endYear, endMonth, endDay] = endStr.split('-').map(Number);
  const startUtc = Date.UTC(startYear, startMonth - 1, startDay);
  const endUtc = Date.UTC(endYear, endMonth - 1, endDay);

  if (endUtc < startUtc) return 1;
  return Math.round((endUtc - startUtc) / 86400000) + 1;
}

type LeaveType = 'Vacation' | 'Sick' | 'Personal';

const LEAVE_TYPES: LeaveType[] = ['Vacation', 'Sick', 'Personal'];

function formatDateRange(startDate: string, endDate: string): string {
  if (startDate === endDate) return startDate;
  return `${startDate} — ${endDate}`;
}

function LeaveTrackerSkeleton() {
  return (
    <div className="apple-portal space-y-6 font-['Plus_Jakarta_Sans',Avenir_Next,sans-serif]" aria-label="Loading leave tracker" aria-busy="true">
      <div className="flex items-end justify-between border-b border-[#E1E7EF] pb-5">
        <div className="space-y-3">
          <div className="h-2.5 w-28 animate-pulse rounded bg-[#E1E7EF]" />
          <div className="h-8 w-44 animate-pulse rounded bg-[#EDF1F6]" />
          <div className="h-3 w-52 animate-pulse rounded bg-[#EDF1F6]" />
        </div>
        <div className="h-11 w-28 animate-pulse rounded bg-[#E1E7EF]" />
      </div>
      <div className="space-y-3">
        <div className="h-3 w-36 animate-pulse rounded bg-[#E1E7EF]" />
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {Array.from({ length: 4 }, (_, index) => (
            <div key={index} className="space-y-3 border-b border-[#E1E7EF] pb-4">
              <div className="h-3 w-24 animate-pulse rounded bg-[#E1E7EF]" />
              <div className="h-7 w-16 animate-pulse rounded bg-[#EDF1F6]" />
              <div className="h-1.5 w-full animate-pulse rounded bg-[#E1E7EF]" />
            </div>
          ))}
        </div>
      </div>
      <div className="space-y-0">
        {Array.from({ length: 3 }, (_, index) => (
          <div key={index} className="space-y-2 border-t border-[#E1E7EF] py-4">
            <div className="h-3 w-36 animate-pulse rounded bg-[#E1E7EF]" />
            <div className="h-2.5 w-52 animate-pulse rounded bg-[#EDF1F6]" />
          </div>
        ))}
      </div>
    </div>
  );
}

export default function LeavePage() {
  const {
    shareholders,
    leaves,
    currentUser,
    loading,
    refreshAll,
  } = useTeam();

  const [todayStr, setTodayStr] = useState<string>('2026-12-07');
  const [isRequesting, setIsRequesting] = useState(false);
  const [leaveType, setLeaveType] = useState<LeaveType>('Vacation');
  const [startDate, setStartDate] = useState('2026-12-07');
  const [endDate, setEndDate] = useState('2026-12-07');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const syncToday = () => {
      const currentMvDate = formatMaldivesDate(new Date());
      setTodayStr((prevToday) => {
        if (prevToday !== currentMvDate) {
          setStartDate((prevStart) =>
            prevStart === prevToday ? currentMvDate : prevStart,
          );
          setEndDate((prevEnd) =>
            prevEnd === prevToday ? currentMvDate : prevEnd,
          );
        }
        return currentMvDate;
      });
    };

    syncToday();
    const interval = setInterval(syncToday, 60000);
    return () => clearInterval(interval);
  }, []);

  const daysCount = calcInclusiveDays(startDate, endDate);

  const openRequestForm = () => {
    setStartDate(todayStr);
    setEndDate(todayStr);
    setIsRequesting(true);
  };

  const handleSubmitLeave = async (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();
    if (!currentUser || submitting) return;

    setSubmitting(true);
    const { error } = await supabase.from('leaves').insert({
      shareholder_id: currentUser.id,
      leave_type: leaveType,
      start_date: startDate,
      end_date: endDate < startDate ? startDate : endDate,
      days_count: daysCount,
      reason: reason.trim() || null,
      status: 'pending',
    });

    if (!error) {
      setReason('');
      await refreshAll();
      setIsRequesting(false);
    }

    setSubmitting(false);
  };

  const handleApproveLeave = async (leaveId: string) => {
    if (!currentUser) return;

    await supabase
      .from('leaves')
      .update({
        status: 'approved',
        approved_by: currentUser.id,
      })
      .eq('id', leaveId);

    await refreshAll();
  };

  const handleDeleteLeave = async (leaveId: string) => {
    await supabase.from('leaves').delete().eq('id', leaveId);
    await refreshAll();
  };

  if (loading) return <LeaveTrackerSkeleton />;

  return (
    <main className="apple-portal space-y-6 font-['Plus_Jakarta_Sans',Avenir_Next,sans-serif] text-[#1E293B]">
      <header className="apple-glass flex items-end justify-between gap-4 rounded-[26px] px-4 py-4 sm:px-5">
        <div className="min-w-0">
          <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.18em] text-[#64748B]">
            People / Leave management
          </p>
          <h1 className="text-[28px] font-semibold leading-none tracking-[-0.04em] sm:text-[32px]">
            Leave tracker
          </h1>
          <p className="mt-2 text-xs text-[#64748B]">
            Annual entitlement and partner requests
          </p>
        </div>

        <button
          type="button"
          onClick={openRequestForm}
          className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl bg-[#0A84FF] shadow-[0_6px_16px_rgba(10,132,255,0.20)] px-3.5 text-xs font-bold text-white transition hover:bg-[#006FE6] active:translate-y-px focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#55A8FF]"
        >
          <Plus className="h-4 w-4" strokeWidth={1.8} />
          <span className="hidden sm:inline">Request leave</span>
          <span className="sm:hidden">Request</span>
        </button>
      </header>

      <section aria-labelledby="quota-heading" className="apple-glass rounded-[24px] p-4 sm:p-5">
        <div className="mb-3 flex items-end justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#768397]">
              Annual allocation
            </p>
            <h2 id="quota-heading" className="mt-1 text-lg font-semibold tracking-[-0.03em]">
              Remaining leave
            </h2>
          </div>
          <span className="text-[10px] text-[#8491A3]">Approved days deducted</span>
        </div>

        <div className="grid grid-cols-2 gap-x-4 sm:grid-cols-4 sm:gap-x-6">
          {shareholders.map((person) => {
            const usedDays = leaves
              .filter(
                (leave) =>
                  leave.shareholder_id === person.id &&
                  leave.status === 'approved',
              )
              .reduce((total, leave) => total + leave.days_count, 0);

            const remaining = Math.max(
              0,
              person.annual_leave_quota - usedDays,
            );

            const remainingPercent = Math.min(
              100,
              Math.max(
                0,
                Math.round(
                  (remaining / Math.max(1, person.annual_leave_quota)) * 100,
                ),
              ),
            );

            return (
              <article
                key={person.id}
                className="min-w-0 border-b border-[#E1E7EF] py-3 sm:py-4"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: person.avatar_color || '#64748B' }}
                  />
                  <p className="truncate text-xs font-semibold text-[#334155]">
                    {person.name}
                  </p>
                </div>

                <div className="mt-3 flex items-baseline gap-1.5">
                  <span className="font-['JetBrains_Mono',monospace] text-[26px] font-medium leading-none tracking-[-0.04em] tabular-nums text-[#1E293B]">
                    {remaining}
                  </span>
                  <span className="text-[10px] font-medium text-[#64748B]">
                    days left
                  </span>
                </div>

                <div
                  className="mt-3 h-1 w-full overflow-hidden rounded-full bg-[#E1E7EF]"
                  role="progressbar"
                  aria-label={`${person.name} remaining leave`}
                  aria-valuemin={0}
                  aria-valuemax={person.annual_leave_quota}
                  aria-valuenow={remaining}
                >
                  <div
                    className="h-full rounded-full bg-[#0A84FF] transition-[width] duration-300"
                    style={{ width: `${remainingPercent}%` }}
                  />
                </div>

                <p className="mt-2 font-['JetBrains_Mono',monospace] text-[9px] tabular-nums text-[#8491A3]">
                  {usedDays} used <span className="px-1 text-[#B8C4D3]">/</span>
                  {person.annual_leave_quota} total
                </p>
              </article>
            );
          })}
        </div>
      </section>

      <section aria-labelledby="ledger-heading" className="apple-glass rounded-[24px] p-4 sm:p-5">
        <div className="mb-3 flex items-end justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#768397]">
              Requests / Approval
            </p>
            <h2 id="ledger-heading" className="mt-1 text-lg font-semibold tracking-[-0.03em]">
              Leave ledger
            </h2>
          </div>
          <span className="font-['JetBrains_Mono',monospace] text-xs tabular-nums text-[#8491A3]">
            {String(leaves.length).padStart(2, '0')} records
          </span>
        </div>

        {leaves.length === 0 ? (
          <div className="border-y border-dashed border-[#DCE4EE] py-8">
            <div className="flex items-center gap-2 text-[#64748B]">
              <Palmtree className="h-4 w-4" strokeWidth={1.7} />
              <p className="text-sm font-medium">No leave requests on record.</p>
            </div>
            <p className="mt-1 text-xs leading-5 text-[#8491A3]">
              Submitted requests will appear here for partner review.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#E1E7EF] border-y border-[#E1E7EF]">
            {leaves.map((item) => {
              const person = shareholders.find(
                (shareholder) => shareholder.id === item.shareholder_id,
              );
              const approver = shareholders.find(
                (shareholder) => shareholder.id === item.approved_by,
              );
              const isApproved = item.status === 'approved';

              return (
                <article
                  key={item.id}
                  className="py-4 transition-colors hover:bg-[#EEF4FB] sm:px-2"
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{ backgroundColor: person?.avatar_color || '#64748B' }}
                        />
                        <h3 className="text-sm font-semibold text-[#1E293B]">
                          {person?.name || 'Shareholder'}
                        </h3>
                        <span className="rounded border border-[#DCE4EE] px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-[0.1em] text-[#64748B]">
                          {item.leave_type}
                        </span>
                      </div>

                      <p className="mt-2 flex items-center gap-2 font-['JetBrains_Mono',monospace] text-[10px] tabular-nums text-[#475569]">
                        <CalendarRange className="h-3 w-3 shrink-0 text-[#8491A3]" strokeWidth={1.7} />
                        <span>{formatDateRange(item.start_date, item.end_date)}</span>
                        <span className="text-[#8491A3]">·</span>
                        <span>{item.days_count}d</span>
                      </p>

                      {item.reason && (
                        <p className="mt-2 max-w-2xl text-xs leading-5 text-[#768397]">
                          “{item.reason}”
                        </p>
                      )}
                    </div>

                    <span
                      className={`inline-flex min-h-6 shrink-0 items-center self-start rounded px-2 text-[9px] font-bold uppercase tracking-[0.1em] ${
                        isApproved
                          ? 'border border-[#B9E5CF] bg-[#E7F6EE] text-[#18794E]'
                          : 'border border-[#E7D5AB] bg-[#FFF5DE] text-[#8A6418]'
                      }`}
                    >
                      {isApproved ? 'Approved' : 'Pending'}
                    </span>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[#E7ECF3] pt-3">
                    <p className="text-[10px] text-[#8491A3]">
                      {isApproved && approver
                        ? `Approved by ${approver.name}`
                        : 'Awaiting partner approval'}
                    </p>

                    <div className="flex items-center gap-2">
                      {!isApproved && (
                        <button
                          type="button"
                          onClick={() => handleApproveLeave(item.id)}
                          className="inline-flex min-h-8 items-center gap-1.5 rounded-xl border border-[#B8D9FF] bg-[#EAF3FF] px-2.5 text-[10px] font-bold text-[#006FE6] transition hover:bg-[#DCEEFF] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#55A8FF]"
                        >
                          <Check className="h-3.5 w-3.5" strokeWidth={2} />
                          Approve
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => handleDeleteLeave(item.id)}
                        aria-label={`Delete leave request from ${person?.name || 'shareholder'}`}
                        className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#DCE4EE] text-[#8491A3] transition hover:border-[#F0C7C7] hover:bg-[#FCEEEE]/30 hover:text-[#C45151] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#55A8FF]"
                      >
                        <Trash2 className="h-3.5 w-3.5" strokeWidth={1.7} />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {isRequesting && (
        <div
          role="presentation"
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/20 px-0 backdrop-blur-md sm:items-center sm:px-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setIsRequesting(false);
          }}
        >
          <form
            role="dialog"
            aria-modal="true"
            aria-labelledby="leave-form-heading"
            onSubmit={handleSubmitLeave}
            className="apple-modal max-h-[92dvh] w-full max-w-[480px] overflow-y-auto rounded-t-[28px] px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-5 sm:rounded-[28px]"
          >
            <div className="mb-5 flex items-start justify-between border-b border-[#E1E7EF] pb-4">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#64748B]">
                  New request
                </p>
                <h3 id="leave-form-heading" className="mt-1 text-xl font-semibold tracking-[-0.03em]">
                  Request leave
                </h3>
                <p className="mt-1 text-xs text-[#64748B]">
                  Submitted by {currentUser?.name || 'Shareholder'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsRequesting(false)}
                aria-label="Close form"
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#DCE4EE] text-[#64748B] transition hover:text-[#1E293B] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#55A8FF]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <fieldset>
              <legend className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#64748B]">
                Leave category
              </legend>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {LEAVE_TYPES.map((type) => {
                  const selected = leaveType === type;
                  return (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setLeaveType(type)}
                      aria-pressed={selected}
                      className={`min-h-10 rounded-xl border text-xs font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#55A8FF] ${
                        selected
                          ? 'border-[#0A84FF] bg-[#EAF3FF] text-[#006FE6]'
                          : 'border-[#DCE4EE] bg-[#F7F9FC] text-[#64748B] hover:border-[#B8C4D3] hover:text-[#1E293B]'
                      }`}
                    >
                      {type}
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <div className="mt-4 grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="leave-start-date"
                  className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#64748B]"
                >
                  From
                </label>
                <input
                  id="leave-start-date"
                  type="date"
                  value={startDate}
                  onChange={(event) => {
                    setStartDate(event.target.value);
                    if (endDate < event.target.value) {
                      setEndDate(event.target.value);
                    }
                  }}
                  required
                  className="mt-2 h-11 w-full rounded-xl border border-[#DCE4EE] bg-[#F8FAFD] px-2.5 font-['JetBrains_Mono',monospace] text-[11px] tabular-nums text-[#1E293B] outline-none transition focus:border-[#0A84FF]"
                />
              </div>
              <div>
                <label
                  htmlFor="leave-end-date"
                  className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#64748B]"
                >
                  To
                </label>
                <input
                  id="leave-end-date"
                  type="date"
                  value={endDate}
                  min={startDate}
                  onChange={(event) => setEndDate(event.target.value)}
                  required
                  className="mt-2 h-11 w-full rounded-xl border border-[#DCE4EE] bg-[#F8FAFD] px-2.5 font-['JetBrains_Mono',monospace] text-[11px] tabular-nums text-[#1E293B] outline-none transition focus:border-[#0A84FF]"
                />
              </div>
            </div>

            <div className="mt-3 flex items-center justify-between border-y border-[#E1E7EF] py-3">
              <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#64748B]">
                Total duration
              </span>
              <span className="font-['JetBrains_Mono',monospace] text-sm font-medium tabular-nums text-[#1E293B]">
                {daysCount} {daysCount === 1 ? 'day' : 'days'}
              </span>
            </div>

            <div className="mt-4">
              <label
                htmlFor="leave-reason"
                className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#64748B]"
              >
                Note <span className="font-normal normal-case tracking-normal text-[#8491A3]">· optional</span>
              </label>
              <input
                id="leave-reason"
                type="text"
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                placeholder="Add context for your partners"
                className="mt-2 h-11 w-full rounded-xl border border-[#DCE4EE] bg-[#F8FAFD] px-3 text-xs text-[#1E293B] outline-none transition placeholder:text-[#8491A3] focus:border-[#9BA8B8]"
              />
            </div>

            <button
              type="submit"
              disabled={submitting || !currentUser}
              className="mt-5 flex min-h-12 w-full items-center justify-center rounded-xl bg-[#0A84FF] shadow-[0_6px_16px_rgba(10,132,255,0.20)] px-4 text-xs font-bold uppercase tracking-[0.12em] text-white transition hover:bg-[#006FE6] active:translate-y-px disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#55A8FF]"
            >
              {submitting ? 'Submitting request…' : 'Submit leave request'}
            </button>
          </form>
        </div>
      )}
    </main>
  );
}