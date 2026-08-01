'use client';

import React, { useMemo } from 'react';

/**
 * Full-screen ambient backdrop for ChitChatter.
 *
 * Layers (all pointer-events-none, purely decorative):
 *  1. Base radial vignette (depth)
 *  2. Three drifting aurora bands driven by --aurora-a/b/c (themeable)
 *  3. Two morphing accent orbs (organic border-radius + drift)
 *  4. A sparse twinkling starfield
 *  5. A very subtle grain overlay
 *
 * Everything is CSS-variable driven so the ThemeSwitcher recolors it instantly
 * with no React re-render. Motion is disabled under prefers-reduced-motion via
 * the utility classes defined in globals.css.
 */
export function AuroraBackground() {
  // Deterministic star positions so SSR and client markup match (no hydration
  // mismatch) — generated once per mount.
  const stars = useMemo(
    () =>
      Array.from({ length: 34 }, (_, i) => {
        // Simple hash-ish spread so they don't cluster.
        const left = (i * 37) % 100;
        const top = (i * 61) % 100;
        const size = 1 + ((i * 13) % 3);
        const delay = ((i * 29) % 40) / 10;
        const duration = 3 + ((i * 17) % 40) / 10;
        return { left, top, size, delay, duration };
      }),
    []
  );

  return (
    <div className="fixed inset-0 -z-10 overflow-hidden pointer-events-none">
      {/* 1. Base gradient + vignette */}
      <div className="absolute inset-0 bg-slate-950" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_35%,rgba(255,255,255,0.05),transparent_60%)]" />

      {/* 2. Aurora bands */}
      <div
        className="absolute -top-1/4 -left-1/4 h-[80vh] w-[80vw] blur-[120px] animate-aurora"
        style={{
          background:
            'radial-gradient(closest-side, var(--aurora-a), transparent 70%)',
        }}
      />
      <div
        className="absolute top-1/3 -right-1/4 h-[70vh] w-[75vw] blur-[130px] animate-aurora-slow"
        style={{
          background:
            'radial-gradient(closest-side, var(--aurora-b), transparent 70%)',
        }}
      />
      <div
        className="absolute -bottom-1/4 left-1/4 h-[65vh] w-[70vw] blur-[140px] animate-aurora"
        style={{
          animationDelay: '-8s',
          background:
            'radial-gradient(closest-side, var(--aurora-c), transparent 70%)',
        }}
      />

      {/* 3. Morphing accent orbs */}
      <div
        className="absolute top-[12%] left-[8%] h-64 w-64 blur-[90px] opacity-60 animate-orb-morph animate-drift"
        style={{
          background:
            'linear-gradient(135deg, var(--accent-1), var(--accent-2))',
        }}
      />
      <div
        className="absolute bottom-[14%] right-[10%] h-72 w-72 blur-[100px] opacity-50 animate-orb-morph animate-drift-slow"
        style={{
          animationDelay: '-6s',
          background:
            'linear-gradient(135deg, var(--accent-3), var(--accent-1))',
        }}
      />

      {/* 4. Starfield */}
      {stars.map((s, i) => (
        <span
          key={i}
          className="absolute rounded-full bg-white animate-twinkle"
          style={{
            left: `${s.left}%`,
            top: `${s.top}%`,
            width: `${s.size}px`,
            height: `${s.size}px`,
            animationDelay: `${s.delay}s`,
            animationDuration: `${s.duration}s`,
          }}
        />
      ))}

      {/* 5. Grain overlay */}
      <div
        className="absolute inset-0 opacity-[0.035] mix-blend-overlay"
        style={{
          backgroundImage:
            "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")",
        }}
      />
    </div>
  );
}
