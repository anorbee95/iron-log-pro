import { Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useData } from '@/app/data/DataProvider';
import { useTable } from '@/app/data/useTable';
import type { BodyMeasurementsRow } from '@/data/schema/types.gen';
import { CIRCUMFERENCES, COMPOSITION, compareMeasurements, goalProgress, missingCircumferences, parseMilestones, weighInDue, weightSeries, type MeasurementDraft, type Milestone } from '@/domain/body/body';
import { formatKg, formatNumber, toLocalDate } from '@/lib/format';
import { LineChart } from '@/ui/charts/LineChart';
import { Button } from '@/ui/components/button';
import { ConfirmButton } from '@/ui/components/confirm';
import { FieldLabel, FieldMessage, Input, Select, Toggle } from '@/ui/components/field';
import { NumberField } from '@/ui/components/number-field';
import { Page } from '@/ui/components/page';
import { Panel, PanelBody, PanelHeader, PanelTitle } from '@/ui/components/panel';
import { SubNav } from '@/features/progress/shared';

const WEEKDAYS = ['hétfő', 'kedd', 'szerda', 'csütörtök', 'péntek', 'szombat', 'vasárnap'];
const MEASUREMENT_DRAFT = 'measurement';
const PROFILE_DEFAULTS = { height_cm: null, birth_year: null, experience: null, goal: null, target_weight_kg: null, target_date: null, weight_milestones: null, limitations: null, avoid_patterns: [], preferred_minutes: null, timezone: 'Europe/Budapest' };

export function BodyPage() {
  return (
    <Page title="Test" lead="Testsúly, célok és testméretek. Csak a ténylegesen mért érték jelenik meg; hiányzó napot nem pótol, BMI-t nem számol.">
      <SubNav />
      <WeightSection />
      <GoalSection />
      <MeasurementSection />
    </Page>
  );
}

function WeightSection() {
  const { store } = useData();
  const rows = useTable('weight_entries');
  const prefs = useTable('preferences');
  const today = toLocalDate(new Date());
  const [date, setDate] = useState(today);
  const [kg, setKg] = useState<number | null>(null);
  const [avg, setAvg] = useState(true);
  const [msg, setMsg] = useState<{ tone: 'success' | 'danger'; text: string } | null>(null);
  if (!rows || !prefs) return null;
  const pref = prefs[0] ?? null;
  const reminder = ((pref?.reminder_settings ?? {}) as { weightWeekday?: number | null }).weightWeekday ?? null;
  const series = weightSeries(rows);
  const sorted = [...rows].sort((a, b) => b.local_date.localeCompare(a.local_date));

  const save = async () => {
    if (!date || date > today) return setMsg({ tone: 'danger', text: 'Jövőbeli dátumra nem rögzíthető mérés.' });
    if (kg === null || kg <= 20 || kg >= 400) return setMsg({ tone: 'danger', text: 'A testsúly 20 és 400 kg között legyen.' });
    const existing = rows.find((r) => r.local_date === date);
    await store.put('weight_entries', { ...(existing ? { id: existing.id } : {}), local_date: date, kg });
    setMsg({ tone: 'success', text: existing ? `${date}: mérés javítva.` : `${date}: mérés rögzítve.` });
    setKg(null);
  };
  const setReminder = async (v: string) => {
    const base = pref ?? { theme: 'system' as const, accent: 'lime' as const, motion: 'system' as const, logo_concept: null, dashboard_order: null, hidden_cards: null, progress_step_kg: 2, auto_timer: true, coach_enabled: true, reminder_settings: null };
    await store.put('preferences', { ...base, reminder_settings: { ...((pref?.reminder_settings ?? {}) as object), weightWeekday: v ? Number(v) : null } as never });
  };

  return (
    <Panel aria-labelledby="weight">
      <PanelHeader><PanelTitle id="weight">Testsúly</PanelTitle></PanelHeader>
      <PanelBody className="flex flex-col gap-4">
        {weighInDue(rows, today, reminder) ? <p role="status" className="rounded-[var(--radius-control)] border border-accent-ink px-3 py-2 text-sm">Heti emlékeztető: ezen a héten még nincs rögzített testsúly.</p> : null}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <label className="flex flex-col gap-1 text-xs font-semibold text-muted">Dátum<Input type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} /></label>
          <NumberField label="Testsúly" suffix="kg" allowEmpty value={kg} onChange={setKg} />
          <Button className="col-span-2 sm:col-span-1" onClick={() => void save()}>Mentés</Button>
        </div>
        {msg ? <FieldMessage role="status" tone={msg.tone}>{msg.text}</FieldMessage> : null}
        <Toggle className="self-start" label="7 napos átlag" checked={avg} onChange={setAvg} />
        <LineChart title="Testsúly (kg)" unit="kg" single={!avg} series={[
          { name: 'Mért testsúly', slot: 0, points: series.map((p) => ({ date: p.date, value: p.kg })) },
          ...(avg ? [{ name: '7 napos átlag (legalább 3 mérésből)', slot: 1, dashed: true, trend: true, points: series.map((p) => ({ date: p.date, value: p.avg7 })) }] : []),
        ]} />
        <div className="flex flex-col gap-1">
          <FieldLabel htmlFor="rem">Heti emlékeztető (az alkalmazásban)</FieldLabel>
          <Select id="rem" value={reminder === null ? '' : String(reminder)} onChange={(e) => void setReminder(e.target.value)}>
            <option value="">Kikapcsolva</option>
            {WEEKDAYS.map((w, i) => <option key={w} value={i + 1}>{w}</option>)}
          </Select>
        </div>
        {sorted.length ? (
          <ul className="flex flex-col divide-y divide-line">
            {sorted.slice(0, 30).map((r) => (
              <li key={r.id} className="flex items-center gap-2 py-1">
                <button type="button" className="flex min-h-11 flex-1 items-center gap-3 text-left" onClick={() => { setDate(r.local_date); setKg(r.kg); setMsg(null); }} aria-label={`${r.local_date} javítása`}>
                  <span className="tabular-nums text-muted">{r.local_date}</span><span className="font-semibold tabular-nums">{formatKg(r.kg)}</span>
                </button>
                <ConfirmButton size="icon" aria-label={`${r.local_date} törlése`} title="Mérés törlése" description={`${r.local_date}: ${formatKg(r.kg)}. Biztosan törlöd?`} onConfirm={() => store.remove('weight_entries', r.id)}><Trash2 aria-hidden /></ConfirmButton>
              </li>
            ))}
          </ul>
        ) : <p className="text-sm text-muted">Még nincs rögzített testsúly.</p>}
      </PanelBody>
    </Panel>
  );
}

