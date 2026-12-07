'use client';

import React, { useState } from 'react';
import { useTeam } from '@/context/TeamContext';
import { Lock, X, Delete, LogOut } from 'lucide-react';

export default function PinModal() {
  const {
    shareholders,
    currentUser,
    loading,
    isSwitchingUser,
    loginWithPin,
    closeSwitchUser,
    logout,
  } = useTeam();

  type Shareholder = (typeof shareholders)[number];
  const [selectedPerson, setSelectedPerson] = useState<Shareholder | null>(null);
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');

  const isOpen = !loading && (!currentUser || isSwitchingUser);
  if (!isOpen) return null;

  const handleDigit = (digit: string) => {
    if (pin.length >= 4 || !selectedPerson) return;
    const next = pin + digit;
    setPin(next);
    setError('');

    if (next.length === 4) {
      const ok = loginWithPin(selectedPerson.id, next);
      if (ok) {
        setPin('');
        setSelectedPerson(null);
      } else {
        setError('Incorrect PIN. Try again.');
        setPin('');
      }
    }
  };

  const handleClose = () => {
    setPin('');
    setSelectedPerson(null);
    setError('');
    closeSwitchUser();
  };

  const handleLogout = () => {
    setPin('');
    setSelectedPerson(null);
    setError('');
    logout();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-xs">
      <div className="max-h-[92dvh] w-full max-w-[480px] overflow-y-auto rounded-t-3xl sm:rounded-3xl border border-slate-200 bg-white p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] shadow-2xl">
        <div className="mb-5 flex items-center justify-between gap-2">
          <div>
            <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-blue-600">
              <Lock className="h-3 w-3" /> Partner Access
            </span>
            <h2 className="mt-1.5 text-lg font-bold text-slate-900">
              {selectedPerson ? `Enter PIN for ${selectedPerson.name}` : 'Select Shareholder'}
            </h2>
          </div>

          <div className="flex items-center gap-1.5">
            {currentUser && (
              <button
                type="button"
                onClick={handleLogout}
                className="flex h-10 items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 text-xs font-semibold text-rose-600 hover:bg-rose-100"
              >
                <LogOut className="h-3.5 w-3.5" />
                Log out
              </button>
            )}

            {selectedPerson ? (
              <button
                type="button"
                onClick={() => {
                  setSelectedPerson(null);
                  setPin('');
                  setError('');
                }}
                aria-label="Back to profiles"
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-500 hover:bg-slate-50"
              >
                <X className="h-4 w-4" />
              </button>
            ) : (
              currentUser && (
                <button
                  type="button"
                  onClick={handleClose}
                  aria-label="Close modal"
                  className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-500 hover:bg-slate-50"
                >
                  <X className="h-4 w-4" />
                </button>
              )
            )}
          </div>
        </div>

        {!selectedPerson ? (
          shareholders.length === 0 ? (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-800">
              Could not load shareholders. Check your Supabase environment variables and database rows.
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              {shareholders.map((person) => (
                <button
                  key={person.id}
                  type="button"
                  onClick={() => {
                    setSelectedPerson(person);
                    setPin('');
                    setError('');
                  }}
                  className="flex min-h-[76px] flex-col items-start justify-center rounded-2xl border border-slate-200 bg-slate-50/60 p-4 text-left transition hover:border-blue-500 hover:bg-blue-50/40 active:scale-[0.98]"
                >
                  <div
                    className="flex h-9 w-9 items-center justify-center rounded-xl text-xs font-bold text-white"
                    style={{ backgroundColor: person.avatar_color }}
                  >
                    {person.name.slice(0, 2).toUpperCase()}
                  </div>
                  <p className="mt-2.5 truncate text-sm font-bold text-slate-900">{person.name}</p>
                </button>
              ))}
            </div>
          )
        ) : (
          <div>
            <div className="my-4 flex justify-center gap-3">
              {[0, 1, 2, 3].map((i) => (
                <div
                  key={i}
                  className={`flex h-12 w-12 items-center justify-center rounded-2xl border text-lg font-bold ${
                    pin.length > i
                      ? 'border-blue-600 bg-blue-50 text-blue-600'
                      : 'border-slate-200 bg-slate-50 text-slate-300'
                  }`}
                >
                  {pin.length > i ? '•' : ''}
                </div>
              ))}
            </div>

            {error && <p className="mb-3 text-center text-xs font-semibold text-rose-600">{error}</p>}

            <div className="grid grid-cols-3 gap-2.5">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
                <button
                  key={digit}
                  type="button"
                  onClick={() => handleDigit(digit)}
                  className="flex min-h-[54px] items-center justify-center rounded-2xl border border-slate-200 bg-white text-lg font-bold text-slate-900 shadow-2xs transition active:scale-95 active:bg-slate-100"
                >
                  {digit}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  setSelectedPerson(null);
                  setPin('');
                  setError('');
                }}
                className="flex min-h-[54px] items-center justify-center rounded-2xl text-xs font-semibold text-slate-500"
              >
                Back
              </button>
              <button
                type="button"
                onClick={() => handleDigit('0')}
                className="flex min-h-[54px] items-center justify-center rounded-2xl border border-slate-200 bg-white text-lg font-bold text-slate-900 shadow-2xs transition active:scale-95 active:bg-slate-100"
              >
                0
              </button>
              <button
                type="button"
                onClick={() => setPin((prev) => prev.slice(0, -1))}
                aria-label="Backspace"
                className="flex min-h-[54px] items-center justify-center rounded-2xl border border-slate-200 bg-slate-50 text-slate-600 active:bg-slate-100"
              >
                <Delete className="h-5 w-5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}