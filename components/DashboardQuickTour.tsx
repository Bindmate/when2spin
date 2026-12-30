'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, X } from 'lucide-react';

interface TourStep {
  id: string;
  target: string;
  title: string;
  body: string;
}

const TOUR_STEPS: TourStep[] = [
  {
    id: 'availability',
    target: 'availability-card',
    title: 'Add Your Availability',
    body: 'Type your name (no account needed) and click Edit My Availability to mark when you’re free.',
  },
  {
    id: 'response-pill',
    target: 'response-pill',
    title: 'Track Who Responded',
    body: 'See turnout at a glance. Click this badge anytime to view who has answered or set your expected group size.',
  },
  {
    id: 'schedule-grid',
    target: 'schedule-grid',
    title: 'Spot the Best Time',
    body: 'Starred green slots highlight the best overlapping blocks for your meeting length. Switch to List View (Easy) for a quick summary.',
  },
  {
    id: 'spin-wheel',
    target: 'spin-wheel',
    title: 'Spin to Break Ties',
    body: 'Have multiple top time slots? Spin the wheel to decide fairly in one click.',
  },
  {
    id: 'share-link',
    target: 'share-link',
    title: 'Share with Your Group',
    body: 'Copy and send this link to your group—their responses appear here automatically.',
  },
];

interface DashboardQuickTourProps {
  isOpen: boolean;
  onClose: () => void;
}

interface RectState {
  top: number;
  left: number;
  width: number;
  height: number;
}

const CARD_WIDTH = 320;
const CARD_EST_HEIGHT = 175;
const GAP = 14;
const PADDING = 8;

