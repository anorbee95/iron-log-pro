import { clearDiagnostics, readDiagnostics } from '@/lib/diagnostics';
import { useEffect, useId, useState } from 'react';
import { useAuth } from '@/app/auth/AuthProvider';
import { useData, useSyncStatus } from '@/app/data/DataProvider';
import { useSyncView } from '@/app/data/SyncIndicator';
import { holdUpdates } from '@/app/update-guard';
import { backupFileName, createBackup, previewBackup, restoreBackup, type BackupPreview } from '@/data/backup/backup';
import { deleteOwnerDb } from '@/data/local/db';
import type { TableName } from '@/data/schema/types.gen';
import { formatDate, formatNumber } from '@/lib/format';
import { Button } from '@/ui/components/button';
import { FieldMessage } from '@/ui/components/field';
import { Page } from '@/ui/components/page';
import { Panel, PanelBody, PanelHeader, PanelTitle } from '@/ui/components/panel';

const APP_VERSION = '1.0.2';

const TABLE_LABEL: Partial<Record<TableName, string>> = {
  programs: 'Edzéstervek', sessions: 'Edzések', session_sets: 'Sorozatok', weight_entries: 'Testsúly-mérések',
  body_measurements: 'Testméretek', photos: 'Fotók', nutrition_entries: 'Étkezési bejegyzések', exercises: 'Saját gyakorlatok',
  equipment: 'Felszerelés', recommendations: 'Ajánlások',
};

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const fmtTime = (iso: string | null) => (iso ? `${formatDate(new Date(iso))} ${new Date(iso).toLocaleTimeString('hu-HU', { hour: '2-digit', minute: '2-digit' })}` : 'még nem volt');

