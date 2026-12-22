import { Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { useData } from '@/app/data/DataProvider';
import { useTable } from '@/app/data/useTable';
import type { FoodsRow } from '@/data/schema/types.gen';
import { ACTIVITY_KINDS, dayActivity, dayNutrition, deviationText, hydrationOn, scaleFood, sum, targetOn, times, type Nutrients } from '@/domain/lifestyle/lifestyle';
import { formatNumber, toLocalDate } from '@/lib/format';
import { Button } from '@/ui/components/button';
import { ConfirmButton } from '@/ui/components/confirm';
import { FieldLabel, FieldMessage, Input, Select } from '@/ui/components/field';
import { NumberField } from '@/ui/components/number-field';
import { Page } from '@/ui/components/page';
import { Panel, PanelBody, PanelHeader, PanelTitle } from '@/ui/components/panel';
import { Segmented } from '@/ui/components/segmented';

type Tab = 'log' | 'foods' | 'meals' | 'targets' | 'activity';
const fmt = (n: Nutrients) => `${formatNumber(n.energy_kcal, 0)} kcal · F ${formatNumber(n.protein_g, 1)} g · Sz ${formatNumber(n.carbs_g, 1)} g · Zs ${formatNumber(n.fat_g, 1)} g`;

const TABS: Tab[] = ['log', 'foods', 'meals', 'targets', 'activity'];

export function NutritionPage() {
  const [params] = useSearchParams();
  const initial = params.get('tab');
  const [tab, setTab] = useState<Tab>(TABS.includes(initial as Tab) ? (initial as Tab) : 'log');
  const [date, setDate] = useState(toLocalDate(new Date()));
  return (
    <Page title="Táplálkozás és aktivitás" lead="Kézi rögzítés, saját ételekkel és célokkal. Külső ételadatbázis és automatikus megszorítás nincs; az eltérés nem büntetés.">
      <Segmented label="Rész" value={tab} onChange={setTab} options={[{ value: 'log', label: 'Napló' }, { value: 'foods', label: 'Ételek' }, { value: 'meals', label: 'Étkezések' }, { value: 'targets', label: 'Célok' }, { value: 'activity', label: 'Mozgás' }]} />
      {tab === 'log' || tab === 'activity' ? <label className="flex flex-col gap-1 text-xs font-semibold text-muted">Nap<Input type="date" value={date} max={toLocalDate(new Date())} onChange={(e) => setDate(e.target.value)} /></label> : null}
      {tab === 'log' ? <LogTab date={date} /> : tab === 'foods' ? <FoodsTab /> : tab === 'meals' ? <MealsTab /> : tab === 'targets' ? <TargetsTab /> : <ActivityTab date={date} />}
    </Page>
  );
}

function LogTab({ date }: { date: string }) {
  const { store } = useData();
  const foods = useTable('foods');
  const meals = useTable('meal_templates');
  const items = useTable('meal_template_items');
  const entries = useTable('nutrition_entries');
  const targets = useTable('nutrition_targets');
  const [mode, setMode] = useState<'food' | 'meal' | 'manual'>('food');
  const [foodId, setFoodId] = useState('');
  const [mealId, setMealId] = useState('');
  const [amount, setAmount] = useState<number | null>(null);
  const [label, setLabel] = useState('');
  const [manual, setManual] = useState<Nutrients>({ energy_kcal: 0, protein_g: 0, carbs_g: 0, fat_g: 0 });
  const [msg, setMsg] = useState<string | null>(null);
  if (!foods || !meals || !items || !entries || !targets) return null;
  const food = foods.find((f) => f.id === foodId);
  const mealTotal = sum(items.filter((i) => i.template_id === mealId && i.deleted_at === null));
  const preview: Nutrients | null = mode === 'food' ? (food && amount ? scaleFood(food, amount) : null) : mode === 'meal' ? (mealId && amount ? times(mealTotal, amount) : null) : manual;
  const day = dayNutrition(entries, date);
  const target = targetOn(targets, date);
  const list = entries.filter((e) => e.local_date === date).sort((a, b) => a.created_at.localeCompare(b.created_at));

  const add = async () => {
    if (!preview || (mode !== 'manual' && !amount)) return setMsg('Válassz ételt vagy étkezést és add meg a mennyiséget.');
    const name = mode === 'food' ? food?.name ?? null : mode === 'meal' ? meals.find((m) => m.id === mealId)?.name ?? null : label.trim() || 'Kézi bejegyzés';
    await store.put('nutrition_entries', { local_date: date, meal_label: name, food_id: mode === 'food' ? foodId : null, template_id: mode === 'meal' ? mealId : null, amount: mode === 'manual' ? null : amount, ...preview, note: null });
    setAmount(null);
    setMsg(`Rögzítve: ${name}.`);
  };

  return (
    <>
      <Panel aria-labelledby="day-sum">
        <PanelHeader><PanelTitle id="day-sum">Napi összesítő</PanelTitle></PanelHeader>
        <PanelBody className="flex flex-col gap-1 text-sm">
          {day.count === 0 ? <p className="text-muted">Erre a napra nincs rögzített étkezés – ez nem jelent nullát.</p> : <p className="font-semibold">{fmt(day)}</p>}
          {target ? (
            <p className="text-muted">Saját cél ({target.effective_date}-tól): {formatNumber(target.energy_kcal ?? 0, 0)} kcal, {formatNumber(target.protein_g ?? 0, 0)} g fehérje.{day.count ? ` ${[deviationText(day.energy_kcal, target.energy_kcal, 'kcal'), deviationText(day.protein_g, target.protein_g, 'g fehérje')].filter(Boolean).join('; ')}.` : ''}</p>
          ) : <p className="text-muted">Nincs beállított cél (nem kötelező).</p>}
        </PanelBody>
      </Panel>
      <Panel aria-labelledby="add-entry">
        <PanelHeader><PanelTitle id="add-entry">Bejegyzés hozzáadása</PanelTitle></PanelHeader>
        <PanelBody className="flex flex-col gap-3">
          <Segmented label="Forrás" value={mode} onChange={setMode} options={[{ value: 'food', label: 'Saját étel' }, { value: 'meal', label: 'Étkezés' }, { value: 'manual', label: 'Kézi' }]} />
          {mode === 'food' ? (
            foods.length === 0 ? <p className="text-sm text-muted">Előbb vegyél fel saját ételt az Ételek fülön, vagy használd a kézi bevitelt.</p> : (
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1"><FieldLabel htmlFor="food">Étel</FieldLabel><Select id="food" value={foodId} onChange={(e) => setFoodId(e.target.value)}><option value="">Válassz…</option>{foods.map((f) => <option key={f.id} value={f.id}>{f.name} ({formatNumber(f.serving_size)} {f.serving_unit})</option>)}</Select></div>
                <NumberField label={`Mennyiség${food ? ` (${food.serving_unit})` : ''}`} allowEmpty value={amount} onChange={setAmount} />
              </div>
            )
          ) : mode === 'meal' ? (
            meals.length === 0 ? <p className="text-sm text-muted">Még nincs mentett étkezés.</p> : (
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1"><FieldLabel htmlFor="meal">Étkezés</FieldLabel><Select id="meal" value={mealId} onChange={(e) => setMealId(e.target.value)}><option value="">Válassz…</option>{meals.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</Select></div>
                <NumberField label="Adag (szorzó)" allowEmpty value={amount} onChange={setAmount} />
              </div>
            )
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              <label className="col-span-2 flex flex-col gap-1 text-xs font-semibold text-muted sm:col-span-1">Megnevezés<Input value={label} onChange={(e) => setLabel(e.target.value)} /></label>
              <NumberField label="kcal" value={manual.energy_kcal} onChange={(v) => setManual({ ...manual, energy_kcal: v ?? 0 })} />
              <NumberField label="Fehérje (g)" value={manual.protein_g} onChange={(v) => setManual({ ...manual, protein_g: v ?? 0 })} />
              <NumberField label="Szénhidrát (g)" value={manual.carbs_g} onChange={(v) => setManual({ ...manual, carbs_g: v ?? 0 })} />
              <NumberField label="Zsír (g)" value={manual.fat_g} onChange={(v) => setManual({ ...manual, fat_g: v ?? 0 })} />
            </div>
          )}
          {preview && mode !== 'manual' ? <p className="text-sm text-muted">Számolt érték: {fmt(preview)}</p> : null}
          <Button className="self-start" onClick={() => void add()}>Hozzáadás</Button>
          {msg ? <FieldMessage role="status">{msg}</FieldMessage> : null}
        </PanelBody>
      </Panel>
      {list.length ? (
        <Panel aria-labelledby="entries">
          <PanelHeader><PanelTitle id="entries">Bejegyzések</PanelTitle></PanelHeader>
          <PanelBody>
            <ul className="flex flex-col divide-y divide-line">
              {list.map((e) => (
                <li key={e.id} className="flex items-center gap-2 py-1 text-sm">
                  <span className="min-w-0 flex-1"><span className="font-semibold">{e.meal_label ?? 'Bejegyzés'}</span>{e.amount ? ` × ${formatNumber(e.amount)}` : ''}<span className="block text-muted">{fmt(sum([e]))}</span></span>
                  <ConfirmButton size="icon" aria-label="Bejegyzés törlése" title="Bejegyzés törlése" description="Biztosan törlöd ezt a bejegyzést?" onConfirm={() => store.remove('nutrition_entries', e.id)}><Trash2 aria-hidden /></ConfirmButton>
                </li>
              ))}
            </ul>
          </PanelBody>
        </Panel>
      ) : null}
    </>
  );
}

const EMPTY_FOOD = { name: '', serving_unit: 'g', serving_size: 100 as number | null, energy_kcal: null as number | null, protein_g: null as number | null, carbs_g: null as number | null, fat_g: null as number | null };

function FoodsTab() {
  const { store } = useData();
  const foods = useTable('foods');
  const [f, setF] = useState<typeof EMPTY_FOOD & { id?: string }>(EMPTY_FOOD);
  const [msg, setMsg] = useState<{ tone: 'success' | 'danger'; text: string } | null>(null);
  if (!foods) return null;
  const save = async () => {
    if (!f.name.trim() || !f.serving_unit.trim() || !f.serving_size || f.serving_size <= 0) return setMsg({ tone: 'danger', text: 'Adj meg nevet, egységet és pozitív adagméretet.' });
    if ([f.energy_kcal, f.protein_g, f.carbs_g, f.fat_g].some((v) => v !== null && v < 0)) return setMsg({ tone: 'danger', text: 'A tápértékek nem lehetnek negatívak.' });
    await store.put('foods', { ...(f.id ? { id: f.id } : {}), name: f.name.trim(), serving_unit: f.serving_unit.trim(), serving_size: f.serving_size, energy_kcal: f.energy_kcal, protein_g: f.protein_g, carbs_g: f.carbs_g, fat_g: f.fat_g });
    setMsg({ tone: 'success', text: f.id ? 'Étel módosítva. A korábbi bejegyzések értéke nem változik.' : 'Étel mentve.' });
    setF(EMPTY_FOOD);
  };
  return (
    <Panel aria-labelledby="foods">
      <PanelHeader><PanelTitle id="foods">Saját ételek</PanelTitle></PanelHeader>
      <PanelBody className="flex flex-col gap-3">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <label className="col-span-2 flex flex-col gap-1 text-xs font-semibold text-muted">Név<Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
          <NumberField label="Adagméret" allowEmpty value={f.serving_size} onChange={(v) => setF({ ...f, serving_size: v })} />
          <label className="flex flex-col gap-1 text-xs font-semibold text-muted">Egység<Input value={f.serving_unit} onChange={(e) => setF({ ...f, serving_unit: e.target.value })} /></label>
          <NumberField label="kcal / adag" allowEmpty value={f.energy_kcal} onChange={(v) => setF({ ...f, energy_kcal: v })} />
          <NumberField label="Fehérje (g)" allowEmpty value={f.protein_g} onChange={(v) => setF({ ...f, protein_g: v })} />
          <NumberField label="Szénhidrát (g)" allowEmpty value={f.carbs_g} onChange={(v) => setF({ ...f, carbs_g: v })} />
          <NumberField label="Zsír (g)" allowEmpty value={f.fat_g} onChange={(v) => setF({ ...f, fat_g: v })} />
        </div>
        <Button className="self-start" onClick={() => void save()}>{f.id ? 'Módosítás mentése' : 'Étel mentése'}</Button>
        {msg ? <FieldMessage role="status" tone={msg.tone}>{msg.text}</FieldMessage> : null}
        <ul className="flex flex-col divide-y divide-line">
          {foods.map((x) => (
            <li key={x.id} className="flex items-center gap-2 py-1 text-sm">
              <button type="button" className="min-h-11 min-w-0 flex-1 text-left" onClick={() => setF({ id: x.id, name: x.name, serving_unit: x.serving_unit, serving_size: x.serving_size, energy_kcal: x.energy_kcal, protein_g: x.protein_g, carbs_g: x.carbs_g, fat_g: x.fat_g })}>
                <span className="font-semibold">{x.name}</span><span className="block text-muted">{formatNumber(x.serving_size)} {x.serving_unit}: {fmt(sum([x]))}</span>
              </button>
              <ConfirmButton size="icon" aria-label={`${x.name} törlése`} title="Étel törlése" description="A korábbi bejegyzések megmaradnak a rögzített értékükkel." onConfirm={() => store.remove('foods', x.id)}><Trash2 aria-hidden /></ConfirmButton>
            </li>
          ))}
        </ul>
      </PanelBody>
    </Panel>
  );
}

function MealsTab() {
  const { store } = useData();
  const foods = useTable('foods');
  const meals = useTable('meal_templates');
  const items = useTable('meal_template_items');
  const [name, setName] = useState('');
  const [rows, setRows] = useState<{ foodId: string; qty: number | null }[]>([{ foodId: '', qty: null }]);
  const [msg, setMsg] = useState<string | null>(null);
  if (!foods || !meals || !items) return null;
  const byId = new Map<string, FoodsRow>(foods.map((f) => [f.id, f]));
  const valid = rows.filter((r) => byId.has(r.foodId) && r.qty && r.qty > 0);
  const save = async () => {
    if (!name.trim() || !valid.length) return setMsg('Adj nevet és legalább egy ételt mennyiséggel.');
    const id = store.ctx.uuid();
    type Item = Parameters<typeof store.putBatch>[0][number];
    await store.putBatch([
      { table: 'meal_templates', data: { id, name: name.trim() } },
      ...valid.map((r): Item => ({ table: 'meal_template_items', data: { template_id: id, food_id: r.foodId, quantity: r.qty ?? 0, ...scaleFood(byId.get(r.foodId) as FoodsRow, r.qty ?? 0) } })),
    ]);
    setName(''); setRows([{ foodId: '', qty: null }]); setMsg('Étkezés mentve.');
  };
  return (
    <Panel aria-labelledby="meals">
      <PanelHeader><PanelTitle id="meals">Mentett étkezések</PanelTitle></PanelHeader>
      <PanelBody className="flex flex-col gap-3">
        {foods.length === 0 ? <p className="text-sm text-muted">Étkezéshez előbb saját ételekre van szükség.</p> : (
          <>
            <label className="flex flex-col gap-1 text-xs font-semibold text-muted">Név<Input value={name} onChange={(e) => setName(e.target.value)} /></label>
            {rows.map((r, i) => (
              <div key={i} className="grid grid-cols-[1fr_7rem] gap-2">
                <Select aria-label={`${i + 1}. étel`} value={r.foodId} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, foodId: e.target.value } : x)))}><option value="">Étel…</option>{foods.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</Select>
                <NumberField label={byId.get(r.foodId)?.serving_unit ?? 'mennyiség'} allowEmpty value={r.qty} onChange={(v) => setRows(rows.map((x, j) => (j === i ? { ...x, qty: v } : x)))} />
              </div>
            ))}
            <Button variant="ghost" className="self-start" onClick={() => setRows([...rows, { foodId: '', qty: null }])}>+ Étel</Button>
            {valid.length ? <p className="text-sm text-muted">Összesen: {fmt(sum(valid.map((r) => scaleFood(byId.get(r.foodId) as FoodsRow, r.qty ?? 0))))}</p> : null}
            <Button className="self-start" onClick={() => void save()}>Étkezés mentése</Button>
            {msg ? <FieldMessage role="status">{msg}</FieldMessage> : null}
          </>
        )}
        <ul className="flex flex-col divide-y divide-line">
          {meals.map((m) => (
            <li key={m.id} className="flex items-center gap-2 py-1 text-sm">
              <span className="min-w-0 flex-1"><span className="font-semibold">{m.name}</span><span className="block text-muted">{fmt(sum(items.filter((i) => i.template_id === m.id)))}</span></span>
              <ConfirmButton size="icon" aria-label={`${m.name} törlése`} title="Étkezés törlése" description="A korábbi bejegyzések megmaradnak." onConfirm={() => store.remove('meal_templates', m.id)}><Trash2 aria-hidden /></ConfirmButton>
            </li>
          ))}
        </ul>
      </PanelBody>
    </Panel>
  );
}

