// Single source of truth for the synced Pro data model (ILP-02-01).
// `scripts/generate-schema.mjs` turns this into the reviewable SQL migration and the TypeScript row types.
// Keep this file free of imports and runtime-only TS syntax: Node loads it with type stripping.

export type ColumnType = 'uuid' | 'text' | 'int' | 'bigint' | 'num' | 'bool' | 'date' | 'ts' | 'jsonb' | 'text[]';

export interface ColumnDef {
  name: string;
  type: ColumnType;
  nullable?: boolean;
  default?: string;
  enum?: readonly string[];
  /** Extra SQL check on this column, written with the column name. */
  check?: string;
  /** Parent table in the pro schema (owner-scoped composite FK). */
  ref?: string;
}

export interface TableDef {
  name: string;
  description: string;
  columns: readonly ColumnDef[];
  /** Table-level checks. */
  checks?: readonly string[];
  /** Unique constraints among live rows (deleted_at is null), always including owner_id. */
  uniqueLive?: readonly (readonly string[])[];
  /** Partial unique index: [columns, where-clause]. */
  uniqueWhere?: readonly (readonly [readonly string[], string])[];
  indexes?: readonly (readonly string[])[];
}

/** Columns every synced owner table carries (sync metadata). */
export const COMMON_COLUMNS: readonly ColumnDef[] = [
  { name: 'id', type: 'uuid' },
  { name: 'owner_id', type: 'uuid' },
  { name: 'created_at', type: 'ts' },
  /** Logical client edit time (UTC), the primary LWW key. */
  { name: 'updated_at', type: 'ts' },
  { name: 'device_id', type: 'text', check: "char_length(device_id) between 1 and 64" },
  { name: 'client_seq', type: 'bigint', check: 'client_seq >= 0' },
  { name: 'mutation_id', type: 'uuid' },
  /** Server-assigned, monotonically increasing per row. */
  { name: 'revision', type: 'bigint', default: '0' },
  { name: 'server_updated_at', type: 'ts', default: 'now()' },
  /** Tombstone: rows are never physically deleted by the app. */
  { name: 'deleted_at', type: 'ts', nullable: true },
];

export const RIR_VALUES = ['0', '1', '2', '3', '4', '5', '5+'] as const;
export const LOAD_MODES = ['external', 'bodyweight', 'bodyweight_added', 'bodyweight_assisted'] as const;
export const SET_TYPES = ['work', 'warmup'] as const;

const n = (name: string, type: ColumnType, extra: Partial<ColumnDef> = {}): ColumnDef => ({ name, type, nullable: true, ...extra });
const r = (name: string, type: ColumnType, extra: Partial<ColumnDef> = {}): ColumnDef => ({ name, type, ...extra });
const rating = (name: string) => n(name, 'int', { check: `${name} between 1 and 5` });
const nonNeg = (name: string, type: ColumnType = 'num') => n(name, type, { check: `${name} >= 0` });
const rir = (name: string) => n(name, 'text', { enum: RIR_VALUES });

