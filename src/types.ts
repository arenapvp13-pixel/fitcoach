// Tipos centrais do domínio. Todo registro persistido tem id + updatedAt
// para permitir sincronização futura entre dispositivos (last-write-wins).

export type Sex = 'masculino' | 'feminino';
export type Goal = 'ganhar_massa' | 'emagrecer' | 'definir' | 'manter';
export type ActivityLevel = 'sedentario' | 'leve' | 'moderado' | 'intenso' | 'muito_intenso';
export type Experience = 'iniciante' | 'intermediario' | 'avancado';
export type Equipment = 'academia' | 'halteres' | 'elasticos' | 'barra_fixa' | 'peso_corporal';
export type DietPref = 'vegetariano' | 'vegano' | 'sem_lactose' | 'sem_gluten';
export type Limitation = 'joelho' | 'ombro' | 'lombar' | 'punho' | 'quadril' | 'cardiaco' | 'gestante';
export type TrainLocation = 'academia' | 'casa';

export interface Profile {
  id: 'me';
  name: string;
  sex: Sex;
  birthYear: number;
  age: number;
  heightCm: number;
  weightKg: number;
  targetWeightKg: number;
  goal: Goal;
  activity: ActivityLevel;
  experience: Experience;
  trainingDays: number[]; // 0=domingo ... 6=sábado
  sessionMinutes: number;
  location: TrainLocation;
  equipment: Equipment[];
  dietPrefs: DietPref[];
  dislikedFoods: string[]; // ids de alimentos a evitar (alergias, preferências)
  limitations: Limitation[];
  limitationNotes: string;
  wakeTime: string; // "HH:MM"
  sleepTime: string;
  workTime: string; // horário preferido de treino
  mealsPerDay: number;
  createdAt: number;
  updatedAt: number;
}

export interface Targets {
  bmr: number;
  tdee: number;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  waterMl: number;
  notes: string[];
}

export interface Food {
  id: string;
  name: string;
  category: FoodCategory;
  // valores por 100 g (ou 100 ml)
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  unit?: { label: string; grams: number }; // ex.: 1 unidade = 50 g
  tags: string[]; // 'animal', 'lactose', 'gluten', 'carne', 'peixe', 'ovo'
  source: string;
  custom?: boolean;
  cheap?: boolean;
  updatedAt?: number;
}

export type FoodCategory =
  | 'cereal' | 'leguminosa' | 'proteina' | 'laticinio' | 'fruta' | 'verdura' | 'tuberculo' | 'gordura' | 'pao' | 'outro';

export type MealSlot = 'cafe' | 'lanche_manha' | 'almoco' | 'lanche_tarde' | 'jantar' | 'ceia';

export interface FoodLog {
  id: string;
  date: string; // YYYY-MM-DD
  slot: MealSlot;
  foodId: string;
  foodName: string;
  grams: number;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  createdAt: number;
  updatedAt: number;
}

export interface PlannedItem { foodId: string; grams: number }
export interface PlannedMeal { slot: MealSlot; time: string; items: PlannedItem[] }
export interface MealPlan {
  id: 'current';
  meals: PlannedMeal[];
  generatedAt: number;
  updatedAt: number;
}

export type MuscleGroup =
  | 'peito' | 'costas' | 'ombros' | 'biceps' | 'triceps' | 'quadriceps' | 'posterior' | 'gluteos' | 'panturrilha' | 'core' | 'cardio';

export interface Exercise {
  id: string;
  name: string;
  group: MuscleGroup;
  pattern: 'empurrar_h' | 'empurrar_v' | 'puxar_h' | 'puxar_v' | 'agachar' | 'dobrar_quadril' | 'isolado' | 'core' | 'cardio';
  equipment: Equipment[]; // qualquer um destes permite o exercício
  avoidIf: Limitation[];
  compound: boolean;
  howTo: string[];
  tips: string[];
  unit: 'reps' | 'segundos' | 'minutos';
}

export interface PlannedExercise {
  exerciseId: string;
  sets: number;
  repsMin: number;
  repsMax: number;
  restSec: number;
}

export interface WorkoutDay {
  weekday: number; // 0-6
  name: string;
  focus: string;
  exercises: PlannedExercise[];
}

export interface WorkoutPlan {
  id: 'current';
  splitName: string;
  location: TrainLocation;
  days: WorkoutDay[];
  deload: boolean;
  generatedAt: number;
  updatedAt: number;
}

export interface SetLog { reps: number; weight: number; done: boolean }
export interface ExerciseLog { exerciseId: string; sets: SetLog[]; target: PlannedExercise }

export interface WorkoutSession {
  id: string;
  date: string;
  dayName: string;
  startedAt: number;
  finishedAt?: number;
  exercises: ExerciseLog[];
  effort?: number; // 1-10 (percepção de esforço)
  soreness?: number; // 1-5
  notes?: string;
  updatedAt: number;
}

export interface WaterLog { id: string; date: string; ml: number; at: number; updatedAt: number }

export interface SleepLog {
  id: string;
  date: string; // data em que acordou
  bedTime: string;
  wakeTime: string;
  hours: number;
  quality: number; // 1-5
  updatedAt: number;
}

export interface WeightLog { id: string; date: string; kg: number; updatedAt: number }

export interface MeasureLog {
  id: string;
  date: string;
  cintura?: number;
  quadril?: number;
  peito?: number;
  braco?: number;
  coxa?: number;
  panturrilha?: number;
  gorduraPct?: number;
  updatedAt: number;
}

export interface PhotoLog { id: string; date: string; blob: Blob; pose: 'frente' | 'lado' | 'costas'; updatedAt: number }

export type ReminderKind = 'agua' | 'treino' | 'refeicao' | 'sono' | 'peso' | 'metas';

export interface Reminder {
  id: string;
  kind: ReminderKind;
  title: string;
  body: string;
  enabled: boolean;
  // ou horários fixos, ou intervalo entre start-end
  times: string[];
  intervalMin?: number;
  start?: string;
  end?: string;
  weekdays: number[];
  updatedAt: number;
}

export interface Setting { key: string; value: unknown; updatedAt: number }
