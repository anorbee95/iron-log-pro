import { Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useData } from '@/app/data/DataProvider';
import { useTable } from '@/app/data/useTable';
import type { EquipmentRow } from '@/data/schema/types.gen';
import { achievableLoads, MACHINES, type MachineKey } from '@/domain/equipment/inventory';
import { validateEquipment, type EquipmentDraft } from '@/domain/equipment/validate';
import { plateBreakdown, nearestAchievable } from '@/engine/weights';
import { formatKg, formatNumber, parseDecimal } from '@/lib/format';
import { Button } from '@/ui/components/button';
import { EmptyState } from '@/ui/components/empty-state';
import { FieldMessage, Input, Select, Toggle } from '@/ui/components/field';
import { Page } from '@/ui/components/page';
import { Panel, PanelBody, PanelHeader, PanelTitle } from '@/ui/components/panel';

type Kind = EquipmentRow['kind'];
const KIND_LABEL: Partial<Record<Kind, string>> = {
  barbell: 'Rúd', plate: 'Tárcsa', dumbbell_fixed: 'Fix kézisúlyzó', dumbbell_handle: 'Tárcsázható kézisúlyzó-rúd', kettlebell: 'Kettlebell',
  bench: 'Pad', rack: 'Guggolóállvány', pullup_bar: 'Húzódzkodó rúd', dip_bar: 'Tolódzkodó korlát', cable: 'Csiga', machine: 'Gép', band: 'Gumiszalag',
};
type Editable = EquipmentDraft;
const BLANK: Editable = { kind: 'plate', name: '', bar_mass_kg: null, unit_weight_kg: null, quantity: 1, max_load_kg: null, increment_kg: null, supported_modes: [], constraints: null };

const DEFAULTS: Partial<Record<Kind, Partial<Editable>>> = {
  barbell: { bar_mass_kg: 20, supported_modes: ['straight'] }, plate: { unit_weight_kg: 5, quantity: 2 }, dumbbell_fixed: { unit_weight_kg: 10, quantity: 2 },
  dumbbell_handle: { bar_mass_kg: 2, quantity: 2 }, kettlebell: { unit_weight_kg: 16 }, bench: { supported_modes: ['flat'] },
  cable: { supported_modes: ['high', 'low'], max_load_kg: 60, increment_kg: 5 }, machine: { constraints: { machine: 'leg_press' }, max_load_kg: 100, increment_kg: 5 },
};

/** Short description of one inventory row, e.g. "Tárcsa 5 kg × 4". */
function describe(r: EquipmentRow): string {
  const label = KIND_LABEL[r.kind] ?? r.kind;
  switch (r.kind) {
    case 'barbell': return `${r.supported_modes.includes('ez') ? 'EZ-rúd' : 'Egyenes rúd'}, ${formatKg(r.bar_mass_kg ?? 0)}`;
    case 'plate': return `${label} ${formatKg(r.unit_weight_kg ?? 0)} × ${r.quantity}${r.supported_modes.length === 1 ? (r.supported_modes[0] === 'bar' ? ' (rúdra)' : ' (kézisúlyzóra)') : ''}`;
    case 'dumbbell_fixed': case 'kettlebell': return `${label} ${formatKg(r.unit_weight_kg ?? 0)} × ${r.quantity}`;
    case 'dumbbell_handle': return `${label} ${formatKg(r.bar_mass_kg ?? 0)} × ${r.quantity}`;
    case 'bench': return r.supported_modes.includes('incline') ? 'Állítható pad' : 'Lapos pad';
    case 'cable': return `Csiga: ${[r.supported_modes.includes('high') && 'felső', r.supported_modes.includes('low') && 'alsó'].filter(Boolean).join(' és ') || 'nincs csiga'}, max ${formatKg(r.max_load_kg ?? 0)}, lépcső ${formatKg(r.increment_kg ?? 0)}`;
    case 'machine': { const m = (r.constraints as { machine?: MachineKey } | null)?.machine; return `${m ? MACHINES[m] : 'Gép'}, max ${formatKg(r.max_load_kg ?? 0)}, lépcső ${formatKg(r.increment_kg ?? 0)}`; }
    default: return label;
  }
}


