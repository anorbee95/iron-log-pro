import { Archive, ArchiveRestore, Copy, Play, SkipForward, UserRound } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useData } from '@/app/data/DataProvider';
import { usePlans, type PlanView } from '@/app/data/usePlans';
import { useCycles } from '@/app/data/useCycles';
import { useCatalog } from '@/app/data/useTable';
import { estimateDaySeconds } from '@/domain/program/estimate';
import { activateProgram, createProgram, duplicateProgram, setArchived, skipDay } from '@/domain/program/repository';
import { emptyPlan, upperLowerTemplate } from '@/domain/program/template';
import { WEEKDAYS_HU } from '@/domain/program/types';
import { formatDate, toLocalDate } from '@/lib/format';
import { Button } from '@/ui/components/button';
import { EmptyState } from '@/ui/components/empty-state';
import { Page } from '@/ui/components/page';
import { Panel, PanelBody, PanelHeader, PanelTitle } from '@/ui/components/panel';

const uuid = () => crypto.randomUUID();

export function PlansPage() {
  const plans = usePlans();
  const cyc = useCycles();
  const catalog = useCatalog();
  const { store } = useData();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  if (!plans || !catalog) return null;
  const lookup = (ref: string) => catalog.entries.find((e) => e.id === ref);

  const create = async (template: boolean) => {
    setBusy(true);
    const r = await createProgram(store, template ? 'Upper/Lower' : 'Új edzésterv', template ? upperLowerTemplate(uuid) : emptyPlan(uuid), template ? 'template' : 'manual', lookup, uuid);
    navigate(`/edzesterv/${r.program.id}`);
  };
  const saved = plans.views.filter((v) => v.program.status === 'draft');
  const archived = plans.views.filter((v) => v.program.status === 'archived');
  const { active, next, nextDayRow } = plans;

  return (
    <Page title="Edzésterv" actions={<Button asChild variant="secondary" size="icon" aria-label="Profil és célok"><Link to="/edzesterv/profil"><UserRound /></Link></Button>}>
      <nav aria-label="Edzésterv eszközök" className="flex flex-wrap gap-2">
        <Button asChild variant="secondary"><Link to="/edzesterv/ciklusok">Ciklusok és célok</Link></Button>
        <Button asChild variant="secondary"><Link to="/edzesterv/generalas">Terv generálása</Link></Button>
        <Button asChild variant="secondary"><Link to="/edzesterv/modszertan">Módszertan</Link></Button>
        <Button asChild variant="secondary"><Link to="/edzesterv/kihagyasok">Kihagyások</Link></Button>
      </nav>
      {active?.config ? (
        <Panel aria-labelledby="active-plan">
          <PanelHeader><PanelTitle id="active-plan">Aktív: {active.program.name}</PanelTitle></PanelHeader>
          <PanelBody className="flex flex-col gap-3">
            {next ? (
              <div>
                <p className="text-sm text-muted">Következő edzés{next.date ? ` · ${next.date === toLocalDate(new Date()) ? 'ma' : formatDate(new Date(`${next.date}T12:00:00Z`))}` : ''}</p>
                <p className="type-display text-4xl">{next.day.label}</p>
                <p className="text-sm text-muted">{next.day.exercises.length} gyakorlat · kb. {Math.round(estimateDaySeconds(next.day) / 60)} perc (becslés)</p>
              </div>
            ) : <p className="text-muted">Nincs ütemezhető edzésnap.</p>}
            <div className="flex flex-wrap gap-2">
              <Button asChild><Link to={`/edzesterv/${active.program.id}`}>Terv megnyitása</Link></Button>
              {next && nextDayRow ? (
                <Button variant="secondary" disabled={busy} onClick={() => { setBusy(true); void skipDay(store, nextDayRow, next.date ?? toLocalDate(new Date()), () => new Date(), cyc?.running?.status === 'active' ? (cyc.currentWeekRow?.id ?? null) : null).finally(() => setBusy(false)); }}>
                  <SkipForward /> Kihagyás
                </Button>
              ) : null}
            </div>
            <p className="text-xs text-muted">A kihagyott nap lezártnak számít, de nem teljesítésnek. A spontán edzés nem lépteti a tervet.</p>
          </PanelBody>
        </Panel>
      ) : (
        <EmptyState title="Nincs aktív edzésterv">Hozz létre egy tervet üresen vagy az Upper/Lower sablonból, majd aktiváld.</EmptyState>
      )}

      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" disabled={busy} onClick={() => void create(false)}>Új üres terv</Button>
        <Button variant="secondary" disabled={busy} onClick={() => void create(true)}>Upper/Lower sablonból</Button>
      </div>

      <PlanList title="Mentett tervek" items={saved} empty="Nincs mentett, nem aktív terv." actions={(v) => (<>
        <Button variant="ghost" size="icon" aria-label={`${v.program.name} aktiválása`} onClick={() => void activateProgram(store, v.program.id)}><Play /></Button>
        <Button variant="ghost" size="icon" aria-label={`${v.program.name} másolása`} onClick={() => v.config && void duplicateProgram(store, v.program, v.config, lookup, uuid)}><Copy /></Button>
        <Button variant="ghost" size="icon" aria-label={`${v.program.name} archiválása`} onClick={() => void setArchived(store, v.program, true)}><Archive /></Button>
      </>)} />
      {active ? <PlanList title="Aktív terv" items={[active]} actions={(v) => (
        <Button variant="ghost" size="icon" aria-label={`${v.program.name} másolása`} onClick={() => v.config && void duplicateProgram(store, v.program, v.config, lookup, uuid)}><Copy /></Button>
      )} /> : null}
      {archived.length ? <PlanList title="Archívum" items={archived} actions={(v) => (
        <Button variant="ghost" size="icon" aria-label={`${v.program.name} visszaállítása`} onClick={() => void setArchived(store, v.program, false)}><ArchiveRestore /></Button>
      )} /> : null}
    </Page>
  );
}

function PlanList({ title, items, empty, actions }: { title: string; items: PlanView[]; empty?: string; actions: (v: PlanView) => React.ReactNode }) {
  return (
    <Panel aria-label={title}>
      <PanelHeader><PanelTitle>{title}</PanelTitle></PanelHeader>
      <PanelBody>
        {items.length === 0 ? <p className="text-[15px] text-muted">{empty}</p> : (
          <ul className="divide-y divide-line">
            {items.map((v) => (
              <li key={v.program.id} className="flex items-center gap-2 py-1">
                <Link to={`/edzesterv/${v.program.id}`} className="min-w-0 flex-1 py-2">
                  <span className="block truncate font-semibold">{v.program.name}</span>
                  <span className="block text-sm text-muted">
                    {v.config ? `${v.config.days.length} nap · ${v.config.schedulingMode === 'weekdays' ? v.config.days.map((d) => (d.weekday ? WEEKDAYS_HU[d.weekday - 1]?.slice(0, 3) : '?')).join(', ') : 'sorrend szerint'}` : ''}
                    {v.version ? ` · ${v.version.version}. verzió` : ''}
                  </span>
                </Link>
                {actions(v)}
              </li>
            ))}
          </ul>
        )}
      </PanelBody>
    </Panel>
  );
}
