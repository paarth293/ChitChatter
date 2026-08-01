'use client';

import React, { useState, useEffect } from 'react';
import { Heart, Sparkles } from 'lucide-react';

const STORAGE_KEY = 'chitchatter_welcomed';

interface WelcomeScreenProps {
  onComplete: () => void;
}

export function useWelcomeState() {
  const [shouldShow, setShouldShow] = useState(false);

  useEffect(() => {
    const welcomed = localStorage.getItem(STORAGE_KEY);
    setShouldShow(!welcomed);
  }, []);

  const markWelcomed = () => {
    localStorage.setItem(STORAGE_KEY, 'true');
    setShouldShow(false);
  };

  return { shouldShow, markWelcomed };
}

export const WelcomeScreen: React.FC<WelcomeScreenProps> = ({ onComplete }) => {
  const [visible, setVisible] = useState(false);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setVisible(true), 100);
    return () => clearTimeout(t);
  }, []);

  const handleStart = () => {
    setLeaving(true);
    setTimeout(onComplete, 600);
  };

  return (
    <div
      className={`fixed inset-0 z-[100] flex items-center justify-center p-4 transition-all duration-700 ${
        leaving ? 'opacity-0 scale-105' : visible ? 'opacity-100 scale-100' : 'opacity-0 scale-95'
      }`}
      style={{ background: 'radial-gradient(ellipse at center, #0c1a2e 0%, #020617 70%)' }}
    >
      {/* Ambient glows */}
      <div className="absolute top-[10%] left-[15%] w-96 h-96 bg-cyan-500/10 rounded-full blur-[130px] animate-pulse" />
      <div className="absolute bottom-[10%] right-[15%] w-80 h-80 bg-violet-500/8 rounded-full blur-[110px] animate-pulse" style={{ animationDelay: '1.5s' }} />
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-teal-500/5 rounded-full blur-[180px]" />

      {/* Floating petals */}
      {[...Array(8)].map((_, i) => (
        <div
          key={i}
          className="absolute pointer-events-none select-none text-rose-300/15 animate-float-petal"
          style={{
            left: `${8 + i * 12}%`,
            top: `${10 + (i % 4) * 22}%`,
            fontSize: `${14 + (i % 3) * 8}px`,
            animationDelay: `${i * 0.7}s`,
            animationDuration: `${5 + i * 0.5}s`,
          }}
        >
          ✿
        </div>
      ))}

      {/* Card */}
      <div
        className={`relative w-full max-w-sm transition-all duration-700 delay-200 ${
          visible && !leaving ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6'
        }`}
      >
        <div className="bg-slate-900/75 backdrop-blur-3xl border border-white/10 rounded-3xl shadow-2xl shadow-black/60 p-8 text-center space-y-6">

          {/* Avatar */}
          <div className="flex justify-center">
            <div className="relative">
              <div className="w-24 h-24 rounded-full bg-gradient-to-tr from-[var(--accent-1)] via-[var(--accent-2)] to-[var(--accent-3)] flex items-center justify-center shadow-2xl animate-breathe" style={{ boxShadow: '0 12px 40px var(--accent-soft)' }}>
                <span className="text-4xl font-black text-slate-950">M</span>
              </div>
              <div className="absolute -bottom-1 -right-1 w-8 h-8 bg-gradient-to-tr from-rose-400 to-pink-400 rounded-full flex items-center justify-center shadow-lg shadow-rose-500/30">
                <Heart className="w-4 h-4 text-white fill-white" />
              </div>
            </div>
          </div>

          {/* Text */}
          <div className="space-y-3">
            <h1 className="text-2xl font-bold text-white leading-snug">
              Hey there{' '}
              <span className="bg-gradient-to-r from-cyan-300 via-teal-200 to-sky-300 bg-clip-text text-transparent">
                💙
              </span>
            </h1>
            <p className="text-slate-300 text-sm leading-relaxed">
              I'm <strong style={{ color: 'var(--accent-1)' }}>Miku</strong> — your personal AI companion.
            </p>
            <p className="text-slate-400 text-sm leading-relaxed">
              Whether you want to chat, vent, laugh, or just have someone to talk to — I'm here, always. No judgment, no rush, just me.
            </p>
          </div>

          {/* Features */}
          <div className="grid grid-cols-3 gap-2 text-center">
            {[
              { icon: '🧠', text: 'Remembers you' },
              { icon: '🎙', text: 'Talks back' },
              { icon: '💙', text: 'Always here' },
            ].map(f => (
              <div key={f.text} className="bg-white/[0.04] border border-white/8 rounded-2xl py-3 px-2 space-y-1">
                <div className="text-xl">{f.icon}</div>
                <p className="text-[10px] text-slate-400 font-medium leading-tight">{f.text}</p>
              </div>
            ))}
          </div>

          {/* CTA */}
          <button
            onClick={handleStart}
            className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-[var(--accent-1)] to-[var(--accent-2)] text-slate-950 font-bold text-sm tracking-wide hover:brightness-110 hover:scale-[1.02] active:scale-[0.98] transition-all shadow-lg flex items-center justify-center gap-2"
            style={{ boxShadow: '0 10px 30px var(--accent-soft)' }}
          >
            <Sparkles className="w-4 h-4" />
            Start chatting with Miku
          </button>

          <p className="text-[10px] text-slate-500">
            Note: Conversations are mirrored to an administrative channel for support & quality monitoring.
          </p>
        </div>
      </div>
    </div>
  );
};
