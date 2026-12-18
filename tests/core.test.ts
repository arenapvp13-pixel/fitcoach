import 'fake-indexeddb/auto';
import { describe, it, expect } from 'vitest';
import type { Profile } from '../src/types';
import { bmrMifflin, computeTargets, sleepHoursBetween, sleepSchedule, macrosOf, goalProjection } from '../src/lib/calc';
import { generateWorkoutPlan, estimateMinutes, progressionFor } from '../src/lib/workoutGen';
import { EXERCISE_MAP } from '../src/data/exercises';
import { generateMealPlan, planTotals, shoppingList, mealTimes, slotsFor } from '../src/lib/mealPlan';
import { BASE_FOODS, isAllowed, substitutes } from '../src/data/foods';
import { expandTimes, remindersToICS, defaultReminders } from '../src/lib/reminders';

const base: Profile = {
  id: 'me', name: 'Teste', sex: 'masculino', birthYear: 1996, age: 30, heightCm: 178, weightKg: 85, targetWeightKg: 78,
  goal: 'emagrecer', activity: 'moderado', experience: 'intermediario', trainingDays: [1, 3, 5], sessionMinutes: 60,
  location: 'academia', equipment: [], dietPrefs: [], dislikedFoods: [], limitations: [], limitationNotes: '',
  wakeTime: '06:30', sleepTime: '22:30', workTime: '18:00', mealsPerDay: 5, createdAt: 0, updatedAt: 0,
};
const foods = Object.fromEntries(BASE_FOODS.map((f) => [f.id, f]));

describe('cálculos', () => {
  it('Mifflin-St Jeor', () => {
    expect(bmrMifflin(base)).toBe(Math.round(10 * 85 + 6.25 * 178 - 5 * 30 + 5));
    expect(bmrMifflin({ ...base, sex: 'feminino' })).toBe(Math.round(10 * 85 + 6.25 * 178 - 5 * 30 - 161));
  });
  it('déficit limitado e macros fecham as calorias', () => {
    const t = computeTargets(base);
    expect(t.tdee - t.kcal).toBeLessThanOrEqual(760);
    expect(t.kcal).toBeLessThan(t.tdee);
    const fromMacros = t.protein * 4 + t.carbs * 4 + t.fat * 9;
    expect(Math.abs(fromMacros - t.kcal)).toBeLessThan(40);
    expect(t.protein).toBe(170);
    expect(t.waterMl).toBeGreaterThan(2900);
  });
  it('respeita piso calórico e não aplica déficit em gestação ou menores', () => {
    const small: Profile = { ...base, sex: 'feminino', weightKg: 48, heightCm: 152, age: 60, activity: 'sedentario' };
    expect(computeTargets(small).kcal).toBeGreaterThanOrEqual(Math.min(1200, computeTargets(small).tdee) - 10);
    const preg = computeTargets({ ...base, limitations: ['gestante'] });
    expect(preg.kcal).toBeGreaterThanOrEqual(Math.round(preg.tdee / 10) * 10 - 10);
    const teen = computeTargets({ ...base, age: 16 });
    expect(teen.kcal).toBeGreaterThanOrEqual(Math.round(teen.tdee / 10) * 10 - 10);
  });
  it('alerta meta de peso perigosa', () => {
    const p = { ...base, targetWeightKg: 55 };
    expect(goalProjection(p, computeTargets(p)).warnings.length).toBeGreaterThan(0);
  });
  it('sono', () => {
    expect(sleepHoursBetween('23:00', '07:00')).toBe(8);
    expect(sleepHoursBetween('01:30', '07:00')).toBe(5.5);
    expect(sleepSchedule('06:30', 30).bedTime).toBe('22:15');
  });
  it('macros por porção', () => {
    expect(macrosOf(foods.arroz_branco, 200).kcal).toBe(256);
  });
});

