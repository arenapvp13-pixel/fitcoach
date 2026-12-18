import { isAllowed } from '../data/foods';
import type { Food, MealPlan, MealSlot, PlannedItem, PlannedMeal, Profile, Targets } from '../types';
import { minToTime, timeToMin } from './date';
import { macrosOf } from './calc';

export const SLOT_LABELS: Record<MealSlot, string> = {
  cafe: 'Café da manhã', lanche_manha: 'Lanche da manhã', almoco: 'Almoço',
  lanche_tarde: 'Lanche da tarde', jantar: 'Jantar', ceia: 'Ceia',
};

export function slotsFor(meals: number): MealSlot[] {
  if (meals <= 3) return ['cafe', 'almoco', 'jantar'];
  if (meals === 4) return ['cafe', 'almoco', 'lanche_tarde', 'jantar'];
  if (meals === 5) return ['cafe', 'lanche_manha', 'almoco', 'lanche_tarde', 'jantar'];
  return ['cafe', 'lanche_manha', 'almoco', 'lanche_tarde', 'jantar', 'ceia'];
}

const WEIGHT: Record<MealSlot, number> = { cafe: 0.22, lanche_manha: 0.1, almoco: 0.3, lanche_tarde: 0.12, jantar: 0.26, ceia: 0.08 };

/** Horários distribuídos entre 30 min após acordar e 2 h antes de dormir. */
export function mealTimes(p: Pick<Profile, 'wakeTime' | 'sleepTime'>, slots: MealSlot[]) {
  const start = timeToMin(p.wakeTime) + 30;
  let end = timeToMin(p.sleepTime) - (slots.includes('ceia') ? 45 : 120);
  if (end <= start) end += 1440;
  const step = slots.length > 1 ? (end - start) / (slots.length - 1) : 0;
  return slots.map((_, i) => minToTime(Math.round((start + step * i) / 15) * 15));
}

// Componentes de cada refeição: lista de candidatos em ordem de preferência.
type Role = 'carb' | 'prot' | 'leg' | 'veg' | 'fruit' | 'fat' | 'dairy';
const TEMPLATES: Record<MealSlot, { role: Role; options: string[]; fixed?: number }[]> = {
  cafe: [
    { role: 'carb', options: ['pao_frances', 'cuscuz_milho', 'aveia', 'pao_forma_integral', 'batata_doce'] },
    { role: 'prot', options: ['ovo_cozido', 'queijo_minas', 'tofu', 'iogurte_natural'] },
    { role: 'fruit', options: ['banana_prata', 'mamao_papaia', 'maca_fuji', 'laranja_pera'], fixed: 1 },
  ],
  lanche_manha: [
    { role: 'fruit', options: ['banana_prata', 'maca_fuji', 'laranja_pera', 'mamao_papaia'], fixed: 1 },
    { role: 'prot', options: ['iogurte_natural', 'amendoim', 'ovo_cozido', 'castanha_para'] },
  ],
  almoco: [
    { role: 'carb', options: ['arroz_branco', 'arroz_integral', 'batata_doce', 'mandioca', 'macarrao_cru', 'batata_inglesa'] },
    { role: 'leg', options: ['feijao_carioca', 'feijao_preto', 'lentilha'], fixed: 86 },
    { role: 'prot', options: ['frango_peito', 'acem_moido', 'patinho', 'figado', 'sardinha', 'ovo_cozido', 'tofu'] },
    { role: 'veg', options: ['alface', 'tomate', 'cenoura', 'repolho', 'brocolis', 'abobrinha'], fixed: 100 },
    { role: 'fat', options: ['azeite', 'oleo_soja'], fixed: 5 },
  ],
  lanche_tarde: [
    { role: 'carb', options: ['pao_frances', 'aveia', 'cuscuz_milho', 'pao_forma_integral', 'banana_prata'] },
    { role: 'prot', options: ['ovo_cozido', 'iogurte_natural', 'queijo_minas', 'atum', 'tofu', 'amendoim'] },
  ],
  jantar: [
    { role: 'carb', options: ['arroz_branco', 'batata_doce', 'mandioca', 'arroz_integral', 'cuscuz_milho', 'batata_inglesa'] },
    { role: 'leg', options: ['feijao_carioca', 'feijao_preto', 'lentilha'], fixed: 86 },
    { role: 'prot', options: ['frango_peito', 'ovo_cozido', 'acem_moido', 'sardinha', 'atum', 'tofu', 'patinho'] },
    { role: 'veg', options: ['tomate', 'alface', 'brocolis', 'abobrinha', 'cenoura', 'repolho'], fixed: 100 },
    { role: 'fat', options: ['azeite', 'oleo_soja'], fixed: 5 },
  ],
  ceia: [
    { role: 'dairy', options: ['iogurte_natural', 'leite_desnatado', 'ovo_cozido', 'tofu'] },
    { role: 'fruit', options: ['mamao_papaia', 'banana_prata', 'maca_fuji'], fixed: 1 },
  ],
};

