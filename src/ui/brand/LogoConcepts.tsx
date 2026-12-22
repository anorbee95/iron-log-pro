import type { SVGProps } from 'react';
import type { LogoConcept } from '@/app/preferences';

// Three original logo concepts for owner selection (ILP-01-02). Final app icon is produced only
// after a concept is chosen; until then the PWA uses a neutral provisional mark.
// Marks use fixed brand colours so they read the same in every theme.
const G = '#101310';
const L = '#C4F36B';
const W = '#F1F4ED';
type MarkProps = SVGProps<SVGSVGElement> & { title?: string };

/** 1 — Angular IL monogram: a chamfered I and L cut from one block, like a stamped plate code. */
export function MonogramMark({ title = 'Iron Log Pro – IL monogram', ...props }: MarkProps) {
  return (
    <svg viewBox="0 0 48 48" role="img" aria-label={title} {...props}>
      <rect width="48" height="48" rx="10" fill={G} />
      <path d="M11 9h9v24l-4 4h-5z" fill={W} />
      <path d="M24 9h9v21h7v9H24z" fill={L} />
      <path d="M24 30l9-9v9z" fill={G} opacity=".35" />
    </svg>
  );
}

/** 2 — Pulse barbell: two plates joined by a bar that spikes like a heart-rate trace. */
export function PulseMark({ title = 'Iron Log Pro – pulzus súlyzó', ...props }: MarkProps) {
  return (
    <svg viewBox="0 0 48 48" role="img" aria-label={title} {...props}>
      <rect width="48" height="48" rx="10" fill={G} />
      <rect x="5" y="14" width="5" height="20" rx="1.5" fill={W} />
      <rect x="38" y="14" width="5" height="20" rx="1.5" fill={W} />
      <path d="M10 24h7l3-8 5 16 3-8h10" fill="none" stroke={L} strokeWidth="3.2" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

/** 3 — Plate and log line: a weight plate whose hub continues into a ruled log line. */
export function PlateMark({ title = 'Iron Log Pro – tárcsa és naplóvonal', ...props }: MarkProps) {
  return (
    <svg viewBox="0 0 48 48" role="img" aria-label={title} {...props}>
      <rect width="48" height="48" rx="10" fill={G} />
      <circle cx="19" cy="24" r="12.5" fill="none" stroke={W} strokeWidth="5" />
      <circle cx="19" cy="24" r="3.2" fill={L} />
      <path d="M22 24h20" stroke={L} strokeWidth="3.2" strokeLinecap="round" />
      <path d="M33 20v8M39 21v6" stroke={L} strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

export const LOGO_CONCEPT_INFO: Record<LogoConcept, { name: string; description: string; Mark: (p: MarkProps) => React.JSX.Element }> = {
  monogram: { name: 'Szögletes IL monogram', description: 'Egy tömbből kivágott I és L, mint egy beütött tárcsakód.', Mark: MonogramMark },
  pulse: { name: 'Pulzus súlyzó', description: 'Két tárcsa, a rúd pulzusgörbeként lendül fel.', Mark: PulseMark },
  plate: { name: 'Tárcsa és naplóvonal', description: 'Súlytárcsa, amelynek tengelye naplóvonalként folytatódik.', Mark: PlateMark },
};

/** Neutral provisional mark used for the PWA icon until a concept is approved. */
export function ProvisionalMark(props: MarkProps) {
  return (
    <svg viewBox="0 0 48 48" role="img" aria-label="Iron Log Pro" {...props}>
      <rect width="48" height="48" rx="10" fill={G} />
      <rect x="9" y="21" width="30" height="6" rx="1.5" fill={L} />
    </svg>
  );
}