function GoalSection() {
  const { store } = useData();
  const profiles = useTable('profiles');
  const weights = useTable('weight_entries');
  const [draft, setDraft] = useState<{ target: number | null; date: string; milestones: Milestone[] } | null>(null);
  const [ms, setMs] = useState<{ label: string; kg: number | null }>({ label: '', kg: null });
  const [msg, setMsg] = useState<string | null>(null);
  if (!profiles || !weights) return null;
  const profile = profiles[0] ?? null;
  const cur = draft ?? { target: profile?.target_weight_kg ?? null, date: profile?.target_date ?? '', milestones: parseMilestones(profile?.weight_milestones) };
  const progress = goalProgress(weightSeries(weights), cur.target, cur.milestones);
  const save = async () => {
    if (cur.target !== null && (cur.target < 30 || cur.target > 300)) return setMsg('A céltestsúly 30 és 300 kg között legyen.');
    await store.put('profiles', { ...PROFILE_DEFAULTS, ...(profile ?? {}), ...(profile ? { id: profile.id } : {}), target_weight_kg: cur.target, target_date: cur.date || null, weight_milestones: cur.milestones as never } as never);
    setDraft(null);
    setMsg('Cél mentve.');
  };
  return (
    <Panel aria-labelledby="goal">
      <PanelHeader><PanelTitle id="goal">Cél és mérföldkövek</PanelTitle></PanelHeader>
      <PanelBody className="flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-3">
          <NumberField label="Céltestsúly" suffix="kg" allowEmpty value={cur.target} onChange={(v) => setDraft({ ...cur, target: v })} />
          <label className="flex flex-col gap-1 text-xs font-semibold text-muted">Céldátum<Input type="date" value={cur.date} onChange={(e) => setDraft({ ...cur, date: e.target.value })} /></label>
        </div>
        <p className="text-sm text-muted">
          {progress.last ? `Utolsó mérés: ${formatKg(progress.last.kg)} (${progress.last.date}).` : 'Még nincs mérés.'}
          {progress.remainingKg !== null ? ` A céltól ${formatNumber(Math.abs(progress.remainingKg), 1)} kg választ el.` : ''} Az alkalmazás nem ír elő fogyást vagy étrendet.
        </p>
        <ul className="flex flex-col gap-1">
          {progress.reached.map((m) => (
            <li key={m.id} className="flex items-center gap-2 text-sm">
              <span className="flex-1">{m.label}: {formatKg(m.kg)}{m.date ? ` (${m.date})` : ''} – <span className={m.reached ? 'font-semibold text-success' : 'text-muted'}>{m.reached ? 'elérve' : 'még nem'}</span></span>
              <Button variant="ghost" size="icon" aria-label={`${m.label} törlése`} onClick={() => setDraft({ ...cur, milestones: cur.milestones.filter((x) => x.id !== m.id) })}><Trash2 aria-hidden /></Button>
            </li>
          ))}
        </ul>
        <div className="grid grid-cols-[1fr_8rem_auto] items-end gap-2">
          <label className="flex flex-col gap-1 text-xs font-semibold text-muted">Mérföldkő<Input value={ms.label} onChange={(e) => setMs({ ...ms, label: e.target.value })} /></label>
          <NumberField label="kg" allowEmpty value={ms.kg} onChange={(v) => setMs({ ...ms, kg: v })} />
          <Button variant="secondary" disabled={!ms.label.trim() || ms.kg === null} onClick={() => { setDraft({ ...cur, milestones: [...cur.milestones, { id: crypto.randomUUID(), label: ms.label.trim(), kg: ms.kg ?? 0, date: null }] }); setMs({ label: '', kg: null }); }}>Hozzáadás</Button>
        </div>
        <Button className="self-start" disabled={!draft} onClick={() => void save()}>Cél mentése</Button>
        {msg ? <FieldMessage role="status">{msg}</FieldMessage> : null}
      </PanelBody>
    </Panel>
  );
}

