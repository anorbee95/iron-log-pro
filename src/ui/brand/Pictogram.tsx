import type { Pattern } from '@/domain/exercise/taxonomy';

// Original movement pictograms (owner decision D-16): one abstract glyph per movement pattern.
// Strokes use currentColor; the accent marks the direction of force.
const BODY = 'M32 14a4 4 0 1 0 0.01 0';
type Glyph = { figure: string; force: string };

const G: Record<string, Glyph> = {
  press_h: { figure: 'M14 40h36M22 40v-6M42 40v-6', force: 'M32 34V16M26 22l6-6 6 6' },
  press_v: { figure: `${BODY}M32 22v18M26 50l6-10 6 10`, force: 'M24 26V8M40 26V8M20 12l4-4 4 4M36 12l4-4 4 4' },
  pull_v: { figure: `M12 8h40${BODY.replace('14a', '24a')}M32 32v14`, force: 'M22 10v16M42 10v16M18 22l4 4 4-4M38 22l4 4 4-4' },
  pull_h: { figure: `${BODY}M32 22l-6 18M26 40l-4 12M26 40l6 12`, force: 'M50 30H34M40 24l-6 6 6 6' },
  squat: { figure: `${BODY}M32 22v12l-8 8v10M32 34l8 8v10`, force: 'M48 46V22M42 28l6-6 6 6' },
  hinge: { figure: 'M18 20a4 4 0 1 0 0.01 0M22 24l18 8M40 32v20', force: 'M24 44l4-12M20 36l4-4 4 4' },
  lunge: { figure: `${BODY}M32 22v14l-10 6v10M32 36l12 4 2 12`, force: 'M50 46V26M44 32l6-6 6 6' },
  bridge: { figure: 'M10 46h12l10-10 12 10h8M14 42a4 4 0 1 0 0.01 0', force: 'M32 32V14M26 20l6-6 6 6' },
  curl: { figure: 'M24 14v20h16', force: 'M40 34c0-10-6-16-12-18M24 14l4 2-2 4' },
  extend: { figure: 'M24 50V30h16', force: 'M40 30c0-10 4-16 12-18M48 8l4 4-4 4' },
  raise: { figure: `${BODY}M32 22v22M32 26l-14 8M32 26l14 8`, force: 'M14 30l-4-10M50 30l4-10M8 24l2-4 4 2M50 22l4-2 2 4' },
  core: { figure: 'M12 46h40M18 42l14-10 12 10', force: 'M32 30V14M26 20l6-6 6 6' },
  calf: { figure: `${BODY}M32 22v22l-2 6h-6M32 44l2 6h6`, force: 'M48 50V32M42 38l6-6 6 6' },
  carry: { figure: `${BODY}M32 22v18M26 50l6-10 6 10M22 26v14M42 26v14`, force: 'M14 54h36M44 48l6 6-6 6' },
};

const MAP: Record<Pattern, keyof typeof G> = {
  horizontal_push: 'press_h', dip: 'press_h', fly: 'press_h', vertical_push: 'press_v', vertical_pull: 'pull_v',
  horizontal_pull: 'pull_h', rear_fly: 'pull_h', shrug: 'press_v', squat: 'squat', hinge: 'hinge', lunge: 'lunge',
  hip_extension: 'bridge', knee_flexion: 'curl', elbow_flexion: 'curl', wrist: 'curl', knee_extension: 'extend',
  elbow_extension: 'extend', shoulder_raise: 'raise', hip_abduction: 'raise', hip_adduction: 'raise',
  core_flexion: 'core', core_stability: 'core', calf_raise: 'calf', carry: 'carry',
};

export function Pictogram({ pattern, className, label }: { pattern: Pattern; className?: string; label?: string }) {
  const g = G[MAP[pattern]] ?? G.core;
  return (
    <svg viewBox="0 0 64 64" className={className} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true} fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d={g?.figure} stroke="currentColor" strokeWidth="3.5" />
      <path d={g?.force} stroke="var(--accent-ink)" strokeWidth="3.5" />
    </svg>
  );
}
