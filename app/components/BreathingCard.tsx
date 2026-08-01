'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Wind, X } from 'lucide-react';

type Phase = 'inhale' | 'hold' | 'exhale' | 'rest';

const CYCLE: { phase: Phase; duration: number; label: string }[] = [
  { phase: 'inhale', duration: 4, label: 'Breathe in...' },
  { phase: 'hold',   duration: 4, label: 'Hold...' },
  { phase: 'exhale', duration: 6, label: 'Breathe out...' },
  { phase: 'rest',   duration: 2, label: 'Rest...' },
];

interface BreathingCardProps {
  onClose: () => void;
}

export const BreathingCard: React.FC<BreathingCardProps> = ({ onClose }) => {
  const [phaseIdx, setPhaseIdx] = useState(0);
  const [counter,  setCounter]  = useState(CYCLE[0].duration);
  const [running,  setRunning]  = useState(false);
  const [cycles,   setCycles]   = useState(0);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    return () => { if (intervalRef.current) clearInterval(intervalRef.current); };
  }, []);

  const start = () => {
    setRunning(true);
    setPhaseIdx(0);
    setCounter(CYCLE[0].duration);

    let currentPhase = 0;
    let currentCount = CYCLE[0].duration;

    intervalRef.current = setInterval(() => {
      currentCount--;
      if (currentCount <= 0) {
        currentPhase = (currentPhase + 1) % CYCLE.length;
        if (currentPhase === 0) setCycles(c => c + 1);
        currentCount = CYCLE[currentPhase].duration;
        setPhaseIdx(currentPhase);
      }
      setCounter(currentCount);
    }, 1000);
  };

  const stop = () => {
    setRunning(false);
    if (intervalRef.current) clearInterval(intervalRef.current);
    setPhaseIdx(0);
    setCounter(CYCLE[0].duration);
  };

  const current = CYCLE[phaseIdx];

  const circleScale =
    current.phase === 'inhale' ? 'scale-125' :
    current.phase === 'hold'   ? 'scale-125' :
    current.phase === 'exhale' ? 'scale-75'  : 'scale-75';

  const circleColor =
    current.phase === 'inhale' ? 'from-cyan-400/30 to-teal-400/20'   :
    current.phase === 'hold'   ? 'from-teal-400/25 to-sky-400/15'   :
    current.phase === 'exhale' ? 'from-violet-400/20 to-indigo-400/10' : 'from-slate-600/10 to-slate-700/5';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
      <div className="w-full max-w-xs bg-slate-900/95 border border-white/10 rounded-3xl shadow-2xl overflow-hidden">

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/8">
          <div className="flex items-center gap-2">
            <Wind className="w-4 h-4" style={{ color: 'var(--accent-1)' }} />
            <span className="text-sm font-semibold text-white">Breathe with Miku</span>
          </div>
          <button onClick={() => { stop(); onClose(); }} className="text-slate-500 hover:text-white transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Breathing circle */}
        <div className="flex flex-col items-center py-8 gap-6">
          <div className="relative flex items-center justify-center w-44 h-44">
            {/* Outer ring */}
            <div className={`absolute inset-0 rounded-full bg-gradient-to-tr ${circleColor} border border-white/10 transition-transform duration-[${current.duration * 900}ms] ease-in-out ${running ? circleScale : 'scale-100'}`} />
            {/* Inner circle */}
            <div className={`absolute inset-4 rounded-full bg-gradient-to-tr from-cyan-500/20 to-teal-400/10 border border-white/8 transition-transform duration-[${current.duration * 900}ms] ease-in-out ${running ? circleScale : 'scale-100'}`} />
            {/* Center */}
            <div className="relative z-10 text-center">
              <div className="w-14 h-14 rounded-full bg-gradient-to-tr from-[var(--accent-1)] to-[var(--accent-2)] flex items-center justify-center font-black text-slate-950 text-xl shadow-lg mx-auto" style={{ boxShadow: '0 6px 20px var(--accent-soft)' }}>
                M
              </div>
            </div>
          </div>

          {/* Phase label + counter */}
          <div className="text-center space-y-1">
            <p className="text-base font-semibold text-slate-100">
              {running ? current.label : 'Ready to breathe?'}
            </p>
            {running && (
              <p className="text-3xl font-bold tabular-nums" style={{ color: 'var(--accent-1)' }}>{counter}</p>
            )}
            {!running && cycles > 0 && (
              <p className="text-sm text-slate-400">Great job — {cycles} {cycles === 1 ? 'cycle' : 'cycles'} complete 💙</p>
            )}
          </div>
        </div>

        {/* Controls */}
        <div className="px-5 pb-5 space-y-2">
          {!running ? (
            <button
              onClick={start}
              className="w-full py-3 rounded-2xl bg-gradient-to-r from-[var(--accent-1)] to-[var(--accent-2)] text-slate-950 font-bold text-sm hover:brightness-110 transition-all shadow-md"
              style={{ boxShadow: '0 4px 14px var(--accent-soft)' }}
            >
              {cycles > 0 ? 'Go again' : 'Begin 4-4-6 breathing'}
            </button>
          ) : (
            <button
              onClick={stop}
              className="w-full py-3 rounded-2xl bg-white/5 border border-white/10 text-slate-300 hover:bg-white/10 font-semibold text-sm transition-all"
            >
              Stop
            </button>
          )}
          <p className="text-center text-[11px] text-slate-600">
            Box breathing — calms your nervous system in minutes
          </p>
        </div>
      </div>
    </div>
  );
};
