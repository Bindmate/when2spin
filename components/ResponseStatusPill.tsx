'use client';

import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, Copy, Check, Users, X, Plus, Pencil } from 'lucide-react';
import { UserResponse } from '@/lib/types';

interface ResponseStatusPillProps {
  responses: UserResponse[];
  expectedParticipants: number | null;
  currentUserName: string;
  onUpdateExpectedParticipants: (value: number | null) => Promise<void>;
  onCopyLink: () => void;
  copied: boolean;
}

const AVATAR_TONES = [
  'bg-sky-600 text-white',
  'bg-emerald-600 text-white',
  'bg-slate-700 text-white',
  'bg-amber-500 text-slate-950',
];

function getInitial(name: string): string {
  const trimmed = name.trim();
  return trimmed ? trimmed.charAt(0).toUpperCase() : '?';
}

function countSelectedSlots(response: UserResponse): number {
  if (!response.availability) return 0;
  return Object.values(response.availability).filter((w) => w > 0).length;
}

export function ResponseStatusPill({
  responses,
  expectedParticipants,
  currentUserName,
  onUpdateExpectedParticipants,
  onCopyLink,
  copied,
}: ResponseStatusPillProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isInlineSetterOpen, setIsInlineSetterOpen] = useState(false);
  const [isPopoverEditorOpen, setIsPopoverEditorOpen] = useState(false);
  const [customInput, setCustomInput] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [editorError, setEditorError] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const popoverId = 'responder-status-popover';

  const respondedCount = responses.length;
  const hasExpected = typeof expectedParticipants === 'number' && expectedParticipants > 0;
  const progressPct = hasExpected
    ? Math.min(100, Math.round((respondedCount / expectedParticipants) * 100))
    : 0;

  const visibleAvatars = responses.slice(0, 4);
  const extraAvatarCount = Math.max(0, respondedCount - visibleAvatars.length);

  // Close on Escape and outside click (desktop popover)
  useEffect(() => {
    if (!isOpen && !isInlineSetterOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
        setIsInlineSetterOpen(false);
        setIsPopoverEditorOpen(false);
        setEditorError(null);
      }
    };

    const handleMouseDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
        setIsInlineSetterOpen(false);
        setIsPopoverEditorOpen(false);
        setEditorError(null);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleMouseDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleMouseDown);
    };
  }, [isOpen, isInlineSetterOpen]);

  const saveGroupSize = async (value: number | null) => {
    setEditorError(null);
    setIsSaving(true);
    try {
      await onUpdateExpectedParticipants(value);
      setIsInlineSetterOpen(false);
      setIsPopoverEditorOpen(false);
      setCustomInput('');
    } catch (err: any) {
      setEditorError(err?.message || 'Could not update group size.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleCustomSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number(customInput);
    if (!Number.isInteger(parsed) || parsed < 2 || parsed > 500) {
      setEditorError('Enter a whole number between 2 and 500.');
      return;
    }
    await saveGroupSize(parsed);
  };

  const statusLabel = hasExpected
    ? `${respondedCount} / ${expectedParticipants} Responded`
    : `${respondedCount} Responded`;

  const remaining = hasExpected ? expectedParticipants - respondedCount : 0;

  return (
    <div ref={containerRef} className="relative mt-3" data-tour="response-pill">
      <div className="flex flex-wrap items-center gap-2.5">
        {/* Prominent Clickable Response Status Pill */}
        <button
          type="button"
          aria-expanded={isOpen}
          aria-controls={popoverId}
          onClick={() => {
            setIsOpen((prev) => !prev);
            setIsInlineSetterOpen(false);
            setEditorError(null);
          }}
          className="group inline-flex flex-col items-stretch rounded-2xl border-2 border-slate-200 hover:border-sky-400 bg-slate-50 hover:bg-sky-50/40 px-3 py-2 transition-all shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:ring-offset-2 cursor-pointer"
        >
          <div className="flex items-center gap-2.5">
            {/* Overlapping Initial Avatars */}
            <div className="flex items-center -space-x-2" aria-hidden="true">
              {visibleAvatars.length > 0 ? (
                visibleAvatars.map((r, idx) => (
                  <span
                    key={r.id || r.userName}
                    className={`w-6 h-6 rounded-full text-xs font-bold flex items-center justify-center ring-2 ring-white ${
                      AVATAR_TONES[idx % AVATAR_TONES.length]
                    }`}
                  >
                    {getInitial(r.userName)}
                  </span>
                ))
              ) : (
                <span className="w-6 h-6 rounded-full bg-slate-200 text-slate-600 flex items-center justify-center ring-2 ring-white">
                  <Users className="w-3.5 h-3.5" aria-hidden="true" />
                </span>
              )}
              {extraAvatarCount > 0 && (
                <span className="w-6 h-6 rounded-full bg-slate-200 text-slate-800 text-[11px] font-bold flex items-center justify-center ring-2 ring-white">
                  +{extraAvatarCount}
                </span>
              )}
            </div>

            <span className="text-[13px] font-bold text-slate-900 whitespace-nowrap">
              {statusLabel}
            </span>

            <ChevronDown
              className={`w-4 h-4 text-slate-500 transition-transform ${
                isOpen ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
          </div>

          {/* Slim Progress Bar when expectedParticipants is set */}
          {hasExpected && (
            <div
              className="mt-1.5 h-1.5 w-full rounded-full bg-slate-200 overflow-hidden"
              role="progressbar"
              aria-valuenow={Math.min(respondedCount, expectedParticipants)}
              aria-valuemin={0}
              aria-valuemax={expectedParticipants}
              aria-label={`${respondedCount} of ${expectedParticipants} expected people responded`}
            >
              <div
                className="h-full bg-sky-600 rounded-full transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          )}
        </button>

        {/* Inline "+ Set group size" trigger when Open */}
        {!hasExpected && !isInlineSetterOpen && (
          <button
            type="button"
            onClick={() => {
              setIsInlineSetterOpen(true);
              setIsOpen(false);
              setEditorError(null);
            }}
            className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-sky-700 bg-white hover:bg-sky-50 border border-dashed border-slate-300 hover:border-sky-400 px-2.5 py-1.5 rounded-xl transition-all cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            Set group size
          </button>
        )}

        {/* Lightweight Inline Editor when "+ Set group size" is clicked */}
        {!hasExpected && isInlineSetterOpen && (
          <form
            onSubmit={handleCustomSave}
            className="inline-flex flex-wrap items-center gap-1.5 bg-white border border-slate-200 rounded-xl p-1.5 shadow-xs"
          >
            <button
              type="button"
              disabled={isSaving}
              onClick={() => saveGroupSize(5)}
              className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-sky-100 text-slate-800 hover:text-sky-900 text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              5
            </button>
            <button
              type="button"
              disabled={isSaving}
              onClick={() => saveGroupSize(10)}
              className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-sky-100 text-slate-800 hover:text-sky-900 text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              10
            </button>
            <input
              type="number"
              min={2}
              max={500}
              value={customInput}
              onChange={(e) => {
                setCustomInput(e.target.value);
                if (editorError) setEditorError(null);
              }}
              placeholder="Custom"
              aria-label="Custom expected group size"
              className="w-20 px-2 py-1 rounded-lg border border-slate-300 text-xs font-semibold text-slate-900 focus:outline-none focus:border-sky-600"
            />
            <button
              type="submit"
              disabled={isSaving || !customInput}
              className="px-2.5 py-1 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold cursor-pointer disabled:opacity-40"
            >
              Save
            </button>
            <button
              type="button"
              onClick={() => {
                setIsInlineSetterOpen(false);
                setEditorError(null);
              }}
              aria-label="Cancel setting group size"
              className="p-1 text-slate-500 hover:text-slate-800 rounded-lg cursor-pointer"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            {editorError && (
              <span className="w-full text-xs font-semibold text-rose-700 px-1">
                {editorError}
              </span>
            )}
          </form>
        )}
      </div>

      {/* Popover (Desktop) / Bottom Sheet (Mobile) */}
      {isOpen && (
        <>
          {/* Mobile Backdrop */}
          <div
            className="fixed inset-0 bg-slate-900/40 z-40 sm:hidden"
            onClick={() => {
              setIsOpen(false);
              setIsPopoverEditorOpen(false);
              setEditorError(null);
            }}
            aria-hidden="true"
          />

          <div
            id={popoverId}
            role="dialog"
            aria-modal="false"
            aria-label="Responded participants"
            className="fixed inset-x-0 bottom-0 z-50 rounded-t-3xl sm:absolute sm:inset-auto sm:left-0 sm:top-full sm:mt-2 sm:w-80 sm:rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden max-h-[80vh] sm:max-h-[420px] flex flex-col"
          >
            {/* Mobile Drag Handle */}
            <div className="sm:hidden flex justify-center pt-2.5 pb-1">
              <span className="w-10 h-1 rounded-full bg-slate-300" aria-hidden="true" />
            </div>

            {/* Header */}
            <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between gap-2">
              <h2 className="text-sm font-extrabold text-slate-900">
                {hasExpected
                  ? `Responded (${respondedCount} of ${expectedParticipants})`
                  : `Responded (${respondedCount})`}
              </h2>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setIsPopoverEditorOpen((prev) => !prev);
                    setCustomInput(hasExpected ? String(expectedParticipants) : '');
                    setEditorError(null);
                  }}
                  className="inline-flex items-center gap-1 text-xs font-bold text-sky-700 hover:text-sky-800 bg-sky-50 hover:bg-sky-100 px-2.5 py-1 rounded-lg transition-colors cursor-pointer"
                >
                  <Pencil className="w-3 h-3" aria-hidden="true" />
                  {hasExpected ? 'Edit group size' : 'Set group size'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsOpen(false);
                    setIsPopoverEditorOpen(false);
                    setEditorError(null);
                  }}
                  aria-label="Close responder list"
                  className="sm:hidden p-1.5 text-slate-500 hover:text-slate-800 rounded-full hover:bg-slate-100 cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Inline Group Size Editor inside Popover */}
            {isPopoverEditorOpen && (
              <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 space-y-2">
                <div className="text-xs font-bold text-slate-700">
                  Target group size (optional)
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() => saveGroupSize(5)}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer disabled:opacity-50 ${
                      expectedParticipants === 5
                        ? 'bg-sky-100 border-sky-600 text-sky-950'
                        : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    5
                  </button>
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() => saveGroupSize(10)}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer disabled:opacity-50 ${
                      expectedParticipants === 10
                        ? 'bg-sky-100 border-sky-600 text-sky-950'
                        : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    10
                  </button>
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() => saveGroupSize(null)}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer disabled:opacity-50 ${
                      !hasExpected
                        ? 'bg-sky-100 border-sky-600 text-sky-950'
                        : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    Open (no limit)
                  </button>
                </div>
                <form onSubmit={handleCustomSave} className="flex items-center gap-2">
                  <input
                    type="number"
                    min={2}
                    max={500}
                    value={customInput}
                    onChange={(e) => {
                      setCustomInput(e.target.value);
                      if (editorError) setEditorError(null);
                    }}
                    placeholder="e.g. 12"
                    aria-label="Custom expected participants"
                    className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-900 focus:outline-none focus:border-sky-600"
                  />
                  <button
                    type="submit"
                    disabled={isSaving || !customInput}
                    className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold cursor-pointer disabled:opacity-40"
                  >
                    Save
                  </button>
                </form>
                {editorError && (
                  <p className="text-xs font-semibold text-rose-700">{editorError}</p>
                )}
              </div>
            )}

            {/* Responder List */}
            <div className="overflow-y-auto px-4 py-2.5 divide-y divide-slate-100 flex-1">
              {respondedCount === 0 ? (
                <p className="text-xs text-slate-600 py-5 text-center leading-relaxed">
                  No responses yet — share the link to start collecting times.
                </p>
              ) : (
                responses.map((r, idx) => {
                  const slotCount = countSelectedSlots(r);
                  const isYou =
                    Boolean(currentUserName.trim()) &&
                    r.userName.trim().toLowerCase() === currentUserName.trim().toLowerCase();

                  return (
                    <div
                      key={r.id || r.userName}
                      className="flex items-center justify-between gap-3 py-2.5"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`w-7 h-7 rounded-full text-xs font-bold flex items-center justify-center flex-shrink-0 ${
                            AVATAR_TONES[idx % AVATAR_TONES.length]
                          }`}
                          aria-hidden="true"
                        >
                          {getInitial(r.userName)}
                        </span>
                        <span className="text-sm font-semibold text-slate-900 truncate">
                          {r.userName}
                          {isYou && (
                            <span className="ml-1.5 text-xs font-bold text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded-md">
                              (You)
                            </span>
                          )}
                        </span>
                      </div>
                      <span className="text-xs font-semibold text-slate-600 whitespace-nowrap flex-shrink-0">
                        {slotCount} {slotCount === 1 ? 'slot' : 'slots'}
                      </span>
                    </div>
                  );
                })
              )}
            </div>

            {/* Turnout Footer */}
            <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2 text-xs">
              {hasExpected ? (
                remaining > 0 ? (
                  <>
                    <span className="font-semibold text-slate-700">
                      Waiting on {remaining} more
                    </span>
                    <button
                      type="button"
                      onClick={onCopyLink}
                      className="inline-flex items-center gap-1 font-bold text-sky-700 hover:text-sky-800 whitespace-nowrap cursor-pointer"
                    >
                      {copied ? (
                        <>
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                          Copied!
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                          Copy invite link
                        </>
                      )}
                    </button>
                  </>
                ) : remaining === 0 ? (
                  <span className="font-bold text-emerald-800">
                    All {expectedParticipants} expected have responded
                  </span>
                ) : (
                  <span className="font-bold text-emerald-800">
                    All {expectedParticipants} expected responded (+{Math.abs(remaining)} extra)
                  </span>
                )
              ) : (
                <>
                  <span className="text-slate-600 font-medium">
                    Open group · no headcount limit
                  </span>
                  <button
                    type="button"
                    onClick={onCopyLink}
                    className="inline-flex items-center gap-1 font-bold text-sky-700 hover:text-sky-800 whitespace-nowrap cursor-pointer"
                  >
                    {copied ? (
                      <>
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        Copied!
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        Copy invite link
                      </>
                    )}
                  </button>
                </>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
