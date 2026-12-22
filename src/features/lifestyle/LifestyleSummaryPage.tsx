import { useState } from 'react';
import { useStats } from '@/app/data/useStats';
import { useTable } from '@/app/data/useTable';
import { periodOf } from '@/domain/stats/metrics';
import { NO_CAUSALITY, weeklyLifestyle } from '@/domain/lifestyle/weekly';
import { toLocalDate } from '@/lib/format';
import { Page } from '@/ui/components/page';
import { Panel, PanelBody } from '@/ui/components/panel';
import { PeriodPicker, SubNav } from '@/features/progress/shared';

/** Weekly physical and lifestyle summary (ILP-08-09): side by side, no causal claims, gaps named. */
export function LifestyleSummaryPage() {
  const stats = useStats();
  const measurements = useTable('body_measurements');
  const activity = useTable('activity_entries');
  const hydration = useTable('hydration_entries');
  const nutrition = useTable('nutrition_entries');
  const targets = useTable('nutrition_targets');
  const [offset, setOffset] = useState(0);
  if (!stats || !measurements || !activity || !hydration || !nutrition || !targets) return null;
  const week = periodOf('week', toLocalDate(new Date()), offset);
  const w = weeklyLifestyle({ week, weights: stats.ds.weights, measurements, activity, hydration, nutrition, targets, reviews: stats.reviews, ds: stats.ds });
  return (
    <Page title="Heti összegzés" lead="Test, mozgás, táplálkozás, regeneráció és erő egy nézetben.">
      <SubNav />
      <PeriodPicker kind="week" offset={offset} onOffset={setOffset} period={week} canNext={offset < 0} />
      <Panel aria-label="Összegzés">
        <PanelBody>
          <ul className="flex flex-col divide-y divide-line">
            {w.lines.slice(0, -1).map((l) => {
              const [head, ...rest] = l.split(': ');
              return <li key={l} className="py-2 text-[15px]"><span className="font-semibold">{head}:</span> <span className={rest.join(': ') === 'nincs adat' ? 'text-muted' : ''}>{rest.join(': ')}</span></li>;
            })}
          </ul>
          <p className="mt-3 text-xs text-muted">{NO_CAUSALITY}</p>
        </PanelBody>
      </Panel>
    </Page>
  );
}
