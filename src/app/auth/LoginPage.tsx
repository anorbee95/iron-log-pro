import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { useAuth } from '@/app/auth/AuthProvider';
import { AUTH_ERROR_TEXT, AuthFailure, mapAuthError } from '@/app/auth/gateway';
import { PulseMark } from '@/ui/brand/LogoConcepts';
import { Button } from '@/ui/components/button';
import { FieldLabel, FieldMessage, Input } from '@/ui/components/field';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const RESEND_SECONDS = 60;

interface LoginPageProps {
  /** Shown above the form, e.g. when the session expired. */
  notice?: string;
  now?: () => number;
}

/** Email one-time code sign-in. The code is typed into the app — there is no link to click. */
export function LoginPage({ notice, now = Date.now }: LoginPageProps) {
  const { gateway, completeSignIn } = useAuth();
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldInvalid, setFieldInvalid] = useState(false);
  const [cooldownUntil, setCooldownUntil] = useState(0);
  const [tick, setTick] = useState(0);
  const codeRef = useRef<HTMLInputElement>(null);
  const emailId = useId();
  const codeId = useId();
  const errorId = useId();

  const remaining = Math.max(0, Math.ceil((cooldownUntil - now()) / 1000));
  useEffect(() => {
    if (remaining <= 0) return;
    const t = setTimeout(() => setTick((x) => x + 1), 1000);
    return () => clearTimeout(t);
  }, [remaining, tick]);

  useEffect(() => {
    if (step === 'code') codeRef.current?.focus();
  }, [step]);

  if (!gateway) return null;

  const fail = (e: unknown) => {
    const f = e instanceof AuthFailure ? e : mapAuthError(e);
    if (f.kind === 'rate_limited') setCooldownUntil(now() + (f.retryAfterSeconds ?? RESEND_SECONDS) * 1000);
    setFieldInvalid(['invalid_email', 'invalid_code', 'expired_code'].includes(f.kind));
    setError(AUTH_ERROR_TEXT[f.kind]);
  };

  const sendCode = async (e?: FormEvent) => {
    e?.preventDefault();
    const trimmed = email.trim();
    if (!EMAIL_RE.test(trimmed)) {
      setError(AUTH_ERROR_TEXT.invalid_email);
      setFieldInvalid(true);
      return;
    }
    if (remaining > 0) return;
    setBusy(true);
    setError(null);
    setFieldInvalid(false);
    try {
      await gateway.requestCode(trimmed);
      setEmail(trimmed);
      setCode('');
      setStep('code');
      setCooldownUntil(now() + RESEND_SECONDS * 1000);
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  };

  const verify = async (e: FormEvent) => {
    e.preventDefault();
    const digits = code.replace(/\D/g, '');
    if (digits.length < 6) {
      setError('Írd be az e-mailben kapott kódot.');
      setFieldInvalid(true);
      return;
    }
    setBusy(true);
    setError(null);
    setFieldInvalid(false);
    try {
      const uid = await gateway.verifyCode(email, digits);
      await completeSignIn(uid);
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center gap-6 px-5 pt-safe pb-safe">
      <div className="flex items-center gap-3">
        <PulseMark title="Iron Log Pro" className="size-10" />
        <span className="type-title text-2xl">Iron Log <span className="text-muted">Pro</span></span>
      </div>
      <h1 className="type-display text-[2.75rem]">Belépés</h1>
      {notice ? <p className="rounded-[var(--radius-control)] border border-warning/60 px-3 py-2 text-sm text-warning">{notice}</p> : null}

      {step === 'email' ? (
        <form onSubmit={sendCode} noValidate className="flex flex-col gap-3">
          <FieldLabel htmlFor={emailId}>E-mail-cím</FieldLabel>
          <Input
            id={emailId} type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false}
            value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={fieldInvalid} aria-describedby={error ? errorId : undefined}
          />
          <FieldMessage>Egyszer használatos kódot küldünk erre a címre. Új fiók nem hozható létre.</FieldMessage>
          {error ? <FieldMessage id={errorId} tone="danger" role="alert">{error}</FieldMessage> : null}
          <Button type="submit" size="lg" disabled={busy || remaining > 0}>
            {remaining > 0 ? `Új kód ${remaining} mp múlva` : busy ? 'Küldés…' : 'Kód küldése'}
          </Button>
        </form>
      ) : (
        <form onSubmit={verify} noValidate className="flex flex-col gap-3">
          <FieldLabel htmlFor={codeId}>Belépési kód</FieldLabel>
          <Input
            ref={codeRef} id={codeId} inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]*" maxLength={10}
            className="type-display h-16 text-center text-4xl tracking-[0.3em]"
            value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} aria-invalid={fieldInvalid} aria-describedby={error ? errorId : `${codeId}-hint`}
          />
          <FieldMessage id={`${codeId}-hint`}>A kódot ide küldtük: <span className="text-text">{email}</span></FieldMessage>
          {error ? <FieldMessage id={errorId} tone="danger" role="alert">{error}</FieldMessage> : null}
          <Button type="submit" size="lg" disabled={busy}>{busy ? 'Ellenőrzés…' : 'Belépés'}</Button>
          <div className="flex justify-between gap-2">
            <Button variant="ghost" onClick={() => { setStep('email'); setError(null); }}>Másik cím</Button>
            <Button variant="ghost" disabled={busy || remaining > 0} onClick={() => void sendCode()}>
              {remaining > 0 ? `Új kód ${remaining} mp múlva` : 'Új kód kérése'}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
