import { useState } from 'react';
import { useData } from '@/app/data/DataProvider';
import { useTable } from '@/app/data/useTable';
import { validateProfile, type ProfileFields } from '@/domain/profile/validate';
import { MUSCLES, PATTERNS, type Muscle, type Pattern } from '@/domain/exercise/taxonomy';
import { EXPERIENCE, GOALS } from '@/domain/profile/generator-context';
import { cn } from '@/lib/cn';
import { Button } from '@/ui/components/button';
import { FieldMessage, Select, Textarea } from '@/ui/components/field';
import { NumberField } from '@/ui/components/number-field';
import { Page } from '@/ui/components/page';
import { Panel, PanelBody, PanelHeader, PanelTitle } from '@/ui/components/panel';

type ProfileDraft = ProfileFields;
const EMPTY: ProfileDraft = { height_cm: null, birth_year: null, experience: null, goal: null, target_weight_kg: null, target_date: null, weight_milestones: null, limitations: null, avoid_patterns: [], preferred_minutes: null, timezone: 'Europe/Budapest' };
const PRIORITY_LABEL = ['Nincs', 'Alacsony', 'Közepes', 'Kiemelt'];


export function ProfilePage() {
  const profiles = useTable('profiles');
  const priorities = useTable('muscle_priorities');
  const { store } = useData();
  const [draft, setDraft] = useState<ProfileDraft | null>(null);
  const [msg, setMsg] = useState<{ tone: 'success' | 'danger'; text: string } | null>(null);
  if (!profiles || !priorities) return null;
  const existing = profiles[0] ?? null;
  const p = draft ?? (existing ? { ...EMPTY, ...existing } : EMPTY);
  const set = (patch: Partial<ProfileDraft>) => { setDraft({ ...p, ...patch }); setMsg(null); };
  const year = new Date().getFullYear();

  const save = async () => {
    const errors = validateProfile(p, year);
    if (errors.length) return setMsg({ tone: 'danger', text: errors.join(' ') });
    await store.put('profiles', { ...p, limitations: p.limitations?.trim() || null, ...(existing ? { id: existing.id } : {}) });
    setDraft(null);
    setMsg({ tone: 'success', text: 'Profil mentve.' });
  };

  const setPriority = (muscle: Muscle, patch: { priority?: number; target_min_sets?: number | null; target_max_sets?: number | null }) => {
    const row = priorities.find((r) => r.muscle_id === muscle);
    void store.put('muscle_priorities', { priority: 0, target_min_sets: null, target_max_sets: null, ...(row ?? {}), ...patch, muscle_id: muscle });
  };

  return (
    <Page title="Profil és célok" lead="Minden mező opcionális. A generátor és a tervellenőrzés ezeket használja.">
      <Panel aria-labelledby="pf-basic">
        <PanelHeader><PanelTitle id="pf-basic">Alapadatok és cél</PanelTitle></PanelHeader>
        <PanelBody className="flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <NumberField label="Magasság" suffix="cm" allowEmpty value={p.height_cm} onChange={(v) => set({ height_cm: v })} />
            <NumberField label="Születési év" integer allowEmpty value={p.birth_year} onChange={(v) => set({ birth_year: v })} />
            <NumberField label="Céltestsúly" suffix="kg" allowEmpty value={p.target_weight_kg} onChange={(v) => set({ target_weight_kg: v })} />
            <NumberField label="Edzésidő" suffix="perc" integer allowEmpty value={p.preferred_minutes} onChange={(v) => set({ preferred_minutes: v })} />
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="flex flex-col gap-1 text-sm font-semibold">Edzéscél
              <Select value={p.goal ?? ''} onChange={(e) => set({ goal: (e.target.value || null) as ProfileDraft['goal'] })}><option value="">Nincs megadva</option>{Object.entries(GOALS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
            </label>
            <label className="flex flex-col gap-1 text-sm font-semibold">Tapasztalat
              <Select value={p.experience ?? ''} onChange={(e) => set({ experience: (e.target.value || null) as ProfileDraft['experience'] })}><option value="">Nincs megadva</option>{Object.entries(EXPERIENCE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
            </label>
            <label className="flex flex-col gap-1 text-sm font-semibold">Céldátum
              <input type="date" className="h-11 rounded-[var(--radius-control)] border border-line-strong bg-bg px-3 text-base" value={p.target_date ?? ''} onChange={(e) => set({ target_date: e.target.value || null })} />
            </label>
          </div>
        </PanelBody>
      </Panel>

      <Panel aria-labelledby="pf-limits">
        <PanelHeader><PanelTitle id="pf-limits">Korlátozások</PanelTitle></PanelHeader>
        <PanelBody className="flex flex-col gap-3">
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-sm font-semibold">Kerülendő mozgásminták</legend>
            <div className="flex flex-wrap gap-1.5">
              {(Object.entries(PATTERNS) as [Pattern, string][]).map(([k, v]) => {
                const on = p.avoid_patterns.includes(k);
                return <button key={k} type="button" aria-pressed={on} onClick={() => set({ avoid_patterns: on ? p.avoid_patterns.filter((x) => x !== k) : [...p.avoid_patterns, k] })}
                  className={cn('min-h-11 rounded-[var(--radius-control)] border px-3 text-sm', on ? 'border-accent-ink bg-raised text-text' : 'border-line text-muted')}>{v}</button>;
              })}
            </div>
          </fieldset>
          <label className="flex flex-col gap-1 text-sm font-semibold">Megjegyzés<Textarea value={p.limitations ?? ''} onChange={(e) => set({ limitations: e.target.value })} /></label>
          <FieldMessage>Ez nem orvosi értékelés: a kerülendő mozgásokat a rendszer egyszerűen nem javasolja.</FieldMessage>
          <div className="flex gap-2"><Button onClick={() => void save()}>Mentés</Button></div>
          {msg ? <FieldMessage role="status" tone={msg.tone}>{msg.text}</FieldMessage> : null}
        </PanelBody>
      </Panel>

      <Panel aria-labelledby="pf-prio">
        <PanelHeader><PanelTitle id="pf-prio">Izomprioritások</PanelTitle></PanelHeader>
        <PanelBody>
          <p className="mb-3 text-sm text-muted">Heti közvetlen sorozatcél (opcionális). A változás azonnal mentődik.</p>
          <ul className="divide-y divide-line">
            {(Object.entries(MUSCLES) as [Muscle, string][]).map(([m, label]) => {
              const row = priorities.find((r) => r.muscle_id === m);
              return (
                <li key={m} className="grid grid-cols-[1fr_auto] items-end gap-2 py-2 sm:grid-cols-[1fr_10rem_6rem_6rem]">
                  <span className="pb-3 font-medium">{label}</span>
                  <Select aria-label={`${label} prioritása`} value={row?.priority ?? 0} onChange={(e) => setPriority(m, { priority: Number(e.target.value) })}>
                    {PRIORITY_LABEL.map((t, i) => <option key={t} value={i}>{t}</option>)}
                  </Select>
                  <NumberField label="Min. sorozat" integer allowEmpty value={row?.target_min_sets ?? null} onChange={(v) => setPriority(m, { target_min_sets: v })} />
                  <NumberField label="Max. sorozat" integer allowEmpty value={row?.target_max_sets ?? null} onChange={(v) => setPriority(m, { target_max_sets: v })} />
                </li>
              );
            })}
          </ul>
        </PanelBody>
      </Panel>
    </Page>
  );
}
