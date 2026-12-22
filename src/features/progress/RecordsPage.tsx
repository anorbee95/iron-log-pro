import { Trophy } from 'lucide-react';
import { useState } from 'react';
import { useStats } from '@/app/data/useStats';
import { RECORD_LABELS, type RecordScope } from '@/domain/stats/records';
import { formatKg, formatNumber, toLocalDate } from '@/lib/format';
import { Page } from '@/ui/components/page';
import { Panel, PanelBody, PanelHeader, PanelTitle } from '@/ui/components/panel';
import { Segmented } from '@/ui/components/segmented';
import { SubNav } from './shared';

const unit = (t: string) => (t === 'reps' || t === 'repsAtLoad' ? 'ism.' : 'kg');

export function RecordsPage() {
  const stats = useStats();
  const [scope, setScope] = useState<RecordScope>('all');
  if (!stats) return null;
  const year = toLocalDate(new Date()).slice(0, 4);
  const lastCycle = stats.cycles.at(-1);
  const events = stats.events.filter((e) => e.scope === scope && (scope !== 'year' || e.scopeKey === year) && (scope !== 'cycle' || e.scopeKey === lastCycle?.id)).reverse();

  return (
    <Page title="Rekordok" lead="Csak teljesített, nem bukott munkasorozatokból. Az első alkalom kiinduló érték, nem rekord.">
      <SubNav />
      <Segmented label="Hatókör" value={scope} onChange={setScope} options={[{ value: 'all', label: 'Mindenkori' }, { value: 'year', label: `${year}` }, { value: 'cycle', label: 'Utolsó ciklus' }]} />
      <Panel aria-labelledby="rec-events">
        <PanelHeader><PanelTitle id="rec-events">Legutóbbi rekordok</PanelTitle></PanelHeader>
        <PanelBody>
          {events.length === 0 ? <p className="text-sm text-muted">{scope === 'cycle' && !lastCycle ? 'Még nincs mezociklus.' : 'Ebben a hatókörben még nincs rekord.'}</p> : (
            <ul className="flex flex-col divide-y divide-line">
              {events.slice(0, 50).map((e, i) => (
                <li key={`${e.sessionId}-${e.exerciseRef}-${e.type}-${e.loadKg}-${i}`} className="flex items-start gap-3 py-2">
                  <Trophy aria-hidden className="mt-0.5 size-4 shrink-0 text-accent-ink" />
                  <div className="min-w-0 flex-1 text-sm">
                    <p className="font-semibold">{e.nameHu}: {RECORD_LABELS[e.type]}</p>
                    <p className="text-muted">{e.date} · {formatNumber(e.value)} {unit(e.type)}{e.loadKg ? ` ${formatKg(e.loadKg)}-mal` : ''} (előző: {formatNumber(e.previous)})</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </PanelBody>
      </Panel>
      <Panel aria-labelledby="rec-bests">
        <PanelHeader><PanelTitle id="rec-bests">Gyakorlatonkénti csúcsok</PanelTitle></PanelHeader>
        <PanelBody>
          {stats.bests.length === 0 ? <p className="text-sm text-muted">Még nincs rögzített munkasorozat.</p> : (
            <ul className="flex flex-col divide-y divide-line">
              {stats.bests.map((b) => (
                <li key={b.exerciseRef} className="py-2 text-sm">
                  <p className="font-semibold">{b.nameHu}</p>
                  <p className="text-muted">
                    {[b.bests.weight ? `súly ${formatKg(b.bests.weight.value)}` : null, b.bests.e1rm ? `becsült 1RM ${formatKg(b.bests.e1rm.value)}` : null, b.bests.reps ? `ismétlés ${b.bests.reps.value}` : null, b.bests.volume ? `volumen ${formatKg(b.bests.volume.value)}` : null].filter(Boolean).join(' · ')}
                  </p>
                  {b.repsAtLoad.length ? <p className="text-xs text-muted">Adott súllyal: {b.repsAtLoad.slice(0, 6).map((r) => `${formatNumber(r.loadKg)} kg × ${r.reps}`).join(', ')}</p> : null}
                </li>
              ))}
            </ul>
          )}
        </PanelBody>
      </Panel>
    </Page>
  );
}
