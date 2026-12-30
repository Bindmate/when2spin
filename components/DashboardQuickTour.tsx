'use client';

import React, { useEffect } from 'react';
import { User, CalendarCheck2, CheckCircle2, X, Compass } from 'lucide-react';

interface DashboardQuickTourProps {
  isOpen: boolean;
  onClose: () => void;
  onStartTour?: () => void;
}

const GUIDE_STEPS = [
  {
    number: 1,
    Icon: User,
    title: 'Put your name',
    description: 'Type your name in the box at the top. No sign-up or password needed.',
  },
  {
    number: 2,
    Icon: CalendarCheck2,
    title: 'Click the time blocks you are available',
    description: 'Tap every slot when you are free. Unclicked slots stay unavailable.',
  },
  {
    number: 3,
    Icon: CheckCircle2,
    title: 'Click "Save My Availability"',
    description: 'Save your picks so the group can see the best overlapping time.',
  },
];

export function DashboardQuickTour({ isOpen, onClose, onStartTour }: DashboardQuickTourProps) {
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center p-3 sm:p-4 bg-slate-900/55 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-guide-title"
    >
      <div
        className="w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-200 p-5 sm:p-6 relative"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close guide"
          className="absolute top-4 right-4 p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-full transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>

        <div className="pr-8 mb-4">
          <div className="text-xs font-extrabold uppercase tracking-wider text-sky-700 bg-sky-50 inline-block px-2.5 py-0.5 rounded-full mb-2">
            Quick Guide
          </div>
          <h2 id="quick-guide-title" className="text-xl font-black text-slate-900">
            How to add your schedule
          </h2>
          <p className="text-[13px] text-slate-600 mt-0.5">
            Takes just a few seconds in 3 easy steps.
          </p>
        </div>

        <ol className="space-y-3">
          {GUIDE_STEPS.map(({ number, Icon, title, description }) => (
            <li
              key={number}
              className="flex items-start gap-3 rounded-2xl bg-slate-50 border border-slate-200 p-3.5"
            >
              <div className="w-8 h-8 rounded-full bg-slate-900 text-white text-sm font-extrabold flex items-center justify-center flex-shrink-0">
                {number}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
                  <Icon className="w-4 h-4 text-slate-500 flex-shrink-0" aria-hidden="true" />
                  <span>{title}</span>
                </div>
                <p className="text-xs sm:text-[13px] text-slate-600 mt-0.5 leading-relaxed">
                  {description}
                </p>
              </div>
            </li>
          ))}
        </ol>

        <div className="mt-5 space-y-2">
          <button
            type="button"
            onClick={onClose}
            className="w-full bg-sky-600 hover:bg-sky-700 text-white font-bold py-3 px-5 rounded-2xl text-sm sm:text-base shadow-sm transition-all tap-target-large cursor-pointer"
          >
            Got it, let&apos;s start
          </button>
          {onStartTour && (
            <button
              type="button"
              onClick={onStartTour}
              className="w-full bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold py-2.5 px-5 rounded-2xl text-sm inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer"
            >
              <Compass className="w-4 h-4 text-slate-600" aria-hidden="true" />
              Take a quick tour
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
