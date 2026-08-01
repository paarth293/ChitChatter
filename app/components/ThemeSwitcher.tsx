'use client';

import React, { useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import { THEMES, applyTheme, getInitialTheme, type ThemeId } from '@/lib/theme';

export function ThemeSwitcher() {
  const [active, setActive] = useState<ThemeId>('aurora');

  // Sync with whatever the pre-paint boot script already applied.
  useEffect(() => {
    setActive(getInitialTheme());
  }, []);

  const select = (id: ThemeId) => {
    applyTheme(id);
    setActive(id);
  };

  return (
    <div className="flex items-center gap-2">
      {THEMES.map(t => {
        const isActive = t.id === active;
        return (
          <button
            key={t.id}
            onClick={() => select(t.id)}
            title={t.label}
            aria-label={`${t.label} theme`}
            aria-pressed={isActive}
            className={`relative w-7 h-7 rounded-full transition-all hover:scale-110 ${
              isActive ? 'ring-2 ring-offset-2 ring-offset-slate-900' : 'ring-1 ring-white/15'
            }`}
            style={{
              background: `linear-gradient(135deg, ${t.swatch[0]}, ${t.swatch[1]})`,
              ...(isActive ? { boxShadow: `0 0 0 2px ${t.swatch[0]}` } : {}),
            }}
          >
            {isActive && (
              <Check className="w-3.5 h-3.5 text-white drop-shadow absolute inset-0 m-auto" />
            )}
          </button>
        );
      })}
    </div>
  );
}