const round5 = (g: number) => Math.max(0, Math.round(g / 5) * 5);

function pick(options: string[], foods: Record<string, Food>, p: Profile, rnd: () => number, avoid: Set<string>) {
  const ok = options.filter((id) => foods[id] && isAllowed(foods[id], p.dietPrefs, p.dislikedFoods));
  if (!ok.length) return null;
  const fresh = ok.filter((id) => !avoid.has(id));
  const pool = (fresh.length ? fresh : ok).slice(0, 3); // prioriza as 3 primeiras (mais comuns/baratas)
  return foods[pool[Math.floor(rnd() * pool.length)]];
}

function mulberry32(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateMealPlan(p: Profile, t: Targets, foods: Record<string, Food>, seed = Date.now()): MealPlan {
  const rnd = mulberry32(seed);
  const slots = slotsFor(p.mealsPerDay);
  const times = mealTimes(p, slots);
  const wSum = slots.reduce((s, x) => s + WEIGHT[x], 0);
  const used = new Set<string>();

  const meals: (PlannedMeal & { carbId?: string })[] = slots.map((slot, i) => {
    const share = WEIGHT[slot] / wSum;
    const kcalTarget = t.kcal * share;
    const protTarget = t.protein * share;
    const items: PlannedItem[] = [];
    let kcal = 0, prot = 0;
    let carbFood: Food | null = null;

    for (const comp of TEMPLATES[slot]) {
      const f = pick(comp.options, foods, p, rnd, used);
      if (!f) continue;
      used.add(f.id);
      if (comp.role === 'carb') { carbFood = f; continue; }
      let g: number;
      if (comp.fixed !== undefined) g = comp.fixed === 1 ? (f.unit?.grams ?? 100) : comp.fixed;
      else {
        // proteína: cobre ~75% da meta de proteína da refeição, com limites razoáveis
        const missing = Math.max(0, protTarget * 0.9 - prot);
        g = f.protein > 0 ? (missing / f.protein) * 100 : 100;
        const cap = f.category === 'gordura' ? 30 : f.category === 'laticinio' ? 250 : 220;
        const maxByKcal = ((kcalTarget * 0.5) / f.kcal) * 100; // proteína gordurosa não domina a refeição
        g = Math.min(Math.max(Math.min(g, maxByKcal), f.unit?.grams ?? 30), cap);
        if (f.unit && f.unit.grams <= 60) g = Math.max(1, Math.round(g / f.unit.grams)) * f.unit.grams; // unidades inteiras (ovos, pães)
      }
      g = f.unit && f.unit.grams <= 60 && comp.fixed !== 5 ? g : round5(g);
      items.push({ foodId: f.id, grams: g });
      const m = macrosOf(f, g);
      kcal += m.kcal; prot += m.protein;
    }
    // carboidrato completa as calorias restantes
    if (carbFood) {
      const rest = kcalTarget - kcal;
      let g = rest > 0 ? (rest / carbFood.kcal) * 100 : 0;
      const minG = carbFood.unit?.grams ?? 30;
      g = Math.min(Math.max(g, minG), carbFood.kcal > 300 ? 150 : 600);
      g = carbFood.unit && carbFood.unit.grams <= 60 && carbFood.category === 'pao' ? Math.max(1, Math.round(g / carbFood.unit.grams)) * carbFood.unit.grams : round5(g);
      items.unshift({ foodId: carbFood.id, grams: g });
    }
    return { slot, time: times[i], items, carbId: carbFood?.id };
  });

  // Calibração final: ajusta os carboidratos (e, se preciso, as proteínas) para aproximar da meta diária.
  const total = () => mealTotals(meals.flatMap((m) => m.items), foods).kcal;
  const calibrateCarbs = () => {
    for (let pass = 0; pass < 3; pass++) {
      const diff = t.kcal - total();
      if (Math.abs(diff) < t.kcal * 0.03) break;
      const carbItems = meals.flatMap((m) => m.items.filter((it) => it.foodId === m.carbId));
      const carbKcal = carbItems.reduce((s, it) => s + macrosOf(foods[it.foodId], it.grams).kcal, 0);
      if (carbKcal > 0) for (const it of carbItems) {
        const f = foods[it.foodId];
        const share = macrosOf(f, it.grams).kcal / carbKcal;
        const g = it.grams + ((diff * share) / f.kcal) * 100;
        const minG = f.unit?.grams ?? 30, maxG = f.kcal > 300 ? 200 : 700;
        it.grams = f.category === 'pao' && f.unit ? Math.max(1, Math.round(Math.min(Math.max(g, minG), maxG) / f.unit.grams)) * f.unit.grams : round5(Math.min(Math.max(g, minG), maxG));
      }
    }
  };
  calibrateCarbs();
  // Se a proteína ficou abaixo de 90% da meta, aumenta as fontes magras (≥ 50% das kcal vindas de proteína)
  const protTotal = () => mealTotals(meals.flatMap((m) => m.items), foods).protein;
  const lean = meals.flatMap((m) => m.items).filter((it) => { const f = foods[it.foodId]; return f.protein > 0 && (f.protein * 4) / f.kcal >= 0.5; });
  const deficit = t.protein * 0.9 - protTotal();
  if (deficit > 0 && lean.length) {
    for (const it of lean) {
      const f = foods[it.foodId];
      const add = ((deficit / lean.length) / f.protein) * 100;
      const g = Math.min(it.grams + add, 300);
      it.grams = f.unit && f.unit.grams <= 60 ? Math.round(g / f.unit.grams) * f.unit.grams : round5(g);
    }
    calibrateCarbs();
  }
  // Ainda acima da meta: reduz primeiro as proteínas mais gordurosas, depois as demais (preservando proteína).
  const isLean = (id: string) => { const f = foods[id]; return f.protein > 0 && (f.protein * 4) / f.kcal >= 0.5; };
  for (const leanPass of [false, true]) {
    const over = total() - t.kcal;
    if (over <= t.kcal * 0.04) break;
    const targets = meals.flatMap((m) => m.items).filter((it) => {
      const f = foods[it.foodId];
      return ['proteina', 'laticinio', 'gordura'].includes(f.category) && isLean(it.foodId) === leanPass;
    });
    const kcalT = targets.reduce((sum, it) => sum + macrosOf(foods[it.foodId], it.grams).kcal, 0);
    if (!kcalT) continue;
    const factor = Math.max(leanPass ? 0.75 : 0.4, 1 - over / kcalT);
    for (const it of targets) {
      const f = foods[it.foodId];
      it.grams = f.unit && f.unit.grams <= 60 ? Math.max(1, Math.round((it.grams * factor) / f.unit.grams)) * f.unit.grams : Math.max(5, round5(it.grams * factor));
    }
  }
  const out: PlannedMeal[] = meals.map(({ slot, time, items }) => ({ slot, time, items }));

  return { id: 'current', meals: out, generatedAt: Date.now(), updatedAt: Date.now() };
}

export function mealTotals(items: PlannedItem[], foods: Record<string, Food>) {
  return items.reduce(
    (acc, it) => {
      const f = foods[it.foodId];
      if (!f) return acc;
      const m = macrosOf(f, it.grams);
      return { kcal: acc.kcal + m.kcal, protein: acc.protein + m.protein, carbs: acc.carbs + m.carbs, fat: acc.fat + m.fat };
    },
    { kcal: 0, protein: 0, carbs: 0, fat: 0 },
  );
}

export function planTotals(plan: MealPlan, foods: Record<string, Food>) {
  return mealTotals(plan.meals.flatMap((m) => m.items), foods);
}

/** Lista de compras para N dias seguindo o plano (quantidades no estado em que foram planejadas). */
export function shoppingList(plan: MealPlan, foods: Record<string, Food>, days = 7) {
  const acc: Record<string, number> = {};
  for (const m of plan.meals) for (const it of m.items) acc[it.foodId] = (acc[it.foodId] ?? 0) + it.grams * days;
  return Object.entries(acc)
    .filter(([id]) => foods[id])
    .map(([id, grams]) => ({ food: foods[id], grams }))
    .sort((a, b) => a.food.category.localeCompare(b.food.category));
}
