import { Monitor, Moon, Sun } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { useData } from '@/app/data/DataProvider';
import { usePrefRow } from '@/app/data/usePrefRow';
import { usePreferences } from '@/app/PreferencesProvider';
import { ACCENTS, LOGO_CONCEPTS, type Accent, type MotionPreference, type ThemePreference } from '@/app/preferences';
import { NOTIFICATION_KINDS, parseNotify, type NotificationKind, type NotifySettings } from '@/domain/home/notifications';
import { cn } from '@/lib/cn';
import { LOGO_CONCEPT_INFO } from '@/ui/brand/LogoConcepts';
import { Button } from '@/ui/components/button';
import { FieldMessage, Toggle } from '@/ui/components/field';
import { Page } from '@/ui/components/page';
import { Panel, PanelBody, PanelHeader, PanelTitle } from '@/ui/components/panel';
import { Segmented } from '@/ui/components/segmented';
import { LockSettings } from '@/features/settings/LockSettings';

const ACCENT_LABEL: Record<Accent, string> = { lime: 'Lime', cyan: 'Ciánkék', blue: 'Kék', orange: 'Narancs' };
const ACCENT_SWATCH: Record<Accent, string> = { lime: '#c4f36b', cyan: '#6be3f3', blue: '#8ab4ff', orange: '#ffae66' };

/** Categorised settings (ILP-10-03): simple by default, advanced categories on request. No e-mail link or project-key fields. */
export function SettingsPage() {
  const { preferences, update, persisted } = usePreferences();
  const { ownerKey } = useData();
  const { row, save } = usePrefRow();
  const advanced = preferences.advanced;

  return (
    <Page title="Beállítások">
      {!persisted ? (
        <p role="alert" className="rounded-[var(--radius-control)] border border-warning/60 px-4 py-3 text-sm text-warning">
          A böngésző nem engedte elmenteni a beállítást. A változás csak az oldal újratöltéséig érvényes.
        </p>
      ) : null}
      <Toggle className="self-start" label="Haladó beállítások megjelenítése" checked={advanced} onChange={(v) => update({ advanced: v })} />

      <Section id="megjelenes" title="Megjelenés">
        <Field label="Téma" id="theme">
          <Segmented<ThemePreference> label="Téma" value={preferences.theme} onChange={(theme) => update({ theme })} options={[
            { value: 'dark', label: <><Moon aria-hidden className="size-4" />Sötét</> },
            { value: 'light', label: <><Sun aria-hidden className="size-4" />Világos</> },
            { value: 'system', label: <><Monitor aria-hidden className="size-4" />Rendszer</> },
          ]} />
        </Field>
        <Field label="Akcentusszín" id="accent">
          <Segmented<Accent> label="Akcentusszín" className="grid-flow-row grid-cols-2 sm:grid-flow-col sm:grid-cols-none" value={preferences.accent} onChange={(accent) => update({ accent })}
            options={ACCENTS.map((a) => ({ value: a, label: <><span aria-hidden className="size-3.5 rounded-full" style={{ background: ACCENT_SWATCH[a] }} /><span className="truncate">{ACCENT_LABEL[a]}</span></> }))} />
        </Field>
        <Field label="Animációk" id="motion" hint="A csökkentett mód kikapcsolja a díszítő mozgásokat; az állapotváltozás ilyenkor is látható marad.">
          <Segmented<MotionPreference> label="Animációk" value={preferences.motion} onChange={(motion) => update({ motion })} options={[{ value: 'system', label: 'Rendszer' }, { value: 'reduce', label: 'Csökkentett' }, { value: 'full', label: 'Teljes' }]} />
        </Field>
      </Section>

      <Section id="edzes" title="Edzés">
        <Toggle className="self-start" label="Pihenőidőzítő automatikus indítása sorozat után" checked={row?.auto_timer ?? true} onChange={(v) => void save({ auto_timer: v })} />
        <Toggle className="self-start" label="Iron Coach ajánlások" checked={row?.coach_enabled ?? true} onChange={(v) => void save({ coach_enabled: v })} />
        <p className="text-sm text-muted">Kikapcsolva nem készül új javaslat; az elfogadott ajánlások története megmarad.</p>
      </Section>

      <NotificationSettings settings={parseNotify(row?.reminder_settings)} onSave={(n) => save((cur) => ({ reminder_settings: { ...((cur?.reminder_settings ?? {}) as object), notify: n } as never }))} />

      <Section id="adatok" title="Adatok és szinkron">
        <p className="text-sm text-muted">Szinkron állapota, kézi szinkron, JSON-mentés és visszaállítás, kijelentkezés.</p>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="secondary"><Link to="/tovabbiak/adatkezeles">Adatkezelés és mentés</Link></Button>
          <Button asChild variant="secondary"><Link to="/fejlodes/export">Edzésadatok exportja</Link></Button>
        </div>
      </Section>

      <LockSettings />

      <Section id="fiok" title="Fiók">
        <p className="text-sm">{ownerKey === 'local' ? 'Helyi mód: az adatok csak ezen az eszközön vannak, szinkron nélkül.' : 'Tulajdonosként bejelentkezve; az adatok szinkronizálódnak.'}</p>
        <p className="text-sm text-muted">Belépés e-mailben kapott kóddal történik. Regisztráció és jelszó nincs.</p>
      </Section>

      <Section id="elso-lepesek" title="Első lépések">
        <p className="text-sm text-muted">A rövid útmutató a kezdőlapon jelenik meg; kihagyható, és nem hoz létre adatot.</p>
        <Button variant="secondary" className="self-start" disabled={!preferences.onboardingDone} onClick={() => update({ onboardingDone: false })}>Útmutató újra megjelenítése</Button>
      </Section>

      {advanced ? (
        <>
          <Section id="halado" title="Haladó">
            <div className="flex flex-wrap gap-2">
              <Button asChild variant="secondary"><Link to="/edzesterv/modszertan">Módszertan és szabályparaméterek</Link></Button>
              <Button asChild variant="secondary"><Link to="/tovabbiak/iron-coach">Iron Coach fejlesztői napló</Link></Button>
            </div>
          </Section>
          <Section id="logo" title="Logó">
            <p className="max-w-prose text-[15px] text-muted">A jóváhagyott logó a Pulzus súlyzó (2026. 12. 21.); ez az alkalmazásikon. A többi koncepció csak összehasonlításként maradt itt.</p>
            <div role="radiogroup" aria-label="Logókoncepciók összehasonlítása" className="grid gap-3 sm:grid-cols-3">
              {LOGO_CONCEPTS.map((c) => {
                const { name, description, Mark } = LOGO_CONCEPT_INFO[c];
                const selected = preferences.logoConcept === c;
                return (
                  <button key={c} type="button" role="radio" aria-checked={selected} onClick={() => update({ logoConcept: c })}
                    className={cn('flex items-center gap-4 rounded-[var(--radius-panel)] border p-3 text-left transition-colors sm:flex-col sm:items-start', selected ? 'border-accent-ink bg-raised' : 'border-line hover:border-line-strong')}>
                    <Mark className="size-16 shrink-0 text-text" />
                    <span><span className="block font-semibold">{name}</span><span className="block text-sm text-muted">{description}</span></span>
                  </button>
                );
              })}
            </div>
          </Section>
        </>
      ) : null}
    </Page>
  );
}