export function DataPage() {
  const { store, engine, ownerKey } = useData();
  const status = useSyncStatus();
  const view = useSyncView();
  const { state: auth, signOut } = useAuth();
  const fileId = useId();
  const [preview, setPreview] = useState<BackupPreview | null>(null);
  const [message, setMessage] = useState<{ tone: 'success' | 'danger'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [persisted, setPersisted] = useState<boolean | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);

  useEffect(() => {
    void navigator.storage?.persisted?.().then(setPersisted).catch(() => setPersisted(null));
  }, []);

  const exportBackup = async () => {
    const env = await createBackup(store, APP_VERSION);
    download(backupFileName(env), JSON.stringify(env, null, 2));
    setMessage({ tone: 'success', text: 'A mentés letöltve.' });
  };

  const onFile = async (file: File | undefined) => {
    setMessage(null);
    setFileName(file?.name ?? null);
    if (!file) return setPreview(null);
    setPreview(previewBackup(await file.text(), file.size, ownerKey));
  };

  const doRestore = async () => {
    if (!preview?.ok || !preview.envelope) return;
    setBusy(true);
    const release = holdUpdates('restore');
    try {
      const before = await createBackup(store, APP_VERSION);
      download(`elotte-${backupFileName(before)}`, JSON.stringify(before, null, 2));
      await restoreBackup(store, preview.envelope, () => crypto.randomUUID());
      setPreview(null);
      setMessage({ tone: 'success', text: 'Visszaállítva. A visszaállítás előtti állapotot külön fájlba mentettem.' });
      void engine.syncNow();
    } catch {
      setMessage({ tone: 'danger', text: 'A visszaállítás nem sikerült; a meglévő adatok változatlanok.' });
    } finally {
      release();
      setBusy(false);
    }
  };

  const doLogout = async () => {
    setBusy(true);
    await signOut();
    await deleteOwnerDb(ownerKey).catch(() => undefined);
  };

  return (
    <Page title="Adatkezelés">
      <Panel aria-labelledby="sync">
        <PanelHeader><PanelTitle id="sync">Szinkronizálás</PanelTitle></PanelHeader>
        <PanelBody className="flex flex-col gap-3">
          <p className="text-[15px]">{view.long}</p>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
            <dt className="text-muted">Feltöltésre vár</dt><dd>{formatNumber(status.pending)}</dd>
            <dt className="text-muted">Elutasított módosítás</dt><dd>{formatNumber(status.rejected)}</dd>
            <dt className="text-muted">Utolsó sikeres szinkron</dt><dd>{fmtTime(status.lastSuccessAt)}</dd>
            {status.nextRetryAt ? (<><dt className="text-muted">Következő próbálkozás</dt><dd>{fmtTime(status.nextRetryAt)}</dd></>) : null}
          </dl>
          {status.state !== 'local-only' && !status.blocked ? (
            <Button variant="secondary" className="self-start" disabled={status.state === 'syncing'} onClick={() => void engine.syncNow()}>Szinkronizálás most</Button>
          ) : null}
          {persisted === false ? (
            <div className="flex flex-col gap-2 rounded-[var(--radius-control)] border border-line p-3 text-sm text-muted">
              A böngésző tárhely szűkösség esetén törölheti a helyi adatokat. A még nem szinkronizált változások addig nincsenek biztonságban, amíg fel nem töltődnek vagy nem mentesz.
              <Button variant="ghost" className="self-start" onClick={() => void navigator.storage?.persist?.().then(setPersisted)}>Tartós tárolás kérése</Button>
            </div>
          ) : null}
        </PanelBody>
      </Panel>

      <Panel aria-labelledby="backup">
        <PanelHeader><PanelTitle id="backup">Mentés és visszaállítás</PanelTitle></PanelHeader>
        <PanelBody className="flex flex-col gap-4">
          <p className="text-[15px] text-muted">A JSON-mentés az összes edzés- és testadatodat tartalmazza. Biztonságos helyen tárold, és ne oszd meg.</p>
          <Button className="self-start" onClick={() => void exportBackup()}>Mentés letöltése</Button>
          <div className="flex flex-col gap-2 border-t border-line pt-4">
            <span className="text-sm font-semibold">Visszaállítás fájlból</span>
            <div className="flex flex-wrap items-center gap-3">
              <input id={fileId} type="file" accept="application/json,.json" className="peer sr-only" onChange={(e) => void onFile(e.target.files?.[0])} />
              <label htmlFor={fileId} className="inline-flex h-11 cursor-pointer items-center rounded-[var(--radius-control)] border border-line-strong bg-surface px-4 text-[15px] font-semibold peer-focus-visible:outline-2 peer-focus-visible:outline-accent-ink">
                Mentésfájl kiválasztása
              </label>
              <span className="min-w-0 truncate text-sm text-muted">{fileName ?? 'Nincs kiválasztott fájl'}</span>
            </div>
            {preview && !preview.ok ? (
              <ul role="alert" className="list-disc pl-5 text-sm text-danger">{preview.errors.map((e) => <li key={e}>{e}</li>)}</ul>
            ) : null}
            {preview?.ok ? (
              <div className="flex flex-col gap-3 rounded-[var(--radius-control)] border border-line p-3">
                <p className="text-sm">Mentés dátuma: {fmtTime(preview.envelope?.exportedAt ?? null)}</p>
                <ul className="grid grid-cols-2 gap-1 text-sm text-muted">
                  {Object.entries(preview.counts).filter(([t, n]) => n && TABLE_LABEL[t as TableName]).map(([t, n]) => (
                    <li key={t}>{TABLE_LABEL[t as TableName]}: {formatNumber(n ?? 0)}</li>
                  ))}
                </ul>
                <FieldMessage>Visszaállítás előtt a jelenlegi állapotot automatikusan letöltöm. Szinkronizált fióknál a szerveren lévő újabb módosítások megmaradnak.</FieldMessage>
                <Button variant="danger" className="self-start" disabled={busy} onClick={() => void doRestore()}>Visszaállítás</Button>
              </div>
            ) : null}
          </div>
          {message ? <FieldMessage role="status" tone={message.tone}>{message.text}</FieldMessage> : null}
        </PanelBody>
      </Panel>

      <Panel aria-labelledby="account">
        <PanelHeader><PanelTitle id="account">Fiók</PanelTitle></PanelHeader>
        <PanelBody className="flex flex-col gap-3">
          {auth.kind === 'local' ? (
            <p className="text-[15px] text-muted">Helyi mód: nincs beállítva Supabase-kapcsolat, ezért nincs belépés és szinkron. Az összekötés lépései az útmutatóban vannak.</p>
          ) : !confirmLogout ? (
            <Button variant="secondary" className="self-start" onClick={() => setConfirmLogout(true)}>Kijelentkezés</Button>
          ) : (
            <div role="alertdialog" aria-labelledby="logout-q" className="flex flex-col gap-3 rounded-[var(--radius-control)] border border-danger/60 p-3">
              <p id="logout-q" className="text-[15px]">
                {status.pending > 0
                  ? `${status.pending} módosítás még nincs feltöltve, ezek kijelentkezéskor elvesznek. Előbb szinkronizálj vagy ments.`
                  : 'Kijelentkezéskor a helyi adatok törlődnek erről az eszközről; a szerveren megmaradnak.'}
              </p>
              <div className="flex gap-2">
                <Button variant="ghost" onClick={() => setConfirmLogout(false)}>Mégse</Button>
                <Button variant="danger" disabled={busy} onClick={() => void doLogout()}>Kijelentkezés és helyi adatok törlése</Button>
              </div>
            </div>
          )}
        </PanelBody>
      </Panel>
      <DiagnosticsPanel />
    </Page>
  );
}

/** Local, redacted error log: codes and cleaned messages only, kept in this browser. */
function DiagnosticsPanel() {
  const [entries, setEntries] = useState(readDiagnostics);
  const [copied, setCopied] = useState(false);
  const text = entries.map((e) => `${e.at} ${e.code} ${e.name}: ${e.message}`).join('\n');
  return (
    <Panel aria-labelledby="diag">
      <PanelHeader><PanelTitle id="diag">Hibanapló</PanelTitle></PanelHeader>
      <PanelBody className="flex flex-col gap-3">
        <p className="text-sm text-muted">Csak ezen az eszközön tárolódik, sehová nem kerül elküldésre. E-mail-cím, token, kulcs, belépési kód, jegyzet és fotó nem kerül bele.</p>
        {entries.length === 0 ? <p className="text-sm text-muted">Nincs rögzített hiba.</p> : (
          <>
            <pre className="max-h-48 overflow-auto whitespace-pre-wrap break-all rounded-[var(--radius-control)] border border-line p-2 text-xs">{text}</pre>
            <div className="flex gap-2">
              <Button variant="secondary" onClick={() => void navigator.clipboard?.writeText(text).then(() => setCopied(true), () => setCopied(false))}>{copied ? 'Másolva' : 'Másolás'}</Button>
              <Button variant="ghost" onClick={() => { clearDiagnostics(); setEntries([]); }}>Törlés</Button>
            </div>
          </>
        )}
      </PanelBody>
    </Panel>
  );
}
