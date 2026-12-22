// Exercise taxonomy with Hungarian labels (ILP-03-01). Keys are stable identifiers used in data.

export const MUSCLES = {
  chest: 'Mell', lats: 'Széles hátizom', upper_back: 'Felső hát', traps: 'Csuklyásizom',
  front_delts: 'Elülső váll', side_delts: 'Oldalsó váll', rear_delts: 'Hátsó váll',
  biceps: 'Bicepsz', triceps: 'Tricepsz', forearms: 'Alkar', abs: 'Egyenes hasizom', obliques: 'Ferde hasizom',
  lower_back: 'Gerincfeszítők', glutes: 'Farizom', quads: 'Combfeszítő', hamstrings: 'Combhajlító',
  adductors: 'Combközelítő', abductors: 'Csípőtávolító', calves: 'Vádli',
} as const;
export type Muscle = keyof typeof MUSCLES;

export const PATTERNS = {
  horizontal_push: 'Vízszintes nyomás', vertical_push: 'Függőleges nyomás', horizontal_pull: 'Vízszintes húzás',
  vertical_pull: 'Függőleges húzás', squat: 'Guggolás', hinge: 'Csípőhajlítás', lunge: 'Kitörés, egylábas',
  hip_extension: 'Csípőfeszítés', knee_flexion: 'Térdhajlítás', knee_extension: 'Térdfeszítés',
  elbow_flexion: 'Könyökhajlítás', elbow_extension: 'Könyökfeszítés', shoulder_raise: 'Vállemelés',
  fly: 'Mellizom-tárogatás', rear_fly: 'Hátsóváll-tárogatás', shrug: 'Vállvonogatás', core_flexion: 'Törzshajlítás',
  core_stability: 'Törzsstabilizálás', calf_raise: 'Vádliemelés', carry: 'Cipelés', hip_abduction: 'Csípőtávolítás',
  hip_adduction: 'Csípőközelítés', dip: 'Tolódzkodás (lefelé nyomás)', wrist: 'Csuklóhajlítás',
} as const;
export type Pattern = keyof typeof PATTERNS;

export const REQUIREMENTS = {
  barbell: 'Egyenes rúd', ez_bar: 'EZ-rúd', dumbbells: 'Kézisúlyzó', kettlebell: 'Kettlebell', bench: 'Pad',
  incline_bench: 'Állítható (döntött) pad', rack: 'Guggolóállvány', pullup_bar: 'Húzódzkodó rúd', dip_bar: 'Tolódzkodó korlát',
  cable_high: 'Felső csiga', cable_low: 'Alsó csiga', leg_press: 'Lábtoló gép', leg_curl: 'Lábhajlító gép',
  leg_extension: 'Combfeszítő gép', machine_chest: 'Mellgép', machine_row: 'Gépi evezés', smith: 'Smith-gép', band: 'Gumiszalag',
} as const;
export type Requirement = keyof typeof REQUIREMENTS;

export const LOAD_MODES = {
  external: 'Külső súly', bodyweight: 'Saját testsúly', bodyweight_added: 'Testsúly + hozzáadott súly',
  bodyweight_assisted: 'Testsúly rásegítéssel',
} as const;
export type LoadMode = keyof typeof LOAD_MODES;

/** Which weight calculator applies (ILP-03-06). Dumbbell/kettlebell loads are recorded per implement. */
export const IMPLEMENTS = {
  barbell: 'Rúd', ez_bar: 'EZ-rúd', dumbbell: 'Kézisúlyzó (darabonként)', kettlebell: 'Kettlebell', cable: 'Csiga',
  machine: 'Gép', bodyweight: 'Testsúly',
} as const;
export type Implement = keyof typeof IMPLEMENTS;

export const DIFFICULTY = { 1: 'Kezdő', 2: 'Könnyű', 3: 'Közepes', 4: 'Haladó', 5: 'Nagyon haladó' } as const;
export type Difficulty = keyof typeof DIFFICULTY;

export interface CatalogExercise {
  id: string;
  nameHu: string;
  primaryMuscle: Muscle;
  secondaryMuscles: Muscle[];
  pattern: Pattern;
  requires: Requirement[];
  difficulty: Difficulty;
  loadMode: LoadMode;
  implement: Implement;
  unilateral: boolean;
  variantGroup: string | null;
  instructions: string;
  commonErrors: string;
  videoUrl: string | null;
  source: 'seed' | 'custom';
}
