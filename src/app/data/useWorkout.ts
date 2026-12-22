import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useData } from '@/app/data/DataProvider';
import { useCatalog, useTable } from '@/app/data/useTable';
import { holdUpdates } from '@/app/update-guard';
import { achievableForExercise } from '@/domain/equipment/inventory';
import { activeMethod } from '@/domain/program/method-repo';
import type { BuildContext } from '@/domain/workout/build';
import { useCycles } from '@/app/data/useCycles';
import type { ReviewRatings } from '@/domain/workout/draft';
import { startWorkout, type CycleWeekContext } from '@/domain/workout/build';
import { DRAFT_KEY, DRAFT_VERSION, type WorkoutDraft } from '@/domain/workout/draft';
import { toLoggedSets } from '@/domain/workout/logged';
import { DEFAULT_TIME_ZONE, toLocalDate } from '@/lib/format';

/**
 * The active workout draft. Every change is written to the device immediately (serialised, last change
 * wins), and while a draft exists app updates are held back so a new version cannot interrupt it.
 * undefined = loading, null = no active workout.
 */
export function useWorkoutDraft() {
  const { store } = useData();
  const [draft, setDraft] = useState<WorkoutDraft | null | undefined>(undefined);
  const latest = useRef<WorkoutDraft | null | undefined>(undefined);
  const queue = useRef<Promise<void>>(Promise.resolve());

  const pending = useRef(0);

  useEffect(() => {
    let alive = true;
    const load = () =>
      void store.getDraft<WorkoutDraft>(DRAFT_KEY).then((d) => {
        // While own changes are still being written, a read may return an older copy: ignore it, the
        // write that finishes last triggers another read. Never step back to an older draft.
        if (!alive || pending.current > 0) return;
        const valid = d && d.version === DRAFT_VERSION ? d : null;
        const cur = latest.current;
        if (valid && cur && valid.id === cur.id && valid.updatedAt < cur.updatedAt) return;
        latest.current = valid;
        setDraft(valid);
      });
    load();
    const off = store.subscribeDraft(load);
    return () => { alive = false; off(); };
  }, [store]);

  /** Applies a pure change to the latest draft and persists it. Errors are re-thrown to the caller. */
  const apply = useCallback((change: (d: WorkoutDraft, now: number) => WorkoutDraft) => {
    const current = latest.current;
    if (!current) return;
    const next = change(current, Date.now());
    if (next === current) return;
    latest.current = next;
    setDraft(next);
    pending.current++;
    queue.current = queue.current.then(() => store.saveDraft(DRAFT_KEY, 'workout', next)).catch(() => undefined).finally(() => { pending.current--; });
  }, [store]);

  const begin = useCallback(async (d: WorkoutDraft) => {
    latest.current = d;
    setDraft(d);
    await store.saveDraft(DRAFT_KEY, 'workout', d);
  }, [store]);

  return { draft, apply, begin };
}

/** Holds app updates while a workout is in progress (mounted once in the shell). */
export function useWorkoutUpdateHold() {
  const { draft } = useWorkoutDraft();
  const active = !!draft;
  useEffect(() => (active ? holdUpdates('active-workout') : undefined), [active]);
}

/** Catalog, equipment, history and method in one place for building drafts and summaries. */
export function useTrainingContext() {
  const { store } = useData();
  const catalog = useCatalog();
  const sessions = useTable('sessions');
  const sesEx = useTable('session_exercises');
  const sets = useTable('session_sets');
  const methods = useTable('method_profiles');
  const prefs = useTable('preferences');
  return useMemo(() => {
    if (!catalog || !sessions || !sesEx || !sets || !methods || !prefs) return null;
    const byId = new Map(catalog.entries.map((e) => [e.id, e]));
    const history = toLoggedSets(sessions, sesEx, sets);
    const method = activeMethod(methods);
    const pref = prefs.find((p) => p.deleted_at === null) ?? null;
    const achievableFor = (ref: string) => { const e = byId.get(ref); return e ? achievableForExercise(catalog.equipment, e) : []; };
    const buildContext = (now = Date.now()): BuildContext => ({
      lookup: (ref) => byId.get(ref), achievableFor: (e) => achievableForExercise(catalog.equipment, e), history, method: method.config,
      uuid: store.ctx.uuid, now, localDate: toLocalDate(new Date(now)), timezone: DEFAULT_TIME_ZONE, coachEnabled: pref?.coach_enabled ?? true,
    });
    return { catalog, byId, sessions, sesEx, sets, history, method, autoTimer: pref?.auto_timer ?? true, coachEnabled: pref?.coach_enabled ?? true, achievableFor, buildContext };
  }, [catalog, sessions, sesEx, sets, methods, prefs, store]);
}

/** Re-renders every `ms` while enabled (elapsed time and rest countdown). */
export function useNow(ms = 1000, enabled = true): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!enabled) return;
    const t = setInterval(() => setNow(Date.now()), ms);
    const onVis = () => setNow(Date.now());
    document.addEventListener('visibilitychange', onVis);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', onVis); };
  }, [ms, enabled]);
  return now;
}

/** The next planned workout and a one-tap start for it (ILP-06-01). */
export function usePlannedStart() {
  const cycles = useCycles();
  const ctx = useTrainingContext();
  const { draft, begin } = useWorkoutDraft();
  return useMemo(() => {
    if (!cycles || !ctx) return null;
    const { plans, running, currentWeekRow } = cycles;
    const active = plans.active;
    const next = plans.next;
    const cycleActive = running?.status === 'active' && running.program_version_id === active?.version?.id;
    const dl = (currentWeekRow?.deload_config ?? {}) as { volumeFactor?: number; loadFactor?: number };
    const week: CycleWeekContext | null = cycleActive && currentWeekRow
      ? { id: currentWeekRow.id, phase: currentWeekRow.phase, targetRir: currentWeekRow.target_rir, volumeFactor: dl.volumeFactor ?? 1, loadFactor: dl.loadFactor ?? 1 }
      : null;
    const build = (opts: { lighterDay?: boolean; review?: ReviewRatings } = {}) => {
      if (!active?.version || !next) return null;
      return startWorkout(ctx.buildContext(), {
        source: 'plan', title: next.day.label, programName: active.program.name, planVersionId: active.version.id, planDayRowId: plans.nextDayRow?.id ?? null,
        scheduledDate: next.date, day: next.day, week, lighterDay: opts.lighterDay ?? false, ...(opts.review ? { review: opts.review } : {}),
      });
    };
    const start = async (opts: { lighterDay?: boolean; review?: ReviewRatings } = {}) => {
      const d = build(opts);
      if (d) await begin(d);
      return d;
    };
    return { active, next, week, draft, build, start, begin, ctx };
  }, [cycles, ctx, draft, begin]);
}
