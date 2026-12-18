import type { ActivityLevel, Goal, Profile, Targets } from '../types';
import { minToTime, timeToMin } from './date';

// Fórmulas e faixas usadas (todas estimativas populacionais, não diagnóstico):
// - TMB: Mifflin-St Jeor (1990).
// - Fatores de atividade: 1,2 / 1,375 / 1,55 / 1,725 / 1,9.
// - Proteína: 1,6–2,2 g/kg (ISSN Position Stand, 2017). Em IMC > 30 usa-se o peso
//   correspondente a IMC 25 como referência, para não superestimar.
// - Gordura: 25% das kcal, mínimo de 0,6 g/kg.
// - Água: ~35 ml/kg/dia + 500 ml em dias de treino (estimativa prática).
// - Sono: 7–9 h para adultos (National Sleep Foundation / AASM).

export const ACTIVITY_FACTORS: Record<ActivityLevel, number> = {
  sedentario: 1.2,
  leve: 1.375,
  moderado: 1.55,
  intenso: 1.725,
  muito_intenso: 1.9,
};

export const ACTIVITY_LABELS: Record<ActivityLevel, string> = {
  sedentario: 'Sedentário (pouco ou nenhum exercício)',
  leve: 'Leve (1–3 dias/semana)',
  moderado: 'Moderado (3–5 dias/semana)',
  intenso: 'Intenso (6–7 dias/semana)',
  muito_intenso: 'Muito intenso (trabalho físico + treino)',
};

export const GOAL_LABELS: Record<Goal, string> = {
  ganhar_massa: 'Ganhar massa muscular',
  emagrecer: 'Emagrecer',
  definir: 'Definir',
  manter: 'Manter o peso',
};

export function ageFromBirthYear(year: number, now = new Date()) {
  return now.getFullYear() - year;
}

export function bmi(weightKg: number, heightCm: number) {
  const h = heightCm / 100;
  return weightKg / (h * h);
}

export function bmiLabel(v: number) {
  if (v < 18.5) return 'Abaixo do peso';
  if (v < 25) return 'Peso adequado';
  if (v < 30) return 'Sobrepeso';
  return 'Obesidade';
}

export function bmrMifflin(p: Pick<Profile, 'sex' | 'weightKg' | 'heightCm' | 'age'>) {
  const base = 10 * p.weightKg + 6.25 * p.heightCm - 5 * p.age;
  return Math.round(p.sex === 'masculino' ? base + 5 : base - 161);
}

export function referenceWeight(p: Pick<Profile, 'weightKg' | 'heightCm'>) {
  const b = bmi(p.weightKg, p.heightCm);
  if (b > 30) return Math.round(25 * (p.heightCm / 100) ** 2);
  return p.weightKg;
}

const KCAL_FLOOR = { masculino: 1500, feminino: 1200 } as const;

export function computeTargets(p: Profile, trainingToday = false): Targets {
  const notes: string[] = [];
  const bmr = bmrMifflin(p);
  const tdee = Math.round(bmr * ACTIVITY_FACTORS[p.activity]);
  let kcal = tdee;
  const pregnant = p.limitations.includes('gestante');
  const minor = p.age < 18;

  if (pregnant) {
    notes.push('Gestação: o app não aplica déficit calórico. Siga a orientação do seu obstetra e nutricionista.');
  } else if (minor) {
    notes.push('Menor de 18 anos: o app não aplica déficit nem superávit agressivo. Procure acompanhamento profissional.');
  } else {
    switch (p.goal) {
      case 'emagrecer': kcal = tdee - Math.min(Math.round(tdee * 0.2), 750); break;
      case 'definir': kcal = tdee - Math.min(Math.round(tdee * 0.12), 450); break;
      case 'ganhar_massa': kcal = tdee + Math.min(Math.round(tdee * 0.1), 350); break;
      case 'manter': break;
    }
  }
  const floor = KCAL_FLOOR[p.sex];
  if (kcal < floor) {
    // se o gasto estimado já é menor que o piso, fica na manutenção
    kcal = Math.min(tdee, floor);
    notes.push(`Meta ajustada para não ficar abaixo de ${floor} kcal/dia — valores menores exigem acompanhamento profissional.`);
  }
  kcal = Math.round(kcal / 10) * 10;

  const refW = referenceWeight(p);
  if (refW !== p.weightKg) notes.push(`Proteína calculada sobre peso de referência (${refW} kg) por causa do IMC.`);
  const proteinPerKg = { ganhar_massa: 1.8, emagrecer: 2.0, definir: 2.0, manter: 1.6 }[p.goal];
  const protein = Math.round(refW * proteinPerKg);
  const fat = Math.round(Math.max((kcal * 0.25) / 9, p.weightKg * 0.6));
  const carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4));

  const waterMl = waterGoal(p.weightKg, trainingToday);
  return { bmr, tdee, kcal, protein, carbs, fat, waterMl, notes };
}

