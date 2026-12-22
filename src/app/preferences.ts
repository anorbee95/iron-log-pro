import { z } from 'zod';

// Phase 01 stores appearance locally. Phase 02 moves preferences into IndexedDB + pro.preferences sync;
// the localStorage copy stays as the pre-paint source for index.html.
export const STORAGE_KEY = 'ilp.prefs.v1';

export const THEMES = ['dark', 'light', 'system'] as const;
export const ACCENTS = ['lime', 'cyan', 'blue', 'orange'] as const;
export const MOTION = ['system', 'reduce', 'full'] as const;
export const LOGO_CONCEPTS = ['monogram', 'pulse', 'plate'] as const;

export type ThemePreference = (typeof THEMES)[number];
export type Accent = (typeof ACCENTS)[number];
export type MotionPreference = (typeof MOTION)[number];
export type LogoConcept = (typeof LOGO_CONCEPTS)[number];

export const preferencesSchema = z.object({
  version: z.literal(1),
  theme: z.enum(THEMES),
  accent: z.enum(ACCENTS),
  motion: z.enum(MOTION),
  logoConcept: z.enum(LOGO_CONCEPTS).nullable(),
  /** Settings show advanced categories (rules, developer log, logo comparison). */
  advanced: z.boolean(),
  /** The short first-steps guide was completed or skipped; skipping writes no data. */
  onboardingDone: z.boolean(),
});
export type Preferences = z.infer<typeof preferencesSchema>;

export const DEFAULT_PREFERENCES: Preferences = { version: 1, theme: 'system', accent: 'lime', motion: 'system', logoConcept: null, advanced: false, onboardingDone: false };

/** Reads preferences; any missing or invalid field falls back to its default, never throws. */
export function loadPreferences(storage: Pick<Storage, 'getItem'> | undefined): Preferences {
  if (!storage) return DEFAULT_PREFERENCES;
  let raw: unknown;
  try {
    raw = JSON.parse(storage.getItem(STORAGE_KEY) ?? 'null');
  } catch {
    return DEFAULT_PREFERENCES;
  }
  if (!raw || typeof raw !== 'object') return DEFAULT_PREFERENCES;
  const merged = { ...DEFAULT_PREFERENCES };
  const shape = preferencesSchema.shape;
  for (const key of ['theme', 'accent', 'motion', 'logoConcept', 'advanced', 'onboardingDone'] as const) {
    const r = shape[key].safeParse((raw as Record<string, unknown>)[key]);
    if (r.success) (merged as Record<string, unknown>)[key] = r.data;
  }
  return merged;
}

export function savePreferences(storage: Pick<Storage, 'setItem'> | undefined, prefs: Preferences): boolean {
  if (!storage) return false;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(preferencesSchema.parse(prefs)));
    return true;
  } catch {
    return false;
  }
}

export function resolveTheme(theme: ThemePreference, systemPrefersLight: boolean): 'dark' | 'light' {
  if (theme === 'system') return systemPrefersLight ? 'light' : 'dark';
  return theme;
}

export function applyPreferences(root: HTMLElement, prefs: Preferences, systemPrefersLight: boolean): void {
  const resolved = resolveTheme(prefs.theme, systemPrefersLight);
  root.dataset.theme = resolved;
  root.dataset.accent = prefs.accent;
  root.dataset.motion = prefs.motion;
  const meta = root.ownerDocument.querySelector('meta[name="theme-color"]');
  meta?.setAttribute('content', resolved === 'light' ? '#eef1eb' : '#101310');
}
