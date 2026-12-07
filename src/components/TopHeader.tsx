'use client';

import React from 'react';
import { useTeam } from '@/context/TeamContext';
import { ArrowLeftRight } from 'lucide-react';

export default function TopHeader() {
  const { currentUser, openSwitchUser } = useTeam();

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 px-4 py-3 backdrop-blur-md">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-sm font-black text-white shadow-sm shadow-blue-600/20">
            M
          </div>
          <div>
            <p className="text-sm font-extrabold tracking-tight text-slate-900 leading-none">
              MMVIUGA
            </p>
            <p className="mt-0.5 text-[11px] font-medium text-slate-500 leading-none">
              motormania.mv
            </p>
          </div>
        </div>

        {currentUser && (
          <button
            type="button"
            onClick={openSwitchUser}
            title="Switch user or log out"
            className="flex min-h-[40px] items-center gap-2 rounded-full border border-slate-200 bg-slate-50 py-1 pr-3 pl-1.5 text-left transition hover:border-blue-300 hover:bg-blue-50/50 active:scale-[0.98]"
          >
            <span
              className="flex h-7 w-7 items-center justify-center rounded-full text-[11px] font-bold text-white"
              style={{ backgroundColor: currentUser.avatar_color }}
            >
              {currentUser.name.slice(0, 2).toUpperCase()}
            </span>
            <span className="max-w-[115px] truncate text-xs font-semibold text-slate-800">
              {currentUser.name}
            </span>
            <ArrowLeftRight className="h-3.5 w-3.5 text-slate-400" />
          </button>
        )}
      </div>
    </header>
  );
}