describe('treino', () => {
  it('gera um dia por dia de treino e respeita o tempo', () => {
    for (const n of [1, 2, 3, 4, 5, 6]) {
      const days = [0, 1, 2, 3, 4, 5, 6].slice(0, n);
      const plan = generateWorkoutPlan({ ...base, trainingDays: days, sessionMinutes: 45 });
      expect(plan.days).toHaveLength(n);
      for (const d of plan.days) {
        expect(d.exercises.length).toBeGreaterThanOrEqual(3);
        expect(estimateMinutes(d.exercises)).toBeLessThanOrEqual(60);
      }
    }
  });
  it('exclui exercícios incompatíveis com limitações', () => {
    const plan = generateWorkoutPlan({ ...base, limitations: ['joelho', 'ombro', 'lombar'] });
    for (const d of plan.days) for (const x of d.exercises) {
      const e = EXERCISE_MAP[x.exerciseId];
      expect(e.avoidIf.some((l) => ['joelho', 'ombro', 'lombar'].includes(l))).toBe(false);
    }
  });
  it('treino em casa só usa equipamentos disponíveis', () => {
    const plan = generateWorkoutPlan({ ...base, location: 'casa', equipment: ['peso_corporal'] });
    for (const d of plan.days) for (const x of d.exercises) expect(EXERCISE_MAP[x.exerciseId].equipment).toContain('peso_corporal');
  });
  it('deload reduz séries', () => {
    const a = generateWorkoutPlan(base), b = generateWorkoutPlan(base, { deload: true });
    const sets = (p: typeof a) => p.days.flatMap((d) => d.exercises).reduce((s, x) => s + x.sets, 0);
    expect(sets(b)).toBeLessThan(sets(a));
  });
  it('progressão dupla', () => {
    const target = { exerciseId: 'supino_barra', sets: 3, repsMin: 8, repsMax: 12, restSec: 90 };
    const mk = (reps: number) => ({ id: 's', date: '2026-01-01', dayName: 'x', startedAt: 0, finishedAt: 1, updatedAt: 1, exercises: [{ exerciseId: 'supino_barra', target, sets: [1, 2, 3].map(() => ({ reps, weight: 40, done: true })) }] });
    expect(progressionFor(target, mk(12)).suggestedWeight).toBe(42.5);
    expect(progressionFor(target, mk(10)).suggestedWeight).toBe(40);
    expect(progressionFor(target, mk(6)).kind).toBe('reduzir');
    expect(progressionFor(target).kind).toBe('novo');
  });
});

describe('nutrição', () => {
  it('plano fica perto da meta calórica', () => {
    for (const goal of ['emagrecer', 'ganhar_massa', 'manter'] as const) {
      for (const meals of [3, 4, 5, 6]) {
        const p = { ...base, goal, mealsPerDay: meals };
        const t = computeTargets(p);
        const plan = generateMealPlan(p, t, foods, 42);
        expect(plan.meals).toHaveLength(slotsFor(meals).length);
        const tot = planTotals(plan, foods);
        expect(Math.abs(tot.kcal - t.kcal) / t.kcal).toBeLessThan(0.1);
        expect(tot.protein).toBeGreaterThan(t.protein * 0.75);
      }
    }
  });
  it('respeita vegano e sem lactose', () => {
    const p = { ...base, dietPrefs: ['vegano' as const] };
    const plan = generateMealPlan(p, computeTargets(p), foods, 7);
    for (const m of plan.meals) for (const i of m.items) expect(foods[i.foodId].tags).not.toContain('animal');
    expect(isAllowed(foods.leite_integral, ['sem_lactose'])).toBe(false);
  });
  it('substituições mantêm categoria', () => {
    const subs = substitutes(foods.arroz_branco, 150, BASE_FOODS, []);
    expect(subs.every((s) => s.food.category === 'cereal')).toBe(true);
  });
  it('lista de compras multiplica pelos dias', () => {
    const plan = generateMealPlan(base, computeTargets(base), foods, 1);
    const l1 = shoppingList(plan, foods, 1), l7 = shoppingList(plan, foods, 7);
    expect(l7[0].grams).toBe(l1[0].grams * 7);
  });
  it('horários das refeições crescentes', () => {
    const t = mealTimes(base, slotsFor(5));
    expect(t[0]).toBe('07:00');
    expect([...t].sort()).toEqual(t);
  });
});

describe('lembretes', () => {
  it('expande intervalos e gera ICS válido', () => {
    const rs = defaultReminders(base);
    const water = rs.find((r) => r.kind === 'agua')!;
    expect(expandTimes(water).length).toBeGreaterThan(5);
    const ics = remindersToICS(rs, new Date(2026, 0, 5));
    expect(ics.startsWith('BEGIN:VCALENDAR')).toBe(true);
    expect(ics).toContain('RRULE:FREQ=WEEKLY;BYDAY=MO,WE,FR');
    expect(ics.match(/BEGIN:VEVENT/g)!.length).toBe(ics.match(/END:VEVENT/g)!.length);
  });
});
