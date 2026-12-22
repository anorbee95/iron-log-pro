# Adatmodell – logical specification
All mutable owner tables use UUID id, owner_id UUID, created_at, updated_at, mutation_id, revision, deleted_at optional; owner FK auth.users, owner-scoped composite FK or validated RPC to prevent cross-owner references. New pro_ namespace in existing project; actual schema and constraints verified in phase 00. Read-only seed exercises exposed only to authorized account or bundled locally. No SQL applied by this package.
| Entity (pro_ prefix) | Fields and relationships |
|---|---|
| owner_access | owner_uid allowlist (server-managed, no client write) |
| profiles | owner_id unique, height_cm, birth_year/age, experience, goal, target_weight, limits, preferred_minutes, timezone |
| preferences | theme, accent, dashboard_order, hidden_cards, progress_step, auto_timer, coach_enabled, reminder settings |
| muscle_priorities | owner, muscle_id, priority, target_min/max |
| exercises | stable id, owner nullable only for protected seed, name_hu, primary_muscle, secondary_muscles, pattern, equipment_requirements, difficulty, load_mode, instructions, errors, image_ref, video_url, variant_group |
| exercise_preferences | exercise_id, favorite, excluded, ratings, notes |
| equipment | type, name, bar_mass, pair_weight, plate_weight, quantity, max_load, supported_modes, constraints |
| programs | name, status active/draft/archived, current_version_id, scheduling_mode |
| program_versions | program_id, version, created_at, immutable configuration |
| plan_days | version_id, ordinal, label, weekday optional, time_limit |
| plan_exercises | day_id, exercise_id, order, superset_pair_id, rep_min/max, planned_sets, target_rir, rest_seconds, load_mode |
| plan_sets | plan_exercise_id, set_index, type work/warmup, planned_weight/reps/range/RIR overrides |
| macrocycles | label, goal, dates, milestones |
| mesocycles | macro_id, program_version_id, ordinal, length_weeks, status, current_week, profile_snapshot |
| cycle_weeks | mesocycle_id, index, phase, target_rir, volume_target, deload_config |
| scheduled_occurrences | cycle_week_id, day_id, scheduled_date, state planned/completed/skipped; session_id optional |
| sessions | immutable plan_version/day/goal snapshot, occurrence_id optional, local_date, started_at/finished_at, paused_seconds, state complete/partial/spontaneous, bodyweight_at_time |
| session_exercises | session_id, exercise_id, snapshot name/load_mode/target muscle/superset/order, status, substitute_of, notes |
| session_sets | session_exercise_id, set_index, type, planned target values, actual_load, reps, rir nullable enum, failed_rep boolean, added/assist kg, status, timestamps, rest_seconds nullable |
| session_reviews | session_id, pre/post ratings, sleep_hours, fatigue, stress, motivation, soreness, notes |
| interruptions | start/end local_date, reason |
| weight_entries | local_date unique per owner, kg |
| body_measurements | local_date, waist/chest/hip/arm/thigh_cm, optional fat_pct, muscle_kg, optional weight ref |
| photos | local_date, view front/side/back, storage_path, dimensions, mime, size, cache_pref |
| foods | name, serving_unit, energy_kcal, P/C/F per serving |
| meal_templates | name; meal_template_items(food_id, qty, nutrient snapshot) |
| nutrition_entries | local_date, meal label, food/template ref optional, amount, kcal/P/C/F snapshot |
| nutrition_targets | effective date, manually set nullable kcal/P/C/F |
| activity_entries | local_date, kind, steps, duration, distance nullable |
| hydration_entries | local_date, daily_ml |
| method_profiles | preset/custom, goal, config JSON validated, rule version |
| recommendations | category, severity, confidence, fingerprint, rule version, source_refs, before/after, status, rationale, decision reason/time |
| notifications | kind, read_at, payload, related_id |
| sync_mutations | owner_uid, mutation_id unique, record/entity, version, operation, server cursor/change log |
## Invariants
One active program per owner (partial unique index); one custom method profile; one owner; stable variant identity; work/warmup type; positive reps/loads where valid, zero legitimate, null unknown; RIR value 0..5 or 5+ separate failed flag; supersets exactly two exercises; statuses validated. Plan and session snapshots immutable after day boundary except authorized same-day corrections; local day Europe/Budapest default, timezone recorded; dates UTC for timestamps, local date for grouping. No edits to previous days via direct API, enforce server-side authorized operation when feasible including sync of edits made same day offline, with documented conflict/time policy. Backdated weight entries allowed. Stats calculated derived from actual records and can be rebuilt. Use transactions for final session graph and restore. Index owner+updated/change cursor, session date, exercise id, program/version, local_date.
