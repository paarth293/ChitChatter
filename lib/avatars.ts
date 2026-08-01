// Shared registry of all selectable avatars (2D Live2D + 3D FBX).
// Keeping this in one place lets the picker and both canvases stay in sync.

export type AvatarType = '2d' | '3d';

export interface Avatar {
  id: string;
  name: string;
  type: AvatarType;
  url: string;
}

export const AVATARS: Avatar[] = [
  // --- Live2D (2D) ---
  { id: 'miku_pro', name: 'Miku (Pro)', type: '2d', url: '/live2d/runtime/miku_sample_t04.model3.json' },
  { id: 'miku_free', name: 'Miku (Free)', type: '2d', url: '/live2d/models/miku/miku_free/runtime/miku.model3.json' },
  { id: 'miara', name: 'Miara', type: '2d', url: '/live2d/models/miara/runtime/miara_pro_t03.model3.json' },
  { id: 'rice', name: 'Rice', type: '2d', url: '/live2d/models/rice/runtime/rice_pro_t03.model3.json' },
  { id: 'shizuku', name: 'Shizuku', type: '2d', url: '/live2d/models/shizuku/runtime/shizuku.model3.json' },

  // --- 3D (three.js / FBX) ---
  { id: 'wedding_girl', name: 'Wedding Girl (3D)', type: '3d', url: '/3d/WhiteWeddingDressGirl.fbx' },
  { id: 'techwear_girl', name: 'Techwear Girl (3D)', type: '3d', url: '/3d/WhiteTechwearGirl.fbx' },
  { id: 'boy2', name: 'Boy (3D)', type: '3d', url: '/3d/Boy2.fbx' },

  // --- 3D animated poses (rigged, self-contained) ---
  { id: 'pose_sitting', name: 'Sitting (3D)', type: '3d', url: '/3d/Sitting.fbx' },
  { id: 'pose_f_sitting', name: 'Female Sitting (3D)', type: '3d', url: '/3d/FemaleSittingPose.fbx' },
  { id: 'pose_f_laying', name: 'Female Laying (3D)', type: '3d', url: '/3d/FemaleLayingPose.fbx' },
];

export const DEFAULT_AVATAR_ID = AVATARS[0].id;
