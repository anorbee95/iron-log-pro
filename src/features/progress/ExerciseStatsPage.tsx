import { InfoLink } from '@/features/knowledge/InfoLink';
import { X } from 'lucide-react';
import { useState } from 'react';
import { useStats } from '@/app/data/useStats';
import { addDays } from '@/domain/stats/metrics';
import { asPercentOfFirst, exerciseSeries, loggedExercises, METRICS, smoothed, type Metric } from '@/domain/stats/series';
import { toLocalDate } from '@/lib/format';
import { LineChart, type ChartSeries } from '@/ui/charts/LineChart';
import { Button } from '@/ui/components/button';
import { FieldLabel, Select, Toggle } from '@/ui/components/field';
import { Page } from '@/ui/components/page';
import { Panel, PanelBody } from '@/ui/components/panel';
import { Segmented } from '@/ui/components/segmented';
import { SubNav } from './shared';

type Range = 'all' | '365' | '90';

export function ExerciseStatsPage() {
  const stats = useStats();
  const [ref, setRef] = useState('');
  const [others, setOthers] = useState<string[]>([]);
  const [metric, setMetric] = useState<Metric>('maxLoad');
  const [trend, setTrend] = useState(false);
  const [mode, setMode] = useState<'abs' | 'pct'>('abs');
  const [range, setRange] = useState<Range>('all');
  if (!stats) return null;
  const list = loggedExercises(stats.ds);
  const today = toLocalDate(new Date());
  const main = ref || list[0]?.exerciseRef || '';
  const span = range === 'all' ? undefined : { start: addDays(today, -Number(range)), end: today };
  const refs = [main, ...others.filter((o) => o !== main)].filter(Boolean);
  const comparing = refs.length > 1;
  const name = (r: string) => list.find((x) => x.exerciseRef === r)?.nameHu ?? r;
  const def = METRICS[metric];
  const series: ChartSeries[] = refs.flatMap((r, i) => {
    const raw = exerciseSeries(stats.ds, r, metric, span);
    const pts = comparing && mode === 'pct' ? asPercentOfFirst(raw) : raw;
    const s: ChartSeries[] = [{ name: name(r), points: pts, slot: i, ...(def.estimate ? { dashed: true } : {}) }];
    if (trend && !comparing) { const tr = smoothed(pts); if (tr.length) s.push({ name: 'Simított trend (3 pontos átlag)', points: tr, slot: 1, dashed: true, trend: true }); }
    return s;
  });
  const variants = list.filter((x) => x.exerciseRef !== main && x.variantGroup && x.variantGroup === list.find((y) => y.exerciseRef === main)?.variantGroup);

  return (
    <Page title="Gyakorlatok" actions={<InfoLink slug="becsult-1rm" label="Becsült 1RM" />} lead="Tényleges mérési pontok valódi dátumokkal. A hiányzó érték kimarad, nem nulla.">
      <SubNav />
      {list.length === 0 ? <p className="text-muted">Még nincs rögzített munkasorozat.</p> : (
        <Panel aria-label="Gyakorlatgrafikon">
          <PanelBody className="flex flex-col gap-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1">
                <FieldLabel htmlFor="ex">Gyakorlat</FieldLabel>
                <Select id="ex" value={main} onChange={(e) => setRef(e.target.value)}>
                  {list.map((x) => <option key={x.exerciseRef} value={x.exerciseRef}>{x.nameHu} ({x.sessions})</option>)}
                </Select>
              </div>
              <div className="flex flex-col gap-1">
                <FieldLabel htmlFor="metric">Mutató</FieldLabel>
                <Select id="metric" value={metric} onChange={(e) => setMetric(e.target.value as Metric)}>
                  {(Object.keys(METRICS) as Metric[]).map((k) => <option key={k} value={k}>{METRICS[k].label}{METRICS[k].estimate ? ' – becslés' : ''}</option>)}
                </Select>
              </div>
            </div>
            <Segmented label="Időtáv" value={range} onChange={setRange} options={[{ value: 'all', label: 'Teljes' }, { value: '365', label: '1 év' }, { value: '90', label: '90 nap' }]} />
            <LineChart title={`${def.label}${def.unit && !(comparing && mode === 'pct') ? ` (${def.unit})` : comparing && mode === 'pct' ? ' (% az első ponthoz)' : ''}`} series={series} unit={comparing && mode === 'pct' ? '%' : def.unit} single={!comparing && !trend} />
            {def.estimate ? <p className="text-xs text-muted">A becsült 1RM Epley-képlettel, 2–10 ismétléses, nem bukott munkasorozatokból számolt becslés, nem mért érték.{metric === 'relative' ? ' A relatív erő az adott napon érvényes (legutóbbi) testsúllyal számol; testsúlyadat nélkül nincs pont.' : ''}</p> : null}
            {!comparing ? <Toggle className="self-start" label="Simított trend mutatása" checked={trend} onChange={setTrend} /> : null}
            <div className="flex flex-col gap-2 border-t border-line pt-4">
              <p className="text-sm font-semibold">Összevetés más gyakorlattal (legfeljebb 4)</p>
              {others.length ? (
                <ul className="flex flex-wrap gap-2">
                  {others.map((o) => <li key={o}><Button variant="secondary" onClick={() => setOthers(others.filter((x) => x !== o))} aria-label={`${name(o)} eltávolítása`}>{name(o)}<X aria-hidden /></Button></li>)}
                </ul>
              ) : null}
              {refs.length < 4 ? (
                <Select aria-label="Gyakorlat hozzáadása az összevetéshez" value="" onChange={(e) => { if (e.target.value) setOthers([...others, e.target.value]); }}>
                  <option value="">Gyakorlat hozzáadása…</option>
                  {variants.length ? <optgroup label="Variánsok (külön teljesítmény)">{variants.map((x) => <option key={x.exerciseRef} value={x.exerciseRef}>{x.nameHu}</option>)}</optgroup> : null}
                  <optgroup label="Minden gyakorlat">{list.filter((x) => !refs.includes(x.exerciseRef)).map((x) => <option key={x.exerciseRef} value={x.exerciseRef}>{x.nameHu}</option>)}</optgroup>
                </Select>
              ) : null}
              {comparing ? <Segmented label="Skála" value={mode} onChange={setMode} options={[{ value: 'abs', label: 'Abszolút' }, { value: 'pct', label: '% változás' }]} /> : null}
            </div>
          </PanelBody>
        </Panel>
      )}
    </Page>
  );
}
