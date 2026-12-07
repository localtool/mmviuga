'use client';

import React, { useEffect, useState } from 'react';
import { useTeam } from '@/context/TeamContext';
import { supabase } from '@/lib/supabase';
import {
  CalendarPlus,
  Trash2,
  ChevronLeft,
  ChevronRight,
  Clock,
  X,
  Users,
  RotateCw,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react';

function getMaldivesDateString(date: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Indian/Maldives',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

function addDays(dateStr: string, days: number): string {
  const [year, month, day] = dateStr.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));
  return date.toISOString().slice(0, 10);
}

function getWeekDates(baseDateStr: string): string[] {
  const [year, month, day] = baseDateStr.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  const sunday = addDays(baseDateStr, -date.getUTCDay());
  return Array.from({ length: 7 }, (_, index) => addDays(sunday, index));
}

function formatDayPill(dateStr: string): { weekday: string; dayNum: string } {
  const [year, month, day] = dateStr.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return {
    weekday: new Intl.DateTimeFormat('en-US', {
      timeZone: 'UTC',
      weekday: 'short',
    }).format(date),
    dayNum: String(day),
  };
}

function formatFullDate(dateStr: string): string {
  const [year, month, day] = dateStr.split('-').map(Number);
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'UTC',
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  }).format(new Date(Date.UTC(year, month - 1, day)));
}

function isFridayDate(dateStr: string): boolean {
  const [year, month, day] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay() === 5;
}

