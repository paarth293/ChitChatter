'use client';

import React, { useEffect, useRef } from 'react';

interface ParticleFieldProps {
  /** When true, particles gain energy (faster drift + upward pull + more emission). */
  speaking?: boolean;
  /** Current mood; tints the particles. Falls back to --accent-1 when null. */
  mood?: string | null;
  /** Increment this to trigger a burst ring from bottom-center (e.g. on send). */
  burstSignal?: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;   // 0..1 remaining
  decay: number;
  size: number;
  ring: boolean;  // part of a burst ring (fades) vs ambient (recycles)
}

// Mood → base RGB. Neutral/unknown falls through to the accent CSS var.
const MOOD_RGB: Record<string, [number, number, number]> = {
  happy: [52, 211, 153],
  calm: [34, 211, 238],
  neutral: [148, 163, 184],
  sad: [129, 140, 248],
  distressed: [244, 114, 182],
};

function readAccentRgb(): [number, number, number] {
  if (typeof window === 'undefined') return [34, 211, 238];
  const raw = getComputedStyle(document.documentElement)
    .getPropertyValue('--accent-1')
    .trim();
  // --accent-1 is a hex like #22d3ee
  const m = /^#?([0-9a-f]{6})$/i.exec(raw);
  if (m) {
    const int = parseInt(m[1], 16);
    return [(int >> 16) & 255, (int >> 8) & 255, int & 255];
  }
  return [34, 211, 238];
}

const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

export function ParticleField({ speaking, mood, burstSignal }: ParticleFieldProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<Particle[]>([]);
  const rafRef = useRef<number | null>(null);
  const dimsRef = useRef({ w: 0, h: 0, dpr: 1 });

  // Live prop mirrors so the rAF loop reads latest values without re-subscribing.
  const speakingRef = useRef(!!speaking);
  const colorRef = useRef<[number, number, number]>([34, 211, 238]);
  const lastBurstRef = useRef(burstSignal ?? 0);

  useEffect(() => { speakingRef.current = !!speaking; }, [speaking]);

  useEffect(() => {
    colorRef.current =
      (mood && MOOD_RGB[mood]) ? MOOD_RGB[mood] : readAccentRgb();
  }, [mood]);

  // Burst on signal change.
  useEffect(() => {
    if (burstSignal == null || burstSignal === lastBurstRef.current) return;
    lastBurstRef.current = burstSignal;
    const { w, h } = dimsRef.current;
    if (!w || !h) return;
    const cx = w / 2;
    const cy = h * 0.82; // near the avatar's feet / bottom-center
    const count = prefersReducedMotion() ? 0 : 26;
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count;
      const speed = 1.6 + Math.random() * 1.8;
      particlesRef.current.push({
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 0.6,
        life: 1,
        decay: 0.012 + Math.random() * 0.01,
        size: 1.5 + Math.random() * 2.5,
        ring: true,
      });
    }
  }, [burstSignal]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const parent = canvas.parentElement;
    const isMobile = window.innerWidth < 768;
    const AMBIENT_CAP = isMobile ? 30 : 60;

    const resize = () => {
      const rect = parent?.getBoundingClientRect();
      const w = rect?.width ?? window.innerWidth;
      const h = rect?.height ?? window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      dimsRef.current = { w, h, dpr };
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const ro = new ResizeObserver(resize);
    if (parent) ro.observe(parent);

    const spawnAmbient = () => {
      const { w, h } = dimsRef.current;
      particlesRef.current.push({
        x: Math.random() * w,
        y: h + 10,
        vx: (Math.random() - 0.5) * 0.3,
        vy: -(0.2 + Math.random() * 0.5),
        life: 1,
        decay: 0,
        size: 1 + Math.random() * 2.2,
        ring: false,
      });
    };

    // Seed a starting ambient field.
    const reduced = prefersReducedMotion();
    const seed = reduced ? AMBIENT_CAP : Math.floor(AMBIENT_CAP * 0.6);
    for (let i = 0; i < seed; i++) {
      const { w, h } = dimsRef.current;
      particlesRef.current.push({
        x: Math.random() * w,
        y: Math.random() * h,
        vx: (Math.random() - 0.5) * 0.3,
        vy: -(0.2 + Math.random() * 0.5),
        life: 1,
        decay: 0,
        size: 1 + Math.random() * 2.2,
        ring: false,
      });
    }

    // Static render for reduced-motion — draw once, no loop.
    const drawStatic = () => {
      const { w, h } = dimsRef.current;
      ctx.clearRect(0, 0, w, h);
      const [r, g, b] = colorRef.current;
      for (const p of particlesRef.current) {
        ctx.beginPath();
        ctx.fillStyle = `rgba(${r},${g},${b},0.35)`;
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    if (reduced) {
      drawStatic();
      return () => ro.disconnect();
    }

    let ambientCount = particlesRef.current.length;

    const step = () => {
      const { w, h } = dimsRef.current;
      ctx.clearRect(0, 0, w, h);

      const energetic = speakingRef.current;
      const [r, g, b] = colorRef.current;

      // Maintain ambient population.
      ambientCount = particlesRef.current.filter(p => !p.ring).length;
      const emitChance = energetic ? 0.5 : 0.25;
      if (ambientCount < AMBIENT_CAP && Math.random() < emitChance) {
        spawnAmbient();
      }

      const speedMul = energetic ? 1.8 : 1;
      const lift = energetic ? 0.25 : 0.05;

      const next: Particle[] = [];
      for (const p of particlesRef.current) {
        p.x += p.vx * speedMul;
        p.y += (p.vy - lift) * speedMul;

        if (p.ring) {
          p.vx *= 0.97;
          p.vy *= 0.97;
          p.life -= p.decay;
        }

        // Recycle ambient particles that drift off-screen.
        if (!p.ring) {
          if (p.y < -10 || p.x < -10 || p.x > w + 10) {
            continue; // drop; population maintained via spawnAmbient
          }
        } else if (p.life <= 0) {
          continue;
        }

        const alpha = p.ring ? Math.max(0, p.life) * 0.8 : 0.4;
        ctx.beginPath();
        const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size * 3);
        grad.addColorStop(0, `rgba(${r},${g},${b},${alpha})`);
        grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
        ctx.fillStyle = grad;
        ctx.arc(p.x, p.y, p.size * 3, 0, Math.PI * 2);
        ctx.fill();

        next.push(p);
      }
      particlesRef.current = next;

      rafRef.current = requestAnimationFrame(step);
    };

    const start = () => {
      if (rafRef.current == null) rafRef.current = requestAnimationFrame(step);
    };
    const stop = () => {
      if (rafRef.current != null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };

    const onVisibility = () => {
      if (document.hidden) stop();
      else start();
    };
    document.addEventListener('visibilitychange', onVisibility);
    start();

    return () => {
      stop();
      ro.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 h-full w-full pointer-events-none"
      aria-hidden="true"
    />
  );
}
