'use client';

import React, { useState, useEffect } from 'react';
import { AvatarStage } from './components/AvatarStage';
import { ChatInterface } from './components/ChatInterface';
import { MemoryFactsModal } from './components/MemoryFactsModal';
import { WelcomeScreen, useWelcomeState } from './components/WelcomeScreen';
import { MoodCheckin, shouldShowMoodCheckin, getStoredMood } from './components/MoodCheckin';
import { BreathingCard } from './components/BreathingCard';
import { AuroraBackground } from './components/AuroraBackground';
import { ParticleField } from './components/ParticleField';
import { ControlDock } from './components/ControlDock';
import { Sparkles, Wind } from 'lucide-react';

// Mood → avatar glow color
const MOOD_GLOW: Record<string, string> = {
  happy:      'from-emerald-500/25 to-teal-400/15',
  calm:       'from-cyan-500/20 to-sky-400/10',
  neutral:    'from-cyan-500/12 to-teal-400/8',
  sad:        'from-violet-500/20 to-indigo-400/12',
  distressed: 'from-rose-500/15 to-violet-500/10',
};

export default function Home() {
  const [mouthOpenValue,  setMouthOpenValue]  = useState(0);
  const [isMemoryOpen,    setIsMemoryOpen]    = useState(false);
  const [isBreathingOpen, setIsBreathingOpen] = useState(false);
  const [isSpeaking,      setIsSpeaking]      = useState(false);
  const [userName,        setUserName]        = useState('');
  const [currentMood,     setCurrentMood]     = useState<string | null>(null);
  const [showMoodCheckin, setShowMoodCheckin] = useState(false);
  const [mounted,         setMounted]         = useState(false);
  const [burstSignal,     setBurstSignal]     = useState(0);

  const { shouldShow: showWelcome, markWelcomed } = useWelcomeState();

  useEffect(() => {
    setMounted(true);
    const savedName = localStorage.getItem('chitchatter_username') || '';
    setUserName(savedName);
    const storedMood = getStoredMood();
    if (storedMood) {
      setCurrentMood(storedMood);
    }
  }, []);

  // Show mood check-in shortly after welcome completes
  const handleWelcomeComplete = () => {
    markWelcomed();
    setTimeout(() => {
      if (shouldShowMoodCheckin()) setShowMoodCheckin(true);
    }, 800);
  };

  const handleMoodSelected = (tone: string) => {
    setCurrentMood(tone);
    setShowMoodCheckin(false);
  };

  const glowClass = currentMood ? (MOOD_GLOW[currentMood] ?? MOOD_GLOW.neutral) : MOOD_GLOW.neutral;

  // Show breathing card when mood is low/distressed
  const showBreathingHint = currentMood === 'sad' || currentMood === 'distressed';

  if (!mounted) return null;

  return (
    <main className="relative w-full h-[100dvh] overflow-hidden bg-slate-950 text-slate-100 flex flex-col md:flex-row select-none">

      {/* Ambient ethereal backdrop */}
      <AuroraBackground />

      {/* Personalization dock (theme + ambient sound) */}
      <ControlDock currentMood={currentMood} />

      {/* Top Header */}
      <header className="absolute left-1/2 -translate-x-1/2 z-20 flex items-center space-x-3 bg-slate-900/60 backdrop-blur-xl border border-white/10 px-4 sm:px-5 py-2 sm:py-2.5 rounded-full shadow-xl shadow-black/30 top-[max(0.75rem,env(safe-area-inset-top))]">
        <div className="w-2.5 h-2.5 rounded-full animate-pulse" style={{ backgroundColor: 'var(--accent-1)', boxShadow: '0 0 6px var(--accent-glow)' }} />
        <span className="text-[11px] sm:text-xs font-bold tracking-[0.2em] uppercase flex items-center gap-2 bg-gradient-to-r from-[var(--accent-1)] via-[var(--accent-2)] to-[var(--accent-1)] bg-clip-text text-transparent animate-shimmer">
          ChitChatter <Sparkles className="w-3.5 h-3.5" style={{ color: 'var(--accent-1)' }} />
        </span>
        <div className="w-2.5 h-2.5 rounded-full animate-pulse" style={{ backgroundColor: 'var(--accent-2)', boxShadow: '0 0 6px var(--accent-glow)' }} />
      </header>

      {/* Breathing shortcut — appears when mood is sad/distressed */}
      {showBreathingHint && !isBreathingOpen && (
        <button
          onClick={() => setIsBreathingOpen(true)}
          className="absolute bottom-[60%] md:bottom-auto md:top-20 left-4 z-20 flex items-center gap-2 bg-violet-500/10 hover:bg-violet-500/20 border border-violet-400/25 backdrop-blur-md text-violet-300 hover:text-violet-200 text-xs font-semibold px-3 py-2 rounded-full shadow-lg transition-all animate-slide-in-up animate-gentle-pulse"
        >
          <Wind className="w-3.5 h-3.5" />
          Breathe with me
        </button>
      )}

      {/* Live2D Avatar */}
      <div className="relative flex-1 min-h-0 w-full flex items-center justify-center overflow-hidden">
        {/* Reactive particle field (behind avatar) */}
        <ParticleField speaking={isSpeaking} mood={currentMood} burstSignal={burstSignal} />

        {/* Mood-aware glow */}
        <div
          className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[70vw] h-[70vw] max-w-[460px] max-h-[460px] rounded-full bg-gradient-to-tr ${glowClass} blur-[80px] sm:blur-[100px] pointer-events-none transition-all duration-1000 ${
            isSpeaking ? 'animate-glowPulse scale-110' : 'animate-breathe'
          }`}
        />

        {/* Avatar pedestal glow ring (grounding) */}
        <div
          className={`absolute bottom-[12%] left-1/2 -translate-x-1/2 w-[55vw] h-[14vw] max-w-[280px] max-h-[70px] rounded-[50%] blur-[26px] pointer-events-none transition-all duration-700 ${
            isSpeaking ? 'animate-glowPulse' : ''
          }`}
          style={{
            background: 'radial-gradient(ellipse at center, var(--accent-glow), transparent 70%)',
            opacity: isSpeaking ? 0.85 : 0.5,
          }}
        />

        <AvatarStage mouthOpenValue={mouthOpenValue} />
      </div>

      {/* Right Panel: Chat */}
      <div className="relative z-10 w-full md:w-[460px] lg:w-[500px] h-[56dvh] md:h-full p-2.5 sm:p-3 md:p-5 pb-[max(0.625rem,env(safe-area-inset-bottom))] flex flex-col justify-end pointer-events-auto">
        <ChatInterface
          onMouthOpenChange={setMouthOpenValue}
          onOpenMemoryModal={() => setIsMemoryOpen(true)}
          onSpeakingChange={setIsSpeaking}
          onOpenBreathing={() => setIsBreathingOpen(true)}
          onUserMessageSent={() => setBurstSignal(v => v + 1)}
          userName={userName}
          onUserNameChange={setUserName}
          currentMood={currentMood}
          onRequestMoodCheckin={() => setShowMoodCheckin(true)}
        />
      </div>

      {/* Overlays */}
      {showWelcome && <WelcomeScreen onComplete={handleWelcomeComplete} />}

      {showMoodCheckin && !showWelcome && (
        <MoodCheckin
          userName={userName || undefined}
          onMoodSelected={handleMoodSelected}
          onDismiss={() => setShowMoodCheckin(false)}
        />
      )}

      {isBreathingOpen && (
        <BreathingCard onClose={() => setIsBreathingOpen(false)} />
      )}

      <MemoryFactsModal
        isOpen={isMemoryOpen}
        onClose={() => setIsMemoryOpen(false)}
        userName={userName}
      />
    </main>
  );
}
