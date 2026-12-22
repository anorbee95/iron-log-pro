import { useEffect, useState } from 'react';
import { browserLockEnvironment, disableLock, enableLock, isLockSupported, readLockConfig, unlock, type LockEnvironment } from '@/app/lock/device-lock';
import { Button } from '@/ui/components/button';
import { FieldMessage } from '@/ui/components/field';
import { Panel, PanelBody, PanelHeader, PanelTitle } from '@/ui/components/panel';

export function LockSettings({ env: injected }: { env?: LockEnvironment }) {
  const [env] = useState(() => injected ?? browserLockEnvironment());
  const [supported, setSupported] = useState<boolean | null>(null);
  const [enabled, setEnabled] = useState(() => readLockConfig(env) !== null);
  const [msg, setMsg] = useState<{ tone: 'danger' | 'success'; text: string } | null>(null);

  useEffect(() => {
    void isLockSupported(env).then(setSupported);
  }, [env]);

  const turnOn = async () => {
    try {
      await enableLock(env);
      setEnabled(true);
      setMsg({ tone: 'success', text: 'Az alkalmazászár bekapcsolva. Egy percnél hosszabb háttérben töltött idő után azonosítás kell.' });
    } catch {
      setMsg({ tone: 'danger', text: 'A zár beállítása megszakadt vagy nem sikerült.' });
    }
  };

  const turnOff = async () => {
    const config = readLockConfig(env);
    if (config && !(await unlock(env, config))) {
      setMsg({ tone: 'danger', text: 'A kikapcsoláshoz sikeres azonosítás kell.' });
      return;
    }
    disableLock(env);
    setEnabled(false);
    setMsg({ tone: 'success', text: 'Az alkalmazászár kikapcsolva.' });
  };

  return (
    <Panel aria-labelledby="lock">
      <PanelHeader><PanelTitle id="lock">Alkalmazászár</PanelTitle></PanelHeader>
      <PanelBody className="flex flex-col gap-3">
        <p className="max-w-prose text-[15px] text-muted">
          Az eszköz saját azonosításával (Face ID, ujjlenyomat vagy kód) zárja az alkalmazást ezen az eszközön. Nem helyettesíti a fiók védelmét.
        </p>
        {supported === false ? (
          <FieldMessage>Ezen az eszközön vagy böngészőben nem érhető el megbízható eszközazonosítás, ezért a zár nem kapcsolható be.</FieldMessage>
        ) : supported ? (
          enabled ? <Button variant="secondary" className="self-start" onClick={() => void turnOff()}>Zár kikapcsolása</Button>
            : <Button variant="secondary" className="self-start" onClick={() => void turnOn()}>Zár bekapcsolása</Button>
        ) : null}
        {msg ? <FieldMessage role="status" tone={msg.tone}>{msg.text}</FieldMessage> : null}
      </PanelBody>
    </Panel>
  );
}
