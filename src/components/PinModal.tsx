'use client';

import React, { useState } from 'react';
import { useTeam } from '@/context/TeamContext';
import { Lock, X, Delete } from 'lucide-react';

export default function PinModal() {
  const team = useTeam();
  type Shareholder = (typeof team.shareholders)[number];
  const pinTeam = team as typeof team & {
    showPinModal?: boolean;
    closePinModal?: () => void;
    selectUserWithPin?: (person: Shareholder, pin: string) => boolean;
  };
  const { shareholders } = team;
  const showPinModal = pinTeam.showPinModal ?? false;
  const closePinModal = pinTeam.closePinModal ?? (() => {});
  const [selectedPerson, setSelectedPerson] = useState<Shareholder | null>(null);
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');

  if (!showPinModal) return null;

  const handleDigit = (digit: string) => {
    if (pin.length >= 4) return;
    const next = pin + digit;
    setPin(next);
    setError('');

    if (next.length === 4 && selectedPerson) {
      const ok = pinTeam.selectUserWithPin?.(selectedPerson, next) ?? false;
      if (ok) {
        setPin('');
        setSelectedPerson(null);
      } else {
        setError('Incorrect PIN. Try again.');
        setPin('');
      }
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/40 backdrop-blur-xs">
      <div className="w-full max-w-[480px] rounded-t-3xl sm:rounded-3xl border border-slate-200 bg-white p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] shadow-2xl">
        <div className="mb-5 flex items-center justify-between">
          <div>
            <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-blue-600">
              <Lock className="h-3 w-3" /> Partner Access
            </span>
            <h2 className="mt-1.5 text-lg font-bold text-slate-900">
              {selectedPerson ? `Enter PIN for ${selectedPerson.name}` : 'Select Shareholder'}
            </h2>
          </div>

          {selectedPerson && (
            <button
              type="button"
              onClick={() => {
                setSelectedPerson(null);
                setPin('');
                setError('');
              }}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-500 hover:bg-slate-50"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {!selectedPerson ? (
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
        ) : (
          <div>
            {/* 4-Dot PIN Display */}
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

            {/* Numeric Keypad */}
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
                onClick={closePinModal}
                className="flex min-h-[54px] items-center justify-center rounded-2xl text-xs font-semibold text-slate-400"
              >
                Cancel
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