import { Minus, Plus } from 'lucide-react';
import { useId, useState } from 'react';
import { RIR_VALUES } from '@/data/schema/model';
import type { Rir } from '@/domain/program/types';
import { cn } from '@/lib/cn';
import { formatNumber, parseDecimal } from '@/lib/format';

interface StepperProps {
  label: string;
  value: number | null;
  onChange: (v: number | null) => void;
  onStep: (dir: -1 | 1) => void;
  integer?: boolean;
  suffix?: string;
}

/** −/+ buttons around a direct 16 px input (decimal comma accepted). Empty is allowed and stays empty. */
export function Stepper({ label, value, onChange, onStep, integer = false, suffix }: StepperProps) {
  const id = useId();
  const [text, setText] = useState(value === null ? '' : formatNumber(value, 3));
  const [seen, setSeen] = useState(value);
  if (seen !== value) {
    setSeen(value);
    if (parseDecimal(text) !== value) setText(value === null ? '' : formatNumber(value, 3));
  }
  const parsed = parseDecimal(text);
  const invalid = text.trim() !== '' && (parsed === null || parsed < 0 || (integer && !Number.isInteger(parsed)));
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <label htmlFor={id} className="text-xs font-semibold text-muted">{label}</label>
      <div className="flex items-stretch gap-1">
        <button type="button" aria-label={`${label} csökkentése`} onClick={() => onStep(-1)} className="inline-flex size-11 shrink-0 items-center justify-center rounded-[var(--radius-control)] border border-line text-text active:bg-raised"><Minus aria-hidden className="size-4" /></button>
        <span className="relative min-w-0 flex-1">
          <input
            id={id}
            inputMode={integer ? 'numeric' : 'decimal'}
            enterKeyHint="done"
            value={text}
            aria-invalid={invalid}
            onFocus={(e) => e.currentTarget.select()}
            onChange={(e) => {
              setText(e.target.value);
              const p = parseDecimal(e.target.value);
              if (e.target.value.trim() === '') onChange(null);
              else if (p !== null && p >= 0 && (!integer || Number.isInteger(p))) onChange(p);
            }}
            className={cn('h-11 w-full rounded-[var(--radius-control)] border border-line-strong bg-bg px-2 text-center text-base font-semibold tabular-nums text-text focus-visible:border-accent-ink aria-[invalid=true]:border-danger', suffix && 'pr-7')}
          />
          {suffix ? <span aria-hidden className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-xs text-muted">{suffix}</span> : null}
        </span>
        <button type="button" aria-label={`${label} növelése`} onClick={() => onStep(1)} className="inline-flex size-11 shrink-0 items-center justify-center rounded-[var(--radius-control)] border border-line text-text active:bg-raised"><Plus aria-hidden className="size-4" /></button>
      </div>
    </div>
  );
}

/** Quick RIR picker; tapping the selected value clears it (RIR may stay empty). */
export function RirPicker({ value, onChange, failed, onFailed }: { value: Rir | null; onChange: (v: Rir | null) => void; failed: boolean; onFailed: (v: boolean) => void }) {
  return (
    <div role="group" aria-label="Tényleges RIR" className="flex flex-wrap items-center gap-1">
      <span className="mr-1 text-xs font-semibold text-muted">RIR</span>
      {RIR_VALUES.filter((r) => r !== '5').map((r) => {
        const v = r as Rir;
        const on = value === v;
        return (
          <button key={r} type="button" aria-pressed={on} onClick={() => onChange(on ? null : v)}
            className={cn('h-11 min-w-11 rounded-[var(--radius-control)] border px-2 text-[15px] font-semibold tabular-nums', on ? 'border-accent-ink bg-accent text-on-accent' : 'border-line text-text')}>
            {r}
          </button>
        );
      })}
      <button type="button" aria-pressed={failed} onClick={() => onFailed(!failed)}
        className={cn('h-11 rounded-[var(--radius-control)] border px-3 text-sm font-semibold', failed ? 'border-danger bg-danger/15 text-danger' : 'border-line text-muted')}>
        Bukás
      </button>
    </div>
  );
}

/** Optional 1–5 rating; tapping the selected value clears it. */
export function Rating({ label, value, onChange, low, high }: { label: string; value: number | null; onChange: (v: number | null) => void; low?: string; high?: string }) {
  return (
    <div role="group" aria-label={label} className="flex flex-col gap-1">
      <span className="text-sm font-semibold">{label}</span>
      <div className="grid grid-cols-5 gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" aria-pressed={value === n} aria-label={`${label}: ${n}`} onClick={() => onChange(value === n ? null : n)}
            className={cn('h-11 rounded-[var(--radius-control)] border text-[15px] font-semibold', value === n ? 'border-accent-ink bg-accent text-on-accent' : 'border-line text-text')}>
            {n}
          </button>
        ))}
      </div>
      {low || high ? <div className="flex justify-between text-xs text-muted"><span>{low}</span><span>{high}</span></div> : null}
    </div>
  );
}