function MeasurementSection() {
  const { store } = useData();
  const rows = useTable('body_measurements');
  const today = toLocalDate(new Date());
  const [draft, setDraft] = useState<MeasurementDraft>({ date: today, values: {} });
  const [loaded, setLoaded] = useState(false);
  const [msg, setMsg] = useState<{ tone: 'success' | 'danger' | 'muted'; text: string } | null>(null);
  const [cmpA, setCmpA] = useState('');
  const [cmpB, setCmpB] = useState('');
  const [field, setField] = useState<string>('waist_cm');
  useEffect(() => {
    void store.getDraft<MeasurementDraft>(MEASUREMENT_DRAFT).then((d) => { if (d) setDraft(d); setLoaded(true); });
  }, [store]);
  if (!rows || !loaded) return null;
  const sorted = [...rows].sort((a, b) => b.local_date.localeCompare(a.local_date));
  const set = (k: string, v: number | null) => setDraft((d) => ({ ...d, values: { ...d.values, [k]: v } }));

  const save = async () => {
    if (draft.date > today) return setMsg({ tone: 'danger', text: 'Jövőbeli dátumra nem rögzíthető mérés.' });
    const missing = missingCircumferences(draft);
    if (missing.length) {
      await store.saveDraft(MEASUREMENT_DRAFT, 'measurement', draft);
      return setMsg({ tone: 'muted', text: `Részleges mérés piszkozatként mentve ezen az eszközön. Hiányzik: ${missing.map((k) => CIRCUMFERENCES.find((c) => c.key === k)?.label.toLowerCase()).join(', ')}.` });
    }
    const existing = rows.find((r) => r.local_date === draft.date);
    const v = draft.values;
    await store.put('body_measurements', { ...(existing ? { id: existing.id } : {}), local_date: draft.date, waist_cm: v.waist_cm ?? null, chest_cm: v.chest_cm ?? null, hip_cm: v.hip_cm ?? null, arm_cm: v.arm_cm ?? null, thigh_cm: v.thigh_cm ?? null, fat_pct: v.fat_pct ?? null, muscle_kg: v.muscle_kg ?? null });
    await store.deleteDraft(MEASUREMENT_DRAFT);
    setDraft({ date: today, values: {} });
    setMsg({ tone: 'success', text: 'Teljes mérés mentve.' });
  };
  const a = sorted.find((r) => r.local_date === cmpA) ?? sorted[1];
  const b = sorted.find((r) => r.local_date === cmpB) ?? sorted[0];
  const fieldDef = [...CIRCUMFERENCES, ...COMPOSITION].find((f) => f.key === field);

  return (
    <Panel aria-labelledby="measure">
      <PanelHeader><PanelTitle id="measure">Testméretek</PanelTitle></PanelHeader>
      <PanelBody className="flex flex-col gap-4">
        <details className="rounded-[var(--radius-control)] border border-line px-3 py-2 text-sm">
          <summary className="min-h-8 cursor-pointer font-semibold">Mérési útmutató</summary>
          <ul className="mt-2 flex flex-col gap-1 text-muted">
            <li>Reggel, étkezés előtt, mindig ugyanúgy; a mérőszalag feszes, de ne vágjon be.</li>
            {CIRCUMFERENCES.map((c) => <li key={c.key}><span className="font-semibold text-text">{c.label}:</span> {c.guide}</li>)}
          </ul>
        </details>
        <label className="flex flex-col gap-1 text-xs font-semibold text-muted">Dátum<Input type="date" value={draft.date} max={today} onChange={(e) => setDraft({ ...draft, date: e.target.value })} /></label>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {CIRCUMFERENCES.map((c) => <NumberField key={c.key} label={`${c.label} (mért)`} suffix="cm" allowEmpty value={draft.values[c.key] ?? null} onChange={(v) => set(c.key, v)} />)}
        </div>
        <p className="text-sm font-semibold">Összetétel – eszköz szerinti becslés, opcionális</p>
        <div className="grid grid-cols-2 gap-3">
          {COMPOSITION.map((c) => <NumberField key={c.key} label={`${c.label} (becslés)`} suffix={c.unit} allowEmpty value={draft.values[c.key] ?? null} onChange={(v) => set(c.key, v)} />)}
        </div>
        <Button className="self-start" onClick={() => void save()}>Mérés mentése</Button>
        {msg ? <FieldMessage role="status" tone={msg.tone}>{msg.text}</FieldMessage> : null}
        <p className="text-xs text-muted">A testsúly külön, a fenti részben rögzíthető. Teljes mérés csak mind az öt körméret megadásával menthető; a részleges a készüléken piszkozat marad.</p>

        {sorted.length ? (
          <>
            <div className="flex flex-col gap-1">
              <FieldLabel htmlFor="mf">Grafikon</FieldLabel>
              <Select id="mf" value={field} onChange={(e) => setField(e.target.value)}>
                {[...CIRCUMFERENCES, ...COMPOSITION].map((f) => <option key={f.key} value={f.key}>{f.label}{'unit' in f ? ' (becslés)' : ''}</option>)}
              </Select>
            </div>
            <LineChart title={`${fieldDef?.label ?? ''}${COMPOSITION.some((c) => c.key === field) ? ' – eszköz szerinti becslés' : ''}`} unit={'unit' in (fieldDef ?? {}) ? (fieldDef as { unit: string }).unit : 'cm'} single series={[{ name: fieldDef?.label ?? '', slot: 0, ...(COMPOSITION.some((c) => c.key === field) ? { dashed: true } : {}), points: [...sorted].reverse().map((r) => ({ date: r.local_date, value: r[field as keyof BodyMeasurementsRow] as number | null })) }]} />
            {sorted.length >= 2 && a && b ? (
              <div className="flex flex-col gap-2">
                <p className="text-sm font-semibold">Összehasonlítás</p>
                <div className="grid grid-cols-2 gap-2">
                  <Select aria-label="Korábbi dátum" value={a.local_date} onChange={(e) => setCmpA(e.target.value)}>{sorted.map((r) => <option key={r.id} value={r.local_date}>{r.local_date}</option>)}</Select>
                  <Select aria-label="Későbbi dátum" value={b.local_date} onChange={(e) => setCmpB(e.target.value)}>{sorted.map((r) => <option key={r.id} value={r.local_date}>{r.local_date}</option>)}</Select>
                </div>
                <table className="w-full text-sm tabular-nums">
                  <thead className="text-left text-xs text-muted"><tr><th className="py-1">Méret</th><th>{a.local_date}</th><th>{b.local_date}</th><th>Eltérés</th></tr></thead>
                  <tbody>{compareMeasurements(a, b).map((r) => <tr key={r.key} className="border-t border-line"><td className="py-1">{r.label}</td><td>{r.from ?? '–'}</td><td>{r.to ?? '–'}</td><td>{r.diff === null ? '–' : `${r.diff > 0 ? '+' : ''}${formatNumber(r.diff, 1)}`}</td></tr>)}</tbody>
                </table>
              </div>
            ) : null}
          </>
        ) : <p className="text-sm text-muted">Még nincs teljes mérés.</p>}
      </PanelBody>
    </Panel>
  );
}
