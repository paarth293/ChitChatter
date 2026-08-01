'use client';

import React, { useState, useEffect } from 'react';

const MOOD_OPTIONS = [
  { emoji: '😊', label: 'Great',    tone: 'happy',      ring: 'ring-emerald-400/50', bg: 'bg-emerald-500/10', text: 'text-emerald-300' },
  { emoji: '😌', label: 'Okay',     tone: 'calm',       ring: 'ring-cyan-400/50',    bg: 'bg-cyan-500/10',    text: 'text-cyan-300'    },
  { emoji: '😐', label: 'Meh',      tone: 'neutral',    ring: 'ring-slate-400/50',   bg: 'bg-slate-500/10',   text: 'text-slate-300'   },
  { emoji: '😔', label: 'Low',      tone: 'sad',        ring: 'ring-violet-400/50',  bg: 'bg-violet-500/10',  text: 'text-violet-300'  },
  { emoji: '😢', label: 'Hard day', tone: 'distressed', ring: 'ring-rose-400/50',    bg: 'bg-rose-500/10',    text: 'text-rose-300'    },
];

const DATE_KEY  = 'chitchatter_mood_date';
const MOOD_KEY  = 'chitchatter_last_mood';

interface MoodCheckinProps {
  userName?: string;
  onMoodSelected: (tone: string) => void;
  onDismiss: () => void;
}

export const MoodCheckin: React.FC<MoodCheckinProps> = ({ userName, onMoodSelected, onDismiss }) => {
  const [selected, setSelected] = useState<string | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setVisible(true), 150);
    return () => clearTimeout(t);
  }, []);

  const handleSelect = (mood: typeof MOOD_OPTIONS[0]) => {
    setSelected(mood.tone);
    localStorage.setItem(MOOD_KEY,  mood.tone);
    localStorage.setItem(DATE_KEY, new Date().toDateString());
    setTimeout(() => onMoodSelected(mood.tone), 600);
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm transition-opacity duration-400 ${
        visible ? 'opacity-100' : 'opacity-0'
      }`}
    >
      <div
        className={`w-full max-w-sm bg-slate-900/95 backdrop-blur-2xl border border-white/10 rounded-3xl shadow-2xl shadow-black/50 overflow-hidden transition-all duration-500 ${
          visible ? 'translate-y-0 scale-100' : 'translate-y-6 scale-95'
        }`}
      >
        {/* Header */}
        <div className="px-6 pt-6 pb-4 text-center space-y-2">
          <div className="w-12 h-12 rounded-full bg-gradient-to-tr from-[var(--accent-1)] to-[var(--accent-2)] flex items-center justify-center font-black text-slate-950 text-lg mx-auto shadow-lg animate-breathe" style={{ boxShadow: '0 6px 20px var(--accent-soft)' }}>
            M
          </div>
          <p className="text-base font-semibold text-white">
            {userName ? `How are you feeling today, ${userName}?` : 'How are you feeling today?'}
          </p>
          <p className="text-[12px] text-slate-400">
            I'll match my vibe to yours 💙
          </p>
        </div>

        {/* Mood buttons */}
        <div className="px-5 pb-2 flex items-stretch gap-2">
          {MOOD_OPTIONS.map(mood => (
            <button
              key={mood.tone}
              onClick={() => handleSelect(mood)}
              disabled={!!selected}
              className={`flex flex-col items-center justify-center gap-1.5 flex-1 py-3.5 rounded-2xl border-2 transition-all duration-300 group ${
                selected === mood.tone
                  ? `${mood.bg} ring-2 ${mood.ring} border-transparent scale-110 shadow-lg`
                  : selected
                  ? 'bg-white/[0.02] border-white/5 opacity-40 cursor-not-allowed'
                  : 'bg-white/[0.04] border-white/8 hover:bg-white/[0.08] hover:scale-105 hover:border-white/15'
              }`}
            >
              <span className={`text-2xl transition-transform duration-200 ${!selected ? 'group-hover:scale-110' : ''}`}>
                {mood.emoji}
              </span>
              <span className={`text-[9px] font-bold uppercase tracking-wide ${
                selected === mood.tone ? mood.text : 'text-slate-500'
              }`}>
                {mood.label}
              </span>
            </button>
          ))}
        </div>

        {/* Skip */}
        <div className="px-5 pt-1 pb-5">
          <button
            onClick={onDismiss}
            className="w-full py-2 text-xs text-slate-600 hover:text-slate-400 transition-colors"
          >
            Skip for now
          </button>
        </div>
      </div>
    </div>
  );
};

export function shouldShowMoodCheckin(): boolean {
  if (typeof window === 'undefined') return false;
  const lastDate = localStorage.getItem(DATE_KEY);
  return lastDate !== new Date().toDateString();
}

export function getStoredMood(): string | null {
  if (typeof window === 'undefined') return null;
  const lastDate = localStorage.getItem(DATE_KEY);
  if (lastDate !== new Date().toDateString()) return null;
  return localStorage.getItem(MOOD_KEY);
}
