import { ImagePlus, Trash2 } from 'lucide-react';
import { useEffect, useId, useMemo, useState } from 'react';
import { useData } from '@/app/data/DataProvider';
import { useTable } from '@/app/data/useTable';
import type { PhotosRow } from '@/data/schema/types.gen';
import { pairPhotos, PHOTO_GUIDE, PHOTO_VIEWS, type PhotoView } from '@/domain/body/body';
import { optimizePhoto } from '@/lib/image';
import { toLocalDate } from '@/lib/format';
import { cn } from '@/lib/cn';
import { Button } from '@/ui/components/button';
import { ConfirmButton } from '@/ui/components/confirm';
import { FieldMessage, Input, Select, Toggle } from '@/ui/components/field';
import { Page } from '@/ui/components/page';
import { Panel, PanelBody, PanelHeader, PanelTitle } from '@/ui/components/panel';
import { Segmented } from '@/ui/components/segmented';
import { SubNav } from '@/features/progress/shared';

/** Shows a photo from the local copy, else through a short-lived signed URL; never a public URL. */
function PhotoImage({ photo, className }: { photo: PhotosRow; className?: string }) {
  const { store, photos } = useData();
  const [src, setSrc] = useState<string | null>(null);
  const [state, setState] = useState<'loading' | 'ok' | 'missing'>('loading');
  useEffect(() => {
    let alive = true;
    let url: string | null = null;
    void (async () => {
      const local = await store.getPhotoBlob(photo.id);
      if (local) { url = URL.createObjectURL(local.blob); if (alive) { setSrc(url); setState('ok'); } return; }
      if (photos && photo.storage_path) {
        try { const signed = await photos.signedUrl(photo.storage_path, 300); if (alive) { setSrc(signed); setState('ok'); } return; } catch { /* offline */ }
      }
      if (alive) setState('missing');
    })();
    return () => { alive = false; if (url) URL.revokeObjectURL(url); };
  }, [photo.id, photo.storage_path, store, photos]);
  if (state === 'missing') return <div className={cn('flex items-center justify-center bg-raised p-3 text-center text-xs text-muted', className)}>A fotó most nem érhető el (offline vagy még nincs feltöltve).</div>;
  return src ? <img src={src} alt={`${PHOTO_VIEWS[photo.view]} fotó, ${photo.local_date}`} className={cn('bg-raised object-contain', className)} /> : <div className={cn('bg-raised', className)} />;
}