function TargetsTab() {
  const { store } = useData();
  const targets = useTable('nutrition_targets');
  const [t, setT] = useState<{ date: string; kcal: number | null; p: number | null; c: number | null; f: number | null }>({ date: toLocalDate(new Date()), kcal: null, p: null, c: null, f: null });
  const [msg, setMsg] = useState<string | null>(null);
  if (!targets) return null;
  const save = async () => {
    if ([t.kcal, t.p, t.c, t.f].every((v) => v === null)) return setMsg('Legalább egy célértéket adj meg.');
    const existing = targets.find((x) => x.effective_date === t.date);
    await store.put('nutrition_targets', { ...(existing ? { id: existing.id } : {}), effective_date: t.date, energy_kcal: t.kcal, protein_g: t.p, carbs_g: t.c, fat_g: t.f });
    setMsg(`Cél mentve ${t.date}-tól.`);
  };
  return (
    <Panel aria-labelledby="targets">
      <PanelHeader><PanelTitle id="targets">Saját célok (opcionális)</PanelTitle></PanelHeader>
      <PanelBody className="flex flex-col gap-3">
        <p className="text-sm text-muted">A célt te állítod be; az alkalmazás nem számol ki és nem ír elő étrendet.</p>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          <label className="col-span-2 flex flex-col gap-1 text-xs font-semibold text-muted sm:col-span-1">Érvényes ettől<Input type="date" value={t.date} onChange={(e) => setT({ ...t, date: e.target.value })} /></label>
          <NumberField label="kcal" allowEmpty value={t.kcal} onChange={(v) => setT({ ...t, kcal: v })} />
          <NumberField label="Fehérje (g)" allowEmpty value={t.p} onChange={(v) => setT({ ...t, p: v })} />
          <NumberField label="Szénhidrát (g)" allowEmpty value={t.c} onChange={(v) => setT({ ...t, c: v })} />
          <NumberField label="Zsír (g)" allowEmpty value={t.f} onChange={(v) => setT({ ...t, f: v })} />
        </div>
        <Button className="self-start" onClick={() => void save()}>Cél mentése</Button>
        {msg ? <FieldMessage role="status">{msg}</FieldMessage> : null}
        <ul className="flex flex-col divide-y divide-line text-sm">
          {[...targets].sort((a, b) => b.effective_date.localeCompare(a.effective_date)).map((x) => (
            <li key={x.id} className="flex items-center gap-2 py-1">
              <span className="flex-1">{x.effective_date}-tól: {x.energy_kcal ?? '–'} kcal, F {x.protein_g ?? '–'} g, Sz {x.carbs_g ?? '–'} g, Zs {x.fat_g ?? '–'} g</span>
              <ConfirmButton size="icon" aria-label="Cél törlése" title="Cél törlése" description="Biztosan törlöd ezt a célt?" onConfirm={() => store.remove('nutrition_targets', x.id)}><Trash2 aria-hidden /></ConfirmButton>
            </li>
          ))}
        </ul>
      </PanelBody>
    </Panel>
  );
}

