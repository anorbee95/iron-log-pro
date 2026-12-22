import { Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useData } from '@/app/data/DataProvider';
import { useTable } from '@/app/data/useTable';
import { BREAK_KINDS } from '@/domain/body/body';
import { toLocalDate } from '@/lib/format';
import { Button } from '@/ui/components/button';
import { ConfirmButton } from '@/ui/components/confirm';
import { FieldMessage, Input, Textarea } from '@/ui/components/field';
import { Page } from '@/ui/components/page';
import { Panel, PanelBody, PanelHeader, PanelTitle } from '@/ui/components/panel';
import { Segmented } from '@/ui/components/segmented';

type Kind = keyof typeof BREAK_KINDS;

/** Training breaks (ILP-08-06): date range, category and free text; no diagnosis, no pain scale. */
export function BreaksPage() {
  const { store } = useData();
  const rows = useTable('interruptions');
  const today = toLocalDate(new Date());
  const [kind, setKind] = useState<Kind>('illness');
  const [start, setStart] = useState(today);
  const [end, setEnd] = useState('');
  const [reason, setReason] = useState('');
  const [filter, setFilter] = useState<Kind | 'all'>('all');
  const [msg, setMsg] = useState<{ tone: 'success' | 'danger'; text: string } | null>(null);
  if (!rows) return null;
  const save = async () => {
    if (!start) return setMsg({ tone: 'danger', text: 'Add meg a kezdő dátumot.' });
    if (end && end < start) return setMsg({ tone: 'danger', text: 'A befejezés nem lehet a kezdés előtt.' });
    await store.put('interruptions', { kind, start_date: start, end_date: end || null, reason: reason.trim() || null });
    setReason(''); setEnd('');
    setMsg({ tone: 'success', text: 'Kihagyási időszak rögzítve.' });
  };
  const list = rows.filter((r) => filter === 'all' || r.kind === filter).sort((a, b) => b.start_date.localeCompare(a.start_date));
  return (
    <Page title="Kihagyások" lead="Betegség, szabadság vagy más ok miatti szünet. Csak kontextus a visszatéréshez: nem diagnózis, és nem kötelező semmilyen fájdalomskála.">
      <Panel aria-labelledby="br-add">
        <PanelHeader><PanelTitle id="br-add">Új időszak</PanelTitle></PanelHeader>
        <PanelBody className="flex flex-col gap-3">
          <Segmented label="Ok" value={kind} onChange={setKind} options={(Object.keys(BREAK_KINDS) as Kind[]).map((k) => ({ value: k, label: BREAK_KINDS[k] }))} />
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1 text-xs font-semibold text-muted">Kezdete<Input type="date" value={start} onChange={(e) => setStart(e.target.value)} /></label>
            <label className="flex flex-col gap-1 text-xs font-semibold text-muted">Vége (ha már tudod)<Input type="date" value={end} onChange={(e) => setEnd(e.target.value)} /></label>
          </div>
          <label className="flex flex-col gap-1 text-sm font-semibold">Megjegyzés, kényelmetlenség (szabad szöveg)<Textarea value={reason} onChange={(e) => setReason(e.target.value)} /></label>
          <Button className="self-start" onClick={() => void save()}>Mentés</Button>
          {msg ? <FieldMessage role="status" tone={msg.tone}>{msg.text}</FieldMessage> : null}
        </PanelBody>
      </Panel>
      <Panel aria-labelledby="br-list">
        <PanelHeader><PanelTitle id="br-list">Korábbi időszakok</PanelTitle></PanelHeader>
        <PanelBody className="flex flex-col gap-3">
          <Segmented label="Szűrés" value={filter} onChange={setFilter} options={[{ value: 'all', label: 'Mind' }, ...(Object.keys(BREAK_KINDS) as Kind[]).map((k) => ({ value: k, label: BREAK_KINDS[k] }))]} />
          {list.length === 0 ? <p className="text-sm text-muted">Nincs rögzített kihagyás.</p> : (
            <ul className="flex flex-col divide-y divide-line text-sm">
              {list.map((r) => (
                <li key={r.id} className="flex items-center gap-2 py-2">
                  <span className="min-w-0 flex-1"><span className="font-semibold">{r.kind ? BREAK_KINDS[r.kind] : 'Kihagyás'}</span>: {r.start_date} – {r.end_date ?? 'folyamatban'}{r.reason ? <span className="block whitespace-pre-wrap text-muted">{r.reason}</span> : null}</span>
                  {!r.end_date ? <Button variant="secondary" onClick={() => void store.put('interruptions', { ...r, end_date: today < r.start_date ? r.start_date : today })}>Lezárás ma</Button> : null}
                  <ConfirmButton size="icon" aria-label="Időszak törlése" title="Időszak törlése" description="Biztosan törlöd ezt a kihagyási időszakot?" onConfirm={() => store.remove('interruptions', r.id)}><Trash2 aria-hidden /></ConfirmButton>
                </li>
              ))}
            </ul>
          )}
        </PanelBody>
      </Panel>
    </Page>
  );
}