export function PhotosPage() {
  const { store, photos: storage, ownerKey } = useData();
  const rows = useTable('photos');
  const today = toLocalDate(new Date());
  const inputId = useId();
  const [date, setDate] = useState(today);
  const [view, setView] = useState<PhotoView>('front');
  const [keepLocal, setKeepLocal] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: 'success' | 'danger'; text: string } | null>(null);
  const [dateA, setDateA] = useState('');
  const [dateB, setDateB] = useState('');
  const [cmpView, setCmpView] = useState<PhotoView>('front');
  const [mode, setMode] = useState<'side' | 'slider'>('side');
  const [split, setSplit] = useState(50);
  const dates = useMemo(() => [...new Set((rows ?? []).map((p) => p.local_date))].sort().reverse(), [rows]);
  if (!rows) return null;

  const add = async (file: File | undefined) => {
    if (!file) return;
    if (date > today) return setMsg({ tone: 'danger', text: 'Jövőbeli dátumra nem menthető fotó.' });
    setBusy(true);
    setMsg(null);
    try {
      const opt = await optimizePhoto(file);
      const id = store.ctx.uuid();
      const path = `${ownerKey}/${id}.${opt.mime === 'image/webp' ? 'webp' : 'jpg'}`;
      // The file is stored locally first (works offline); the record follows through normal sync.
      await store.savePhotoBlob({ id, blob: opt.blob, path, uploaded: false });
      await store.put('photos', { id, local_date: date, view, storage_path: storage ? path : null, width: opt.width, height: opt.height, mime: opt.mime, size_bytes: opt.blob.size, cache_locally: storage ? keepLocal : true });
      setMsg({ tone: 'success', text: `Fotó mentve (${Math.round(opt.blob.size / 1024)} kB, ${opt.width}×${opt.height}).` });
    } catch {
      setMsg({ tone: 'danger', text: 'A kép nem dolgozható fel ezen a böngészőn. Próbáld JPEG vagy PNG formátumban.' });
    } finally {
      setBusy(false);
    }
  };
  const remove = async (p: PhotosRow) => {
    await store.remove('photos', p.id);
    await store.deletePhotoBlob(p.id);
  };
  const a = dateA || dates[1] || '';
  const b = dateB || dates[0] || '';
  const pair = pairPhotos(rows, a, b, cmpView);

  return (
    <Page title="Fotók" lead="Privát fotók: csak te éred el őket, nyilvános hivatkozás nincs. Testösszetételt képből nem becsül az alkalmazás.">
      <SubNav />
      <Panel aria-labelledby="ph-add">
        <PanelHeader><PanelTitle id="ph-add">Új fotó</PanelTitle></PanelHeader>
        <PanelBody className="flex flex-col gap-3">
          <p className="text-sm text-muted">{PHOTO_GUIDE}</p>
          <label className="flex flex-col gap-1 text-xs font-semibold text-muted">Dátum<Input type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} /></label>
          <Segmented label="Nézet" value={view} onChange={setView} options={(Object.keys(PHOTO_VIEWS) as PhotoView[]).map((v) => ({ value: v, label: PHOTO_VIEWS[v] }))} />
          {storage ? <Toggle className="self-start" label="Helyi másolat megtartása ezen az eszközön" checked={keepLocal} onChange={setKeepLocal} /> : <p className="text-xs text-muted">Helyi módban a fotó csak ezen az eszközön tárolódik.</p>}
          <input id={inputId} type="file" accept="image/*" className="sr-only" onChange={(e) => { void add(e.target.files?.[0]); e.target.value = ''; }} />
          <Button asChild className="self-start" aria-disabled={busy}><label htmlFor={inputId}><ImagePlus aria-hidden />{busy ? 'Feldolgozás…' : 'Fotó kiválasztása'}</label></Button>
          {msg ? <FieldMessage role="status" tone={msg.tone}>{msg.text}</FieldMessage> : null}
          <p className="text-xs text-muted">Mentés előtt az alkalmazás kicsinyíti (leghosszabb oldal 1600 px) és újrakódolja a képet; a helyadatok és egyéb metaadatok így nem kerülnek mentésre.</p>
        </PanelBody>
      </Panel>

      <Panel aria-labelledby="ph-cmp">
        <PanelHeader><PanelTitle id="ph-cmp">Összehasonlítás</PanelTitle></PanelHeader>
        <PanelBody className="flex flex-col gap-3">
          {dates.length < 2 ? <p className="text-sm text-muted">Az összehasonlításhoz legalább két különböző napon készült fotó kell.</p> : (
            <>
              <div className="grid grid-cols-2 gap-2">
                <Select aria-label="Első dátum" value={a} onChange={(e) => setDateA(e.target.value)}>{dates.map((d) => <option key={d} value={d}>{d}</option>)}</Select>
                <Select aria-label="Második dátum" value={b} onChange={(e) => setDateB(e.target.value)}>{dates.map((d) => <option key={d} value={d}>{d}</option>)}</Select>
              </div>
              <Segmented label="Összehasonlított nézet" value={cmpView} onChange={setCmpView} options={(Object.keys(PHOTO_VIEWS) as PhotoView[]).map((v) => ({ value: v, label: PHOTO_VIEWS[v] }))} />
              <Segmented label="Megjelenítés" value={mode} onChange={setMode} options={[{ value: 'side', label: 'Egymás mellett' }, { value: 'slider', label: 'Csúszka' }]} />
              {!pair.a || !pair.b ? (
                <p className="text-sm text-muted">{[!pair.a ? a : null, !pair.b ? b : null].filter(Boolean).join(' és ')}: nincs „{PHOTO_VIEWS[cmpView].toLowerCase()}” nézetű fotó, ezért ez a pár nem hasonlítható össze.</p>
              ) : mode === 'side' ? (
                <div className="grid grid-cols-2 gap-2">
                  <figure><PhotoImage photo={pair.a} className="aspect-[3/4] w-full rounded-[var(--radius-control)]" /><figcaption className="mt-1 text-center text-xs text-muted">{a}</figcaption></figure>
                  <figure><PhotoImage photo={pair.b} className="aspect-[3/4] w-full rounded-[var(--radius-control)]" /><figcaption className="mt-1 text-center text-xs text-muted">{b}</figcaption></figure>
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  <div className="relative aspect-[3/4] w-full max-w-md self-center overflow-hidden rounded-[var(--radius-control)]">
                    <PhotoImage photo={pair.b} className="absolute inset-0 size-full" />
                    <div className="absolute inset-0" style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}><PhotoImage photo={pair.a} className="size-full" /></div>
                    <div aria-hidden className="absolute inset-y-0 w-0.5 bg-accent" style={{ left: `${split}%` }} />
                  </div>
                  <label className="flex items-center gap-2 text-xs text-muted">{a}<input type="range" min={0} max={100} value={split} onChange={(e) => setSplit(Number(e.target.value))} aria-label="Csúszka a két fotó között" className="h-11 flex-1 accent-[var(--accent-ink)]" />{b}</label>
                </div>
              )}
            </>
          )}
        </PanelBody>
      </Panel>

      <Panel aria-labelledby="ph-list">
        <PanelHeader><PanelTitle id="ph-list">Galéria</PanelTitle></PanelHeader>
        <PanelBody className="flex flex-col gap-4">
          {dates.length === 0 ? <p className="text-sm text-muted">Még nincs fotó.</p> : dates.map((d) => (
            <section key={d} aria-label={d}>
              <p className="mb-2 text-sm font-semibold">{d}</p>
              <ul className="grid grid-cols-3 gap-2">
                {rows.filter((p) => p.local_date === d).sort((x, y) => x.view.localeCompare(y.view)).map((p) => (
                  <li key={p.id} className="flex flex-col gap-1">
                    <PhotoImage photo={p} className="aspect-[3/4] w-full rounded-[var(--radius-control)]" />
                    <div className="flex items-center">
                      <span className="flex-1 text-xs text-muted">{PHOTO_VIEWS[p.view]}</span>
                      <ConfirmButton size="icon" aria-label={`${d} ${PHOTO_VIEWS[p.view]} fotó törlése`} title="Fotó törlése" description="A fotó fájlja és helyi másolata törlődik; a testsúly- és testméret-mérések megmaradnak." onConfirm={() => remove(p)}><Trash2 aria-hidden /></ConfirmButton>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </PanelBody>
      </Panel>
    </Page>
  );
}
