'use client';

import React, { useState } from 'react';
import { Palette, X, Sparkles } from 'lucide-react';
import { ThemeSwitcher } from './ThemeSwitcher';
import { AmbientSound } from './AmbientSound';

interface ControlDockProps {
  currentMood?: string | null;
}

/**
 * Collapsible glass dock (top-right) grouping the theme switcher and the ambient
 * sound controls. Trigger is a palette button; expands a rounded glass panel.
 */
export function ControlDock({ currentMood }: ControlDockProps) {
  const [open, setOpen] = useState(false);

  return (
    <div className="absolute z-30 flex flex-col items-end gap-2 top-[max(1rem,env(safe-area-inset-top))] right-[max(1rem,env(safe-area-inset-right))]">
      <button
        onClick={() => setOpen(v => !v)}
        title="Personalize"
        aria-expanded={open}
        className={`w-10 h-10 rounded-full flex items-center justify-center border backdrop-blur-xl shadow-lg shadow-black/30 transition-all ${
          open
            ? 'border-[var(--accent-ring)] text-[var(--accent-1)] bg-slate-900/70'
            : 'border-white/10 text-slate-300 hover:text-white bg-slate-900/60 hover:bg-slate-900/80'
        }`}
      >
        {open ? <X className="w-4 h-4" /> : <Palette className="w-4 h-4" />}
      </button>

      {open && (
        <div className="w-[min(248px,calc(100vw-2rem))] p-4 rounded-2xl bg-slate-900/80 backdrop-blur-2xl border border-white/10 shadow-2xl shadow-black/50 animate-fade-slide">
          <div className="flex items-center gap-1.5 mb-2.5">
            <Sparkles className="w-3.5 h-3.5 text-[var(--accent-1)]" />
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">
              Accent theme
            </span>
          </div>
          <ThemeSwitcher />

          <div className="my-3 h-px bg-white/8" />

          <div className="flex items-center gap-1.5 mb-2.5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">
              Ambient sound
            </span>
          </div>
          <AmbientSound mood={currentMood} />
        </div>
      )}
    </div>
  );
}
