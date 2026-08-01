'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Send, Mic, MicOff, Volume2, Sparkles, Brain, Loader2, Heart, User, Edit3, Check, X, BookOpen, Wind, Smile } from 'lucide-react';
import { AudioManager } from '@/lib/audio';

interface MessageItem {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

interface ChatInterfaceProps {
  onMouthOpenChange: (val: number) => void;
  onOpenMemoryModal: () => void;
  onSpeakingChange?: (speaking: boolean) => void;
  onOpenBreathing?: () => void;
  onRequestMoodCheckin?: () => void;
  onUserMessageSent?: () => void;
  userName?: string;
  onUserNameChange?: (name: string) => void;
  currentMood?: string | null;
}

const nowTime = () =>
  new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

const MOOD_EMOJI: Record<string, string> = {
  happy: '😊', calm: '😌', neutral: '😐', sad: '😔', distressed: '😢',
};

export const ChatInterface: React.FC<ChatInterfaceProps> = ({
  onMouthOpenChange,
  onOpenMemoryModal,
  onSpeakingChange,
  onOpenBreathing,
  onRequestMoodCheckin,
  onUserMessageSent,
  userName: externalUserName,
  onUserNameChange,
  currentMood,
}) => {
  const [userName, setUserName]         = useState('');
  const [isEditingName, setIsEditingName] = useState(false);
  const [nameInput, setNameInput]       = useState('');
  const [journalMode, setJournalMode]   = useState(false);
  const [messages, setMessages]         = useState<MessageItem[]>([]);
  const [input, setInput]               = useState('');
  const [isSending, setIsSending]       = useState(false);
  const [isListening, setIsListening]   = useState(false);
  const [speechSource, setSpeechSource] = useState<'elevenlabs' | 'browser' | null>(null);

  const audioManagerRef  = useRef<AudioManager | null>(null);
  const messagesEndRef   = useRef<HTMLDivElement | null>(null);
  const recognitionRef   = useRef<any>(null);
  const inputRef         = useRef<HTMLInputElement | null>(null);
  const sendHandlerRef   = useRef<(text?: string) => void>(() => {});

  // Seed welcome message once name/mood are known
  useEffect(() => {
    const savedName = localStorage.getItem('chitchatter_username') || externalUserName || '';
    setUserName(savedName);
    setNameInput(savedName);

    const greeting = savedName
      ? `Hi ${savedName}! I'm Miku 💙 I'm here to chat, listen, or just hang out. How are you feeling today?`
      : "Hi! I'm Miku 💙 I'm always here — to chat, listen, or just be around. How's your day going?";

    setMessages([{ id: 'welcome-1', role: 'assistant', content: greeting, timestamp: nowTime() }]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSaveName = (newName: string) => {
    const trimmed = newName.trim();
    setUserName(trimmed);
    localStorage.setItem('chitchatter_username', trimmed);
    onUserNameChange?.(trimmed);
    setIsEditingName(false);
  };

  useEffect(() => {
    const manager = new AudioManager(onMouthOpenChange);
    audioManagerRef.current = manager;
    return () => manager.stopCurrentPlayback();
  }, [onMouthOpenChange]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isSending]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) return;
    const rec = new SR();
    rec.continuous = false;
    rec.interimResults = false;
    rec.lang = 'en-US';
    rec.onresult = (e: any) => {
      const t: string = e.results[0][0].transcript;
      if (t) { setInput(t); setTimeout(() => sendHandlerRef.current(t), 150); }
      setIsListening(false);
    };
    rec.onerror = () => setIsListening(false);
    rec.onend   = () => setIsListening(false);
    recognitionRef.current = rec;
  }, []);

  const toggleMic = () => {
    if (!recognitionRef.current) { alert('Speech recognition not supported. Use Chrome or Edge.'); return; }
    if (isListening) { recognitionRef.current.stop(); setIsListening(false); }
    else { try { recognitionRef.current.start(); setIsListening(true); } catch { setIsListening(false); } }
  };

  const speakResponse = useCallback(async (text: string) => {
    if (!audioManagerRef.current) return;
    onSpeakingChange?.(true);
    try {
      const res = await fetch('/api/speak', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
      });
      const { audioUrl, fallback } = await res.json();
      if (audioUrl && !fallback) {
        setSpeechSource('elevenlabs');
        await audioManagerRef.current.playAudioUrl(audioUrl);
      } else {
        setSpeechSource('browser');
        await audioManagerRef.current.playBrowserTTS(text);
      }
    } catch {
      setSpeechSource('browser');
      await audioManagerRef.current?.playBrowserTTS(text);
    } finally {
      setSpeechSource(null);
      onSpeakingChange?.(false);
    }
  }, [onSpeakingChange]);

