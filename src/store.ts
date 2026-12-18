import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo } from 'react';
import { db, uid } from './db/db';
import { BASE_FOODS } from './data/foods';
import { computeTargets } from './lib/calc';
import { generateMealPlan } from './lib/mealPlan';
import { generateWorkoutPlan } from './lib/workoutGen';
import { defaultReminders } from './lib/reminders';
import { toISODate } from './lib/date';
import type { Food, Profile } from './types';

/** undefined = carregando; null = sem perfil (primeiro acesso). */
export function useProfile() {
  return useLiveQuery(async () => (await db.profile.get('me')) ?? null, []);
}

export function useFoods() {
  const custom = useLiveQuery(() => db.customFoods.toArray(), []) ?? [];
  return useMemo(() => {
    const all: Food[] = [...BASE_FOODS, ...custom];
    const map = Object.fromEntries(all.map((f) => [f.id, f])) as Record<string, Food>;
    return { all, map };
  }, [custom]);
}

export function useWorkoutPlan() { return useLiveQuery(() => db.workoutPlan.get('current'), []); }
export function useMealPlan() { return useLiveQuery(() => db.mealPlan.get('current'), []); }

export function isTrainingDay(p: Profile, date = new Date()) { return p.trainingDays.includes(date.getDay()); }

export function useTargets(p: Profile | null | undefined) {
  return useMemo(() => (p ? computeTargets(p, isTrainingDay(p)) : null), [p]);
}

export function useToday() { return toISODate(); }

export async function saveProfile(p: Profile, opts: { regenerateWorkout?: boolean; regenerateMeals?: boolean; resetReminders?: boolean } = {}) {
  p.updatedAt = Date.now();
  await db.profile.put(p);
  const foods = Object.fromEntries([...BASE_FOODS, ...(await db.customFoods.toArray())].map((f) => [f.id, f]));
  if (opts.regenerateWorkout) {
    const old = await db.workoutPlan.get('current');
    await db.workoutPlan.put(generateWorkoutPlan(p, { deload: old?.deload }));
  }
  if (opts.regenerateMeals) await db.mealPlan.put(generateMealPlan(p, computeTargets(p), foods));
  if (opts.resetReminders) {
    await db.reminders.clear();
    await db.reminders.bulkPut(defaultReminders(p));
  }
}

export async function addWater(ml: number, date = toISODate()) {
  await db.water.add({ id: uid(), date, ml, at: Date.now(), updatedAt: Date.now() });
}

export async function logWeight(kg: number, date = toISODate()) {
  const existing = await db.weights.where('date').equals(date).first();
  await db.weights.put({ id: existing?.id ?? uid(), date, kg, updatedAt: Date.now() });
  const p = await db.profile.get('me');
  const latest = (await db.weights.orderBy('date').last())!;
  if (p && latest.date === date) await db.profile.put({ ...p, weightKg: kg, updatedAt: Date.now() });
}
