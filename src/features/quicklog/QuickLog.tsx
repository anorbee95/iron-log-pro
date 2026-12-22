import { Apple, Droplet, Dumbbell, Footprints, Plus, Scale } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useData } from '@/app/data/DataProvider';
import { useTable } from '@/app/data/useTable';
import { hydrationOn } from '@/domain/lifestyle/lifestyle';
import { formatKg, toLocalDate } from '@/lib/format';
import { Button } from '@/ui/components/button';
import { FieldMessage } from '@/ui/components/field';
import { NumberField } from '@/ui/components/number-field';
import { Sheet } from '@/ui/components/sheet';

/**
 * Quick logging (ILP-10-02): every main log is reachable in at most two taps from the home card or the
 * header "+" button. Weight and water are saved right here; the others open their page.
 */
export function QuickLogActions({ onDone }: { onDone?: () => void }) {
  const { store } = useData();
  const navigate = useNavigate();
  const hydration = useTable('hydration_entries');
  const weights = useTable('weight_entries');
  const [weightOpen, setWeightOpen] = useState(false);
  const [kg, setKg] = useState<number | null>(null);
  const [msg, setMsg] = useState<{ tone: 'success' | 'danger'; text: string } | null>(null);
  const today = toLocalDate(new Date());
  const water = hydration ? hydrationOn(hydration, today) : null;

  const go = (to: string) => { onDone?.(); void navigate(to); };
  const addWater = async (ml: number) => {
    const total = Math.min(20000, (water?.daily_ml ?? 0) + ml);
    await store.put('hydration_entries', { ...(water ? { id: water.id } : {}), local_date: today, daily_ml: total });
    setMsg({ tone: 'success', text: `Folyadék ma: ${total} ml.` });
  };
  const saveWeight = async () => {
    if (kg === null || kg <= 20 || kg >= 400) return setMsg({ tone: 'danger', text: 'A testsúly 20 és 400 kg között legyen.' });
    const existing = weights?.find((w) => w.local_date === today);
    await store.put('weight_entries', { ...(existing ? { id: existing.id } : {}), local_date: today, kg });
    setWeightOpen(false);
    setKg(null);
    setMsg({ tone: 'success', text: `Testsúly ma: ${formatKg(kg)}.` });
  };

  const tile = 'flex h-auto min-h-16 flex-col items-center justify-center gap-1 px-2 py-2 text-sm';
  return (
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
        <Button variant="secondary" className={tile} onClick={() => go('/edzes')}><Dumbbell aria-hidden />Edzés</Button>
        <Button variant="secondary" className={tile} onClick={() => { setMsg(null); setWeightOpen(true); }}><Scale aria-hidden />Testsúly</Button>
        <Button variant="secondary" className={tile} onClick={() => go('/tovabbiak/taplalkozas?tab=log')}><Apple aria-hidden />Étkezés</Button>
        <Button variant="secondary" className={tile} aria-label="Folyadék +250 ml" onClick={() => void addWater(250)}><Droplet aria-hidden />+250 ml</Button>
        <Button variant="secondary" className={tile} aria-label="Folyadék +500 ml" onClick={() => void addWater(500)}><Droplet aria-hidden />+500 ml</Button>
        <Button variant="secondary" className={tile} onClick={() => go('/tovabbiak/taplalkozas?tab=activity')}><Footprints aria-hidden />Mozgás</Button>
      </div>
      {msg ? <FieldMessage role="status" tone={msg.tone}>{msg.text}</FieldMessage> : null}
      <Sheet open={weightOpen} onOpenChange={setWeightOpen} title="Mai testsúly" description={`Dátum: ${today}. Másik napot a Fejlődés → Test oldalon rögzíthetsz.`}>
        <div className="flex flex-col gap-3">
          <NumberField label="Testsúly" suffix="kg" allowEmpty value={kg} onChange={setKg} />
          <div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => setWeightOpen(false)}>Mégsem</Button><Button onClick={() => void saveWeight()}>Mentés</Button></div>
        </div>
      </Sheet>
    </div>
  );
}

/** Header "+" button: opens quick logging from any page. */
export function QuickLogButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" aria-label="Gyors naplózás" onClick={() => setOpen(true)} className="inline-flex size-11 items-center justify-center text-muted hover:text-text"><Plus aria-hidden className="size-5" /></button>
      <Sheet open={open} onOpenChange={setOpen} title="Gyors naplózás">
        <QuickLogActions onDone={() => setOpen(false)} />
      </Sheet>
    </>
  );
}
