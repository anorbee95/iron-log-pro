import { InfoLink } from '@/features/knowledge/InfoLink';
import { useState } from 'react';
import { useData } from '@/app/data/DataProvider';
import { useTable } from '@/app/data/useTable';
import { RIR_VALUES } from '@/data/schema/model';
import { activeMethod, saveCustomMethod, selectMethod } from '@/domain/program/method-repo';
import type { Rir } from '@/domain/program/types';
import { PRESETS, validateMethod, type MethodConfig, type PresetKey } from '@/engine/method';
import { cn } from '@/lib/cn';
import { formatNumber } from '@/lib/format';
import { Button } from '@/ui/components/button';
import { FieldMessage, Select, Toggle } from '@/ui/components/field';
import { NumberField } from '@/ui/components/number-field';
import { Page } from '@/ui/components/page';
import { Panel, PanelBody, PanelHeader, PanelTitle } from '@/ui/components/panel';
import { Segmented } from '@/ui/components/segmented';

export function MethodPage() {
  const rows = useTable('method_profiles');
  const prefs = useTable('preferences');
  const { store } = useData();
  const [draft, setDraft] = useState<MethodConfig | null>(null);
  const [msg, setMsg] = useState<{ tone: 'success' | 'danger'; text: string } | null>(null);
  if (!rows || !prefs) return null;
  const active = activeMethod(rows);
  const custom = rows.find((r) => r.kind === 'custom') ?? null;
  const pref = prefs[0] ?? null;
  const coachOn = pref?.coach_enabled ?? true;
  const cfg = draft ?? active.config;
  const set = (p: Partial<MethodConfig>) => { setDraft({ ...cfg, ...p }); setMsg(null); };
  const setLength = (n: number) => set({ cycleLengthWeeks: n, rirByWeek: Array.from({ length: n }, (_, i) => cfg.rirByWeek[i] ?? cfg.rirByWeek.at(-1) ?? '2') as Rir[] });

  const save = async () => {
    const errors = validateMethod(cfg);
    if (errors.length) return setMsg({ tone: 'danger', text: errors.join(' ') });
    if (!custom) return;
    await saveCustomMethod(store, custom, cfg);
    setDraft(null);
    setMsg({ tone: 'success', text: 'A saját profil mentve. A korábbi ajánlások a régi szabályverziót őrzik.' });
  };

  return (
    <Page title="Módszertan" actions={<InfoLink slug="dupla-progresszio" label="Dupla progresszió" />} lead="Négy előre beállított profil és egy saját. Az alapértékek mérnöki kiindulópontok, nem orvosi előírások.">
      <Panel aria-labelledby="m-pick">
        <PanelHeader><PanelTitle id="m-pick">Aktív profil</PanelTitle></PanelHeader>
        <PanelBody className="flex flex-col gap-3">
          <div role="radiogroup" aria-label="Módszertani profil" className="grid gap-2 sm:grid-cols-5">
            {([...Object.keys(PRESETS), 'custom'] as (PresetKey | 'custom')[]).map((k) => (
              <button key={k} type="button" role="radio" aria-checked={active.key === k} onClick={() => { setDraft(null); void selectMethod(store, rows, k); }}
                className={cn('min-h-11 rounded-[var(--radius-control)] border px-3 py-2 text-left text-sm', active.key === k ? 'border-accent-ink bg-raised font-semibold' : 'border-line text-muted')}>
                {k === 'custom' ? 'Saját profil' : PRESETS[k].name}
              </button>
            ))}
          </div>
          <Toggle label="Iron Coach ajánlások" checked={coachOn} onChange={(v) => void store.put('preferences', { ...(pref ?? { theme: 'system', accent: 'lime', motion: 'system', logo_concept: 'pulse', dashboard_order: null, hidden_cards: null, progress_step_kg: 2, auto_timer: true, reminder_settings: null }), coach_enabled: v })} className="self-start" />
          {!coachOn ? <FieldMessage>Kikapcsolva nem készül új ajánlás; a korábbiak története megmarad.</FieldMessage> : null}
        </PanelBody>
      </Panel>

      <Panel aria-labelledby="m-params">
        <PanelHeader><PanelTitle id="m-params">{active.key === 'custom' ? 'Saját profil beállításai' : `${active.name} – értékek`}</PanelTitle></PanelHeader>
        <PanelBody className="flex flex-col gap-4">
          {active.key !== 'custom' ? <FieldMessage>Az előre beállított profil nem szerkeszthető. Válaszd a „Saját profil”-t a módosításhoz.</FieldMessage> : null}
          <fieldset disabled={active.key !== 'custom'} className="flex flex-col gap-4 disabled:opacity-70">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <NumberField label="Ciklushossz (hét)" integer value={cfg.cycleLengthWeeks} onChange={(v) => v && v >= 2 && v <= 16 && setLength(v)} />
              <NumberField label="Munkasorozat" integer value={cfg.workSets} onChange={(v) => v !== null && set({ workSets: v })} />
              <NumberField label="Ismétlés min" integer value={cfg.repMin} onChange={(v) => v !== null && set({ repMin: v })} />
              <NumberField label="Ismétlés max" integer value={cfg.repMax} onChange={(v) => v !== null && set({ repMax: v })} />
            </div>
            <div className="flex flex-col gap-1">
              <span className="flex items-center text-sm font-semibold">Heti RIR-cél<InfoLink slug="rir" label="RIR" /></span>
              <div className="flex flex-wrap gap-2">
                {cfg.rirByWeek.map((r, i) => (
                  <label key={i} className="flex flex-col gap-1 text-xs text-muted">{i + 1}. hét
                    <Select className="w-20" value={r} onChange={(e) => set({ rirByWeek: cfg.rirByWeek.map((x, k) => (k === i ? (e.target.value as Rir) : x)) })}>{RIR_VALUES.map((v) => <option key={v} value={v}>{v}</option>)}</Select>
                  </label>
                ))}
              </div>
            </div>
            <div className="flex flex-col gap-2">
              <span className="text-sm font-semibold">Súlylépcső</span>
              <Segmented label="Súlylépcső" value={[1, 2, 4].includes(cfg.incrementKg) ? String(cfg.incrementKg) : 'custom'} onChange={(v) => set({ incrementKg: v === 'custom' ? 2.5 : Number(v) })}
                options={[{ value: '1', label: '1 kg' }, { value: '2', label: '2 kg' }, { value: '4', label: '4 kg' }, { value: 'custom', label: 'Egyedi' }]} />
              {![1, 2, 4].includes(cfg.incrementKg) ? <NumberField label="Egyedi lépcső (kg)" value={cfg.incrementKg} onChange={(v) => v !== null && set({ incrementKg: v })} className="max-w-48" /> : null}
            </div>
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-1"><Toggle label="Tervezett deload az utolsó héten" checked={cfg.deload.enabled} onChange={(v) => set({ deload: { ...cfg.deload, enabled: v } })} className="self-start" /><InfoLink slug="deload" label="Deload" /></div>
              <div className="grid grid-cols-3 gap-3">
                <NumberField label="Deload volumen (szorzó)" value={cfg.deload.volumeFactor} onChange={(v) => v !== null && set({ deload: { ...cfg.deload, volumeFactor: v } })} />
                <NumberField label="Deload súly (szorzó)" value={cfg.deload.loadFactor} onChange={(v) => v !== null && set({ deload: { ...cfg.deload, loadFactor: v } })} />
                <label className="flex flex-col gap-1 text-xs font-semibold text-muted">Deload RIR<Select value={cfg.deload.rir} onChange={(e) => set({ deload: { ...cfg.deload, rir: e.target.value as Rir } })}>{RIR_VALUES.map((v) => <option key={v} value={v}>{v}</option>)}</Select></label>
              </div>
            </div>
            <details>
              <summary className="cursor-pointer text-sm font-semibold">Haladó paraméterek</summary>
              <div className="mt-2 grid grid-cols-3 gap-3">
                <NumberField label="Trendhez szükséges edzés" integer value={cfg.trendMinSessions} onChange={(v) => v !== null && set({ trendMinSessions: v })} />
                <NumberField label="Előzetes jelzés (edzés)" integer value={cfg.preliminaryMinSessions} onChange={(v) => v !== null && set({ preliminaryMinSessions: v })} />
                <NumberField label="Csökkentés (%)" value={cfg.reductionPct} onChange={(v) => v !== null && set({ reductionPct: v })} />
              </div>
            </details>
          </fieldset>
          {active.key === 'custom' ? <div className="flex items-center gap-2"><Button disabled={!draft} onClick={() => void save()}>Mentés</Button><span className="text-xs text-muted">Szabályverzió: {custom?.rule_version}</span></div> : <p className="text-xs text-muted">Szabályverzió: {active.ruleVersion} · lépcső {formatNumber(cfg.incrementKg)} kg</p>}
          {msg ? <FieldMessage role="status" tone={msg.tone}>{msg.text}</FieldMessage> : null}
        </PanelBody>
      </Panel>
    </Page>
  );
}
