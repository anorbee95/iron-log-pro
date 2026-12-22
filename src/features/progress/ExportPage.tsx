import { useState } from 'react';
import { useStats } from '@/app/data/useStats';
import { EXPORT_COLUMNS, exportRows, toCsv, toJson, toXlsx } from '@/domain/stats/export';
import { periodOf } from '@/domain/stats/metrics';
import { toLocalDate } from '@/lib/format';
import { Button } from '@/ui/components/button';
import { Page } from '@/ui/components/page';
import { Panel, PanelBody } from '@/ui/components/panel';
import { Segmented } from '@/ui/components/segmented';
import { SubNav } from './shared';
import { download } from './period';

type Range = 'all' | 'year' | 'month';

export function ExportPage() {
  const stats = useStats();
  const [range, setRange] = useState<Range>('all');
  if (!stats) return null;
  const today = toLocalDate(new Date());
  const span = range === 'all' ? undefined : periodOf(range, today);
  const rows = exportRows(stats.ds, span);
  const ds = span ? { ...stats.ds, sessions: stats.ds.sessions.filter((s) => s.date >= span.start && s.date <= span.end) } : stats.ds;
  const base = `iron-log-edzesek-${span ? `${span.start}_${span.end}` : `teljes-${today}`}`;

  return (
    <Page title="Export" lead="Sorozatonként egy sor. A CSV és az XLSX pontosan ugyanazokat a sorokat tartalmazza; ismeretlen érték üres cella.">
      <SubNav />
      <Segmented label="Tartomány" value={range} onChange={setRange} options={[{ value: 'all', label: 'Teljes' }, { value: 'year', label: 'Idei év' }, { value: 'month', label: 'Ez a hónap' }]} />
      <Panel aria-label="Exportálás">
        <PanelBody className="flex flex-col gap-3">
          <p className="text-sm"><span className="font-semibold tabular-nums">{rows.length}</span> sor, {ds.sessions.length} edzés.</p>
          {rows.length === 0 ? <p className="text-sm text-muted">Ebben a tartományban nincs exportálható edzés.</p> : (
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" onClick={() => download(`${base}.csv`, toCsv(EXPORT_COLUMNS, rows), 'text/csv;charset=utf-8')}>CSV letöltése</Button>
              <Button variant="secondary" onClick={() => download(`${base}.xlsx`, toXlsx('Sorozatok', EXPORT_COLUMNS, rows) as BlobPart, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')}>XLSX letöltése</Button>
              <Button variant="secondary" onClick={() => download(`${base}.json`, toJson(ds, new Date().toISOString()), 'application/json')}>JSON letöltése</Button>
            </div>
          )}
          <p className="text-xs text-muted">Dátum: ÉÉÉÉ-HH-NN. Súly kilogrammban (kézisúlyzónál darabonként; saját testsúlyos gyakorlatnál a plusz súly vagy a rásegítés). A CSV pontosvesszővel tagolt, tizedesvesszővel. A teljes adatmentés az Adatkezelés oldalon érhető el.</p>
        </PanelBody>
      </Panel>
    </Page>
  );
}
