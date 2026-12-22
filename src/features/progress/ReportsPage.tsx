import { useState } from 'react';
import { useStats } from '@/app/data/useStats';
import { activeMethod } from '@/domain/program/method-repo';
import { periodMetrics, periodOf, type PeriodKind } from '@/domain/stats/metrics';
import { muscleVolume } from '@/domain/stats/muscles';
import { compareText, cycleReport, weeklyReport, yearlyReport } from '@/domain/stats/reports';
import { methodConfigSchema } from '@/engine/method';
import { formatNumber, toLocalDate } from '@/lib/format';
import { useTable } from '@/app/data/useTable';
import { Button } from '@/ui/components/button';
import { FieldMessage, Toggle } from '@/ui/components/field';
import { Page } from '@/ui/components/page';
import { Panel, PanelBody } from '@/ui/components/panel';
import { Segmented } from '@/ui/components/segmented';
import { PeriodPicker, SubNav } from './shared';
import { download, resolvePeriod } from './period';

type Kind = 'week' | 'cycle' | 'year';

export function ReportsPage() {
  const stats = useStats();
  const methods = useTable('method_profiles');
  const [kind, setKind] = useState<Kind>('week');
  const [offset, setOffset] = useState(0);
  const [detailed, setDetailed] = useState(true);
  const [copied, setCopied] = useState<string | null>(null);
  if (!stats || !methods) return null;
  const today = toLocalDate(new Date());
  const period = resolvePeriod(kind as PeriodKind, offset, today, stats.cycles);
  let text = 'Nincs ilyen időszak.';
  if (period && kind === 'week') {
    const muscles = muscleVolume(stats.ds, period, today, { priorities: stats.priorities, planned: stats.planned });
    const r = weeklyReport(stats.ds, period, today, stats.events, muscles);
    text = detailed ? r.detailed : r.short;
  } else if (period && kind === 'year') {
    text = yearlyReport(stats.ds, period, today, stats.events);
  } else if (period && kind === 'cycle') {
    const cycle = stats.cycles[stats.cycles.length - 1 + offset];
    const parsed = methodConfigSchema.safeParse(cycle?.profile_snapshot);
    const method = parsed.success ? parsed.data : activeMethod(methods).config;
    const fatigue = stats.reviews.filter((r) => stats.ds.sessions.some((s) => s.id === r.session_id && s.date >= period.start && s.date <= period.end)).map((r) => r.fatigue);
    text = cycleReport(stats.ds, period, today, stats.ctx.history, method, (ref) => stats.ctx.byId.get(ref)?.nameHu ?? ref, fatigue).text;
    const prevCycle = stats.cycles[stats.cycles.length - 2 + offset];
    const prev = resolvePeriod('cycle', offset - 1, today, stats.cycles);
    if (prevCycle && prev) {
      const desc = (c: unknown) => { const p = methodConfigSchema.safeParse(c); return p.success ? `${p.data.repMin}–${p.data.repMax} ism., ${p.data.workSets} sorozat, lépcső ${formatNumber(p.data.incrementKg)} kg` : null; };
      text += `\n\n${compareText({ label: prev.label, m: periodMetrics(stats.ds, prev, today), method: desc(prevCycle.profile_snapshot) }, { label: period.label, m: periodMetrics(stats.ds, period, today), method: desc(cycle?.profile_snapshot) })}`;
    }
  }
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); setCopied('Vágólapra másolva.'); } catch { setCopied('A másolás nem sikerült; használd a letöltést.'); }
  };

  return (
    <Page title="Jelentések" lead="Egyszerű szöveges összegzés, összpontszám nélkül.">
      <SubNav />
      <Segmented label="Jelentés" value={kind} onChange={(k) => { setKind(k); setOffset(0); setCopied(null); }} options={[{ value: 'week', label: 'Heti' }, { value: 'cycle', label: 'Ciklus' }, { value: 'year', label: 'Éves' }]} />
      <PeriodPicker kind={kind as PeriodKind} offset={offset} onOffset={setOffset} period={period ?? (kind === 'cycle' ? null : periodOf(kind, today, offset))} canNext={offset < 0} />
      {kind === 'week' ? <Toggle className="self-start" label="Részletes" checked={detailed} onChange={setDetailed} /> : null}
      <Panel aria-label="Jelentés szövege">
        <PanelBody>
          <pre className="whitespace-pre-wrap break-words font-sans text-[15px] leading-relaxed">{text}</pre>
        </PanelBody>
      </Panel>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={() => void copy()}>Szöveg másolása</Button>
        <Button variant="secondary" onClick={() => download(`iron-log-jelentes-${kind}-${period?.start ?? today}.txt`, text, 'text/plain;charset=utf-8')}>Letöltés (.txt)</Button>
      </div>
      {copied ? <FieldMessage role="status">{copied}</FieldMessage> : null}
    </Page>
  );
}
