// Local, redacted error log (ILP-11-04, spec "structured error codes, reduced diagnostics: no e-mail,
// token, photos or notes"). Kept only in this browser (ring buffer), never sent anywhere; the owner
// can copy it from Adatkezelés when reporting a problem.

export const DIAG_KEY = 'ilp.diag.v1';
const MAX = 30;

export interface DiagEntry { at: string; code: string; name: string; message: string }

const RULES: [RegExp, string][] = [
  [/eyJ[\w-]+\.[\w-]+\.[\w-]+/g, '[token]'],
  [/\bsb_(publishable|secret)_[\w-]+/gi, '[kulcs]'],
  [/\b(access_token|refresh_token|apikey|api_key|token|code)=[^&\s"']+/gi, '$1=[rejtve]'],
  [/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '[e-mail]'],
  [/\bBearer\s+[\w.-]+/gi, 'Bearer [token]'],
  [/(?<![\w-])\d{6}(?![\w-])/g, '[kód]'],
];

/** Removes e-mail addresses, tokens, keys and 6-digit codes; caps the length. */
export function redact(input: string, max = 300): string {
  let s = input;
  for (const [re, rep] of RULES) s = s.replace(re, rep);
  return s.length > max ? `${s.slice(0, max)}…` : s;
}

function store(): Storage | undefined {
  try { return window.localStorage; } catch { return undefined; }
}

export function readDiagnostics(): DiagEntry[] {
  try {
    const v = JSON.parse(store()?.getItem(DIAG_KEY) ?? '[]') as unknown;
    return Array.isArray(v) ? (v as DiagEntry[]) : [];
  } catch {
    return [];
  }
}

/** Records only a code, the error class and a redacted message — never data payloads. */
export function recordError(code: string, err: unknown, now: Date = new Date()): DiagEntry {
  const e = err instanceof Error ? err : null;
  const entry: DiagEntry = { at: now.toISOString(), code: code.replace(/[^\w.-]/g, '_').slice(0, 60), name: e?.name ?? typeof err, message: redact(e?.message ?? String(err ?? '')) };
  try { store()?.setItem(DIAG_KEY, JSON.stringify([...readDiagnostics(), entry].slice(-MAX))); } catch { /* storage full or blocked */ }
  return entry;
}

export function clearDiagnostics() {
  try { store()?.removeItem(DIAG_KEY); } catch { /* ignore */ }
}

export function installGlobalErrorLog() {
  window.addEventListener('error', (ev) => { recordError('uncaught', ev.error ?? ev.message); });
  window.addEventListener('unhandledrejection', (ev) => { recordError('unhandled_rejection', ev.reason); });
}
