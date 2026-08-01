'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Sparkles, Hand } from 'lucide-react';

interface Live2DCanvasProps {
  mouthOpenValue?: number; // 0.0 to 1.0 for ParamMouthOpenY
  modelUrl: string;
  modelName?: string;
}

export const Live2DCanvas: React.FC<Live2DCanvasProps> = ({ mouthOpenValue = 0, modelUrl, modelName = 'Avatar' }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [currentAction, setCurrentAction] = useState<string | null>(null);
  const [appReady, setAppReady] = useState<boolean>(false);
  const [motionGroups, setMotionGroups] = useState<string[]>([]);

  const modelRef = useRef<any>(null);
  const pixiAppRef = useRef<any>(null);
  const motionPriorityRef = useRef<any>(null);
  const Live2DModelRef = useRef<any>(null);

  // Target/current mouth values for smoothed, per-frame lip-sync
  const targetMouthRef = useRef<number>(0);
  const currentMouthRef = useRef<number>(0);
  const lastGestureTimeRef = useRef<number>(0);

  useEffect(() => {
    targetMouthRef.current = Math.min(1, Math.max(0, mouthOpenValue));

    // Trigger a gentle gesture when she starts speaking (if not triggered recently)
    if (mouthOpenValue > 0.25 && modelRef.current && motionPriorityRef.current) {
      const now = Date.now();
      if (now - lastGestureTimeRef.current > 8000) {
        lastGestureTimeRef.current = now;
        const group = motionGroups.find(g => /tap/i.test(g)) ?? motionGroups[0];
        if (group) triggerMotion(group);
      }
    }
  }, [mouthOpenValue, motionGroups]);

  const triggerMotion = (groupName: string, index?: number) => {
    if (!modelRef.current || !motionPriorityRef.current) return;
    try {
      setCurrentAction(groupName);
      modelRef.current.motion(groupName, index, motionPriorityRef.current.NORMAL);
      setTimeout(() => setCurrentAction(null), 3000);
    } catch (e) {
      console.warn(`Motion ${groupName} trigger error:`, e);
    }
  };

  // ---- Effect A: create the Pixi app + Cubism SDK once ----
  useEffect(() => {
    let isMounted = true;
    let resizeObserver: ResizeObserver | null = null;
    let pointerListener: ((e: PointerEvent) => void) | null = null;

    const initPixi = async () => {
      try {
        // Inject Cubism Core SDK once
        if (!(window as any).Live2DCubismCore) {
          await new Promise<void>((resolve, reject) => {
            const script = document.createElement('script');
            script.src = '/live2d/live2dcubismcore.min.js';
            script.onload = () => resolve();
            script.onerror = () => reject(new Error('Failed to load Cubism Core SDK.'));
            document.head.appendChild(script);
          });
        }

        // Dynamic imports (must stay client-side only)
        const PIXI = await import('pixi.js');
        (window as any).PIXI = PIXI;

        const { Live2DModel, MotionPriority } = await import('pixi-live2d-display/cubism4');
        Live2DModel.registerTicker(PIXI.Ticker as any);
        motionPriorityRef.current = MotionPriority;
        Live2DModelRef.current = Live2DModel;

        if (!canvasRef.current || !containerRef.current || !isMounted) return;

        const container = containerRef.current;
        const width = container.clientWidth || 800;
        const height = container.clientHeight || 700;

        const app = new PIXI.Application({
          view: canvasRef.current,
          width,
          height,
          backgroundAlpha: 0,
          resolution: window.devicePixelRatio || 1,
          autoDensity: true,
          antialias: true,
        });

        pixiAppRef.current = app;

        // Per-frame lip-sync easing (references modelRef, survives model swaps)
        app.ticker.add(() => {
          const m = modelRef.current;
          if (!m) return;
          try {
            const coreModel = m.internalModel?.coreModel;
            if (coreModel && typeof coreModel.setParameterValueById === 'function') {
              currentMouthRef.current += (targetMouthRef.current - currentMouthRef.current) * 0.5;
              coreModel.setParameterValueById('ParamMouthOpenY', currentMouthRef.current);
            }
          } catch (_) {}
        });

        // Mouse / Pointer Tracking: head and eyes follow cursor
        pointerListener = (e: PointerEvent) => {
          if (!modelRef.current || !containerRef.current) return;
          const rect = containerRef.current.getBoundingClientRect();
          modelRef.current.focus(e.clientX - rect.left, e.clientY - rect.top);
        };
        window.addEventListener('pointermove', pointerListener);

        // Responsive resize
        resizeObserver = new ResizeObserver(() => {
          if (!container || !pixiAppRef.current || !modelRef.current) return;
          const w = container.clientWidth;
          const h = container.clientHeight;
          pixiAppRef.current.renderer.resize(w, h);
          fitAndCenter(modelRef.current, w, h);
        });
        resizeObserver.observe(container);

        if (isMounted) setAppReady(true);
      } catch (err: any) {
        console.error('Live2D init error:', err);
        if (isMounted) {
          setLoadError(err?.message ?? 'Error initializing Live2D.');
          setIsLoading(false);
        }
      }
    };

    initPixi();

    return () => {
      isMounted = false;
      if (pointerListener) window.removeEventListener('pointermove', pointerListener);
      resizeObserver?.disconnect();
      if (pixiAppRef.current) {
        try {
          pixiAppRef.current.destroy(true, { children: true, texture: true, baseTexture: true });
        } catch (_) {}
        pixiAppRef.current = null;
      }
      modelRef.current = null;
    };
  }, []);

  // ---- Effect B: load / swap the selected model ----
  useEffect(() => {
    if (!appReady) return;
    let cancelled = false;

    const loadModel = async () => {
      const app = pixiAppRef.current;
      const Live2DModel = Live2DModelRef.current;
      if (!app || !Live2DModel) return;

      setIsLoading(true);
      setLoadError(null);

      try {
        const model = await Live2DModel.from(modelUrl, { autoInteract: true });
        if (cancelled) {
          try { model.destroy(); } catch (_) {}
          return;
        }

        // Remove and destroy the previous model
        if (modelRef.current) {
          try {
            app.stage.removeChild(modelRef.current);
            modelRef.current.destroy();
          } catch (_) {}
          modelRef.current = null;
        }

        modelRef.current = model;
        currentMouthRef.current = 0;

        const w = containerRef.current?.clientWidth || app.renderer.width;
        const h = containerRef.current?.clientHeight || app.renderer.height;
        fitAndCenter(model, w, h);
        app.stage.addChild(model);

        // Discover this model's motion groups for adaptive gesture buttons
        try {
          const defs = model.internalModel?.motionManager?.definitions ?? {};
          const groups = Object.keys(defs).filter(g => g.toLowerCase() !== 'idle');
          setMotionGroups(groups);
        } catch (_) {
          setMotionGroups([]);
        }

        // Idle loop + tap reaction
        try { model.motion('Idle', undefined, motionPriorityRef.current.IDLE); } catch (_) {}
        model.on('pointertap', () => {
          const group = (model.internalModel?.motionManager?.definitions
            ? Object.keys(model.internalModel.motionManager.definitions)
            : []
          ).find((g: string) => /tap/i.test(g));
          if (group) triggerMotion(group);
        });

        setIsLoading(false);
      } catch (err: any) {
        console.error('Model load error:', err);
        if (!cancelled) {
          setLoadError(err?.message ?? 'Error loading model.');
          setIsLoading(false);
        }
      }
    };

    loadModel();

    return () => {
      cancelled = true;
    };
  }, [appReady, modelUrl]);

  const fitAndCenter = (model: any, w: number, h: number) => {
    const scale = Math.min(w / model.width, h / model.height) * 0.9;
    model.scale.set(scale);
    model.anchor.set(0.5, 0.5);
    model.x = w / 2;
    model.y = h / 2 + h * 0.05;
  };

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full min-h-[240px] sm:min-h-[360px] md:min-h-[500px] flex items-center justify-center overflow-hidden group"
    >
      {/* Loading overlay */}
      {isLoading && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/60 backdrop-blur-sm z-10" style={{ color: 'var(--accent-1)' }}>
          <div className="w-14 h-14 rounded-full animate-spin mb-4" style={{ border: '4px solid var(--accent-soft)', borderTopColor: 'var(--accent-1)' }} />
          <p className="text-sm font-medium tracking-widest uppercase" style={{ color: 'var(--accent-1)', opacity: 0.85 }}>Loading {modelName}...</p>
        </div>
      )}

      {/* Error overlay */}
      {loadError && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-950/90 p-6 z-10 text-rose-400 text-center">
          <div className="max-w-sm bg-rose-950/30 border border-rose-800/40 p-5 rounded-2xl space-y-2">
            <p className="font-semibold text-sm">⚠ Avatar Failed to Load</p>
            <p className="text-xs text-rose-300/70 leading-relaxed">{loadError}</p>
            <p className="text-xs text-slate-500 mt-2">Make sure Cubism Core and model files are in /public/live2d/</p>
          </div>
        </div>
      )}

      {/* Action Indicator Toast */}
      {currentAction && (
        <div className="absolute top-6 z-20 px-3.5 py-1.5 rounded-full bg-slate-900/80 border border-cyan-400/40 text-cyan-300 text-xs font-semibold backdrop-blur-md shadow-lg animate-fadeIn flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-cyan-400 animate-spin" />
          <span>{modelName} is reacting ✨</span>
        </div>
      )}

      {/* Adaptive Motion Quick-Buttons (per-model) */}
      {motionGroups.length > 0 && (
        <div className="absolute bottom-6 left-6 z-20 flex items-center gap-2 flex-wrap max-w-[70%] opacity-80 group-hover:opacity-100 transition-opacity">
          {motionGroups.slice(0, 4).map(group => (
            <button
              key={group}
              onClick={() => triggerMotion(group)}
              className="px-3 py-1.5 rounded-xl bg-slate-900/70 hover:bg-cyan-500/20 border border-white/10 hover:border-cyan-400/50 text-slate-300 hover:text-cyan-200 text-xs font-medium backdrop-blur-md transition-all flex items-center gap-1.5 shadow-md active:scale-95"
              title={`Play ${group} motion`}
            >
              <Hand className="w-3.5 h-3.5 text-cyan-400" />
              <span>{group}</span>
            </button>
          ))}
        </div>
      )}

      <canvas
        ref={canvasRef}
        className="w-full h-full block cursor-pointer"
        style={{ cursor: 'pointer' }}
      />

      {/* Soft ground shadow */}
      <div
        className="absolute bottom-[8%] left-1/2 -translate-x-1/2 w-[240px] h-[36px] rounded-[50%] blur-2xl pointer-events-none"
        style={{ background: 'radial-gradient(ellipse at center, rgba(0,0,0,0.55), transparent 70%)' }}
        aria-hidden="true"
      />
    </div>
  );
};
