import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useData } from '@/app/data/DataProvider';
import { useCatalog, useTable } from '@/app/data/useTable';
import { MUSCLES } from '@/domain/exercise/taxonomy';
import { activeMethod } from '@/domain/program/method-repo';
import { createProgram } from '@/domain/program/repository';
import { estimateDaySeconds } from '@/domain/program/estimate';
import { buildGeneratorContext, GOALS, type Goal } from '@/domain/profile/generator-context';
import { generatePlan, type GeneratedPlan } from '@/engine/generator';
import { Button } from '@/ui/components/button';
import { Select } from '@/ui/components/field';
import { NumberField } from '@/ui/components/number-field';
import { Page } from '@/ui/components/page';
import { Panel, PanelBody, PanelHeader, PanelTitle } from '@/ui/components/panel';

const uuid = () => crypto.randomUUID();

export function GeneratorPage() {
  const catalog = useCatalog();
  const profiles = useTable('profiles');
  const priorities = useTable('muscle_priorities');
  const methods = useTable('method_profiles');
  const sesEx = useTable('session_exercises');
  const { store } = useData();
  const navigate = useNavigate();
  const [days, setDays] = useState(4);
  const [minutes, setMinutes] = useState<number | null | undefined>(undefined);
  const [goal, setGoal] = useState<Goal | ''>('');
  const [result, setResult] = useState<GeneratedPlan | null>(null);
  if (!catalog || !profiles || !priorities || !methods || !sesEx) return null;
  const ctx = buildGeneratorContext(profiles[0] ?? null, priorities, new Date().getFullYear());
  const method = activeMethod(methods);
  const effMinutes = minutes === undefined ? ctx.preferredMinutes : minutes;

  const run = () => setResult(generatePlan({
    context: { ...ctx, goal: (goal || ctx.goal) as Goal | null, preferredMinutes: effMinutes }, daysPerWeek: days, catalog: catalog.entries, caps: catalog.caps,
    method: method.config, withHistory: new Set(sesEx.map((e) => e.exercise_ref)), uuid,
  }));
  const save = async () => {
    if (!result) return;
    const r = await createProgram(store, `Generált terv – ${days} nap`, result.config, 'generated', (ref) => catalog.entries.find((e) => e.id === ref), uuid);
    navigate(`/edzesterv/${r.program.id}`);
  };

  return (
    <Page title="Terv generálása" lead="Helyben, determinisztikusan: azonos beállításokból mindig ugyanaz a terv. Semmi nem aktiválódik jóváhagyás nélkül.">
      <Panel aria-label="Beállítások">
        <PanelBody className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <label className="flex flex-col gap-1 text-xs font-semibold text-muted">Napok hetente<Select value={days} onChange={(e) => setDays(Number(e.target.value))}>{[2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>{n}</option>)}</Select></label>
          <NumberField label="Időkeret (perc)" integer allowEmpty value={effMinutes} onChange={(v) => setMinutes(v)} />
          <label className="flex flex-col gap-1 text-xs font-semibold text-muted">Cél<Select value={goal || ctx.goal || ''} onChange={(e) => setGoal(e.target.value as Goal)}><option value="">Profil szerint</option>{Object.entries(GOALS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></label>
          <div className="flex items-end"><Button className="w-full" onClick={run}>Generálás</Button></div>
          <p className="col-span-full text-xs text-muted">Módszertan: {method.name} · {catalog.caps.size} eszköztípus a leltárban · kiemelt izmok: {ctx.priorities.filter((p) => p.priority >= 2).map((p) => MUSCLES[p.muscle]).join(', ') || 'nincs'}</p>
        </PanelBody>
      </Panel>
      {result ? (
        <Panel aria-labelledby="g-prev">
          <PanelHeader><PanelTitle id="g-prev">Előnézet</PanelTitle></PanelHeader>
          <PanelBody className="flex flex-col gap-3">
            <ul className="list-disc pl-5 text-sm">{result.explanations.map((e) => <li key={e}>{e}</li>)}</ul>
            {result.compromises.length ? <div className="rounded-[var(--radius-control)] border border-warning/60 p-3 text-sm"><p className="font-semibold">Kompromisszumok</p><ul className="list-disc pl-5">{result.compromises.map((c) => <li key={c}>{c}</li>)}</ul></div> : null}
            {result.config.days.map((dd) => (
              <div key={dd.id}>
                <p className="font-semibold">{dd.label} <span className="text-sm font-normal text-muted">· kb. {Math.round(estimateDaySeconds(dd) / 60)} perc</span></p>
                <p className="text-sm text-muted">{dd.exercises.map((e) => `${catalog.entries.find((c) => c.id === e.exerciseRef)?.nameHu} ${e.workSets}×${e.repMin}–${e.repMax}`).join(' · ') || 'nincs gyakorlat'}</p>
              </div>
            ))}
            <div className="flex gap-2"><Button onClick={() => void save()}>Mentés tervként</Button><Button variant="ghost" onClick={() => setResult(null)}>Elvetés</Button></div>
            <p className="text-xs text-muted">A mentett terv piszkozat; szerkesztheted, és csak te aktiválod.</p>
          </PanelBody>
        </Panel>
      ) : null}
    </Page>
  );
}