function ActivityTab({ date }: { date: string }) {
  const { store } = useData();
  const activity = useTable('activity_entries');
  const hydration = useTable('hydration_entries');
  const [kind, setKind] = useState<keyof typeof ACTIVITY_KINDS>('steps');
  const [steps, setSteps] = useState<number | null>(null);
  const [minutes, setMinutes] = useState<number | null>(null);
  const [km, setKm] = useState<number | null>(null);
  const [note, setNote] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  if (!activity || !hydration) return null;
  const day = dayActivity(activity, date);
  const hyd = hydrationOn(hydration, date);
  const list = activity.filter((a) => a.local_date === date);
  const add = async () => {
    if ((steps ?? 0) <= 0 && (minutes ?? 0) <= 0 && (km ?? 0) <= 0) return setMsg('Adj meg lépésszámot, időtartamot vagy távolságot.');
    if ([steps, minutes, km].some((v) => v !== null && v < 0) || (steps !== null && !Number.isInteger(steps)) || (minutes !== null && !Number.isInteger(minutes))) return setMsg('Hibás érték.');
    await store.put('activity_entries', { local_date: date, kind, steps, duration_min: minutes, distance_km: km, note: note.trim() || null });
    setSteps(null); setMinutes(null); setKm(null); setNote(''); setMsg('Mozgás rögzítve.');
  };
  const setWater = async (ml: number) => {
    const v = Math.max(0, Math.min(20000, Math.round(ml)));
    await store.put('hydration_entries', { ...(hyd ? { id: hyd.id } : {}), local_date: date, daily_ml: v });
  };
  return (
    <>
      <Panel aria-labelledby="act-sum">
        <PanelHeader><PanelTitle id="act-sum">Napi összesítő</PanelTitle></PanelHeader>
        <PanelBody className="text-sm">
          {day.count ? <p className="font-semibold">{day.steps} lépés · {day.minutes} perc · {formatNumber(day.distanceKm, 1)} km</p> : <p className="text-muted">Erre a napra nincs rögzített mozgás.</p>}
          <p className="text-muted">Folyadék: {hyd ? `${hyd.daily_ml} ml` : 'nincs rögzítve'}</p>
        </PanelBody>
      </Panel>
      <Panel aria-labelledby="act-add">
        <PanelHeader><PanelTitle id="act-add">Mozgás hozzáadása</PanelTitle></PanelHeader>
        <PanelBody className="flex flex-col gap-3">
          <Segmented label="Típus" value={kind} onChange={setKind} options={(Object.keys(ACTIVITY_KINDS) as (keyof typeof ACTIVITY_KINDS)[]).map((k) => ({ value: k, label: ACTIVITY_KINDS[k] }))} />
          <div className="grid grid-cols-3 gap-3">
            <NumberField label="Lépés" integer allowEmpty value={steps} onChange={setSteps} />
            <NumberField label="Perc" integer allowEmpty value={minutes} onChange={setMinutes} />
            <NumberField label="Táv (km)" allowEmpty value={km} onChange={setKm} />
          </div>
          <label className="flex flex-col gap-1 text-xs font-semibold text-muted">Megjegyzés<Input value={note} onChange={(e) => setNote(e.target.value)} /></label>
          <Button className="self-start" onClick={() => void add()}>Hozzáadás</Button>
          {msg ? <FieldMessage role="status">{msg}</FieldMessage> : null}
          <ul className="flex flex-col divide-y divide-line text-sm">
            {list.map((a) => (
              <li key={a.id} className="flex items-center gap-2 py-1">
                <span className="flex-1">{ACTIVITY_KINDS[a.kind]}: {[a.steps ? `${a.steps} lépés` : null, a.duration_min ? `${a.duration_min} perc` : null, a.distance_km ? `${formatNumber(a.distance_km)} km` : null].filter(Boolean).join(', ')}{a.note ? ` – ${a.note}` : ''}</span>
                <ConfirmButton size="icon" aria-label="Mozgás törlése" title="Bejegyzés törlése" description="Biztosan törlöd?" onConfirm={() => store.remove('activity_entries', a.id)}><Trash2 aria-hidden /></ConfirmButton>
              </li>
            ))}
          </ul>
        </PanelBody>
      </Panel>
      <Panel aria-labelledby="water">
        <PanelHeader><PanelTitle id="water">Folyadék (napi összesen)</PanelTitle></PanelHeader>
        <PanelBody className="flex flex-col gap-3">
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => void setWater((hyd?.daily_ml ?? 0) + 250)}>+250 ml</Button>
            <Button variant="secondary" onClick={() => void setWater((hyd?.daily_ml ?? 0) + 500)}>+500 ml</Button>
          </div>
          <NumberField label="Napi összesen (ml)" integer allowEmpty value={hyd?.daily_ml ?? null} onChange={(v) => { if (v !== null) void setWater(v); }} />
        </PanelBody>
      </Panel>
    </>
  );
}
