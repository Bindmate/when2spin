'use client';

import React, { useState } from 'react';
import { AvailabilityWeight, TimeSlotScore, UserResponse } from '@/lib/types';
import { formatDateFriendly, formatTime12h, formatDurationLabel } from '@/lib/utils';
import { Users, CheckCircle2, AlertCircle, HelpCircle, Layers, ListFilter, X, Zap, Moon, Utensils, Timer, Calendar } from 'lucide-react';

interface Props {
  dates: string[];
  timeSlots: string[];
  scores: TimeSlotScore[];
  userAvailability: Record<string, AvailabilityWeight>;
  activeWeight: AvailabilityWeight;
  isEditing: boolean;
  onSlotChange: (slotKey: string, weight: AvailabilityWeight) => void;
  onApplyPreset: (type: 'all' | 'evenings' | 'lunch' | 'clear') => void;
  responses: UserResponse[];
  durationMinutes?: number;
  validContiguousSlotKeys?: Set<string>;
  bestContiguousSlotKeys?: Set<string>;
}

export function HeatmapGrid({
  dates,
  timeSlots,
  scores,
  userAvailability,
  activeWeight,
  isEditing,
  onSlotChange,
  onApplyPreset,
  responses,
  durationMinutes = 30,
  validContiguousSlotKeys,
  bestContiguousSlotKeys,
}: Props) {
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [hoveredSlot, setHoveredSlot] = useState<TimeSlotScore | null>(null);
  const [selectedSlot, setSelectedSlot] = useState<TimeSlotScore | null>(null);
  const [isMouseDown, setIsMouseDown] = useState(false);

  // Map scores by slotKey for fast lookup
  const scoreMap = new Map<string, TimeSlotScore>();
  scores.forEach((s) => scoreMap.set(s.slotKey, s));

  const handlePointerDown = (slotKey: string) => {
    if (!isEditing) return;
    setIsMouseDown(true);
    // Toggle slot weight: if already equal to activeWeight, clear it (0), else set activeWeight
    const current = userAvailability[slotKey] || 0;
    const nextWeight = current === activeWeight ? 0 : activeWeight;
    onSlotChange(slotKey, nextWeight);
  };

  const handlePointerEnter = (slotKey: string) => {
    if (!isEditing || !isMouseDown) return;
    onSlotChange(slotKey, activeWeight);
  };

  const handlePointerUp = () => {
    setIsMouseDown(false);
  };

  return (
    <div
      className="prevent-select bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden"
      onPointerUp={handlePointerUp}
      onMouseLeave={handlePointerUp}
    >
      {/* Controls Bar */}
      <div className="bg-slate-50 border-b border-slate-200 p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        {/* Preset Buttons */}
        {isEditing && (
          <div className="flex flex-col sm:flex-row sm:items-center gap-2 text-xs font-semibold w-full lg:w-auto">
            <span className="text-slate-500 whitespace-nowrap">Quick Presets:</span>
            <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2 w-full sm:w-auto">
              <button
                type="button"
                onClick={() => onApplyPreset('all')}
                className="bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 px-2.5 py-1.5 rounded-lg shadow-2xs tap-target-large flex items-center justify-center sm:justify-start gap-1.5 whitespace-nowrap"
              >
                <Zap className="w-3.5 h-3.5 text-slate-500 flex-shrink-0" aria-hidden="true" />
                <span>All Day</span>
              </button>
              <button
                type="button"
                onClick={() => onApplyPreset('evenings')}
                className="bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 px-2.5 py-1.5 rounded-lg shadow-2xs tap-target-large flex items-center justify-center sm:justify-start gap-1.5 whitespace-nowrap"
              >
                <Moon className="w-3.5 h-3.5 text-slate-500 flex-shrink-0" aria-hidden="true" />
                <span>Evenings (5PM+)</span>
              </button>
              <button
                type="button"
                onClick={() => onApplyPreset('lunch')}
                className="bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 px-2.5 py-1.5 rounded-lg shadow-2xs tap-target-large flex items-center justify-center sm:justify-start gap-1.5 whitespace-nowrap"
              >
                <Utensils className="w-3.5 h-3.5 text-slate-500 flex-shrink-0" aria-hidden="true" />
                <span>Lunch (12-2PM)</span>
              </button>
              <button
                type="button"
                onClick={() => onApplyPreset('clear')}
                className="bg-slate-200 hover:bg-slate-300 text-slate-700 px-2.5 py-1.5 rounded-lg tap-target-large flex items-center justify-center sm:justify-start gap-1 whitespace-nowrap"
              >
                <X className="w-3.5 h-3.5 text-slate-600 flex-shrink-0" aria-hidden="true" />
                <span>Clear</span>
              </button>
            </div>
          </div>
        )}

        {/* View Mode Toggle: Grid vs List */}
        <div role="group" aria-label="Availability view mode" className="flex items-center bg-slate-200 p-1 rounded-xl text-xs font-bold w-full sm:w-auto sm:self-end lg:self-auto lg:ml-auto">
          <button
            type="button"
            aria-pressed={viewMode === 'grid'}
            onClick={() => setViewMode('grid')}
            className={`flex-1 sm:flex-initial px-3 py-1.5 rounded-lg flex items-center justify-center gap-1 transition-all whitespace-nowrap ${
              viewMode === 'grid' ? 'bg-white text-sky-700 shadow-sm' : 'text-slate-600'
            }`}
          >
            <Layers className="w-3.5 h-3.5 flex-shrink-0" aria-hidden="true" /> Grid View
          </button>
          <button
            type="button"
            aria-pressed={viewMode === 'list'}
            onClick={() => setViewMode('list')}
            className={`flex-1 sm:flex-initial px-3 py-1.5 rounded-lg flex items-center justify-center gap-1 transition-all whitespace-nowrap ${
              viewMode === 'list' ? 'bg-white text-sky-700 shadow-sm' : 'text-slate-600'
            }`}
          >
            <ListFilter className="w-3.5 h-3.5 flex-shrink-0" aria-hidden="true" /> List View (Easy)
          </button>
        </div>
      </div>

      {!isEditing && durationMinutes > 30 && (
        <div className="bg-sky-50 border-b border-sky-100 px-4 py-2 text-xs text-sky-900 flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5">
            <Timer className="w-3.5 h-3.5 text-sky-700 flex-shrink-0" aria-hidden="true" />
            <span>
              Highlighting contiguous blocks that fit a <strong>{formatDurationLabel(durationMinutes)}</strong> meeting.
            </span>
          </span>
          <span className="text-[11px] text-sky-700 font-semibold">
            ★ Blue ring = Top contiguous match • Dashed = Shorter than {formatDurationLabel(durationMinutes)}
          </span>
        </div>
      )}

      {/* Grid View */}
      {viewMode === 'grid' ? (
        <div className="overflow-x-auto p-4">
          <div className="inline-block min-w-full">
            {/* Header Dates */}
            <div className="flex border-b border-slate-200 pb-2">
              <div className="w-20 flex-shrink-0 text-xs font-bold text-slate-400 pl-2 self-end">
                Time
              </div>
              {dates.map((dateStr) => (
                <div key={dateStr} className="flex-1 min-w-[90px] text-center px-1">
                  <div className="text-xs font-bold text-slate-800">
                    {formatDateFriendly(dateStr)}
                  </div>
                  <div className="text-[10px] text-slate-400">{dateStr}</div>
                </div>
              ))}
            </div>

            {/* Time Slot Rows */}
            <div className="divide-y divide-slate-100">
              {timeSlots.map((timeStr) => (
                <div key={timeStr} className="flex items-center py-1">
                  {/* Row Label */}
                  <div className="w-20 flex-shrink-0 text-xs font-semibold text-slate-500 pl-2">
                    {formatTime12h(timeStr)}
                  </div>

                  {/* Slot Columns per Date */}
                  {dates.map((dateStr) => {
                    const slotKey = `${dateStr}T${timeStr}`;
                    const score = scoreMap.get(slotKey);
                    const userWeight = userAvailability[slotKey] || 0;

                    let bgClass = 'bg-slate-100 border-slate-200 text-slate-400';
                    let label = '';

                    if (isEditing) {
                      if (userWeight === 2) {
                        bgClass = 'bg-emerald-500 border-emerald-600 text-white font-bold shadow-xs';
                        label = '✓ Preferred';
                      } else if (userWeight === 1) {
                        bgClass = 'bg-amber-100 border-2 border-dashed border-amber-500 text-amber-950 font-bold shadow-xs';
                        label = '~ If Needed';
                      } else {
                        bgClass = 'bg-slate-100 hover:bg-slate-200 border-slate-200 text-slate-400';
                        label = '+';
                      }
                    } else {
                      // Heatmap group mode
                      const maxPossible = (responses.length || 1) * 2;
                      const ratio = score ? score.totalScore / maxPossible : 0;

                      if (score && score.availableCount > 0) {
                        if (ratio > 0.75) {
                          bgClass = 'bg-emerald-600 border-emerald-700 text-white font-bold';
                          label = `${score.availableCount}/${responses.length}`;
                        } else if (ratio > 0.4) {
                          bgClass = 'bg-emerald-500 border-emerald-600 text-white font-semibold';
                          label = `${score.availableCount}/${responses.length}`;
                        } else if (ratio > 0.2) {
                          bgClass = 'bg-emerald-200 border-emerald-400 text-emerald-950 font-semibold';
                          label = `${score.availableCount}/${responses.length}`;
                        } else {
                          bgClass = 'bg-amber-100 border-2 border-dashed border-amber-400 text-amber-950 font-semibold';
                          label = `~ ${score.availableCount}/${responses.length}`;
                        }

                        if (durationMinutes > 30 && validContiguousSlotKeys) {
                          if (bestContiguousSlotKeys?.has(slotKey)) {
                            bgClass += ' ring-2 ring-sky-600 ring-offset-1';
                            label = `★ ${score.availableCount}/${responses.length}`;
                          } else if (!validContiguousSlotKeys.has(slotKey)) {
                            bgClass = 'bg-slate-100 border-dashed border-slate-300 text-slate-600 font-medium';
                          }
                        }
                      } else {
                        bgClass = 'bg-slate-100 border-slate-200 text-slate-300';
                        label = '-';
                      }
                    }

                    return (
                      <div
                        key={slotKey}
                        onPointerDown={() => {
                          if (isEditing) {
                            handlePointerDown(slotKey);
                          } else if (score) {
                            setSelectedSlot(score);
                          }
                        }}
                        onPointerEnter={() => {
                          handlePointerEnter(slotKey);
                          if (score) setHoveredSlot(score);
                        }}
                        onPointerLeave={() => setHoveredSlot(null)}
                        className={`flex-1 min-w-[90px] h-11 m-0.5 rounded-xl border text-xs flex items-center justify-center cursor-pointer transition-all ${bgClass} tap-target-large`}
                      >
                        {label}
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        /* Grandma-Friendly List View */
        <div className="p-4 space-y-6">
          {dates.map((dateStr) => (
            <div key={dateStr} className="bg-slate-50 border border-slate-200 rounded-2xl p-4">
              <h3 className="text-base font-extrabold text-slate-800 mb-3 flex items-center gap-2">
                <Calendar className="w-4 h-4 text-sky-600 flex-shrink-0" aria-hidden="true" />
                <span>{formatDateFriendly(dateStr)} ({dateStr})</span>
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                {timeSlots.map((timeStr) => {
                  const slotKey = `${dateStr}T${timeStr}`;
                  const score = scoreMap.get(slotKey);
                  const userWeight = userAvailability[slotKey] || 0;

                  return (
                    <div
                      key={slotKey}
                      onClick={() => {
                        if (isEditing) {
                          const next = userWeight === 2 ? 1 : userWeight === 1 ? 0 : 2;
                          onSlotChange(slotKey, next);
                        } else if (score) {
                          setSelectedSlot(score);
                        }
                      }}
                      className={`p-3 rounded-xl border flex items-center justify-between cursor-pointer transition-all tap-target-large ${
                        userWeight === 2
                          ? 'bg-emerald-50 border-emerald-400 text-emerald-900 font-bold ring-2 ring-emerald-500'
                          : userWeight === 1
                          ? 'bg-amber-50 border-amber-400 text-amber-900 font-bold ring-2 ring-amber-500'
                          : 'bg-white border-slate-200 hover:border-slate-300 text-slate-700'
                      }`}
                    >
                      <div>
                        <div className="text-sm font-bold">{formatTime12h(timeStr)}</div>
                        {!isEditing && score && (
                          <div className="text-xs text-slate-500">
                            {score.availableCount} available ({score.preferredCount} preferred)
                          </div>
                        )}
                      </div>
                      {isEditing && (
                        <div className="text-xs font-bold">
                          {userWeight === 2 && (
                            <span className="text-emerald-600 inline-flex items-center gap-1.5">
                              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 flex-shrink-0" aria-hidden="true" />
                              <span>Preferred</span>
                            </span>
                          )}
                          {userWeight === 1 && (
                            <span className="text-amber-600 inline-flex items-center gap-1.5">
                              <span className="w-2.5 h-2.5 rounded-full bg-amber-400 ring-1 ring-amber-500/50 flex-shrink-0" aria-hidden="true" />
                              <span>Flexible</span>
                            </span>
                          )}
                          {userWeight === 0 && (
                            <span className="text-slate-400 inline-flex items-center gap-1.5">
                              <span className="w-2.5 h-2.5 rounded-full bg-slate-200 border border-slate-300 flex-shrink-0" aria-hidden="true" />
                              <span>Tap to add</span>
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Hover Tooltip / Detail Bar for Heatmap */}
      {!isEditing && hoveredSlot && (
        <div className="bg-slate-900 text-white p-3 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-sky-400" aria-hidden="true" />
            <span className="font-bold">
              {formatDateFriendly(hoveredSlot.dateStr)} @ {hoveredSlot.displayTime}
            </span>
            <span className="text-slate-400 hidden sm:inline">• Tap cell to see names</span>
          </div>
          <div>
            <span className="text-emerald-400 font-bold">{hoveredSlot.preferredCount} Preferred</span>
            {' • '}
            <span className="text-amber-400 font-bold">{hoveredSlot.flexibleCount} Flexible</span>
          </div>
        </div>
      )}

      {/* Participant Breakdown Modal when clicking a cell */}
      {!isEditing && selectedSlot && (() => {
        const preferred = selectedSlot.participants.filter((p) => p.weight === 2).map((p) => p.userName);
        const flexible = selectedSlot.participants.filter((p) => p.weight === 1).map((p) => p.userName);
        const availableSet = new Set(selectedSlot.participants.map((p) => p.userName.toLowerCase()));
        const unavailable = responses
          .filter((r) => !availableSet.has(r.userName.toLowerCase()))
          .map((r) => r.userName);

        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
            onClick={() => setSelectedSlot(null)}
          >
            <div
              className="bg-white rounded-3xl shadow-2xl max-w-md w-full p-6 border border-slate-100 relative"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => setSelectedSlot(null)}
                className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-full transition-colors"
                aria-label="Close"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>

              <div className="mb-4 pr-8">
                <div className="text-xs font-extrabold text-sky-600 uppercase tracking-wider">
                  Time Slot Breakdown
                </div>
                <h3 className="text-xl font-black text-slate-900 mt-0.5">
                  {formatDateFriendly(selectedSlot.dateStr)} @ {selectedSlot.displayTime}
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  {selectedSlot.availableCount} of {responses.length} participants available
                </p>
              </div>

              <div className="space-y-3 max-h-[60vh] overflow-y-auto pr-1">
                {/* Preferred / Available */}
                <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-3.5">
                  <div className="text-xs font-extrabold text-emerald-800 flex items-center justify-between mb-2">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 flex-shrink-0" aria-hidden="true" />
                      <span>Available (Preferred)</span>
                    </span>
                    <span className="bg-emerald-200/70 text-emerald-900 px-2 py-0.5 rounded-full">
                      {preferred.length}
                    </span>
                  </div>
                  {preferred.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {preferred.map((name) => (
                        <span
                          key={name}
                          className="bg-white text-emerald-900 border border-emerald-200 text-xs font-bold px-2.5 py-1 rounded-lg"
                        >
                          {name}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-emerald-700/70 italic">None</p>
                  )}
                </div>

                {/* Available if Important / Flexible */}
                <div className="bg-amber-50 border border-amber-200 rounded-2xl p-3.5">
                  <div className="text-xs font-extrabold text-amber-900 flex items-center justify-between mb-2">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-amber-400 ring-1 ring-amber-500/50 flex-shrink-0" aria-hidden="true" />
                      <span>Available if Important (Flexible)</span>
                    </span>
                    <span className="bg-amber-200/70 text-amber-900 px-2 py-0.5 rounded-full">
                      {flexible.length}
                    </span>
                  </div>
                  {flexible.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {flexible.map((name) => (
                        <span
                          key={name}
                          className="bg-white text-amber-900 border border-amber-200 text-xs font-bold px-2.5 py-1 rounded-lg"
                        >
                          {name}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-amber-800/70 italic">None</p>
                  )}
                </div>

                {/* Unavailable */}
                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5">
                  <div className="text-xs font-extrabold text-slate-700 flex items-center justify-between mb-2">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-slate-200 border border-slate-400 flex-shrink-0" aria-hidden="true" />
                      <span>Unavailable</span>
                    </span>
                    <span className="bg-slate-200 text-slate-800 px-2 py-0.5 rounded-full">
                      {unavailable.length}
                    </span>
                  </div>
                  {unavailable.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {unavailable.map((name) => (
                        <span
                          key={name}
                          className="bg-white text-slate-600 border border-slate-200 text-xs font-semibold px-2.5 py-1 rounded-lg"
                        >
                          {name}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-400 italic">Everyone is available!</p>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
