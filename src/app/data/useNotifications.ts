import { useEffect, useMemo, useRef } from 'react';
import { useData } from '@/app/data/DataProvider';
import { useCoach } from '@/app/data/useCoach';
import { usePrefRow } from '@/app/data/usePrefRow';
import { useTable } from '@/app/data/useTable';
import { goalProgress, parseMilestones, weighInDue, weightSeries } from '@/domain/body/body';
import { missingNotifications, parseNotify, type Derived } from '@/domain/home/notifications';
import { RECORD_LABELS } from '@/domain/stats/records';
import { addDays, mondayOf } from '@/domain/stats/metrics';
import { formatNumber } from '@/lib/format';

/** Derives inbox items from current data (records, milestones, coach, weigh-in) and stores new ones once. */
export function useNotificationSync() {
  const { store } = useData();
  const coach = useCoach();
  const stored = useTable('notifications');
  const profiles = useTable('profiles');
  const { row: pref } = usePrefRow();
  const busy = useRef(false);

  const derived = useMemo<Derived[] | null>(() => {
    if (!coach || !profiles) return null;
    const { stats, today } = coach;
    const out: Derived[] = [];
    const since = addDays(today, -14);
    for (const e of stats.events.filter((x) => x.scope === 'all' && x.date >= since)) {
      out.push({ key: `record|${e.sessionId}|${e.exerciseRef}|${e.type}|${e.loadKg ?? ''}`, kind: 'record', relatedId: e.sessionId, link: `/edzes/${e.sessionId}`,
        title: `Új rekord: ${e.nameHu}`, body: `${RECORD_LABELS[e.type]}: ${formatNumber(e.value)} (előző: ${formatNumber(e.previous)}), ${e.date}.` });
    }
    const profile = profiles.find((p) => p.deleted_at === null);
    const g = goalProgress(weightSeries(stats.ds.weights), profile?.target_weight_kg ?? null, parseMilestones(profile?.weight_milestones));
    for (const m of g.reached.filter((x) => x.reached)) out.push({ key: `milestone|${m.id}`, kind: 'milestone', relatedId: null, link: '/fejlodes/test', title: `Mérföldkő elérve: ${m.label}`, body: `${formatNumber(m.kg)} kg.` });
    const monday = mondayOf(today);
    if (coach.enabled && coach.visible.length) out.push({ key: `coach_weekly|${monday}`, kind: 'coach_weekly', relatedId: null, link: '/tovabbiak/iron-coach', title: 'Heti Iron Coach összegzés', body: `${coach.visible.length} nyitott javaslat; a legfontosabb: ${coach.visible[0]?.titleHu ?? ''}.` });
    const next = stats.plans.next;
    const dayRefs = new Set(next?.day.exercises.map((e) => e.exerciseRef) ?? []);
    const before = coach.visible.filter((a) => a.context === 'before' && (a.exerciseRef === null || dayRefs.has(a.exerciseRef)));
    if (coach.enabled && next?.date === today && before.length) out.push({ key: `coach_before|${today}`, kind: 'coach_before', relatedId: null, link: '/edzes', title: `Mai edzés: ${next.day.label}`, body: `${before.length} kapcsolódó javaslat: ${before[0]?.titleHu ?? ''}.` });
    const weekday = ((pref?.reminder_settings ?? {}) as { weightWeekday?: number | null }).weightWeekday ?? null;
    if (weighInDue(stats.ds.weights, today, weekday)) out.push({ key: `weigh_in|${monday}`, kind: 'weigh_in', relatedId: null, link: '/fejlodes/test', title: 'Heti testsúlymérés', body: 'Ezen a héten még nincs rögzített testsúly.' });
    return out;
  }, [coach, profiles, pref]);

  useEffect(() => {
    if (!derived || !stored || busy.current) return;
    const settings = parseNotify(pref?.reminder_settings);
    const fresh = missingNotifications(derived, stored, settings);
    if (!fresh.length) return;
    busy.current = true;
    void store.putBatch(fresh.map((d) => ({ table: 'notifications' as const, data: { kind: d.kind, read_at: null, related_id: d.relatedId, payload: { key: d.key, title: d.title, body: d.body, link: d.link } as never } })))
      .then(() => {
        if (settings.push && typeof Notification !== 'undefined' && Notification.permission === 'granted' && 'serviceWorker' in navigator) {
          void navigator.serviceWorker.ready.then((reg) => {
            for (const d of fresh.filter((x) => x.kind === 'weigh_in' || x.kind === 'coach_before' || x.kind === 'record')) {
              void reg.showNotification(d.title, { body: d.body, tag: d.key, silent: true, data: { link: d.link }, icon: '/icons/icon-192.png' });
            }
          }).catch(() => undefined);
        }
      })
      .finally(() => { busy.current = false; });
  }, [derived, stored, pref, store]);
}