function NumberField({ label, value, onChange }: { label: string; value: number | null; onChange: (v: number | null) => void }) {
  const [text, setText] = useState(value === null ? '' : formatNumber(value, 3));
  return (
    <label className="flex flex-col gap-1 text-sm font-semibold">
      {label}
      <Input inputMode="decimal" value={text} onChange={(e) => { setText(e.target.value); onChange(parseDecimal(e.target.value)); }} />
    </label>
  );
}

function EquipmentForm({ onSave, onCancel }: { onSave: (e: Editable) => void; onCancel: () => void }) {
  const [e, setE] = useState<Editable>({ ...BLANK, ...DEFAULTS.plate });
  const [error, setError] = useState<string | null>(null);
  const set = (p: Partial<Editable>) => setE((prev) => ({ ...prev, ...p }));
  const modes = (m: string, on: boolean) => set({ supported_modes: on ? [...new Set([...e.supported_modes, m])] : e.supported_modes.filter((x) => x !== m) });
  return (
    <form className="flex flex-col gap-3 rounded-[var(--radius-control)] border border-line-strong p-3" onSubmit={(ev) => { ev.preventDefault(); const err = validateEquipment(e); setError(err); if (!err) onSave({ ...e, name: KIND_LABEL[e.kind] ?? e.kind }); }}>
      <label className="flex flex-col gap-1 text-sm font-semibold">Eszköz típusa
        <Select value={e.kind} onChange={(ev) => { const kind = ev.target.value as Kind; setE({ ...BLANK, kind, ...DEFAULTS[kind] }); setError(null); }}>
          {Object.entries(KIND_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </Select>
      </label>
      <div key={e.kind} className="grid gap-3 sm:grid-cols-3">
        {e.kind === 'barbell' ? (<>
          <label className="flex flex-col gap-1 text-sm font-semibold">Rúd fajtája
            <Select value={e.supported_modes.includes('ez') ? 'ez' : 'straight'} onChange={(ev) => set({ supported_modes: [ev.target.value] })}><option value="straight">Egyenes</option><option value="ez">EZ</option></Select>
          </label>
          <NumberField label="Saját súly (kg)" value={e.bar_mass_kg} onChange={(v) => set({ bar_mass_kg: v })} />
        </>) : null}
        {['plate', 'dumbbell_fixed', 'kettlebell'].includes(e.kind) ? <NumberField label={e.kind === 'plate' ? 'Tárcsa súlya (kg)' : 'Súly darabonként (kg)'} value={e.unit_weight_kg} onChange={(v) => set({ unit_weight_kg: v })} /> : null}
        {e.kind === 'dumbbell_handle' ? <NumberField label="Rúd súlya (kg)" value={e.bar_mass_kg} onChange={(v) => set({ bar_mass_kg: v })} /> : null}
        {['plate', 'dumbbell_fixed', 'kettlebell', 'dumbbell_handle', 'barbell'].includes(e.kind) ? (
          <NumberField label="Darabszám" value={e.quantity} onChange={(v) => set({ quantity: v ?? 0 })} />
        ) : null}
        {e.kind === 'plate' ? (
          <label className="flex flex-col gap-1 text-sm font-semibold">Mire illik
            <Select value={e.supported_modes.join(',') || 'both'} onChange={(ev) => set({ supported_modes: ev.target.value === 'both' ? [] : [ev.target.value] })}>
              <option value="both">Rúdra és kézisúlyzóra</option><option value="bar">Csak rúdra</option><option value="dumbbell">Csak kézisúlyzóra</option>
            </Select>
          </label>
        ) : null}
        {e.kind === 'bench' ? <Toggle label="Dönthető háttámla" checked={e.supported_modes.includes('incline')} onChange={(v) => set({ supported_modes: v ? ['flat', 'incline'] : ['flat'] })} /> : null}
        {e.kind === 'cable' ? (<>
          <Toggle label="Felső csiga" checked={e.supported_modes.includes('high')} onChange={(v) => modes('high', v)} />
          <Toggle label="Alsó csiga" checked={e.supported_modes.includes('low')} onChange={(v) => modes('low', v)} />
        </>) : null}
        {e.kind === 'machine' ? (
          <label className="flex flex-col gap-1 text-sm font-semibold">Gép
            <Select value={(e.constraints as { machine?: string } | null)?.machine ?? 'leg_press'} onChange={(ev) => set({ constraints: { machine: ev.target.value } })}>
              {Object.entries(MACHINES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </Select>
          </label>
        ) : null}
        {e.kind === 'cable' || e.kind === 'machine' ? (<>
          <NumberField label="Max. terhelés (kg)" value={e.max_load_kg} onChange={(v) => set({ max_load_kg: v })} />
          <NumberField label="Súlylépcső (kg)" value={e.increment_kg} onChange={(v) => set({ increment_kg: v })} />
        </>) : null}
      </div>
      {error ? <FieldMessage tone="danger" role="alert">{error}</FieldMessage> : null}
      <div className="flex gap-2"><Button type="submit">Hozzáadás</Button><Button variant="ghost" onClick={onCancel}>Mégse</Button></div>
    </form>
  );
}

type CalcTarget = 'barbell' | 'ez_bar' | 'dumbbell_pair' | 'dumbbell_single' | 'kettlebell' | 'cable_high' | 'cable_low' | 'bodyweight';
const CALC_LABEL: Record<CalcTarget, string> = {
  barbell: 'Egyenes rúd', ez_bar: 'EZ-rúd', dumbbell_pair: 'Kézisúlyzó-pár (darabonként)', dumbbell_single: 'Egy kézisúlyzó',
  kettlebell: 'Kettlebell', cable_high: 'Felső csiga', cable_low: 'Alsó csiga', bodyweight: 'Hozzáadott súly testsúlyos gyakorlathoz',
};

function loadsFor(rows: EquipmentRow[], t: CalcTarget): number[] {
  switch (t) {
    case 'dumbbell_pair': return achievableLoads(rows, 'dumbbell');
    case 'dumbbell_single': return achievableLoads(rows, 'dumbbell', { unilateral: true });
    case 'cable_high': case 'cable_low': return achievableLoads(rows, 'cable', { requirement: t });
    case 'kettlebell': return achievableLoads(rows, 'kettlebell', { unilateral: true });
    default: return achievableLoads(rows, t);
  }
}

function Calculator({ rows }: { rows: EquipmentRow[] }) {
  const [target, setTarget] = useState<CalcTarget>('barbell');
  const [text, setText] = useState('');
  const loads = useMemo(() => loadsFor(rows, target), [rows, target]);
  const wanted = parseDecimal(text);
  const below = wanted === null ? null : nearestAchievable(loads, wanted, 'down');
  const above = wanted === null ? null : nearestAchievable(loads, wanted, 'up');
  const bar = rows.find((r) => r.kind === 'barbell' && (target === 'ez_bar') === r.supported_modes.includes('ez'));
  const barPlates = rows.filter((r) => r.kind === 'plate' && (r.supported_modes.length === 0 || r.supported_modes.includes('bar'))).map((r) => ({ weightKg: r.unit_weight_kg ?? 0, count: r.quantity }));
  const perSide = (kg: number | null) => (kg !== null && bar && (target === 'barbell' || target === 'ez_bar') ? plateBreakdown(bar.bar_mass_kg ?? 0, barPlates, kg) : null);

  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm font-semibold">Eszköz<Select value={target} onChange={(e) => setTarget(e.target.value as CalcTarget)}>{Object.entries(CALC_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></label>
        <label className="flex flex-col gap-1 text-sm font-semibold">Célsúly (kg)<Input inputMode="decimal" value={text} onChange={(e) => setText(e.target.value)} placeholder="pl. 72,5" /></label>
      </div>
      {loads.length === 0 ? <p className="text-[15px] text-muted">Ehhez az eszközhöz nincs összeállítható súly a leltárban.</p> : (
        <>
          {wanted !== null ? (
            <div aria-live="polite" className="grid gap-2 sm:grid-cols-2">
              {[['Alatta', below], ['Felette', above]].map(([label, kg]) => (
                <div key={label as string} className="rounded-[var(--radius-control)] border border-line p-3">
                  <p className="text-sm text-muted">{label as string}</p>
                  <p className="type-display text-3xl">{kg === null ? '–' : formatKg(kg as number)}</p>
                  {perSide(kg as number | null) ? <p className="text-sm text-muted">Oldalanként: {perSide(kg as number)?.map((p) => formatNumber(p)).join(' + ') || 'üres rúd'}</p> : null}
                </div>
              ))}
            </div>
          ) : null}
          {wanted !== null && below !== null && above !== null && below !== wanted && above - below > 5 ? <p className="text-sm text-warning">Nagy a lépcső a két elérhető súly között ({formatKg(above - below)}).</p> : null}
          <details><summary className="cursor-pointer text-sm font-semibold">Összes elérhető súly ({loads.length})</summary>
            <p className="mt-2 text-sm text-muted">{loads.map((l) => formatNumber(l)).join(' · ')} kg</p>
          </details>
        </>
      )}
    </div>
  );
}

export function EquipmentPage() {
  const rows = useTable('equipment');
  const { store } = useData();
  const [adding, setAdding] = useState(false);
  if (!rows) return null;
  const sorted = [...rows].sort((a, b) => (KIND_LABEL[a.kind] ?? '').localeCompare(KIND_LABEL[b.kind] ?? '', 'hu') || (b.unit_weight_kg ?? 0) - (a.unit_weight_kg ?? 0));

  return (
    <Page title="Felszerelés">
      <Panel aria-labelledby="inv">
        <PanelHeader><PanelTitle id="inv">Leltár</PanelTitle></PanelHeader>
        <PanelBody className="flex flex-col gap-3">
          <p className="text-[15px] text-muted">Egyetlen felszerelésprofil. Csak a felsorolt eszközökkel végezhető gyakorlatokat ajánl a rendszer, és csak összeállítható súlyokat javasol.</p>
          {sorted.length === 0 && !adding ? <EmptyState title="Még nincs megadott eszköz">Add hozzá a rudakat, tárcsákat, kézisúlyzókat és a többi eszközt. Tárcsáknál a darabszám az összes darabot jelenti.</EmptyState> : null}
          {sorted.length ? (
            <ul className="divide-y divide-line rounded-[var(--radius-control)] border border-line">
              {sorted.map((r) => (
                <li key={r.id} className="flex items-center gap-3 px-3 py-1">
                  <span className="flex-1 text-[15px]">{describe(r)}</span>
                  <Button variant="ghost" size="icon" aria-label={`${describe(r)} törlése`} onClick={() => void store.remove('equipment', r.id)}><Trash2 /></Button>
                </li>
              ))}
            </ul>
          ) : null}
          {adding ? <EquipmentForm onCancel={() => setAdding(false)} onSave={(e) => { void store.put('equipment', e); setAdding(false); }} /> : <Button variant="secondary" className="self-start" onClick={() => setAdding(true)}>Eszköz hozzáadása</Button>}
          {!rows.some((r) => r.kind === 'rack') ? <p className="text-sm text-muted">Nincs guggolóállvány: az állványt igénylő gyakorlatok (pl. guggolás rúddal, fekvenyomás) nem kerülnek ajánlásra.</p> : null}
        </PanelBody>
      </Panel>
      <Panel aria-labelledby="calc">
        <PanelHeader><PanelTitle id="calc">Súlykalkulátor</PanelTitle></PanelHeader>
        <PanelBody><Calculator rows={rows} /></PanelBody>
      </Panel>
    </Page>
  );
}
