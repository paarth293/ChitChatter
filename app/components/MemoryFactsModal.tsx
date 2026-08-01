'use client';

import React, { useState, useEffect } from 'react';
import { X, Brain, Sparkles, RefreshCw, Database, ChevronRight, User } from 'lucide-react';
import { getMemoryFacts, getVoiceUsage } from '@/lib/supabase';

interface MemoryFactsModalProps {
  isOpen: boolean;
  onClose: () => void;
  userName?: string;
}

export const MemoryFactsModal: React.FC<MemoryFactsModalProps> = ({ isOpen, onClose, userName = '' }) => {
  const [facts, setFacts] = useState<string[]>([]);
  const [voiceCount, setVoiceCount] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(false);

  const activeUserId = userName && userName.trim()
    ? `user_${userName.trim().toLowerCase().replace(/[^a-z0-9]/g, '_')}`
    : 'default_user';

  useEffect(() => {
    if (isOpen) loadData();
  }, [isOpen, userName]);

  const loadData = async () => {
    setLoading(true);
    try {
      const yearMonth = new Date().toISOString().slice(0, 7);
      const [fetchedFacts, usage] = await Promise.all([
        getMemoryFacts(activeUserId),
        getVoiceUsage(yearMonth),
      ]);
      setFacts(fetchedFacts);
      setVoiceCount(usage);
    } catch (e) {
      console.error('Error loading memory data:', e);
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  const usagePercent = Math.min(100, (voiceCount / 9500) * 100);
  const usageColor = usagePercent > 80 ? 'from-rose-500 to-orange-500' : usagePercent > 50 ? 'from-amber-500 to-yellow-400' : 'from-[var(--accent-1)] to-[var(--accent-2)]';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-sm animate-fadeIn"
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="w-full max-w-md bg-slate-900 border border-slate-800/80 rounded-2xl shadow-2xl shadow-black/60 overflow-hidden flex flex-col max-h-[85vh] animate-fade-slide">

        {/* Modal Header */}
        <div className="flex-shrink-0 px-5 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-950/50">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl flex items-center justify-center border" style={{ backgroundColor: 'color-mix(in srgb, var(--accent-2) 10%, transparent)', borderColor: 'var(--accent-ring)' }}>
              <Brain className="w-4 h-4" style={{ color: 'var(--accent-2)' }} />
            </div>
            <div>
              <h3 className="font-semibold text-sm text-slate-100 flex items-center gap-1.5">
                Miku's Memory {userName && <span className="text-xs font-normal" style={{ color: 'var(--accent-2)' }}>({userName})</span>}
              </h3>
              <p className="text-[10px] text-slate-500 font-medium">Long-term facts & voice usage</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg text-slate-500 hover:text-slate-200 hover:bg-slate-800 flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5 min-h-0">

          {/* ElevenLabs Voice Quota */}
          <div className="bg-slate-950/60 border border-slate-800/70 p-4 rounded-xl space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
                <Database className="w-3.5 h-3.5" style={{ color: 'var(--accent-1)' }} />
                ElevenLabs Voice Quota
              </div>
              <span className={`text-xs font-bold ${usagePercent > 80 ? 'text-rose-400' : 'text-slate-300'}`}>
                {voiceCount.toLocaleString()} / 9,500
              </span>
            </div>

            <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
              <div
                className={`h-full bg-gradient-to-r ${usageColor} transition-all duration-700 ease-out rounded-full`}
                style={{ width: `${usagePercent}%` }}
              />
            </div>

            <p className="text-[11px] text-slate-500 leading-relaxed">
              {usagePercent > 80
                ? '⚠ Quota nearly full. Browser TTS fallback will activate soon.'
                : 'When quota runs out, voice automatically falls back to browser SpeechSynthesis.'}
            </p>
          </div>

          {/* Groq AI Badge */}
          <div className="bg-violet-950/30 border border-violet-800/40 p-3 rounded-xl flex items-center gap-3">
            <Sparkles className="w-4 h-4 text-violet-400 flex-shrink-0" />
            <div>
              <p className="text-xs font-semibold text-violet-300">Powered by Groq AI</p>
              <p className="text-[11px] text-violet-400/60">llama-3.3-70b-versatile · Ultra-fast inference</p>
            </div>
          </div>

          {/* Memory Facts */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h4 className="text-xs font-bold text-slate-300 uppercase tracking-widest flex items-center gap-1.5">
                <Sparkles className="w-3 h-3" style={{ color: 'var(--accent-1)' }} />
                Remembered Facts ({facts.length})
              </h4>
              <button
                onClick={loadData}
                disabled={loading}
                className="text-xs text-slate-500 hover:text-[var(--accent-1)] transition-colors flex items-center gap-1 disabled:opacity-50"
              >
                <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
                Refresh
              </button>
            </div>

            {loading ? (
              <div className="py-8 text-center text-slate-500 text-xs flex items-center justify-center gap-2">
                <RefreshCw className="w-4 h-4 animate-spin" style={{ color: 'var(--accent-1)' }} />
                Loading memories for {userName || 'user'}...
              </div>
            ) : facts.length === 0 ? (
              <div className="bg-slate-950/40 border border-slate-800/50 p-6 rounded-xl text-center">
                <p className="text-slate-500 text-xs leading-relaxed">
                  No memories stored for {userName || 'you'} yet! Chat with Miku and she'll start remembering things about you 💙
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {facts.map((fact, i) => (
                  <div
                    key={i}
                    className="group p-3 bg-slate-800/50 border border-slate-700/40 rounded-xl text-xs text-slate-200 flex items-start gap-2.5 leading-relaxed hover:border-[var(--accent-ring)] hover:bg-slate-800/70 transition-all"
                  >
                    <ChevronRight className="w-3.5 h-3.5 mt-0.5 flex-shrink-0 group-hover:translate-x-0.5 transition-transform" style={{ color: 'var(--accent-2)' }} />
                    <span>{fact}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Modal Footer */}
        <div className="flex-shrink-0 px-5 py-3 border-t border-slate-800/80 bg-slate-950/50 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 transition-colors border border-slate-700/50"
          >
            Close
          </button>
        </div>

      </div>
    </div>
  );
};