export function DashboardQuickTour({ isOpen, onClose }: DashboardQuickTourProps) {
  const [stepIndex, setStepIndex] = useState(0);
  const [targetRect, setTargetRect] = useState<RectState | null>(null);
  const [viewport, setViewport] = useState({ width: 1280, height: 800 });

  const currentStep = TOUR_STEPS[stepIndex];
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === TOUR_STEPS.length - 1;

  // Reset to Step 1 whenever reopened
  useEffect(() => {
    if (isOpen) {
      setStepIndex(0);
    }
  }, [isOpen]);

  const measureTarget = useCallback(() => {
    if (typeof window === 'undefined' || !isOpen) return;
    setViewport({ width: window.innerWidth, height: window.innerHeight });

    const el = document.querySelector(`[data-tour="${currentStep.target}"]`) as HTMLElement | null;
    if (!el) {
      setTargetRect(null);
      return;
    }
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) {
      setTargetRect(null);
      return;
    }
    setTargetRect({
      top: Math.max(0, r.top - PADDING),
      left: Math.max(0, r.left - PADDING),
      width: Math.min(window.innerWidth, r.width + PADDING * 2),
      height: Math.min(window.innerHeight, r.height + PADDING * 2),
    });
  }, [currentStep.target, isOpen]);

  // Smooth scroll target into view and measure on step change
  useEffect(() => {
    if (!isOpen) return;

    const el = document.querySelector(`[data-tour="${currentStep.target}"]`) as HTMLElement | null;
    if (el) {
      const prefersReduced =
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      el.scrollIntoView({
        behavior: prefersReduced ? 'auto' : 'smooth',
        block: 'center',
        inline: 'nearest',
      });
    }

    const t1 = window.setTimeout(measureTarget, 80);
    const t2 = window.setTimeout(measureTarget, 320);

    window.addEventListener('resize', measureTarget);
    window.addEventListener('scroll', measureTarget, true);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.removeEventListener('resize', measureTarget);
      window.removeEventListener('scroll', measureTarget, true);
    };
  }, [currentStep.target, isOpen, measureTarget]);

  // Keyboard navigation
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        if (stepIndex < TOUR_STEPS.length - 1) {
          setStepIndex((i) => i + 1);
        } else {
          onClose();
        }
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        if (stepIndex > 0) {
          setStepIndex((i) => i - 1);
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose, stepIndex]);

  if (!isOpen) return null;

  const isMobile = viewport.width < 640;

  let desktopStyle: React.CSSProperties = {};
  if (!isMobile) {
    if (!targetRect) {
      desktopStyle = {
        top: '50%',
        left: '50%',
        transform: 'translate(-50%, -50%)',
        width: `${CARD_WIDTH}px`,
      };
    } else {
      const spaceBelow = viewport.height - (targetRect.top + targetRect.height);
      const spaceAbove = targetRect.top;
      let top: number;

      if (spaceBelow >= CARD_EST_HEIGHT + GAP) {
        top = targetRect.top + targetRect.height + GAP;
      } else if (spaceAbove >= CARD_EST_HEIGHT + GAP) {
        top = Math.max(12, targetRect.top - CARD_EST_HEIGHT - GAP);
      } else {
        top = Math.max(12, Math.min(viewport.height - CARD_EST_HEIGHT - 12, targetRect.top + 16));
      }

      const idealLeft = targetRect.left + targetRect.width / 2 - CARD_WIDTH / 2;
      const left = Math.max(12, Math.min(viewport.width - CARD_WIDTH - 12, idealLeft));

      desktopStyle = {
        top: `${top}px`,
        left: `${left}px`,
        width: `${CARD_WIDTH}px`,
      };
    }
  }

  return (
    <div className="fixed inset-0 z-[70]" role="dialog" aria-modal="true" aria-labelledby="quick-tour-title">
      {/* Click-outside backdrop */}
      {!targetRect && (
        <div
          className="fixed inset-0 bg-slate-900/60"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      {/* Spotlight Cutout Ring (shadow dims everything else) */}
      {targetRect && (
        <>
          <div
            className="fixed inset-0 bg-transparent"
            onClick={onClose}
            aria-hidden="true"
          />
          <div
            className="fixed rounded-2xl ring-2 ring-sky-400 pointer-events-none transition-all duration-200 motion-reduce:transition-none"
            style={{
              top: targetRect.top,
              left: targetRect.left,
              width: targetRect.width,
              height: targetRect.height,
              boxShadow: '0 0 0 9999px rgba(15, 23, 42, 0.58)',
            }}
            aria-hidden="true"
          />
        </>
      )}

      {/* Tour Tooltip Card */}
      <div
        style={isMobile ? undefined : desktopStyle}
        className={`fixed z-[71] bg-white rounded-2xl shadow-2xl border border-slate-200 p-4 sm:p-5 text-slate-900 ${
          isMobile
            ? 'inset-x-3 bottom-3 max-w-none'
            : ''
        }`}
      >
        <div className="flex items-start justify-between gap-2 mb-2">
          <span className="text-xs font-extrabold uppercase tracking-wider text-sky-700 bg-sky-50 px-2.5 py-0.5 rounded-full">
            Step {stepIndex + 1} of {TOUR_STEPS.length}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Quick Tour"
            className="p-1 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <h3 id="quick-tour-title" className="text-base font-extrabold text-slate-900">
          {currentStep.title}
        </h3>
        <p className="text-[13px] text-slate-600 mt-1 leading-relaxed">
          {currentStep.body}
        </p>

        <div className="flex items-center justify-between gap-2 mt-4 pt-3 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="text-xs font-bold text-slate-600 hover:text-slate-900 px-2 py-1.5 rounded-lg cursor-pointer"
          >
            Skip
          </button>

          <div className="flex items-center gap-2">
            {!isFirst && (
              <button
                type="button"
                onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                Back
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (isLast) {
                  onClose();
                } else {
                  setStepIndex((i) => i + 1);
                }
              }}
              className="inline-flex items-center gap-1 px-4 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold shadow-xs cursor-pointer"
            >
              {isLast ? (
                'Done'
              ) : (
                <>
                  Next
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
