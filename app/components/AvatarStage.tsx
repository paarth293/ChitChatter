'use client';

import React, { useState } from 'react';
import dynamic from 'next/dynamic';
import { Sparkles, ChevronDown, Box, User } from 'lucide-react';
import { AVATARS, DEFAULT_AVATAR_ID } from '../../lib/avatars';

const Live2DCanvas = dynamic(
  () => import('./Live2DCanvas').then(m => m.Live2DCanvas),
  { ssr: false, loading: () => <StagePlaceholder /> }
);
const Live3DCanvas = dynamic(
  () => import('./Live3DCanvas').then(m => m.Live3DCanvas),
  { ssr: false, loading: () => <StagePlaceholder /> }
);

function StagePlaceholder() {
  return (
    <div className="absolute inset-0 flex items-center justify-center">
      <div className="flex flex-col items-center gap-3 text-slate-500">
        <div className="w-14 h-14 border-4 border-cyan-500/30 border-t-cyan-500 rounded-full animate-spin" />
        <p className="text-sm tracking-wide">Initializing avatar...</p>
      </div>
    </div>
  );
}

interface AvatarStageProps {
  mouthOpenValue?: number;
}

export const AvatarStage: React.FC<AvatarStageProps> = ({ mouthOpenValue = 0 }) => {
  const [selectedId, setSelectedId] = useState<string>(DEFAULT_AVATAR_ID);
  const [pickerOpen, setPickerOpen] = useState<boolean>(false);

  const selected = AVATARS.find(a => a.id === selectedId) ?? AVATARS[0];
  const models2d = AVATARS.filter(a => a.type === '2d');
  const models3d = AVATARS.filter(a => a.type === '3d');

  return (
    <div className="relative w-full h-full">
      {/* Unified avatar picker (top-left) */}
      <div className="absolute top-6 left-6 z-40">
        <button
          onClick={() => setPickerOpen(o => !o)}
          className="px-3.5 py-1.5 rounded-xl bg-slate-900/70 hover:bg-cyan-500/20 border border-white/10 hover:border-cyan-400/50 text-slate-200 hover:text-cyan-200 text-xs font-semibold backdrop-blur-md transition-all flex items-center gap-2 shadow-md active:scale-95"
          title="Switch avatar"
        >
          <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
          <span>{selected.name}</span>
          <ChevronDown className={`w-3.5 h-3.5 transition-transform ${pickerOpen ? 'rotate-180' : ''}`} />
        </button>

        {pickerOpen && (
          <div className="mt-2 w-52 rounded-xl bg-slate-900/90 border border-white/10 backdrop-blur-md shadow-xl overflow-hidden animate-fadeIn">
            <div className="px-3 pt-2 pb-1 text-[10px] uppercase tracking-widest text-slate-500 flex items-center gap-1.5">
              <User className="w-3 h-3" /> Live2D
            </div>
            {models2d.map(a => (
              <PickerItem key={a.id} active={a.id === selectedId} label={a.name}
                onClick={() => { setSelectedId(a.id); setPickerOpen(false); }} />
            ))}
            <div className="px-3 pt-2 pb-1 mt-1 border-t border-white/5 text-[10px] uppercase tracking-widest text-slate-500 flex items-center gap-1.5">
              <Box className="w-3 h-3" /> 3D
            </div>
            {models3d.map(a => (
              <PickerItem key={a.id} active={a.id === selectedId} label={a.name}
                onClick={() => { setSelectedId(a.id); setPickerOpen(false); }} />
            ))}
          </div>
        )}
      </div>

      {/* Render the appropriate canvas. key forces a clean remount on type change. */}
      {selected.type === '2d' ? (
        <Live2DCanvas key="live2d" mouthOpenValue={mouthOpenValue} modelUrl={selected.url} modelName={selected.name} />
      ) : (
        <Live3DCanvas key="live3d" modelUrl={selected.url} modelName={selected.name} />
      )}
    </div>
  );
};

const PickerItem: React.FC<{ active: boolean; label: string; onClick: () => void }> = ({ active, label, onClick }) => (
  <button
    onClick={onClick}
    className={`w-full text-left px-3.5 py-2 text-xs font-medium transition-colors ${
      active ? 'bg-cyan-500/20 text-cyan-200' : 'text-slate-300 hover:bg-white/5 hover:text-cyan-200'
    }`}
  >
    {label}
  </button>
);
