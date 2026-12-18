import Dexie, { type Table } from 'dexie';
import type {
  Profile, FoodLog, MealPlan, WorkoutPlan, WorkoutSession, WaterLog, SleepLog,
  WeightLog, MeasureLog, PhotoLog, Reminder, Setting, Food,
} from '../types';

// Banco local (IndexedDB). Os dados nunca saem do aparelho, exceto quando
// o usuário exporta manualmente um backup.
export class FitDB extends Dexie {
  profile!: Table<Profile, string>;
  foodLogs!: Table<FoodLog, string>;
  customFoods!: Table<Food, string>;
  mealPlan!: Table<MealPlan, string>;
  workoutPlan!: Table<WorkoutPlan, string>;
  sessions!: Table<WorkoutSession, string>;
  water!: Table<WaterLog, string>;
  sleep!: Table<SleepLog, string>;
  weights!: Table<WeightLog, string>;
  measures!: Table<MeasureLog, string>;
  photos!: Table<PhotoLog, string>;
  reminders!: Table<Reminder, string>;
  settings!: Table<Setting, string>;

  constructor() {
    super('fitcoach');
    this.version(1).stores({
      profile: 'id',
      foodLogs: 'id, date, updatedAt',
      customFoods: 'id, name',
      mealPlan: 'id',
      workoutPlan: 'id',
      sessions: 'id, date, startedAt',
      water: 'id, date',
      sleep: 'id, date',
      weights: 'id, date',
      measures: 'id, date',
      photos: 'id, date',
      reminders: 'id, kind',
      settings: 'key',
    });
  }
}

export const db = new FitDB();

export const uid = () =>
  (globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`);

export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  const s = await db.settings.get(key);
  return (s?.value as T) ?? fallback;
}
export async function setSetting(key: string, value: unknown) {
  await db.settings.put({ key, value, updatedAt: Date.now() });
}