  const handleSendMessage = useCallback(async (textOverride?: string) => {
    const messageText = (textOverride ?? input).trim();
    if (!messageText || isSending) return;

    setInput('');
    setIsSending(true);
    setMessages(prev => [...prev, { id: `user-${Date.now()}`, role: 'user', content: messageText, timestamp: nowTime() }]);
    onUserMessageSent?.();

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: messageText,
          userName: userName || undefined,
          mood: currentMood || undefined,
          journalMode,
        }),
      });
      const data = await res.json();
      const reply: string = data.reply ?? "I'm right here with you!";
      setMessages(prev => [...prev, { id: `ai-${Date.now()}`, role: 'assistant', content: reply, timestamp: nowTime() }]);
      speakResponse(reply);
    } catch {
      setMessages(prev => [...prev, { id: `err-${Date.now()}`, role: 'assistant', content: 'Oops, something went wrong. Try again?', timestamp: nowTime() }]);
    } finally {
      setIsSending(false);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [input, isSending, speakResponse, userName, currentMood, journalMode, onUserMessageSent]);

  useEffect(() => { sendHandlerRef.current = handleSendMessage; }, [handleSendMessage]);

  const showQuickReplies = messages.length === 1 && !isSending;
  const quickReplies = [
    "Hey Miku! How's it going? 👋",
    "I'm having a rough day…",
    "Tell me something uplifting ✨",
    "Just want to talk",
  ];

  return (
    <div className="flex flex-col h-full max-h-[600px] md:max-h-full w-full backdrop-blur-2xl bg-slate-900/70 border border-white/10 rounded-3xl shadow-2xl shadow-black/50 overflow-hidden text-slate-100 ring-1 ring-inset ring-white/5">

      {/* ── Header ────────────────────────────────────────────── */}
      <div className="flex-shrink-0 px-4 py-3 border-b border-white/8 bg-gradient-to-r from-slate-950/60 via-slate-900/30 to-slate-950/60 flex flex-wrap items-center gap-2 justify-between">

        {/* Avatar info */}
        <div className="flex items-center gap-2.5">
          <div className="relative">
            {/* Speaking conic ring (active while TTS plays) */}
            {speechSource && (
              <span
                className="absolute -inset-1 rounded-full animate-spin-slow"
                style={{
                  background: 'conic-gradient(from 0deg, transparent, var(--accent-1), transparent 60%)',
                  WebkitMask: 'radial-gradient(farthest-side, transparent calc(100% - 3px), #000 calc(100% - 3px))',
                  mask: 'radial-gradient(farthest-side, transparent calc(100% - 3px), #000 calc(100% - 3px))',
                }}
              />
            )}
            <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-[var(--accent-1)] to-[var(--accent-2)] flex items-center justify-center font-bold text-slate-950 text-sm shadow-lg animate-breathe" style={{ boxShadow: '0 4px 14px var(--accent-soft)' }}>
              M
            </div>
            <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-emerald-400 border-2 border-slate-950 rounded-full animate-pulse" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-slate-50 flex items-center gap-1">
              Miku <Sparkles className="w-3 h-3" style={{ color: 'var(--accent-1)' }} />
            </h2>
            <p className="text-[10px] flex items-center gap-1" style={{ color: 'var(--accent-1)', opacity: 0.65 }}>
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 inline-block" />
              {journalMode ? 'Journal mode 📓' : 'Online · Adaptive Companion'}
            </p>
          </div>
        </div>

        {/* Controls row */}
        <div className="flex items-center gap-1.5 flex-wrap">

          {/* Mood indicator / click to re-check */}
          {currentMood && (
            <button
              onClick={onRequestMoodCheckin}
              className="text-[10px] px-2 py-1 rounded-full bg-white/5 border border-white/8 hover:bg-white/10 text-slate-400 hover:text-slate-200 transition-all flex items-center gap-1"
              title="Change today's mood"
            >
              <span>{MOOD_EMOJI[currentMood] ?? '😐'}</span>
              <span className="capitalize">{currentMood}</span>
            </button>
          )}

          {/* Speech source badge */}
          {speechSource && (
            <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full flex items-center gap-1 border ${
              speechSource === 'elevenlabs'
                ? 'text-[var(--accent-1)] border-[var(--accent-ring)] bg-[color-mix(in_srgb,var(--accent-1)_12%,transparent)]'
                : 'bg-violet-500/10 text-violet-300 border-violet-500/30'
            }`}>
              <Volume2 className="w-3 h-3 animate-pulse" />
              {speechSource === 'elevenlabs' ? 'HD Voice' : 'Browser TTS'}
            </span>
          )}

          {/* Breathing */}
          {onOpenBreathing && (
            <button
              onClick={onOpenBreathing}
              className="p-1.5 rounded-xl bg-white/5 border border-white/8 hover:bg-violet-500/10 hover:border-violet-400/30 text-slate-400 hover:text-violet-300 transition-all"
              title="Breathe with Miku"
            >
              <Wind className="w-3.5 h-3.5" />
            </button>
          )}

          {/* Journal mode */}
          <button
            onClick={() => setJournalMode(v => !v)}
            className={`p-1.5 rounded-xl border transition-all text-[10px] sm:px-2.5 flex items-center gap-1 font-semibold ${
              journalMode
                ? 'bg-amber-500/15 border-amber-400/30 text-amber-300'
                : 'bg-white/5 border-white/8 hover:bg-white/10 text-slate-400 hover:text-slate-200'
            }`}
            title="Toggle journal / reflection mode"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Journal</span>
          </button>

          {/* Memory */}
          <button
            onClick={onOpenMemoryModal}
            className="p-1.5 rounded-xl bg-white/5 border border-white/8 hover:bg-white/10 text-slate-400 hover:text-slate-200 transition-all flex items-center gap-1 text-[10px] sm:px-2.5 font-semibold"
            title="View memory facts"
          >
            <Brain className="w-3.5 h-3.5" style={{ color: 'var(--accent-2)' }} />
            <span className="hidden sm:inline">Memory</span>
          </button>

          {/* Name edit */}
          {isEditingName ? (
            <div className="flex items-center gap-1 bg-slate-800/90 border rounded-xl px-2 py-1" style={{ borderColor: 'var(--accent-ring)' }}>
              <User className="w-3 h-3" style={{ color: 'var(--accent-1)' }} />
              <input
                type="text" value={nameInput}
                onChange={e => setNameInput(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') handleSaveName(nameInput); if (e.key === 'Escape') setIsEditingName(false); }}
                placeholder="Your name..."
                autoFocus
                className="w-20 bg-transparent text-xs text-white placeholder-slate-500 focus:outline-none"
              />
              <button onClick={() => handleSaveName(nameInput)} className="text-emerald-400 hover:text-emerald-300">
                <Check className="w-3 h-3" />
              </button>
              <button onClick={() => setIsEditingName(false)} className="text-slate-400 hover:text-white">
                <X className="w-3 h-3" />
              </button>
            </div>
          ) : (
            <button
              onClick={() => { setNameInput(userName); setIsEditingName(true); }}
              className="p-1.5 rounded-xl bg-white/5 border border-white/8 hover:bg-[color-mix(in_srgb,var(--accent-1)_12%,transparent)] hover:border-[var(--accent-ring)] text-slate-400 hover:text-[var(--accent-1)] transition-all flex items-center gap-1 text-[10px] px-2.5 font-semibold group"
              title="Set your name"
            >
              <User className="w-3.5 h-3.5" style={{ color: 'var(--accent-1)' }} />
              <span>{userName || 'Name'}</span>
              <Edit3 className="w-3 h-3 text-slate-600 group-hover:text-[var(--accent-1)] transition-colors" />
            </button>
          )}
        </div>
      </div>

      {/* Journal mode banner */}
      {journalMode && (
        <div className="flex-shrink-0 px-4 py-2 bg-amber-500/8 border-b border-amber-400/15 flex items-center gap-2">
          <BookOpen className="w-3.5 h-3.5 text-amber-400 flex-shrink-0" />
          <p className="text-[11px] text-amber-300/80 leading-relaxed">
            Journal mode on — Miku will listen deeply and guide you through your thoughts.
          </p>
        </div>
      )}

      {/* ── Messages ──────────────────────────────────────────── */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3 min-h-0">
        {messages.map(msg => (
          <div key={msg.id} className={`flex flex-col animate-msgIn ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
            <div className={`max-w-[88%] px-4 py-2.5 rounded-2xl text-sm leading-relaxed transition-transform hover:-translate-y-0.5 ${
              msg.role === 'user'
                ? 'bg-gradient-to-br from-[var(--accent-1)] to-[var(--accent-2)] text-slate-950 font-medium rounded-br-md shadow-md'
                : 'bg-white/[0.05] text-slate-100 rounded-bl-md border border-white/8 backdrop-blur-sm'
            }`} style={msg.role === 'user' ? { boxShadow: '0 4px 14px var(--accent-soft)' } : undefined}>
              {msg.content}
            </div>
            <span className="text-[10px] text-slate-600 mt-1 px-1">{msg.timestamp}</span>
          </div>
        ))}

        {isSending && (
          <div className="flex items-start animate-msgIn">
            <div className="bg-white/[0.05] border border-white/8 px-4 py-3 rounded-2xl rounded-bl-md flex items-center gap-1.5">
              <span className="typing-dot w-1.5 h-1.5 rounded-full" style={{ backgroundColor: 'var(--accent-1)', animationDelay: '0ms' }} />
              <span className="typing-dot w-1.5 h-1.5 rounded-full" style={{ backgroundColor: 'var(--accent-1)', animationDelay: '150ms' }} />
              <span className="typing-dot w-1.5 h-1.5 rounded-full" style={{ backgroundColor: 'var(--accent-1)', animationDelay: '300ms' }} />
            </div>
          </div>
        )}

        {showQuickReplies && (
          <div className="flex flex-wrap gap-2 pt-1 animate-fadeIn">
            {quickReplies.map(q => (
              <button
                key={q}
                onClick={() => handleSendMessage(q)}
                className="text-xs px-3 py-1.5 rounded-full bg-white/5 hover:bg-[color-mix(in_srgb,var(--accent-1)_12%,transparent)] border border-white/8 hover:border-[var(--accent-ring)] text-slate-300 hover:text-[var(--accent-1)] transition-all"
              >
                {q}
              </button>
            ))}
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* ── Input Bar ─────────────────────────────────────────── */}
      <div className="flex-shrink-0 p-3 bg-slate-950/50 border-t border-white/8">
        <form
          onSubmit={e => { e.preventDefault(); handleSendMessage(); }}
          className="flex items-center gap-2"
        >
          <button
            type="button" onClick={toggleMic}
            className={`flex-shrink-0 w-10 h-10 rounded-xl flex items-center justify-center border transition-all ${
              isListening
                ? 'bg-rose-500/20 border-rose-500/40 text-rose-400 animate-pulse shadow-lg shadow-rose-500/15'
                : 'bg-white/5 border-white/8 hover:bg-white/10 text-slate-400 hover:text-slate-200'
            }`}
          >
            {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          </button>

          <input
            ref={inputRef}
            type="text" value={input}
            onChange={e => setInput(e.target.value)}
            placeholder={
              isListening ? '🎙 Listening...' :
              journalMode ? 'Tell me about your day...' :
              'Message Miku...'
            }
            disabled={isSending}
            className="flex-1 min-w-0 bg-white/5 border border-white/8 focus:border-[var(--accent-ring)] focus:bg-white/[0.07] rounded-xl px-4 py-2.5 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-[var(--accent-ring)] transition-all disabled:opacity-50"
          />

          <button
            type="submit"
            disabled={!input.trim() || isSending}
            className="flex-shrink-0 w-10 h-10 rounded-xl bg-gradient-to-br from-[var(--accent-1)] to-[var(--accent-2)] text-slate-950 font-bold flex items-center justify-center hover:brightness-110 hover:scale-105 active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:scale-100 transition-all shadow-md"
            style={{ boxShadow: '0 4px 14px var(--accent-soft)' }}
          >
            {isSending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          </button>
        </form>

        <p className="text-center text-[10px] text-slate-700 mt-2 flex items-center justify-center gap-1">
          Made with <Heart className="w-2.5 h-2.5 text-rose-400/50 fill-rose-400/50" /> · ChitChatter
        </p>
      </div>
    </div>
  );
};
