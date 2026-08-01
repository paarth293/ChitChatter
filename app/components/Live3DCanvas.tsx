'use client';

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RotateCcw } from 'lucide-react';

interface Live3DCanvasProps {
  modelUrl: string;
  modelName?: string;
}

export const Live3DCanvas: React.FC<Live3DCanvasProps> = ({ modelUrl, modelName = 'Avatar' }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const modelRef = useRef<THREE.Group | null>(null);
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const clockRef = useRef<THREE.Clock | null>(null);
  const frameRef = useRef<number>(0);

  const [hasAnimation, setHasAnimation] = useState<boolean>(false);

  // ---- Effect A: set up scene / renderer / controls once ----
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = container.clientWidth || 800;
    const height = container.clientHeight || 700;

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 5000);
    camera.position.set(0, 1.4, 3.2);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    // Lighting
    scene.add(new THREE.HemisphereLight(0xffffff, 0x334155, 1.1));
    const key = new THREE.DirectionalLight(0xffffff, 1.6);
    key.position.set(2, 4, 3);
    scene.add(key);
    const fill = new THREE.DirectionalLight(0x88ccff, 0.6);
    fill.position.set(-3, 2, -2);
    scene.add(fill);

    // Orbit controls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.enablePan = false;
    controls.minDistance = 1.2;
    controls.maxDistance = 8;
    controls.target.set(0, 1.2, 0);
    controls.autoRotate = true;
    controls.autoRotateSpeed = 0.8;
    controlsRef.current = controls;

    // Stop auto-rotate while the user is interacting
    const onStart = () => { controls.autoRotate = false; };
    controls.addEventListener('start', onStart);

    // Render loop
    const clock = new THREE.Clock();
    clockRef.current = clock;
    const animate = () => {
      frameRef.current = requestAnimationFrame(animate);
      const delta = clock.getDelta();
      if (mixerRef.current) mixerRef.current.update(delta);
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    // Resize
    const resizeObserver = new ResizeObserver(() => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (!w || !h) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    return () => {
      cancelAnimationFrame(frameRef.current);
      resizeObserver.disconnect();
      controls.removeEventListener('start', onStart);
      controls.dispose();
      disposeModel();
      renderer.dispose();
      if (renderer.domElement.parentNode) {
        renderer.domElement.parentNode.removeChild(renderer.domElement);
      }
      rendererRef.current = null;
      sceneRef.current = null;
      cameraRef.current = null;
      controlsRef.current = null;
    };
  }, []);

  const disposeModel = () => {
    if (mixerRef.current) {
      mixerRef.current.stopAllAction();
      mixerRef.current = null;
    }
    const model = modelRef.current;
    if (!model || !sceneRef.current) return;
    sceneRef.current.remove(model);
    model.traverse((obj: any) => {
      if (obj.isMesh) {
        obj.geometry?.dispose?.();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m: any) => {
          m?.map?.dispose?.();
          m?.normalMap?.dispose?.();
          m?.roughnessMap?.dispose?.();
          m?.metalnessMap?.dispose?.();
          m?.dispose?.();
        });
      }
    });
    modelRef.current = null;
  };

  // ---- Effect B: load / swap the FBX model ----
  useEffect(() => {
    let cancelled = false;
    const scene = sceneRef.current;
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    if (!scene || !camera || !controls) return;

    setIsLoading(true);
    setLoadError(null);

    const loader = new FBXLoader();
    loader.load(
      modelUrl,
      (object) => {
        if (cancelled) return;
        disposeModel();

        // Normalize: scale so the largest dimension fits a consistent size.
        // (Using max dimension, not height, so laying/sitting poses fit too.)
        const box = new THREE.Box3().setFromObject(object);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);

        const targetSize = 2.4;
        const maxDim = Math.max(size.x, size.y, size.z) || 1;
        const scale = targetSize / maxDim;
        object.scale.setScalar(scale);

        // Re-center on x/z; rest the model on the ground (min.y -> 0)
        object.position.x = -center.x * scale;
        object.position.z = -center.z * scale;
        object.position.y = -box.min.y * scale;

        // Ensure materials render with reasonable defaults
        object.traverse((obj: any) => {
          if (obj.isMesh) {
            obj.frustumCulled = false;
            const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
            mats.forEach((m: any) => { if (m) m.side = THREE.FrontSide; });
          }
        });

        scene.add(object);
        modelRef.current = object;

        // Play skeletal animation if the FBX carries any (sitting/laying/etc.)
        const clips = object.animations || [];
        if (clips.length > 0) {
          const mixer = new THREE.AnimationMixer(object);
          // Pick the longest clip (skips tiny T-pose/reference stacks)
          const clip = clips.reduce((a, b) => (b.duration > a.duration ? b : a));
          mixer.clipAction(clip).play();
          mixerRef.current = mixer;
          setHasAnimation(true);
        } else {
          setHasAnimation(false);
        }

        // Frame the model to its scaled height
        const scaledH = size.y * scale;
        const focusY = Math.max(scaledH * 0.5, targetSize * 0.35);
        controls.target.set(0, focusY, 0);
        camera.position.set(0, focusY + targetSize * 0.15, targetSize * 1.6);
        controls.autoRotate = true;
        controls.update();

        setIsLoading(false);
      },
      undefined,
      (err) => {
        if (cancelled) return;
        console.error('FBX load error:', err);
        setLoadError('Failed to load 3D model. FBX may be missing textures or be too large.');
        setIsLoading(false);
      }
    );

    return () => { cancelled = true; };
  }, [modelUrl]);

  const resetView = () => {
    const controls = controlsRef.current;
    const camera = cameraRef.current;
    if (!controls || !camera) return;
    camera.position.set(0, 1.3, 3.5);
    controls.target.set(0, 1.2, 0);
    controls.autoRotate = true;
    controls.update();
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
            <p className="font-semibold text-sm">⚠ 3D Avatar Failed to Load</p>
            <p className="text-xs text-rose-300/70 leading-relaxed">{loadError}</p>
          </div>
        </div>
      )}

      {/* Reset view button */}
      <div className="absolute bottom-6 left-6 z-20 opacity-80 group-hover:opacity-100 transition-opacity">
        <button
          onClick={resetView}
          className="px-3 py-1.5 rounded-xl bg-slate-900/70 hover:bg-cyan-500/20 border border-white/10 hover:border-cyan-400/50 text-slate-300 hover:text-cyan-200 text-xs font-medium backdrop-blur-md transition-all flex items-center gap-1.5 shadow-md active:scale-95"
          title="Reset camera"
        >
          <RotateCcw className="w-3.5 h-3.5 text-cyan-400" />
          <span>Reset view</span>
        </button>
      </div>

      {/* Hint */}
      <div className="absolute bottom-6 right-6 z-20 text-[10px] text-slate-500 pointer-events-none select-none">
        drag to rotate · scroll to zoom
      </div>

      {/* Animation indicator */}
      {hasAnimation && !isLoading && (
        <div className="absolute top-6 right-6 z-20 px-2.5 py-1 rounded-full bg-slate-900/70 border border-cyan-400/30 text-cyan-300 text-[10px] font-medium backdrop-blur-md">
          ● animating
        </div>
      )}
    </div>
  );
};
