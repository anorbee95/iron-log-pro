import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { cn } from '@/lib/cn';
import { formatNumber } from '@/lib/format';

export interface ChartSeries {
  name: string;
  points: { date: string; value: number | null }[];
  /** Index into the categorical slots (fixed per entity, never by rank). */
  slot: number;
  /** Estimated values (e.g. e1RM) and optional trends are drawn dashed. */
  dashed?: boolean;
  /** Draw markers only, no line (e.g. a sparse metric). */
  trend?: boolean;
}

interface Props {
  title: string;
  series: ChartSeries[];
  unit: string;
  /** Single entity: use the accent ink instead of a categorical slot. */
  single?: boolean;
  height?: number;
}

const PAD = { l: 44, r: 12, t: 12, b: 28 };
const color = (slot: number, single: boolean) => (single ? 'var(--accent-ink)' : `var(--series-${(slot % 4) + 1})`);
const t = (d: string) => Date.parse(`${d}T00:00:00Z`);
const shortDate = (d: string) => `${Number(d.slice(5, 7))}. ${Number(d.slice(8, 10))}.`;

function niceTicks(min: number, max: number, count = 4): number[] {
  if (min === max) return [min];
  const step0 = (max - min) / count;
  const mag = 10 ** Math.floor(Math.log10(step0));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= step0) ?? step0;
  const out: number[] = [];
  for (let v = Math.floor(min / step) * step; v <= max + step * 0.001; v += step) out.push(Math.round(v * 1000) / 1000);
  return out;
}

/**
 * Time-scaled line chart on REAL dates. Null values are gaps (never zero); one y-axis only; hover
 * crosshair + tooltip; a legend for ≥ 2 series; and a table view of the same numbers.
 */