export function waterGoal(weightKg: number, trainingToday: boolean) {
  return Math.round((weightKg * 35 + (trainingToday ? 500 : 0)) / 50) * 50;
}

/** Ritmo semanal seguro (kg/semana) e estimativa de semanas para atingir a meta. */
export function goalProjection(p: Profile, t: Targets) {
  const diff = p.targetWeightKg - p.weightKg;
  const weeklyKg = ((t.kcal - t.tdee) * 7) / 7700; // ~7700 kcal por kg de massa corporal
  const weeks = weeklyKg !== 0 && Math.sign(weeklyKg) === Math.sign(diff) ? Math.ceil(Math.abs(diff / weeklyKg)) : null;
  const warnings: string[] = [];
  const targetBmi = bmi(p.targetWeightKg, p.heightCm);
  if (targetBmi < 18.5) warnings.push('O peso desejado corresponde a IMC abaixo de 18,5. Considere uma meta mais segura e converse com um profissional.');
  if (p.goal === 'ganhar_massa' && diff < 0) warnings.push('Seu peso desejado é menor que o atual, mas o objetivo é ganhar massa. Revise o perfil.');
  if (p.goal === 'emagrecer' && diff > 0) warnings.push('Seu peso desejado é maior que o atual, mas o objetivo é emagrecer. Revise o perfil.');
  return { diff, weeklyKg, weeks, warnings };
}

export function recommendedSleepHours(age: number): [number, number] {
  if (age < 18) return [8, 10];
  if (age >= 65) return [7, 8];
  return [7, 9];
}

/** Sugere horário de dormir a partir do horário de acordar (8 h + 15 min para adormecer). */
export function sleepSchedule(wakeTime: string, age: number) {
  const [min, max] = recommendedSleepHours(age);
  const target = Math.min(max, Math.max(min, 8));
  const wake = timeToMin(wakeTime);
  const bed = wake - target * 60 - 15;
  // opções baseadas em ciclos de ~90 min (5 e 6 ciclos)
  const cycles = [6, 5].map((c) => ({ cycles: c, bedTime: minToTime(wake - c * 90 - 15), hours: (c * 90) / 60 }));
  return { bedTime: minToTime(bed), wakeTime, targetHours: target, range: [min, max] as [number, number], cycles };
}

export function sleepHoursBetween(bed: string, wake: string) {
  let diff = timeToMin(wake) - timeToMin(bed);
  if (diff <= 0) diff += 1440;
  return Math.round((diff / 60) * 10) / 10;
}

export function macrosOf(food: { kcal: number; protein: number; carbs: number; fat: number }, grams: number) {
  const f = grams / 100;
  return {
    kcal: Math.round(food.kcal * f),
    protein: Math.round(food.protein * f * 10) / 10,
    carbs: Math.round(food.carbs * f * 10) / 10,
    fat: Math.round(food.fat * f * 10) / 10,
  };
}