function NotificationSettings({ settings, onSave }: { settings: NotifySettings; onSave: (n: NotifySettings) => Promise<void> }) {
  const [msg, setMsg] = useState<{ tone: 'success' | 'danger' | 'muted'; text: string } | null>(null);
  const supported = typeof window !== 'undefined' && 'Notification' in window && 'serviceWorker' in navigator;
  const setPush = async (on: boolean) => {
    if (!on) { await onSave({ ...settings, push: false }); return setMsg({ tone: 'muted', text: 'Rendszerértesítés kikapcsolva.' }); }
    if (!supported) return setMsg({ tone: 'muted', text: 'Ez a böngésző nem támogatja a rendszerértesítést. Az alkalmazáson belüli értesítések működnek.' });
    const p = await Notification.requestPermission();
    if (p !== 'granted') return setMsg({ tone: 'muted', text: 'A rendszerértesítés nincs engedélyezve a böngészőben. Az alkalmazáson belüli értesítések továbbra is működnek.' });
    await onSave({ ...settings, push: true });
    setMsg({ tone: 'success', text: 'Rendszerértesítés bekapcsolva (hang és rezgés nélkül).' });
  };
  return (
    <Section id="ertesitesek" title="Értesítések">
      <p className="text-sm text-muted">Az értesítések az alkalmazáson belüli postaládába kerülnek. A pihenőidőzítő soha nem ad hangot vagy rezgést.</p>
      {(Object.keys(NOTIFICATION_KINDS) as NotificationKind[]).map((k) => (
        <Toggle key={k} className="self-start" label={NOTIFICATION_KINDS[k]} checked={settings.kinds[k]} onChange={(v) => void onSave({ ...settings, kinds: { ...settings.kinds, [k]: v } })} />
      ))}
      <Toggle className="self-start" label="Rendszerértesítés is (opcionális)" checked={settings.push} onChange={(v) => void setPush(v)} />
      <p className="text-xs text-muted">Rendszerértesítés akkor jelenik meg, amikor az alkalmazás fut vagy megnyitod; ütemezett háttérértesítéshez szerveroldali küldő kellene, ez nem része a jelenlegi ingyenes felállásnak.</p>
      {msg ? <FieldMessage role="status" tone={msg.tone}>{msg.text}</FieldMessage> : null}
    </Section>
  );
}

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <Panel id={id} aria-labelledby={`${id}-title`}>
      <PanelHeader><PanelTitle id={`${id}-title`}>{title}</PanelTitle></PanelHeader>
      <PanelBody className="flex flex-col gap-4">{children}</PanelBody>
    </Panel>
  );
}

function Field({ label, id, hint, children }: { label: string; id: string; hint?: string; children: ReactNode }) {
  return (
    <div role="group" aria-labelledby={`${id}-label`} className="flex flex-col gap-2">
      <span id={`${id}-label`} className="text-sm font-semibold">{label}</span>
      {children}
      {hint ? <span className="text-sm text-muted">{hint}</span> : null}
    </div>
  );
}