export function LineChart({ title, series, unit, single = false, height = 220 }: Props) {
  const id = useId();
  const ref = useRef<SVGSVGElement>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [table, setTable] = useState(false);
  // The viewBox follows the real width, so axis text keeps its size on a phone instead of shrinking.
  const box = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(640);
  const hasData = series.some((x) => x.points.some((p) => p.value !== null));
  useEffect(() => {
    const el = box.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(([e]) => { const w = Math.round(e?.contentRect.width ?? 0); if (w > 0) setW(Math.max(280, w)); });
    ro.observe(el);
    return () => ro.disconnect();
  }, [table, hasData]);
  const geo = useMemo(() => {
    const all = series.flatMap((s) => s.points.filter((p): p is { date: string; value: number } => p.value !== null));
    if (!all.length) return null;
    const dates = [...new Set(series.flatMap((s) => s.points.map((p) => p.date)))].sort();
    const x0 = t(dates[0] as string);
    const x1 = t(dates.at(-1) as string);
    const vals = all.map((p) => p.value);
    let lo = Math.min(...vals);
    let hi = Math.max(...vals);
    if (lo === hi) { lo -= Math.abs(lo) * 0.1 || 1; hi += Math.abs(hi) * 0.1 || 1; }
    const ticks = niceTicks(lo, hi);
    lo = Math.min(lo, ticks[0] ?? lo);
    hi = Math.max(hi, ticks.at(-1) ?? hi);
    const x = (d: string) => (x1 === x0 ? PAD.l + (W - PAD.l - PAD.r) / 2 : PAD.l + ((t(d) - x0) / (x1 - x0)) * (W - PAD.l - PAD.r));
    const y = (v: number) => PAD.t + (1 - (v - lo) / (hi - lo)) * (height - PAD.t - PAD.b);
    const xTicks = dates.length <= 4 ? dates : [dates[0] as string, dates[Math.floor(dates.length / 3)] as string, dates[Math.floor((2 * dates.length) / 3)] as string, dates.at(-1) as string];
    return { dates, x, y, ticks, xTicks: [...new Set(xTicks)] };
  }, [series, height, W]);

  if (!geo) return <p className="rounded-[var(--radius-control)] border border-dashed border-line p-4 text-sm text-muted">{title}: nincs mérhető adat ebben az időszakban.</p>;

  // Segments break at missing values, so a gap is never bridged as if it were measured.
  const paths = series.map((s) => {
    let d = '';
    let pen = false;
    for (const p of s.points) {
      if (p.value === null) { pen = false; continue; }
      d += `${pen ? 'L' : 'M'}${geo.x(p.date).toFixed(1)},${geo.y(p.value).toFixed(1)}`;
      pen = true;
    }
    return d;
  });
  const onMove = (e: React.PointerEvent<SVGRectElement>) => {
    const box = ref.current?.getBoundingClientRect();
    if (!box) return;
    const px = ((e.clientX - box.left) / box.width) * W;
    const nearest = geo.dates.reduce((b, d) => (Math.abs(geo.x(d) - px) < Math.abs(geo.x(b) - px) ? d : b), geo.dates[0] as string);
    setHover(nearest);
  };
  const fmt = (v: number | null) => (v === null ? '–' : `${formatNumber(v, 2)}${unit ? ` ${unit}` : ''}`);
  const hoverRows = hover ? series.map((s) => ({ s, v: s.points.find((p) => p.date === hover)?.value ?? null })) : [];
  const hx = hover ? geo.x(hover) : 0;

  return (
    <figure className="flex flex-col gap-2" aria-labelledby={`${id}-t`}>
      <figcaption id={`${id}-t`} className="flex items-center gap-2 text-sm font-semibold">
        <span className="min-w-0 flex-1">{title}</span>
        <button type="button" className="h-11 rounded-[var(--radius-control)] px-2 text-sm font-medium text-muted underline-offset-2 hover:underline" aria-pressed={table} onClick={() => setTable((v) => !v)}>{table ? 'Grafikon' : 'Táblázat'}</button>
      </figcaption>
      {series.length > 1 ? (
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted" aria-label="Jelmagyarázat">
          {series.map((s) => (
            <li key={s.name} className="flex items-center gap-1.5">
              <svg width="18" height="8" aria-hidden><line x1="1" y1="4" x2="17" y2="4" stroke={color(s.slot, single)} strokeWidth="2" strokeDasharray={s.dashed ? '4 3' : undefined} strokeLinecap="round" /></svg>
              {s.name}
            </li>
          ))}
        </ul>
      ) : null}
      {table ? (
        <div className="max-h-72 overflow-auto rounded-[var(--radius-control)] border border-line">
          <table className="w-full text-sm tabular-nums">
            <thead className="sticky top-0 bg-surface text-left text-xs text-muted"><tr><th className="px-2 py-1.5 font-semibold">Dátum</th>{series.map((s) => <th key={s.name} className="px-2 py-1.5 font-semibold">{s.name}</th>)}</tr></thead>
            <tbody>{geo.dates.map((d) => <tr key={d} className="border-t border-line"><td className="px-2 py-1">{d}</td>{series.map((s) => <td key={s.name} className="px-2 py-1">{fmt(s.points.find((p) => p.date === d)?.value ?? null)}</td>)}</tr>)}</tbody>
          </table>
        </div>
      ) : (
        <div ref={box} className="relative">
          <svg ref={ref} viewBox={`0 0 ${W} ${height}`} className="h-auto w-full overflow-visible" role="img" aria-label={`${title}: ${geo.dates.length} mérési dátum. A pontos értékek a Táblázat nézetben.`}>
            {geo.ticks.map((v) => (
              <g key={v}>
                <line x1={PAD.l} x2={W - PAD.r} y1={geo.y(v)} y2={geo.y(v)} stroke="var(--line)" strokeWidth="1" />
                <text x={PAD.l - 6} y={geo.y(v)} dy="0.32em" textAnchor="end" fontSize="11" fill="var(--muted)">{formatNumber(v, 2)}</text>
              </g>
            ))}
            {geo.xTicks.map((d) => <text key={d} x={geo.x(d)} y={height - 8} textAnchor="middle" fontSize="11" fill="var(--muted)">{shortDate(d)}</text>)}
            {hover ? <line x1={hx} x2={hx} y1={PAD.t} y2={height - PAD.b} stroke="var(--line-strong)" strokeWidth="1" /> : null}
            {series.map((s, i) => (
              <g key={s.name}>
                <path d={paths[i]} fill="none" stroke={color(s.slot, single)} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" strokeDasharray={s.dashed ? '5 4' : undefined} />
                {s.trend ? null : s.points.map((p) => (p.value === null ? null : (
                  <circle key={p.date} cx={geo.x(p.date)} cy={geo.y(p.value)} r={hover === p.date ? 5 : 4} fill={color(s.slot, single)} stroke="var(--surface)" strokeWidth="2" />
                )))}
              </g>
            ))}
            <rect x={PAD.l} y={0} width={W - PAD.l - PAD.r} height={height} fill="transparent" onPointerMove={onMove} onPointerLeave={() => setHover(null)} />
          </svg>
          {hover ? (
            <div role="status" className={cn('pointer-events-none absolute top-1 z-10 min-w-36 rounded-[var(--radius-control)] border border-line-strong bg-raised px-2.5 py-1.5 text-xs shadow-sm', hx > W / 2 ? 'left-2' : 'right-2')}>
              <p className="font-semibold">{hover}</p>
              {hoverRows.map(({ s, v }) => <p key={s.name} className="flex items-center gap-1.5"><span aria-hidden className="inline-block size-2 rounded-full" style={{ background: color(s.slot, single) }} />{series.length > 1 ? `${s.name}: ` : ''}{fmt(v)}</p>)}
            </div>
          ) : null}
        </div>
      )}
    </figure>
  );
}
