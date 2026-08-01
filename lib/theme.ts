// Accent theme management for ChitChatter.
// Actual color values live in globals.css keyed by `html[data-theme='...']`.
// This module only manages the active theme id (localStorage) and the swatch
// metadata used by the ThemeSwitcher UI.

export type ThemeId = 'aurora' | 'nebula' | 'blossom' | 'mint';

export interface ThemeMeta {
  id: ThemeId;
  label: string;
  /** [from, to] used to paint the switcher swatch */
  swatch: [string, string];
}

export const THEMES: ThemeMeta[] = [
  { id: 'aurora',  label: 'Aurora',  swatch: ['#22d3ee', '#2dd4bf'] },
  { id: 'nebula',  label: 'Nebula',  swatch: ['#a78bfa', '#e879f9'] },
  { id: 'blossom', label: 'Blossom', swatch: ['#fb7185', '#fbbf24'] },
  { id: 'mint',    label: 'Mint',    swatch: ['#34d399', '#a3e635'] },
];

export const DEFAULT_THEME: ThemeId = 'aurora';
const STORAGE_KEY = 'chitchatter_theme';

function isThemeId(v: string | null): v is ThemeId {
  return !!v && THEMES.some(t => t.id === v);
}

export function getInitialTheme(): ThemeId {
  if (typeof window === 'undefined') return DEFAULT_THEME;
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return isThemeId(stored) ? stored : DEFAULT_THEME;
  } catch {
    return DEFAULT_THEME;
  }
}

export function applyTheme(id: ThemeId): void {
  if (typeof document === 'undefined') return;
  document.documentElement.dataset.theme = id;
  try {
    localStorage.setItem(STORAGE_KEY, id);
  } catch {
    /* ignore quota / privacy-mode errors */
  }
}
