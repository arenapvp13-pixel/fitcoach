import { it, expect } from 'vitest';
import { computeTargets } from '../src/lib/calc';
import { generateMealPlan, planTotals } from '../src/lib/mealPlan';
import { BASE_FOODS } from '../src/data/foods';
const foods = Object.fromEntries(BASE_FOODS.map((f) => [f.id, f]));
const base: any = { sex: 'masculino', age: 30, heightCm: 178, weightKg: 85, activity: 'moderado', dietPrefs: [], dislikedFoods: [], wakeTime: '06:30', sleepTime: '22:30', limitations: [] };
it('cardápios aleatórios ficam perto das metas (várias sementes, objetivos e nº de refeições)', () => {
  let worstK = 0, worstP = 1;
  for (const goal of ['emagrecer', 'definir', 'ganhar_massa', 'manter'])
    for (const sex of ['masculino', 'feminino'])
      for (const mealsPerDay of [3, 4, 5, 6])
        for (let seed = 1; seed <= 25; seed++) {
          const p = { ...base, goal, sex, mealsPerDay, weightKg: sex === 'feminino' ? 62 : 85, heightCm: sex === 'feminino' ? 163 : 178 };
          const t = computeTargets(p);
          const tot = planTotals(generateMealPlan(p, t, foods, seed), foods);
          worstK = Math.max(worstK, Math.abs(tot.kcal - t.kcal) / t.kcal);
          worstP = Math.min(worstP, tot.protein / t.protein);
        }
  console.info({ worstK, worstP });
  expect(worstK).toBeLessThan(0.12);
  expect(worstP).toBeGreaterThan(0.72);
});
