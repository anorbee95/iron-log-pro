/** Only absolute https links are shown or stored; returns the host for display, or null. */
export function safeHttpsHost(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    return u.protocol === 'https:' && u.hostname.includes('.') ? u.hostname : null;
  } catch {
    return null;
  }
}
