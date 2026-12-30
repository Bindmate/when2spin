'use client';

import React, { useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { X, Sparkles, RotateCw, Trophy } from 'lucide-react';
import { TieOption } from '@/lib/types';
import { formatTurnoutSentence } from '@/lib/utils';
import { sounds } from '@/lib/audio';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  options: TieOption[];
  eventTitle: string;
  totalResponded?: number;
  expectedParticipants?: number | null;
}

const PALETTE = [
  '#0284c7', // Sky blue
  '#10b981', // Emerald
  '#f59e0b', // Amber
  '#8b5cf6', // Purple
  '#ec4899', // Pink
  '#14b8a6', // Teal
  '#f97316', // Orange
  '#6366f1', // Indigo
];

export function SpinWheelModal({
  isOpen,
  onClose,
  options,
  eventTitle,
  totalResponded = 0,
  expectedParticipants = null,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isSpinning, setIsSpinning] = useState(false);
  const [winner, setWinner] = useState<TieOption | null>(null);
  const currentAngleRef = useRef(0);
  const lastSegmentRef = useRef(-1);

  useEffect(() => {
    if (isOpen) {
      setWinner(null);
      setIsSpinning(false);
      currentAngleRef.current = 0;
      lastSegmentRef.current = -1;
      setTimeout(drawWheel, 50);
    }
  }, [isOpen, options]);

  const drawWheel = () => {
    const canvas = canvasRef.current;
    if (!canvas || options.length === 0) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;
    const centerX = width / 2;
    const centerY = height / 2;
    const radius = width / 2 - 20;
    const numSlices = options.length;
    const sliceAngle = (2 * Math.PI) / numSlices;

    ctx.clearRect(0, 0, width, height);

    ctx.save();
    ctx.translate(centerX, centerY);
    ctx.rotate(currentAngleRef.current);

    // Draw slices
    options.forEach((opt, i) => {
      const startAngle = i * sliceAngle;
      const endAngle = startAngle + sliceAngle;

      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, radius, startAngle, endAngle);
      ctx.fillStyle = PALETTE[i % PALETTE.length];
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();

      // Draw slice text label
      ctx.save();
      ctx.rotate(startAngle + sliceAngle / 2);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.shadowColor = 'rgba(0,0,0,0.5)';
      ctx.shadowBlur = 4;
      ctx.fillText(opt.label, radius - 25, 5);
      ctx.restore();
    });

    ctx.restore();

    // Draw center hub
    ctx.beginPath();
    ctx.arc(centerX, centerY, 32, 0, 2 * Math.PI);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#0284c7';
    ctx.stroke();

    ctx.fillStyle = '#0284c7';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🎡', centerX, centerY);

    // Draw top pointer needle (pointing DOWN at 12 o'clock / -90 deg)
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(centerX - 16, 12);
    ctx.lineTo(centerX + 16, 12);
    ctx.lineTo(centerX, 42);
    ctx.closePath();
    ctx.fillStyle = '#ef4444';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();
    ctx.restore();
  };

  const handleSpin = () => {
    if (isSpinning || options.length === 0) return;

    setIsSpinning(true);
    setWinner(null);

    // Randomize spin duration and revolutions (5 to 8 full rotations)
    const numSlices = options.length;
    const sliceAngle = (2 * Math.PI) / numSlices;
    const extraRotations = (5 + Math.random() * 3) * 2 * Math.PI;
    const targetSliceIndex = Math.floor(Math.random() * numSlices);
    
    // Needle is at top (3*Math.PI/2 relative to standard 0)
    const targetAngleOffset = (3 * Math.PI) / 2 - (targetSliceIndex + 0.5) * sliceAngle;
    const totalRotation = extraRotations + targetAngleOffset;

    let startTimestamp: number | null = null;
    const duration = 4500; // 4.5 seconds spin duration

    const animate = (timestamp: number) => {
      if (!startTimestamp) startTimestamp = timestamp;
      const progress = (timestamp - startTimestamp) / duration;

      if (progress < 1) {
        // Cubic ease-out deceleration formula
        const easeOut = 1 - Math.pow(1 - progress, 3);
        currentAngleRef.current = easeOut * totalRotation;

        // Detect tick sounds
        const normalizedAngle = (currentAngleRef.current % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI);
        const currentSegment = Math.floor((((3 * Math.PI) / 2 - normalizedAngle + 2 * Math.PI) % (2 * Math.PI)) / sliceAngle);

        if (currentSegment !== lastSegmentRef.current) {
          sounds.playTick();
          lastSegmentRef.current = currentSegment;
        }

        drawWheel();
        requestAnimationFrame(animate);
      } else {
        currentAngleRef.current = totalRotation;
        drawWheel();
        setIsSpinning(false);
        const winningOpt = options[targetSliceIndex];
        setWinner(winningOpt);

        sounds.playFanfare();
        confetti({
          particleCount: 100,
          spread: 70,
          origin: { y: 0.6 },
        });
      }
    };

    requestAnimationFrame(animate);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-sm animate-fade-in">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="spin-wheel-title"
        className="bg-white rounded-3xl shadow-2xl max-w-lg w-full min-w-0 max-h-[92vh] overflow-y-auto overflow-x-hidden p-4 sm:p-6 relative border border-slate-100 flex flex-col items-center"
      >
        {/* Close Button */}
        <button
          type="button"
          aria-label="Close tie-breaker wheel"
          onClick={onClose}
          className="absolute top-3 right-3 sm:top-4 sm:right-4 p-2 text-slate-400 hover:text-slate-600 rounded-full hover:bg-slate-100 transition-colors tap-target-large flex items-center justify-center"
        >
          <X className="w-6 h-6" aria-hidden="true" />
        </button>

        {/* Title */}
        <div className="text-center mb-3 sm:mb-4 px-8 sm:px-6 min-w-0 w-full">
          <div className="inline-flex items-center gap-2 bg-sky-100 text-sky-800 font-bold px-3 py-1 rounded-full text-xs mb-2">
            <Sparkles className="w-4 h-4 text-sky-600" aria-hidden="true" /> Tie-Breaker Wheel
          </div>
          <h2 id="spin-wheel-title" className="text-2xl font-black text-slate-900 tracking-tight">
            Spin to Decide!
          </h2>
          <p className="text-xs text-slate-500 max-w-xs mx-auto mt-1 break-words">
            Randomly picks between optimal time slots for &quot;{eventTitle}&quot;
          </p>
        </div>

        {/* Canvas Wheel */}
        <div className="relative my-2 w-full flex justify-center">
          <canvas
            ref={canvasRef}
            width={340}
            height={340}
            role="img"
            aria-label={`Tie-breaker wheel for ${eventTitle}`}
            className="w-full max-w-[270px] sm:max-w-[340px] h-auto aspect-square wheel-shadow rounded-full bg-white cursor-pointer"
            onClick={handleSpin}
          />
        </div>

        {/* Winner Announcement or Spin Action */}
        {winner ? (
          <div className="w-full min-w-0 mt-4 bg-gradient-to-r from-emerald-50 to-teal-50 border-2 border-emerald-300 rounded-2xl p-4 text-center animate-bounce-short">
            <div className="flex items-center justify-center gap-2 text-emerald-700 font-bold text-sm">
              <Trophy className="w-5 h-5 text-amber-500 flex-shrink-0" aria-hidden="true" /> Winning Time Slot!
            </div>
            <div className="text-lg sm:text-xl font-black text-emerald-900 mt-1 break-words">
              {winner.label}
            </div>
            <p className="text-xs text-emerald-700 mt-0.5 font-medium">
              {formatTurnoutSentence(
                winner.availableCount,
                Math.max(totalResponded, winner.availableCount),
                expectedParticipants
              )}
            </p>

            <div className="flex flex-col sm:flex-row gap-2 mt-4">
              <button
                type="button"
                onClick={handleSpin}
                className="flex-1 min-w-0 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 font-bold py-2.5 px-3 rounded-xl text-sm flex items-center justify-center gap-1.5 transition-colors tap-target-large"
              >
                <RotateCw className="w-4 h-4 flex-shrink-0" aria-hidden="true" /> Spin Again
              </button>
              <button
                type="button"
                onClick={onClose}
                className="flex-1 min-w-0 bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-2.5 px-3 rounded-xl text-sm transition-colors tap-target-large"
              >
                Accept Winner 🎉
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={handleSpin}
            disabled={isSpinning}
            className="w-full min-w-0 mt-4 bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-600 hover:to-blue-700 text-white font-extrabold py-3.5 sm:py-4 px-4 sm:px-6 rounded-2xl shadow-lg hover:shadow-sky-500/25 transition-all text-base sm:text-lg flex items-center justify-center gap-2 disabled:opacity-50 tap-target-large"
          >
            {isSpinning ? (
              <>
                <RotateCw className="w-6 h-6 animate-spin flex-shrink-0" aria-hidden="true" /> Spinning...
              </>
            ) : (
              <>
                🎡 SPIN THE WHEEL!
              </>
            )}
          </button>
        )}
      </div>
    </div>
  );
}
