'use client';

import React, { useState } from 'react';
import { AvailabilityWeight, TimeSlotScore, UserResponse } from '@/lib/types';
import { formatDateFriendly, formatTime12h, formatDurationLabel, formatTurnoutLabel, formatTurnoutSentence } from '@/lib/utils';
import { Users, CheckCircle2, AlertCircle, HelpCircle, Layers, ListFilter, X, Zap, Moon, Utensils, Timer, Calendar } from 'lucide-react';

interface Props {
  dates: string[];
  timeSlots: string[];
  scores: TimeSlotScore[];
  userAvailability: Record<string, AvailabilityWeight>;
  isEditing: boolean;
  onSlotsChange: (slotKeys: string[], weight: AvailabilityWeight) => void;
  onApplyPreset: (type: 'all' | 'evenings' | 'lunch' | 'clear') => void;
  responses: UserResponse[];
  expectedParticipants?: number | null;
  durationMinutes?: number;
  eventDurationMinutes?: number;
  timeInterval?: number;
  validContiguousSlotKeys?: Set<string>;
  bestContiguousSlotKeys?: Set<string>;
}

export function HeatmapGrid({
  dates,
  timeSlots,
  scores,
  userAvailability,
  isEditing,
  onSlotsChange,
  onApplyPreset,
  responses,
  expectedParticipants = null,
  durationMinutes = 30,
  eventDurationMinutes = 30,
  timeInterval = 30,
  validContiguousSlotKeys,
  bestContiguousSlotKeys,
}: Props) {
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [hoveredSlot, setHoveredSlot] = useState<TimeSlotScore | null>(null);
  const [selectedSlot, setSelectedSlot] = useState<TimeSlotScore | null>(null);
  const [isMouseDown, setIsMouseDown] = useState(false);
  const [dragTargetWeight, setDragTargetWeight] = useState<AvailabilityWeight>(2);

  // Number of 30-min blocks needed to fulfill the meeting's duration
  const slotsPerTap = Math.max(1, Math.ceil(eventDurationMinutes / (timeInterval || 30)));

  // Map scores by slotKey for fast lookup
  const scoreMap = new Map<string, TimeSlotScore>();
  scores.forEach((s) => scoreMap.set(s.slotKey, s));

  const getConsecutiveSlotKeys = (dateStr: string, timeIndex: number): string[] => {
    const startIdx =
      timeIndex + slotsPerTap > timeSlots.length
        ? Math.max(0, timeSlots.length - slotsPerTap)
        : timeIndex;
    return timeSlots
      .slice(startIdx, startIdx + slotsPerTap)
      .map((t) => `${dateStr}T${t}`);
  };

  const handlePointerDown = (dateStr: string, timeIndex: number, slotKey: string) => {
    if (!isEditing) return;
    setIsMouseDown(true);
    const isCurrentlyAvailable = (userAvailability[slotKey] || 0) > 0;
    const nextWeight: AvailabilityWeight = isCurrentlyAvailable ? 0 : 2;
    setDragTargetWeight(nextWeight);

    if (nextWeight === 2) {
      onSlotsChange(getConsecutiveSlotKeys(dateStr, timeIndex), 2);
    } else {
      onSlotsChange([slotKey], 0);
    }
  };

  const handlePointerEnter = (dateStr: string, timeIndex: number, slotKey: string) => {
    if (!isEditing || !isMouseDown) return;
    if (dragTargetWeight === 2) {
      onSlotsChange(getConsecutiveSlotKeys(dateStr, timeIndex), 2);
    } else {
      onSlotsChange([slotKey], 0);
    }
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

      {isEditing && (
        <div className="bg-emerald-50/70 border-b border-emerald-100 px-4 py-2 text-xs text-emerald-950 flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0" aria-hidden="true" />
            {slotsPerTap > 1 ? (
              <span>
                Tap when you&apos;re available — each tap automatically selects <strong>{formatDurationLabel(eventDurationMinutes)}</strong> ({slotsPerTap} blocks). Tap a green block to uncheck.
              </span>
            ) : (
              <span>
                Tap when you&apos;re available — unclicked slots are marked unavailable.
              </span>
            )}
          </span>
        </div>
      )}

      {!isEditing && durationMinutes > 30 && (
        <div className="bg-sky-50 border-b border-sky-100 px-4 py-2 text-xs text-sky-900 flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5">
            <Timer className="w-3.5 h-3.5 text-sky-700 flex-shrink-0" aria-hidden="true" />
            <span>
              Highlighting contiguous blocks that fit a <strong>{formatDurationLabel(durationMinutes)}</strong> meeting.
            </span>
          </span>
          <span className="text-xs text-sky-800 font-semibold">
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
              <div className="w-20 flex-shrink-0 text-xs font-bold text-slate-600 pl-2 self-end">
                Time
              </div>
              {dates.map((dateStr) => (
                <div key={dateStr} className="flex-1 min-w-[90px] text-center px-1">
                  <div className="text-xs font-bold text-slate-800">
                    {formatDateFriendly(dateStr)}
                  </div>
                  <div className="text-xs text-slate-600">{dateStr}</div>
                </div>
              ))}
            </div>

            {/* Time Slot Rows */}
            <div className="divide-y divide-slate-100">
              {timeSlots.map((timeStr, timeIndex) => (
                <div key={timeStr} className="flex items-center py-1">
                  {/* Row Label */}
                  <div className="w-20 flex-shrink-0 text-xs font-semibold text-slate-700 pl-2">
                    {formatTime12h(timeStr)}
                  </div>

                  {/* Slot Columns per Date */}
                  {dates.map((dateStr) => {
                    const slotKey = `${dateStr}T${timeStr}`;
                    const score = scoreMap.get(slotKey);
                    const isAvailable = (userAvailability[slotKey] || 0) > 0;

                    let bgClass = 'bg-slate-100 border-slate-200 text-slate-600';
                    let label = '';

                    if (isEditing) {
                      if (isAvailable) {
                        bgClass = 'bg-emerald-500 border-emerald-600 text-white font-bold shadow-xs';
                        label = '✓ Available';
                      } else {
                        bgClass = 'bg-slate-100 hover:bg-slate-200 border-slate-200 text-slate-600';
                        label = '+';
                      }
                    } else {
                      // Heatmap group mode
                      const denominator =
                        typeof expectedParticipants === 'number' && expectedParticipants > 0
                          ? Math.max(expectedParticipants, responses.length)
                          : responses.length;
                      const ratio = score && denominator > 0 ? score.availableCount / denominator : 0;

                      if (score && score.availableCount > 0) {
                        if (ratio > 0.75) {
                          bgClass = 'bg-emerald-600 border-emerald-700 text-white font-bold';
                        } else if (ratio > 0.4) {
                          bgClass = 'bg-emerald-500 border-emerald-600 text-white font-semibold';
                        } else {
                          bgClass = 'bg-emerald-200 border-emerald-400 text-emerald-950 font-semibold';
                        }
                        const turnoutText = formatTurnoutLabel(
                          score.availableCount,
                          responses.length,
                          expectedParticipants
                        );
                        label = turnoutText;

                        if (durationMinutes > 30 && validContiguousSlotKeys) {
                          if (bestContiguousSlotKeys?.has(slotKey)) {
                            bgClass += ' ring-2 ring-sky-600 ring-offset-1';
                            label = `★ ${turnoutText}`;
                          } else if (!validContiguousSlotKeys.has(slotKey)) {
                            bgClass = 'bg-slate-100 border-dashed border-slate-300 text-slate-600 font-medium';
                          }
                        }
                      } else {
                        bgClass = 'bg-slate-100 border-slate-200 text-slate-500';
                        label = '-';
                      }
                    }

                    const tooltipText =
                      !isEditing && score && score.availableCount > 0
                        ? `${formatTurnoutSentence(
                            score.availableCount,
                            responses.length,
                            expectedParticipants
                          )} · ${score.participants.map((p) => p.userName).join(', ')}`
                        : undefined;

                    return (
                      <div
                        key={slotKey}
                        title={tooltipText}
                        onPointerDown={() => {
                          if (isEditing) {
                            handlePointerDown(dateStr, timeIndex, slotKey);
                          } else if (score) {
                            setSelectedSlot(score);
                          }
                        }}
                        onPointerEnter={() => {
                          handlePointerEnter(dateStr, timeIndex, slotKey);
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
                {timeSlots.map((timeStr, timeIndex) => {
                  const slotKey = `${dateStr}T${timeStr}`;
                  const score = scoreMap.get(slotKey);
                  const isAvailable = (userAvailability[slotKey] || 0) > 0;

                  return (
                    <div
                      key={slotKey}
                      onClick={() => {
                        if (isEditing) {
                          if (isAvailable) {
                            onSlotsChange([slotKey], 0);
                          } else {
                            onSlotsChange(getConsecutiveSlotKeys(dateStr, timeIndex), 2);
                          }
                        } else if (score) {
                          setSelectedSlot(score);
                        }
                      }}
                      className={`p-3 rounded-xl border flex items-center justify-between cursor-pointer transition-all tap-target-large ${
                        isAvailable
                          ? 'bg-emerald-50 border-emerald-400 text-emerald-900 font-bold ring-2 ring-emerald-500'
                          : 'bg-white border-slate-200 hover:border-slate-300 text-slate-700'
                      }`}
                    >
                      <div>
                        <div className="text-sm font-bold">{formatTime12h(timeStr)}</div>
                        {!isEditing && score && (
                          <div className="text-xs text-slate-600">
                            {formatTurnoutSentence(
                              score.availableCount,
                              responses.length,
                              expectedParticipants
                            )}
                          </div>
                        )}
                      </div>
                      {isEditing && (
                        <div className="text-xs font-bold">
                          {isAvailable ? (
                            <span className="text-emerald-600 inline-flex items-center gap-1.5">
                              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 flex-shrink-0" aria-hidden="true" />
                              <span>Available</span>
                            </span>
                          ) : (
                            <span className="text-slate-600 inline-flex items-center gap-1.5">
                              <span className="w-2.5 h-2.5 rounded-full bg-slate-200 border border-slate-400 flex-shrink-0" aria-hidden="true" />
                              <span>Tap if free</span>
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
            <span className="text-slate-300 hidden sm:inline">• Tap cell to see names</span>
          </div>
          <div>
            <span className="text-emerald-400 font-bold">
              {formatTurnoutSentence(
                hoveredSlot.availableCount,
                responses.length,
                expectedParticipants
              )}
              {hoveredSlot.participants.length > 0
                ? ` · ${hoveredSlot.participants.map((p) => p.userName).join(', ')}`
                : ''}
            </span>
          </div>
        </div>
      )}

      {/* Participant Breakdown Modal when clicking a cell */}
      {!isEditing && selectedSlot && (() => {
        const available = selectedSlot.participants.map((p) => p.userName);
        const availableSet = new Set(available.map((name) => name.toLowerCase()));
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
                <p className="text-xs text-slate-600 mt-1">
                  {formatTurnoutSentence(
                    available.length,
                    responses.length,
                    expectedParticipants
                  )}
                </p>
              </div>

              <div className="space-y-3 max-h-[60vh] overflow-y-auto pr-1">
                {/* Available */}
                <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-3.5">
                  <div className="text-xs font-extrabold text-emerald-800 flex items-center justify-between mb-2">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 flex-shrink-0" aria-hidden="true" />
                      <span>Available</span>
                    </span>
                    <span className="bg-emerald-200/70 text-emerald-900 px-2 py-0.5 rounded-full">
                      {available.length}
                    </span>
                  </div>
                  {available.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {available.map((name) => (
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
                    <p className="text-xs text-slate-600 italic">Everyone is available!</p>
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
