'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { AmbientEngine } from '@/lib/ambient';

interface AmbientSoundProps {
  /** Current mood — shifts the pad's warmth/pitch. */
  mood?: string | null;
}

const ON_KEY = 'chitchatter_ambient_on';
const VOL_KEY = 'chitchatter_ambient_vol';

export function AmbientSound({ mood }: AmbientSoundProps) {
  const engineRef = useRef<AmbientEngine | null>(null);
  const [on, setOn] = useState(false);
  const [volume, setVolume] = useState(0.5);

  // Lazily create the engine (client only) and restore persisted volume.
  useEffect(() => {
    engineRef.current = new AmbientEngine();
    try {
      const v = parseFloat(localStorage.getItem(VOL_KEY) || '');
      if (!Number.isNaN(v)) setVolume(v);
    } catch { /* ignore */ }
    return () => engineRef.current?.stop();
  }, []);

  // React to mood changes.
  useEffect(() => {
    engineRef.current?.setMood(mood);
  }, [mood]);

  const toggle = async () => {
    const engine = engineRef.current;
    if (!engine) return;
    if (on) {
      engine.stop();
      setOn(false);
      try { localStorage.setItem(ON_KEY, '0'); } catch { /* ignore */ }
    } else {
      engine.setVolume(volume);
      await engine.start(); // user gesture → allowed
      engine.setMood(mood);
      setOn(true);
      try { localStorage.setItem(ON_KEY, '1'); } catch { /* ignore */ }
    }
  };

  const onVolume = (v: number) => {
    setVolume(v);
    engineRef.current?.setVolume(v);
    try { localStorage.setItem(VOL_KEY, String(v)); } catch { /* ignore */ }
  };

  return (
    <div className="flex items-center gap-2">
      <button
        onClick={toggle}
        title={on ? 'Mute ambient sound' : 'Play ambient sound'}
        className={`flex-shrink-0 w-9 h-9 rounded-xl flex items-center justify-center border transition-all ${
          on
            ? 'border-[var(--accent-ring)] text-[var(--accent-1)] bg-[color-mix(in_srgb,var(--accent-1)_14%,transparent)]'
            : 'bg-white/5 border-white/10 text-slate-400 hover:text-slate-200 hover:bg-white/10'
        }`}
      >
        {on ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
      </button>

      <input
        type="range"
        min={0}
        max={1}
        step={0.01}
        value={volume}
        onChange={e => onVolume(parseFloat(e.target.value))}
        aria-label="Ambient volume"
        className="ambient-slider w-24 h-1.5 rounded-full appearance-none cursor-pointer bg-white/10 accent-[var(--accent-1)]"
        style={{
          background: `linear-gradient(to right, var(--accent-1) ${volume * 100}%, rgba(255,255,255,0.1) ${volume * 100}%)`,
        }}
      />
    </div>
  );
}
