import type { NotificationsRow } from '@/data/schema/types.gen';

// In-app inbox (ILP-10-04). Notifications are DERIVED from data with a stable key, written once and
// never duplicated; read state is kept. No sound or vibration anywhere.

export type NotificationKind = 'record' | 'milestone' | 'coach_weekly' | 'coach_before' | 'weigh_in';
export const NOTIFICATION_KINDS: Record<NotificationKind, string> = {
  record: 'Rekordok', milestone: 'Mérföldkövek', coach_weekly: 'Heti Iron Coach összegzés', coach_before: 'Edzés előtti Iron Coach', weigh_in: 'Heti testsúly-emlékeztető',
};

export interface Derived {
  key: string;
  kind: NotificationKind;
  title: string;
  body: string;
  link: string;
  relatedId: string | null;
}

export interface NotifySettings {
  kinds: Record<NotificationKind, boolean>;
  /** System notification opt-in (only where the browser supports and the user allowed it). */
  push: boolean;
}

export const DEFAULT_NOTIFY: NotifySettings = { kinds: { record: true, milestone: true, coach_weekly: true, coach_before: true, weigh_in: true }, push: false };

export function parseNotify(reminderSettings: unknown): NotifySettings {
  const n = (reminderSettings as { notify?: Partial<NotifySettings> } | null)?.notify;
  return { kinds: { ...DEFAULT_NOTIFY.kinds, ...(n?.kinds ?? {}) }, push: n?.push === true };
}

const keyOf = (r: Pick<NotificationsRow, 'payload'>) => (r.payload as { key?: string } | null)?.key ?? null;

/** Derived notifications that are enabled and not yet stored (stored = any row with the key, even deleted). */
export function missingNotifications(derived: readonly Derived[], stored: readonly Pick<NotificationsRow, 'payload'>[], settings: NotifySettings): Derived[] {
  const have = new Set(stored.map(keyOf).filter(Boolean));
  const seen = new Set<string>();
  return derived.filter((d) => settings.kinds[d.kind] && !have.has(d.key) && !seen.has(d.key) && seen.add(d.key));
}

export const unreadCount = (rows: readonly NotificationsRow[]) => rows.filter((r) => r.deleted_at === null && r.read_at === null).length;