export const TABLES: readonly TableDef[] = [
  {
    name: 'profiles', description: 'Training profile (one per owner)',
    columns: [
      n('height_cm', 'num', { check: 'height_cm > 0 and height_cm < 300' }),
      n('birth_year', 'int', { check: 'birth_year between 1900 and 2100' }),
      n('experience', 'text', { enum: ['beginner', 'intermediate', 'advanced'] }),
      n('goal', 'text', { enum: ['hypertrophy', 'strength', 'recomposition', 'fitness'] }),
      n('target_weight_kg', 'num', { check: 'target_weight_kg > 0 and target_weight_kg < 500' }),
      n('target_date', 'date'),
      n('weight_milestones', 'jsonb'),
      n('limitations', 'text'),
      r('avoid_patterns', 'text[]', { default: "'{}'" }),
      n('preferred_minutes', 'int', { check: 'preferred_minutes between 10 and 300' }),
      r('timezone', 'text', { default: "'Europe/Budapest'" }),
    ],
    uniqueLive: [['owner_id']],
  },
  {
    name: 'preferences', description: 'App preferences (one per owner)',
    columns: [
      r('theme', 'text', { enum: ['dark', 'light', 'system'], default: "'system'" }),
      r('accent', 'text', { enum: ['lime', 'cyan', 'blue', 'orange'], default: "'lime'" }),
      r('motion', 'text', { enum: ['system', 'reduce', 'full'], default: "'system'" }),
      n('logo_concept', 'text', { enum: ['monogram', 'pulse', 'plate'] }),
      n('dashboard_order', 'jsonb'),
      n('hidden_cards', 'jsonb'),
      r('progress_step_kg', 'num', { default: '2', check: 'progress_step_kg > 0 and progress_step_kg <= 20' }),
      r('auto_timer', 'bool', { default: 'true' }),
      r('coach_enabled', 'bool', { default: 'true' }),
      n('reminder_settings', 'jsonb'),
    ],
    uniqueLive: [['owner_id']],
  },
  {
    name: 'muscle_priorities', description: 'Muscle priorities and weekly set targets',
    columns: [r('muscle_id', 'text'), r('priority', 'int', { check: 'priority between 0 and 3' }), nonNeg('target_min_sets', 'int'), nonNeg('target_max_sets', 'int')],
    checks: ['target_min_sets is null or target_max_sets is null or target_min_sets <= target_max_sets'],
    uniqueLive: [['owner_id', 'muscle_id']],
  },
  {
    name: 'exercises', description: 'Custom exercises (seed catalog ships with the app)',
    columns: [
      r('name_hu', 'text', { check: 'char_length(name_hu) between 1 and 120' }),
      r('primary_muscle', 'text'),
      r('secondary_muscles', 'text[]', { default: "'{}'" }),
      n('pattern', 'text'),
      r('equipment_requirements', 'text[]', { default: "'{}'" }),
      n('difficulty', 'int', { check: 'difficulty between 1 and 5' }),
      r('load_mode', 'text', { enum: LOAD_MODES }),
      r('unilateral', 'bool', { default: 'false' }),
      n('instructions', 'text'), n('common_errors', 'text'), n('image_ref', 'text'), n('video_url', 'text'),
      n('variant_group', 'text'), n('based_on_ref', 'text'),
    ],
  },
  {
    name: 'exercise_preferences', description: 'Favourite/excluded flags, ratings and notes per exercise',
    columns: [
      r('exercise_ref', 'text'), r('favorite', 'bool', { default: 'false' }), r('excluded', 'bool', { default: 'false' }),
      rating('rating'), rating('target_muscle_feel'), rating('discomfort'), rating('preference'), n('notes', 'text'),
    ],
    uniqueLive: [['owner_id', 'exercise_ref']],
  },
  {
    name: 'equipment', description: 'Equipment inventory (single editable profile)',
    columns: [
      r('kind', 'text', { enum: ['barbell', 'plate', 'dumbbell_fixed', 'dumbbell_handle', 'kettlebell', 'machine', 'cable', 'bench', 'rack', 'pullup_bar', 'dip_bar', 'band', 'other'] }),
      r('name', 'text'), nonNeg('bar_mass_kg'), nonNeg('unit_weight_kg'), r('quantity', 'int', { default: '1', check: 'quantity >= 0' }),
      nonNeg('max_load_kg'), n('increment_kg', 'num', { check: 'increment_kg > 0' }), r('supported_modes', 'text[]', { default: "'{}'" }), n('constraints', 'jsonb'),
    ],
  },
  {
    name: 'programs', description: 'Training programs; one active per owner',
    columns: [
      r('name', 'text', { check: 'char_length(name) between 1 and 120' }),
      r('status', 'text', { enum: ['active', 'draft', 'archived'] }),
      n('current_version_id', 'uuid'),
      r('scheduling_mode', 'text', { enum: ['weekdays', 'sequence'] }),
      n('source', 'text', { enum: ['manual', 'template', 'generated'] }),
    ],
    uniqueWhere: [[['owner_id'], "status = 'active' and deleted_at is null"]],
  },
  {
    name: 'program_versions', description: 'Immutable program configuration snapshots',
    columns: [r('program_id', 'uuid', { ref: 'programs' }), r('version', 'int', { check: 'version >= 1' }), r('configuration', 'jsonb'), n('note', 'text')],
    uniqueLive: [['owner_id', 'program_id', 'version']],
  },
  {
    name: 'plan_days', description: 'Days of a program version',
    columns: [
      r('version_id', 'uuid', { ref: 'program_versions' }), r('ordinal', 'int', { check: 'ordinal >= 0' }), r('label', 'text'),
      n('weekday', 'int', { check: 'weekday between 1 and 7' }), n('time_limit_minutes', 'int', { check: 'time_limit_minutes between 5 and 300' }),
    ],
    indexes: [['version_id']],
  },
  {
    name: 'plan_exercises', description: 'Exercises of a plan day',
    columns: [
      r('day_id', 'uuid', { ref: 'plan_days' }), r('exercise_ref', 'text'), r('ordinal', 'int', { check: 'ordinal >= 0' }),
      n('superset_group', 'uuid'), r('rep_min', 'int', { check: 'rep_min >= 1' }), r('rep_max', 'int', { check: 'rep_max >= 1' }),
      r('planned_sets', 'int', { check: 'planned_sets between 0 and 20' }), rir('target_rir'),
      r('rest_seconds', 'int', { check: 'rest_seconds between 0 and 900' }), r('load_mode', 'text', { enum: LOAD_MODES }),
      n('notes', 'text'),
    ],
    checks: ['rep_min <= rep_max'],
    indexes: [['day_id']],
  },
  {
    name: 'plan_sets', description: 'Per-set overrides of a planned exercise',
    columns: [
      r('plan_exercise_id', 'uuid', { ref: 'plan_exercises' }), r('set_index', 'int', { check: 'set_index >= 0' }),
      r('set_type', 'text', { enum: SET_TYPES }), nonNeg('planned_weight_kg'), n('planned_reps', 'int', { check: 'planned_reps >= 0' }),
      n('rep_min', 'int', { check: 'rep_min >= 1' }), n('rep_max', 'int', { check: 'rep_max >= 1' }), rir('target_rir'),
    ],
    uniqueLive: [['owner_id', 'plan_exercise_id', 'set_index']],
  },
  {
    name: 'macrocycles', description: 'Long-term goals and milestones',
    columns: [r('label', 'text'), n('goal', 'text'), n('start_date', 'date'), n('end_date', 'date'), n('milestones', 'jsonb')],
    checks: ['end_date is null or start_date is null or start_date <= end_date'],
  },
  {
    name: 'mesocycles', description: 'Mesocycles bound to a program version',
    columns: [
      n('macrocycle_id', 'uuid', { ref: 'macrocycles' }), r('program_version_id', 'uuid', { ref: 'program_versions' }),
      r('ordinal', 'int', { check: 'ordinal >= 0' }), r('length_weeks', 'int', { check: 'length_weeks between 1 and 52' }),
      r('status', 'text', { enum: ['planned', 'active', 'paused', 'completed', 'cancelled'] }),
      r('current_week', 'int', { default: '1', check: 'current_week >= 1' }), n('profile_snapshot', 'jsonb'),
      n('started_on', 'date'), n('ended_on', 'date'),
    ],
    uniqueWhere: [[['owner_id'], "status in ('active', 'paused') and deleted_at is null"]],
  },
  {
    name: 'cycle_weeks', description: 'Weekly targets of a mesocycle',
    columns: [
      r('mesocycle_id', 'uuid', { ref: 'mesocycles' }), r('week_index', 'int', { check: 'week_index >= 1' }),
      r('phase', 'text', { enum: ['loading', 'deload'] }), rir('target_rir'), n('volume_target', 'jsonb'), n('deload_config', 'jsonb'),
    ],
    uniqueLive: [['owner_id', 'mesocycle_id', 'week_index']],
  },
  {
    name: 'scheduled_occurrences', description: 'Planned training days and their resolution',
    columns: [
      n('cycle_week_id', 'uuid', { ref: 'cycle_weeks' }), r('day_id', 'uuid', { ref: 'plan_days' }), n('scheduled_date', 'date'),
      r('state', 'text', { enum: ['planned', 'completed', 'skipped'] }), n('session_id', 'uuid'), n('resolved_at', 'ts'),
    ],
    indexes: [['cycle_week_id']],
  },
  {
    name: 'sessions', description: 'Finished workouts with immutable plan snapshot',
    columns: [
      n('plan_version_id', 'uuid', { ref: 'program_versions' }), n('day_id', 'uuid', { ref: 'plan_days' }),
      n('occurrence_id', 'uuid', { ref: 'scheduled_occurrences' }), n('snapshot', 'jsonb'),
      r('local_date', 'date'), r('timezone', 'text', { default: "'Europe/Budapest'" }),
      r('started_at', 'ts'), n('finished_at', 'ts'), r('paused_seconds', 'int', { default: '0', check: 'paused_seconds >= 0' }),
      r('state', 'text', { enum: ['complete', 'partial', 'spontaneous'] }), n('bodyweight_kg', 'num', { check: 'bodyweight_kg > 0' }), n('notes', 'text'),
    ],
    checks: ['finished_at is null or finished_at >= started_at'],
    indexes: [['owner_id', 'local_date']],
  },
  {
    name: 'session_exercises', description: 'Exercises performed in a session',
    columns: [
      r('session_id', 'uuid', { ref: 'sessions' }), r('exercise_ref', 'text'), n('snapshot', 'jsonb'), r('ordinal', 'int', { check: 'ordinal >= 0' }),
      n('superset_group', 'uuid'), r('status', 'text', { enum: ['pending', 'done', 'skipped', 'substituted'] }), n('substitute_of', 'text'), n('notes', 'text'),
    ],
    indexes: [['session_id'], ['owner_id', 'exercise_ref']],
  },
  {
    name: 'session_sets', description: 'Logged sets: planned target and actual values kept separate',
    columns: [
      r('session_exercise_id', 'uuid', { ref: 'session_exercises' }), r('set_index', 'int', { check: 'set_index >= 0' }),
      r('set_type', 'text', { enum: SET_TYPES }), n('planned', 'jsonb'),
      nonNeg('load_kg'), nonNeg('added_kg'), nonNeg('assist_kg'), n('reps', 'int', { check: 'reps >= 0' }), rir('rir'),
      r('failed', 'bool', { default: 'false' }), r('status', 'text', { enum: ['done', 'skipped'] }),
      n('started_at', 'ts'), n('completed_at', 'ts'), n('rest_seconds', 'int', { check: 'rest_seconds >= 0' }),
    ],
    uniqueLive: [['owner_id', 'session_exercise_id', 'set_index']],
  },
  {
    name: 'session_reviews', description: 'Optional pre/post workout check-in',
    columns: [
      r('session_id', 'uuid', { ref: 'sessions' }), rating('energy'), rating('fatigue'), rating('sleep_quality'), rating('mood'),
      rating('soreness'), rating('stress'), rating('wellbeing'), n('sleep_hours', 'num', { check: 'sleep_hours between 0 and 24' }),
      n('discomfort_note', 'text'), n('notes', 'text'),
    ],
    uniqueLive: [['owner_id', 'session_id']],
  },
  {
    name: 'interruptions', description: 'Training breaks (illness, travel, other)',
    columns: [r('start_date', 'date'), n('end_date', 'date'), n('reason', 'text'), n('kind', 'text', { enum: ['illness', 'vacation', 'other'] })],
    checks: ['end_date is null or start_date <= end_date'],
  },
  {
    name: 'weight_entries', description: 'Dated bodyweight measurements (backdating allowed)',
    columns: [r('local_date', 'date'), r('kg', 'num', { check: 'kg > 0 and kg < 500' })],
    uniqueLive: [['owner_id', 'local_date']],
  },
  {
    name: 'body_measurements', description: 'Body measurements and optional composition',
    columns: [
      r('local_date', 'date'), n('waist_cm', 'num', { check: 'waist_cm > 0' }), n('chest_cm', 'num', { check: 'chest_cm > 0' }),
      n('hip_cm', 'num', { check: 'hip_cm > 0' }), n('arm_cm', 'num', { check: 'arm_cm > 0' }), n('thigh_cm', 'num', { check: 'thigh_cm > 0' }),
      n('fat_pct', 'num', { check: 'fat_pct between 1 and 80' }), n('muscle_kg', 'num', { check: 'muscle_kg > 0' }),
    ],
    uniqueLive: [['owner_id', 'local_date']],
  },
  {
    name: 'photos', description: 'Private progress photos (files in bucket pro-photos)',
    columns: [
      r('local_date', 'date'), r('view', 'text', { enum: ['front', 'side', 'back'] }), n('storage_path', 'text'),
      n('width', 'int', { check: 'width > 0' }), n('height', 'int', { check: 'height > 0' }), n('mime', 'text', { enum: ['image/webp', 'image/jpeg'] }),
      n('size_bytes', 'int', { check: 'size_bytes > 0' }), r('cache_locally', 'bool', { default: 'false' }),
    ],
    indexes: [['owner_id', 'local_date']],
  },
  {
    name: 'foods', description: 'Own foods with nutrients per serving',
    columns: [r('name', 'text'), r('serving_unit', 'text'), r('serving_size', 'num', { check: 'serving_size > 0' }),
      nonNeg('energy_kcal'), nonNeg('protein_g'), nonNeg('carbs_g'), nonNeg('fat_g')],
  },
  { name: 'meal_templates', description: 'Saved meals', columns: [r('name', 'text')] },
  {
    name: 'meal_template_items', description: 'Foods in a saved meal with nutrient snapshot',
    columns: [r('template_id', 'uuid', { ref: 'meal_templates' }), r('food_id', 'uuid', { ref: 'foods' }), r('quantity', 'num', { check: 'quantity > 0' }),
      nonNeg('energy_kcal'), nonNeg('protein_g'), nonNeg('carbs_g'), nonNeg('fat_g')],
  },
  {
    name: 'nutrition_entries', description: 'Manual nutrition log with nutrient snapshot',
    columns: [
      r('local_date', 'date'), n('meal_label', 'text'), n('food_id', 'uuid', { ref: 'foods' }), n('template_id', 'uuid', { ref: 'meal_templates' }),
      n('amount', 'num', { check: 'amount > 0' }), nonNeg('energy_kcal'), nonNeg('protein_g'), nonNeg('carbs_g'), nonNeg('fat_g'), n('note', 'text'),
    ],
    indexes: [['owner_id', 'local_date']],
  },
  {
    name: 'nutrition_targets', description: 'Manually set nutrition targets from a date on',
    columns: [r('effective_date', 'date'), nonNeg('energy_kcal'), nonNeg('protein_g'), nonNeg('carbs_g'), nonNeg('fat_g')],
    uniqueLive: [['owner_id', 'effective_date']],
  },
  {
    name: 'activity_entries', description: 'Steps, walking, cardio and other activity',
    columns: [r('local_date', 'date'), r('kind', 'text', { enum: ['steps', 'walk', 'cardio', 'other'] }), nonNeg('steps', 'int'),
      nonNeg('duration_min', 'int'), nonNeg('distance_km'), n('note', 'text')],
    indexes: [['owner_id', 'local_date']],
  },
  {
    name: 'hydration_entries', description: 'Daily fluid intake',
    columns: [r('local_date', 'date'), r('daily_ml', 'int', { check: 'daily_ml between 0 and 20000' })],
    uniqueLive: [['owner_id', 'local_date']],
  },
  {
    name: 'method_profiles', description: 'Training methodology profiles (presets + one custom)',
    columns: [
      r('kind', 'text', { enum: ['preset', 'custom'] }), n('preset_key', 'text'), r('name', 'text'), n('goal', 'text'),
      r('config', 'jsonb'), r('rule_version', 'text'), r('is_selected', 'bool', { default: 'false' }),
    ],
    uniqueWhere: [[['owner_id'], "kind = 'custom' and deleted_at is null"], [['owner_id'], 'is_selected and deleted_at is null']],
  },
  {
    name: 'recommendations', description: 'Iron Coach recommendations and decisions (history is immutable)',
    columns: [
      r('category', 'text'), r('severity', 'text', { enum: ['info', 'recommendation', 'warning'] }),
      r('confidence', 'text', { enum: ['low', 'medium', 'high'] }), r('fingerprint', 'text'), r('rule_version', 'text'),
      n('source_refs', 'jsonb'), n('before', 'jsonb'), n('after', 'jsonb'),
      r('status', 'text', { enum: ['open', 'accepted', 'dismissed', 'deferred', 'undone', 'superseded'] }),
      r('rationale_hu', 'text'), n('decision_reason', 'text'), n('decided_at', 'ts'), n('defer_until', 'date'),
    ],
    indexes: [['owner_id', 'fingerprint'], ['owner_id', 'status']],
  },
  {
    name: 'notifications', description: 'In-app inbox',
    columns: [r('kind', 'text'), n('read_at', 'ts'), n('payload', 'jsonb'), n('related_id', 'uuid')],
    indexes: [['owner_id', 'read_at']],
  },
];

export const TABLE_NAMES = TABLES.map((t) => t.name);
