import { useId, useState } from 'react';
import { formatNumber, parseDecimal } from '@/lib/format';
import { Input } from './field';

interface NumberFieldProps {
  label: string;
  value: number | null;
  onChange: (v: number | null) => void;
  integer?: boolean;
  allowEmpty?: boolean;
  suffix?: string;
  className?: string;
}

/** Hungarian number input (decimal comma), 16 px font, keeps the typed text until it parses. */
export function NumberField({ label, value, onChange, integer = false, allowEmpty = false, suffix, className }: NumberFieldProps) {
  const id = useId();
  const [text, setText] = useState(value === null ? '' : formatNumber(value, 3));
  const [seen, setSeen] = useState(value);
  // Value changed from outside (e.g. undo, override reset): adopt it, unless the typed text already means it.
  if (seen !== value) {
    setSeen(value);
    if (parseDecimal(text) !== value) setText(value === null ? '' : formatNumber(value, 3));
  }
  const invalid = text.trim() !== '' && (parseDecimal(text) === null || (integer && !Number.isInteger(parseDecimal(text))));
  return (
    <label htmlFor={id} className={`flex min-w-0 flex-col gap-1 text-xs font-semibold text-muted ${className ?? ''}`}>
      {label}
      <span className="relative">
        <Input
          id={id}
          inputMode={integer ? 'numeric' : 'decimal'}
          value={text}
          aria-invalid={invalid}
          className={suffix ? 'pr-10' : undefined}
          onChange={(e) => {
            setText(e.target.value);
            const p = parseDecimal(e.target.value);
            if (e.target.value.trim() === '' && allowEmpty) onChange(null);
            else if (p !== null && (!integer || Number.isInteger(p))) onChange(p);
          }}
        />
        {suffix ? <span aria-hidden className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted">{suffix}</span> : null}
      </span>
    </label>
  );
}