function formatTime12(timeStr: string): string {
  const [hourString, minuteString] = timeStr.split(':');
  const hour = Number(hourString);
  const suffix = hour >= 12 ? 'PM' : 'AM';
  const hour12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${hour12}:${minuteString} ${suffix}`;
}

const DUTY_OPTIONS = [
  'Standard Shift',
  'Reply to DMs',
  'Update Page',
  'Manage Deliveries',
];

// Internal labels keep automated assignments identifiable without changing the
// existing shifts table schema. The UI translates these values into human labels.
const AUTO_SHIFT_1_ROLE = '__AUTO_SHIFT_1__';
const AUTO_SHIFT_2_ROLE = '__AUTO_SHIFT_2__';
const REQUIRED_DAILY_COVERAGE = 4;

function displayShiftRole(roleLabel: string): string {
  if (roleLabel === AUTO_SHIFT_1_ROLE) return 'Shift 1';
  if (roleLabel === AUTO_SHIFT_2_ROLE) return 'Shift 2';
  return roleLabel;
}

function isApprovedLeaveOnDate(
  shareholderId: string,
  dateStr: string,
  leaves: Array<{ shareholder_id: string; status: string; start_date: string; end_date: string }>,
): boolean {
  return leaves.some(
    (leave) =>
      leave.shareholder_id === shareholderId &&
      leave.status === 'approved' &&
      leave.start_date <= dateStr &&
      leave.end_date >= dateStr,
  );
}

function ShiftRosterSkeleton() {
  return (
    <div className="apple-portal space-y-6" aria-label="Loading shift roster" aria-busy="true">
      <div className="flex items-center justify-between border-b border-[#E1E7EF] pb-5">
        <div className="w-2/3 space-y-3">
          <div className="h-2.5 w-28 animate-pulse rounded bg-[#E1E7EF]" />
          <div className="h-8 w-48 animate-pulse rounded bg-[#EDF1F6]" />
          <div className="h-3 w-36 animate-pulse rounded bg-[#EDF1F6]" />
        </div>
        <div className="h-11 w-32 animate-pulse rounded-md bg-[#E1E7EF]" />
      </div>
      <div className="space-y-3 border-b border-[#E1E7EF] pb-4">
        <div className="h-3 w-24 animate-pulse rounded bg-[#E1E7EF]" />
        <div className="grid grid-cols-7 gap-2">
          {Array.from({ length: 7 }, (_, index) => (
            <div
              key={index}
              className="h-16 animate-pulse rounded-md bg-[#EDF1F6]"
            />
          ))}
        </div>
      </div>
      <div className="space-y-0">
        {Array.from({ length: 3 }, (_, index) => (
          <div
            key={index}
            className="flex items-center gap-3 border-b border-[#E6EBF2] py-4"
          >
            <div className="h-10 w-10 animate-pulse rounded-full bg-[#E1E7EF]" />
            <div className="flex-1 space-y-2">
              <div className="h-3 w-32 animate-pulse rounded bg-[#E1E7EF]" />
              <div className="h-2.5 w-44 animate-pulse rounded bg-[#EDF1F6]" />
            </div>
            <div className="h-8 w-8 animate-pulse rounded bg-[#EDF1F6]" />
          </div>
        ))}
      </div>
    </div>
  );
}

export default function ShiftsPage() {
  const {
    shareholders,
    shifts,
    leaves,
    currentUser,
    loading,
    refreshAll,
  } = useTeam();

  const [todayStr, setTodayStr] = useState<string>('2026-12-07');
  const [selectedDate, setSelectedDate] = useState<string>('2026-12-07');
  const [isAdding, setIsAdding] = useState(false);
  const [assigneeId, setAssigneeId] = useState<string>('');
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('17:00');
  const [roleLabel, setRoleLabel] = useState('Standard Shift');
  const [saving, setSaving] = useState(false);
  const [scheduleStartDate, setScheduleStartDate] = useState('2026-12-07');
  const [scheduleDays, setScheduleDays] = useState('30');
  const [generating, setGenerating] = useState(false);
  const [generationMessage, setGenerationMessage] = useState('');
  const [generationError, setGenerationError] = useState(false);

  useEffect(() => {
    const syncMaldivesDate = () => {
      const currentMvDate = getMaldivesDateString(new Date());
      setTodayStr((previousToday) => {
        if (previousToday !== currentMvDate) {
          setSelectedDate((previousSelected) =>
            previousSelected === previousToday ? currentMvDate : previousSelected,
          );
          setScheduleStartDate((previousStart) =>
            previousStart === previousToday ? currentMvDate : previousStart,
          );
        }
        return currentMvDate;
      });
    };

    syncMaldivesDate();
    const interval = setInterval(syncMaldivesDate, 60000);
    return () => clearInterval(interval);
  }, []);

  const weekDates = getWeekDates(selectedDate);
  const isCompanyOffDay = isFridayDate(selectedDate);
  const dayShifts = shifts.filter((shift) => shift.shift_date === selectedDate);
  const autoShiftOne = dayShifts.filter((shift) => shift.role_label === AUTO_SHIFT_1_ROLE);
  const autoShiftTwo = dayShifts.filter((shift) => shift.role_label === AUTO_SHIFT_2_ROLE);
  const hasAutomatedSchedule = autoShiftOne.length + autoShiftTwo.length > 0;
  const peopleOnApprovedLeave = shareholders.filter((person) =>
    isApprovedLeaveOnDate(person.id, selectedDate, leaves),
  );
  const manualDayShifts = dayShifts.filter(
    (shift) =>
      shift.role_label !== AUTO_SHIFT_1_ROLE &&
      shift.role_label !== AUTO_SHIFT_2_ROLE,
  );

  const openAddSheet = () => {
    setAssigneeId(currentUser?.id || shareholders[0]?.id || '');
    setRoleLabel('Standard Shift');
    setIsAdding(true);
  };

  const handleAddShift = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!assigneeId || saving || isFridayDate(selectedDate)) return;

    setSaving(true);
    const { error } = await supabase.from('shifts').insert({
      shareholder_id: assigneeId,
      shift_date: selectedDate,
      start_time: startTime,
      end_time: endTime,
      role_label: roleLabel.trim() || 'Standard Shift',
      updated_by: currentUser?.id || null,
    });

    if (!error) {
      await refreshAll();
      setIsAdding(false);
    }

    setSaving(false);
  };

  const handleDeleteShift = async (shiftId: string) => {
    await supabase.from('shifts').delete().eq('id', shiftId);
    await refreshAll();
  };

  const handleGenerateSchedule = async () => {
    if (generating || shareholders.length !== REQUIRED_DAILY_COVERAGE || !scheduleStartDate) return;

    setGenerating(true);
    setGenerationMessage('');
    setGenerationError(false);

    try {
      const numberOfDays = Number(scheduleDays);
      const existingDates = new Set(shifts.map((shift) => shift.shift_date));
      const shiftOneCounts = new Map<string, number>(
        shareholders.map((person) => [person.id, 0]),
      );
      const shiftTwoCounts = new Map<string, number>(
        shareholders.map((person) => [person.id, 0]),
      );
      const lastShift = new Map<string, '1' | '2'>();
      const autoRowsByDate = new Map<string, typeof shifts>();

      // Use prior automated workdays as history so the first generated day
      // continues the existing rotation. Friday assignments are ignored.
      [...shifts]
        .filter(
          (shift) =>
            !isFridayDate(shift.shift_date) &&
            shift.shift_date < scheduleStartDate &&
            (shift.role_label === AUTO_SHIFT_1_ROLE ||
              shift.role_label === AUTO_SHIFT_2_ROLE),
        )
        .sort((a, b) => a.shift_date.localeCompare(b.shift_date))
        .forEach((shift) => {
          if (shift.role_label === AUTO_SHIFT_1_ROLE) {
            shiftOneCounts.set(
              shift.shareholder_id,
              (shiftOneCounts.get(shift.shareholder_id) || 0) + 1,
            );
            lastShift.set(shift.shareholder_id, '1');
          } else {
            shiftTwoCounts.set(
              shift.shareholder_id,
              (shiftTwoCounts.get(shift.shareholder_id) || 0) + 1,
            );
            lastShift.set(shift.shareholder_id, '2');
          }
        });

      shifts.forEach((shift) => {
        if (
          shift.role_label === AUTO_SHIFT_1_ROLE ||
          shift.role_label === AUTO_SHIFT_2_ROLE
        ) {
          const rowsForDate = autoRowsByDate.get(shift.shift_date) || [];
          rowsForDate.push(shift);
          autoRowsByDate.set(shift.shift_date, rowsForDate);
        }
      });

      const generatedRows: Array<{
        shareholder_id: string;
        shift_date: string;
        start_time: string;
        end_time: string;
        role_label: string;
        updated_by: string | null;
      }> = [];
      let generatedDays = 0;
      let skippedFridays = 0;
      let skippedExistingDays = 0;
      let skippedUnderstaffedDays = 0;
      let rotationCursor = 0;
      const rosterSize = shareholders.length;

      for (let dayIndex = 0; dayIndex < numberOfDays; dayIndex += 1) {
        const dateStr = addDays(scheduleStartDate, dayIndex);

        // Friday is the fixed company-wide day off. No individual rest days
        // are created; every available person is eligible on other weekdays.
        if (isFridayDate(dateStr)) {
          skippedFridays += 1;
          continue;
        }

        // Preserve existing dates. Carry existing automated assignments into
        // the rotation totals without replacing manual or generated records.
        if (existingDates.has(dateStr)) {
          const existingAutoRows = autoRowsByDate.get(dateStr) || [];
          existingAutoRows.forEach((row) => {
            if (row.role_label === AUTO_SHIFT_1_ROLE) {
              shiftOneCounts.set(
                row.shareholder_id,
                (shiftOneCounts.get(row.shareholder_id) || 0) + 1,
              );
              lastShift.set(row.shareholder_id, '1');
            } else if (row.role_label === AUTO_SHIFT_2_ROLE) {
              shiftTwoCounts.set(
                row.shareholder_id,
                (shiftTwoCounts.get(row.shareholder_id) || 0) + 1,
              );
              lastShift.set(row.shareholder_id, '2');
            }
          });
          skippedExistingDays += 1;
          continue;
        }

        const eligiblePeople = shareholders.filter(
          (person) => !isApprovedLeaveOnDate(person.id, dateStr, leaves),
        );

        if (eligiblePeople.length < REQUIRED_DAILY_COVERAGE) {
          skippedUnderstaffedDays += 1;
          continue;
        }

        // Exactly four people are registered for four daily shift places.
        // Everyone works one shift on every scheduled day except Friday.
        const selectedForWork = [...eligiblePeople]
          .sort((a, b) => {
            const aTotal =
              (shiftOneCounts.get(a.id) || 0) + (shiftTwoCounts.get(a.id) || 0);
            const bTotal =
              (shiftOneCounts.get(b.id) || 0) + (shiftTwoCounts.get(b.id) || 0);
            if (aTotal !== bTotal) return aTotal - bTotal;

            const aIndex = shareholders.findIndex((person) => person.id === a.id);
            const bIndex = shareholders.findIndex((person) => person.id === b.id);
            const aTie = (aIndex - rotationCursor + rosterSize) % rosterSize;
            const bTie = (bIndex - rotationCursor + rosterSize) % rosterSize;
            return aTie - bTie;
          });

        // Swap the previous day's teams: people who worked Shift 2 move to
        // Shift 1, and vice versa. Counts break ties for first-time assignments.
        const orderedForShiftOne = [...selectedForWork].sort((a, b) => {
          const preference = (person: (typeof shareholders)[number]) => {
            const previousShift = lastShift.get(person.id);
            const swapPreference = previousShift === '2' ? 0 : previousShift === '1' ? 2 : 1;
            const balance =
              (shiftOneCounts.get(person.id) || 0) -
              (shiftTwoCounts.get(person.id) || 0);
            const rosterIndex = shareholders.findIndex((item) => item.id === person.id);
            const tieBreak = (rosterIndex - rotationCursor + rosterSize) % rosterSize;
            return { swapPreference, balance, tieBreak };
          };
          const aScore = preference(a);
          const bScore = preference(b);
          return (
            aScore.swapPreference - bScore.swapPreference ||
            aScore.balance - bScore.balance ||
            aScore.tieBreak - bScore.tieBreak
          );
        });

        const shiftOnePeople = orderedForShiftOne.slice(0, 2);
        const shiftTwoPeople = orderedForShiftOne.slice(2, 4);

        shiftOnePeople.forEach((person) => {
          generatedRows.push({
            shareholder_id: person.id,
            shift_date: dateStr,
            start_time: '08:00',
            end_time: '16:00',
            role_label: AUTO_SHIFT_1_ROLE,
            updated_by: currentUser?.id || null,
          });
          shiftOneCounts.set(person.id, (shiftOneCounts.get(person.id) || 0) + 1);
          lastShift.set(person.id, '1');
        });

        shiftTwoPeople.forEach((person) => {
          generatedRows.push({
            shareholder_id: person.id,
            shift_date: dateStr,
            start_time: '16:00',
            end_time: '00:00',
            role_label: AUTO_SHIFT_2_ROLE,
            updated_by: currentUser?.id || null,
          });
          shiftTwoCounts.set(person.id, (shiftTwoCounts.get(person.id) || 0) + 1);
          lastShift.set(person.id, '2');
        });

        rotationCursor = (rotationCursor + 1) % rosterSize;
        existingDates.add(dateStr);
        generatedDays += 1;
      }

      if (generatedRows.length > 0) {
        const { error } = await supabase.from('shifts').insert(generatedRows);
        if (error) throw error;
      }

      // Remove only scheduler-created Friday rows in the selected date range.
      // Manually created rows are preserved for review rather than deleted.
      const requestedDates = new Set(
        Array.from({ length: numberOfDays }, (_, index) =>
          addDays(scheduleStartDate, index),
        ),
      );
      const obsoleteFridayAutoIds = shifts
        .filter(
          (shift) =>
            requestedDates.has(shift.shift_date) &&
            isFridayDate(shift.shift_date) &&
            (shift.role_label === AUTO_SHIFT_1_ROLE ||
              shift.role_label === AUTO_SHIFT_2_ROLE),
        )
        .map((shift) => shift.id);

      let fridayCleanupWarning = '';
      if (obsoleteFridayAutoIds.length > 0) {
        const { error } = await supabase
          .from('shifts')
          .delete()
          .in('id', obsoleteFridayAutoIds);
        if (error) {
          fridayCleanupWarning =
            ' Previously generated Friday assignments could not be removed; review those dates manually.';
        }
      }

      if (generatedRows.length > 0 || obsoleteFridayAutoIds.length > 0) {
        await refreshAll();
        setSelectedDate(scheduleStartDate);
      }

      const messages = [
        generatedDays > 0
          ? `Generated ${generatedDays} working day${generatedDays === 1 ? '' : 's'} (${generatedRows.length} assignments).`
          : 'No new working dates were generated.',
      ];
      if (skippedFridays > 0) {
        messages.push(`${skippedFridays} Friday${skippedFridays === 1 ? '' : 's'} skipped (company-wide day off).`);
      }
      if (skippedExistingDays > 0) {
        messages.push(`${skippedExistingDays} date${skippedExistingDays === 1 ? '' : 's'} already had shifts and were left unchanged.`);
      }
      if (skippedUnderstaffedDays > 0) {
        messages.push(`${skippedUnderstaffedDays} date${skippedUnderstaffedDays === 1 ? '' : 's'} had fewer than four available people because of approved leave.`);
      }
      if (obsoleteFridayAutoIds.length > 0 && !fridayCleanupWarning) {
        messages.push(`${obsoleteFridayAutoIds.length} previously generated Friday assignment${obsoleteFridayAutoIds.length === 1 ? '' : 's'} removed.`);
      }
      messages.push(fridayCleanupWarning.trim());
      setGenerationMessage(messages.filter(Boolean).join(' '));
      setGenerationError(skippedUnderstaffedDays > 0 || Boolean(fridayCleanupWarning));
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to generate the schedule.';
      setGenerationMessage(message);
      setGenerationError(true);
    } finally {
      setGenerating(false);
    }
  };

  if (loading) return <ShiftRosterSkeleton />;

  return (
    <main className="apple-portal space-y-6 font-['Plus_Jakarta_Sans',Avenir_Next,sans-serif] text-[#1E293B]">
      <header className="apple-glass flex items-end justify-between gap-4 rounded-[26px] px-4 py-4 sm:px-5">
        <div className="min-w-0">
          <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.18em] text-[#64748B]">
            Operations / Duty schedule
          </p>
          <h1 className="text-[28px] font-semibold leading-none tracking-[-0.04em] sm:text-[32px]">
            Shift roster
          </h1>
          <p className="mt-2 text-sm text-[#64748B]">
            {formatFullDate(selectedDate)}
          </p>
        </div>

        <button
          type="button"
          onClick={openAddSheet}
          disabled={isCompanyOffDay}
          title={isCompanyOffDay ? 'Friday is the company-wide day off' : 'Add shift'}
          className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl bg-[#0A84FF] shadow-[0_6px_16px_rgba(10,132,255,0.20)] px-3.5 text-xs font-bold text-white transition hover:bg-[#006FE6] active:translate-y-px disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#55A8FF]"
        >
          <CalendarPlus className="h-4 w-4" strokeWidth={1.8} />
          <span className="hidden sm:inline">Add shift</span>
          <span className="sm:hidden">Add</span>
        </button>
      </header>

      <section aria-label="Choose a date" className="apple-glass space-y-3 rounded-[24px] p-4 sm:p-5">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#768397]">
              Week view
            </p>
            <p className="mt-1 text-xs text-[#475569]">
              {formatFullDate(weekDates[0])}
            </p>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedDate(addDays(selectedDate, -7))}
              aria-label="Previous week"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#DCE4EE] text-[#475569] transition hover:border-[#B8C4D3] hover:text-[#1E293B] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#55A8FF]"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setSelectedDate(todayStr)}
              className="min-h-9 rounded-xl border border-[#DCE4EE] px-3 text-[10px] font-bold uppercase tracking-[0.1em] text-[#334155] transition hover:border-[#B8C4D3] hover:text-[#1E293B] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#55A8FF]"
            >
              {selectedDate === todayStr ? 'Today' : 'Jump to today'}
            </button>
            <button
              type="button"
              onClick={() => setSelectedDate(addDays(selectedDate, 7))}
              aria-label="Next week"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#DCE4EE] text-[#475569] transition hover:border-[#B8C4D3] hover:text-[#1E293B] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#55A8FF]"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
          {weekDates.map((dateStr) => {
            const { weekday, dayNum } = formatDayPill(dateStr);
            const isSelected = dateStr === selectedDate;
            const isToday = dateStr === todayStr;
            const isCompanyOffDate = isFridayDate(dateStr);
            const hasShifts = shifts.some((shift) => shift.shift_date === dateStr);

            return (
              <button
                key={dateStr}
                type="button"
                onClick={() => setSelectedDate(dateStr)}
                aria-pressed={isSelected}
                aria-label={`${weekday}, ${dayNum}${isToday ? ', today' : ''}${isCompanyOffDate ? ', company-wide day off' : hasShifts ? ', shifts scheduled' : ''}`}
                className={`flex min-h-[66px] flex-col items-center justify-center gap-1 rounded-xl border px-1 transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#55A8FF] ${
                  isSelected
                    ? 'border-[#0A84FF] bg-[#0A84FF] text-white'
                    : isCompanyOffDate
                      ? 'border-[#E8DDC6] bg-[#F8F3E8] text-[#8A6418]'
                      : isToday
                        ? 'border-[#9BA8B8] bg-[#FFFFFF] text-[#1E293B]'
                        : 'border-[#E1E7EF] bg-[#FFFFFF] text-[#64748B] hover:border-[#B8C4D3] hover:text-[#1E293B]'
                }`}
              >
                <span className="text-[9px] font-bold uppercase tracking-[0.12em]">
                  {weekday}
                </span>
                <span className="font-['JetBrains_Mono',monospace] text-base font-medium tabular-nums">
                  {dayNum}
                </span>
                <span
                  className={`text-[8px] font-bold uppercase tracking-[0.08em] ${
                    isCompanyOffDate
                      ? 'text-[#8A6418]'
                      : hasShifts
                        ? isSelected
                          ? 'text-white'
                          : 'text-[#64748B]'
                        : 'text-transparent'
                  }`}
                >
                  {isCompanyOffDate ? 'Off' : hasShifts ? '•' : '—'}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <section aria-labelledby="schedule-automation-heading" className="apple-glass space-y-4 rounded-[24px] p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#64748B]">
              Automation / Daily rotation
            </p>
            <h2 id="schedule-automation-heading" className="mt-1 text-lg font-semibold tracking-[-0.03em]">
              Generate duty roster
            </h2>
            <p className="mt-1 max-w-2xl text-xs leading-5 text-[#64748B]">
              Two people work 08:00–16:00 and two work 16:00–00:00. Teams switch shifts each working day. Friday is off for everyone; no individual rest days are assigned.
            </p>
          </div>
          <span className="hidden shrink-0 items-center gap-1.5 border border-[#DCE4EE] px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.1em] text-[#475569] sm:inline-flex">
            <RotateCw className="h-3 w-3" /> Daily
          </span>
        </div>

        <div className="grid gap-3 sm:grid-cols-[1fr_150px_1fr]">
          <div>
            <label htmlFor="schedule-start-date" className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#64748B]">
              Start date
            </label>
            <input
              id="schedule-start-date"
              type="date"
              min={todayStr}
              value={scheduleStartDate}
              onChange={(event) => setScheduleStartDate(event.target.value)}
              className="mt-2 h-10 w-full rounded-xl border border-[#DCE4EE] bg-[#FFFFFF] px-3 font-['JetBrains_Mono',monospace] text-xs tabular-nums text-[#1E293B] outline-none transition focus:border-[#0A84FF]"
            />
          </div>
          <div>
            <label htmlFor="schedule-period" className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#64748B]">
              Generate
            </label>
            <select
              id="schedule-period"
              value={scheduleDays}
              onChange={(event) => setScheduleDays(event.target.value)}
              className="mt-2 h-10 w-full rounded-xl border border-[#DCE4EE] bg-[#FFFFFF] px-3 text-xs text-[#1E293B] outline-none transition focus:border-[#0A84FF]"
            >
              <option value="14">14 days</option>
              <option value="30">30 days</option>
              <option value="60">60 days</option>
            </select>
          </div>
          <div className="flex items-end">
            <div className="flex min-h-10 w-full items-center justify-between border border-[#E1E7EF] bg-[#FFFFFF] px-3">
              <span className="flex items-center gap-2 text-xs text-[#64748B]">
                <Users className="h-3.5 w-3.5" /> Roster size
              </span>
              <span className="font-['JetBrains_Mono',monospace] text-sm font-semibold tabular-nums text-[#1E293B]">
                {shareholders.length}
              </span>
            </div>
          </div>
        </div>

        {shareholders.length !== REQUIRED_DAILY_COVERAGE ? (
          <div className="flex items-start gap-2.5 border border-[#E8D6B8]/70 bg-[#FFF5DE]/15 px-3 py-3 text-xs leading-5 text-[#8A6418]" role="status">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <p>
              <strong className="font-semibold text-[#8A6418]">
                {shareholders.length < REQUIRED_DAILY_COVERAGE
                  ? 'Four people are required for full coverage.'
                  : 'Exactly four people are required for this roster.'}
              </strong>{' '}
              There are four shift places each working day. To ensure everyone works one shift and nobody receives an individual rest day, the roster must contain exactly four shareholders. This roster currently has {shareholders.length}.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[11px] leading-5 text-[#8491A3]">
              All four shareholders receive one shift on each working day. Friday is always off for everyone. Approved leave is respected, and existing dates are never overwritten.
            </p>
            <button
              type="button"
              onClick={handleGenerateSchedule}
              disabled={generating || !scheduleStartDate}
              className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#0A84FF] shadow-[0_6px_16px_rgba(10,132,255,0.20)] px-4 text-xs font-bold text-white transition hover:bg-[#006FE6] active:translate-y-px disabled:cursor-not-allowed disabled:opacity-55 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#55A8FF]"
            >
              <RotateCw className={`h-3.5 w-3.5 ${generating ? 'animate-spin' : ''}`} />
              {generating ? 'Generating roster…' : `Generate ${scheduleDays}-day roster`}
            </button>
          </div>
        )}

        {generationMessage && (
          <div
            className={`flex items-start gap-2 border px-3 py-2.5 text-xs leading-5 ${
              generationError
                ? 'border-[#F0C7C7] bg-[#FCEEEE]/20 text-[#C45151]'
                : 'border-[#B9E5CF] bg-[#E7F6EE]/25 text-[#18794E]'
            }`}
            role="status"
          >
            {generationError ? (
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            ) : (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            )}
            <span>{generationMessage}</span>
          </div>
        )}
      </section>

      <section aria-labelledby="day-shifts-heading">
        <div className="mb-2 flex items-center justify-between">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#768397]">
              Daily assignment
            </p>
            <h2 id="day-shifts-heading" className="mt-1 text-lg font-semibold tracking-[-0.03em]">
              {formatFullDate(selectedDate)}
            </h2>
          </div>
          <span className="font-['JetBrains_Mono',monospace] text-xs tabular-nums text-[#64748B]">
            {String(dayShifts.length).padStart(2, '0')} shifts
          </span>
        </div>

        {isCompanyOffDay && dayShifts.length > 0 && (
          <div className="mb-3 border border-[#E8D6B8] bg-[#FFF5DE]/15 px-3 py-2.5 text-xs leading-5 text-[#8A6418]" role="status">
            Friday is the company-wide day off. The assignments below are existing records; remove any that should not remain on Friday.
          </div>
        )}

        {dayShifts.length === 0 ? (
          <div className="border-y border-dashed border-[#DCE4EE] py-8">
            <p className="text-sm font-medium text-[#334155]">
              {isCompanyOffDay ? 'Friday — company-wide day off.' : 'No shifts scheduled.'}
            </p>
            <p className="mt-1 text-xs leading-5 text-[#8491A3]">
              {isCompanyOffDay
                ? 'Everyone is off. No individual rest-day rotation is used.'
                : 'Generate the automated roster above or add an individual assignment.'}
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {hasAutomatedSchedule && (
              <>
                <div className="grid gap-3 sm:grid-cols-2">
                  {[
                    { title: 'Shift 1', time: '08:00–16:00', assignments: autoShiftOne },
                    { title: 'Shift 2', time: '16:00–00:00', assignments: autoShiftTwo },
                  ].map((group) => (
                    <section key={group.title} className="apple-glass rounded-[20px] px-3.5 py-3">
                      <div className="mb-2.5 flex items-center justify-between border-b border-[#E1E7EF] pb-2">
                        <h3 className="text-xs font-bold text-[#1E293B]">{group.title}</h3>
                        <span className="font-['JetBrains_Mono',monospace] text-[10px] tabular-nums text-[#64748B]">
                          {group.time}
                        </span>
                      </div>
                      <div className="divide-y divide-[#E1E7EF]">
                        {group.assignments.map((shift) => {
                          const person = shareholders.find((item) => item.id === shift.shareholder_id);
                          return (
                            <div key={shift.id} className="group flex items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0">
                              <div className="flex min-w-0 items-center gap-2.5">
                                <span
                                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[9px] font-bold text-white"
                                  style={{ backgroundColor: person?.avatar_color || '#64748B' }}
                                >
                                  {(person?.name || 'MM').slice(0, 2).toUpperCase()}
                                </span>
                                <span className="truncate text-xs font-medium text-[#263449]">
                                  {person?.name || 'Shareholder'}
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleDeleteShift(shift.id)}
                                aria-label={`Remove ${person?.name || 'shareholder'} from ${group.title}`}
                                className="flex h-7 w-7 shrink-0 items-center justify-center rounded text-[#8491A3] transition hover:bg-[#FCEEEE]/40 hover:text-[#C45151] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#55A8FF]"
                              >
                                <Trash2 className="h-3.5 w-3.5" strokeWidth={1.7} />
                              </button>
                            </div>
                          );
                        })}
                        {group.assignments.length === 0 && (
                          <p className="py-2 text-xs text-[#768397]">No assignments recorded.</p>
                        )}
                      </div>
                    </section>
                  ))}
                </div>

                <div className="border border-[#E1E7EF] px-3 py-2.5">
                  <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-[#768397]">Approved leave</p>
                  <p className="mt-1 text-xs text-[#334155]">
                    {peopleOnApprovedLeave.length > 0
                      ? peopleOnApprovedLeave.map((person) => person.name).join(', ')
                      : 'None'}
                  </p>
                </div>
              </>
            )}

            {manualDayShifts.length > 0 && (
              <div className="divide-y divide-[#E1E7EF] border-y border-[#E1E7EF]">
                {manualDayShifts.map((shift) => {
                  const person = shareholders.find(
                    (shareholder) => shareholder.id === shift.shareholder_id,
                  );

                  return (
                    <article
                      key={shift.id}
                      className="group flex items-center justify-between gap-3 py-4 transition-colors hover:bg-[#EEF4FB] sm:px-2"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/10 text-xs font-bold text-white"
                          style={{ backgroundColor: person?.avatar_color || '#64748B' }}
                          aria-hidden="true"
                        >
                          {(person?.name || 'MM').slice(0, 2).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-[#1E293B]">
                            {person?.name || 'Shareholder'}
                          </p>
                          <p className="mt-0.5 truncate text-xs text-[#64748B]">
                            {displayShiftRole(shift.role_label)}
                          </p>
                          <p className="mt-1.5 flex items-center gap-1.5 font-['JetBrains_Mono',monospace] text-[10px] tabular-nums text-[#64748B]">
                            <Clock className="h-3 w-3 text-[#768397]" strokeWidth={1.7} />
                            {formatTime12(shift.start_time)} – {formatTime12(shift.end_time)}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteShift(shift.id)}
                        aria-label={`Delete shift for ${person?.name || 'shareholder'}`}
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-[#8491A3] opacity-100 transition hover:bg-[#FCEEEE]/40 hover:text-[#C45151] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#55A8FF] sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100"
                      >
                        <Trash2 className="h-4 w-4" strokeWidth={1.7} />
                      </button>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </section>

      {isAdding && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/20 px-0 backdrop-blur-md sm:items-center sm:px-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setIsAdding(false);
          }}
        >
          <form
            onSubmit={handleAddShift}
            className="apple-modal max-h-[92dvh] w-full max-w-[480px] overflow-y-auto rounded-t-[28px] px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-5 sm:rounded-[28px]"
          >
            <div className="mb-5 flex items-start justify-between border-b border-[#E1E7EF] pb-4">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#64748B]">
                  New assignment
                </p>
                <h3 className="mt-1 text-xl font-semibold tracking-[-0.03em]">
                  Assign a shift
                </h3>
                <p className="mt-1 text-xs text-[#64748B]">
                  {formatFullDate(selectedDate)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsAdding(false)}
                aria-label="Close form"
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#DCE4EE] text-[#64748B] transition hover:text-[#1E293B] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#55A8FF]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <fieldset>
              <legend className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#64748B]">
                Shareholder
              </legend>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {shareholders.map((person) => {
                  const selected = assigneeId === person.id;
                  return (
                    <button
                      key={person.id}
                      type="button"
                      onClick={() => setAssigneeId(person.id)}
                      aria-pressed={selected}
                      className={`flex min-h-11 min-w-0 items-center gap-2 rounded-xl border px-3 text-left text-xs font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#55A8FF] ${
                        selected
                          ? 'border-[#0A84FF] bg-[#EAF3FF] text-[#006FE6]'
                          : 'border-[#DCE4EE] bg-[#F7F9FC] text-[#475569] hover:border-[#B8C4D3]'
                      }`}
                    >
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: person.avatar_color || '#64748B' }}
                      />
                      <span className="truncate">{person.name}</span>
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <div className="mt-4 grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="shift-start-time"
                  className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#64748B]"
                >
                  Start time
                </label>
                <input
                  id="shift-start-time"
                  type="time"
                  value={startTime}
                  onChange={(event) => setStartTime(event.target.value)}
                  required
                  className="mt-2 h-11 w-full rounded-xl border border-[#DCE4EE] bg-[#F8FAFD] px-3 font-['JetBrains_Mono',monospace] text-sm tabular-nums text-[#1E293B] outline-none transition focus:border-[#0A84FF]"
                />
              </div>
              <div>
                <label
                  htmlFor="shift-end-time"
                  className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#64748B]"
                >
                  End time
                </label>
                <input
                  id="shift-end-time"
                  type="time"
                  value={endTime}
                  onChange={(event) => setEndTime(event.target.value)}
                  required
                  className="mt-2 h-11 w-full rounded-xl border border-[#DCE4EE] bg-[#F8FAFD] px-3 font-['JetBrains_Mono',monospace] text-sm tabular-nums text-[#1E293B] outline-none transition focus:border-[#0A84FF]"
                />
              </div>
            </div>

            <fieldset className="mt-4">
              <legend className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#64748B]">
                Duty focus
              </legend>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {DUTY_OPTIONS.map((option) => {
                  const selected = roleLabel === option;
                  return (
                    <button
                      key={option}
                      type="button"
                      onClick={() => setRoleLabel(option)}
                      aria-pressed={selected}
                      className={`min-h-10 rounded-xl border px-2 text-xs font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#55A8FF] ${
                        selected
                          ? 'border-[#0A84FF] bg-[#EAF3FF] text-[#006FE6]'
                          : 'border-[#DCE4EE] bg-[#F7F9FC] text-[#64748B] hover:border-[#B8C4D3] hover:text-[#1E293B]'
                      }`}
                    >
                      {option}
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <button
              type="submit"
              disabled={saving || !assigneeId}
              className="mt-5 flex min-h-12 w-full items-center justify-center rounded-xl bg-[#0A84FF] shadow-[0_6px_16px_rgba(10,132,255,0.20)] px-4 text-xs font-bold uppercase tracking-[0.12em] text-white transition hover:bg-[#006FE6] active:translate-y-px disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#55A8FF]"
            >
              {saving ? 'Saving assignment…' : 'Confirm shift'}
            </button>
          </form>
        </div>
      )}
    </main>
  );
}
