import { EXERCISE_MAP, EXERCISES } from '../data/exercises';
import type { Equipment, Exercise, PlannedExercise, Profile, WorkoutDay, WorkoutPlan, WorkoutSession } from '../types';

// Cada "slot" é uma lista de exercícios em ordem de preferência.
// O gerador escolhe o primeiro permitido pelos equipamentos e limitações.
const S = {
  quad: ['agachamento_barra', 'leg_press', 'goblet', 'agachamento_livre', 'afundo', 'ponte_gluteo', 'mesa_flexora'],
  quad2: ['bulgaro', 'afundo', 'leg_press', 'cadeira_extensora', 'goblet', 'agachamento_livre', 'abducao'],
  hinge: ['stiff', 'hip_thrust', 'ponte_gluteo', 'mesa_flexora'],
  hinge2: ['hip_thrust', 'ponte_gluteo', 'mesa_flexora', 'stiff'],
  ham: ['mesa_flexora', 'stiff', 'ponte_gluteo'],
  pushH: ['supino_barra', 'supino_halteres', 'supino_maquina', 'flexao', 'flexao_inclinada'],
  pushH2: ['supino_halteres', 'supino_maquina', 'flexao_inclinada', 'flexao', 'crucifixo'],
  pushV: ['desenvolvimento_halteres', 'pike', 'elevacao_lateral', 'face_pull'],
  pullV: ['puxada_frente', 'barra_fixa', 'remada_elastico', 'remada_unilateral', 'remada_toalha'],
  pullH: ['remada_baixa', 'remada_unilateral', 'remada_curvada', 'remada_elastico', 'remada_toalha'],
  lateral: ['elevacao_lateral', 'face_pull'],
  rear: ['face_pull', 'elevacao_lateral'],
  bi: ['rosca_direta', 'rosca_martelo', 'rosca_elastico'],
  tri: ['triceps_polia', 'triceps_frances', 'triceps_elastico', 'mergulho_banco'],
  calf: ['panturrilha'],
  glute: ['abducao', 'hip_thrust', 'ponte_gluteo'],
  core: ['prancha', 'dead_bug', 'bird_dog', 'abdominal'],
  core2: ['dead_bug', 'bird_dog', 'abdominal', 'prancha'],
} as const;
type Slot = keyof typeof S;

interface DayTemplate { name: string; focus: string; slots: Slot[] }

const T: Record<string, DayTemplate> = {
  fullA: { name: 'Corpo inteiro A', focus: 'Pernas, peito e costas', slots: ['quad', 'pushH', 'pullV', 'hinge', 'lateral', 'core'] },
  fullB: { name: 'Corpo inteiro B', focus: 'Posterior, ombros e costas', slots: ['hinge2', 'pullH', 'pushV', 'quad2', 'bi', 'tri', 'core2'] },
  upperA: { name: 'Superior A', focus: 'Peito, costas e braços', slots: ['pushH', 'pullV', 'pushV', 'pullH', 'bi', 'tri'] },
  lowerA: { name: 'Inferior A', focus: 'Quadríceps e glúteos', slots: ['quad', 'hinge', 'quad2', 'calf', 'core'] },
  upperB: { name: 'Superior B', focus: 'Costas, ombros e peito', slots: ['pullH', 'pushH2', 'pullV', 'lateral', 'tri', 'bi'] },
  lowerB: { name: 'Inferior B', focus: 'Posterior e glúteos', slots: ['hinge2', 'quad2', 'ham', 'glute', 'calf', 'core2'] },
  push: { name: 'Empurrar', focus: 'Peito, ombros e tríceps', slots: ['pushH', 'pushV', 'pushH2', 'lateral', 'tri'] },
  pull: { name: 'Puxar', focus: 'Costas, posterior de ombro e bíceps', slots: ['pullV', 'pullH', 'rear', 'bi', 'core'] },
  legs: { name: 'Pernas', focus: 'Quadríceps, posterior e glúteos', slots: ['quad', 'hinge', 'quad2', 'ham', 'calf', 'core2'] },
};

export function splitFor(n: number): { name: string; days: DayTemplate[] } {
  if (n <= 1) return { name: 'Corpo inteiro', days: [T.fullA] };
  if (n === 2) return { name: 'Corpo inteiro A/B', days: [T.fullA, T.fullB] };
  if (n === 3) return { name: 'Corpo inteiro A/B/A', days: [T.fullA, T.fullB, T.fullA] };
  if (n === 4) return { name: 'Superior / Inferior', days: [T.upperA, T.lowerA, T.upperB, T.lowerB] };
  if (n === 5) return { name: 'Empurrar / Puxar / Pernas + Sup/Inf', days: [T.push, T.pull, T.legs, T.upperB, T.lowerB] };
  return { name: 'Empurrar / Puxar / Pernas ×2', days: [T.push, T.pull, T.legs, T.push, T.pull, T.legs].slice(0, n) };
}

export function availableEquipment(p: Pick<Profile, 'location' | 'equipment'>): Equipment[] {
  const set = new Set<Equipment>(p.equipment);
  set.add('peso_corporal');
  if (p.location === 'academia') set.add('academia');
  else set.delete('academia');
  return [...set];
}

export function isExerciseAllowed(e: Exercise, equip: Equipment[], limitations: Profile['limitations']) {
  return e.equipment.some((q) => equip.includes(q)) && !e.avoidIf.some((l) => limitations.includes(l));
}

function prescription(p: Profile, e: Exercise, deload: boolean): PlannedExercise {
  const baseSets = { iniciante: 2, intermediario: 3, avancado: 4 }[p.experience];
  let sets = e.compound ? baseSets + (p.experience === 'iniciante' ? 1 : 0) : Math.max(2, baseSets - (p.experience === 'avancado' ? 1 : 0));
  const range: Record<Profile['goal'], [number, number]> = { ganhar_massa: [8, 12], manter: [8, 12], definir: [10, 15], emagrecer: [12, 15] };
  let [repsMin, repsMax] = range[p.goal];
  let restSec = e.compound ? (p.goal === 'ganhar_massa' ? 120 : 90) : 60;
  if (e.compound && p.experience === 'avancado' && p.goal === 'ganhar_massa') { repsMin = 6; repsMax = 10; restSec = 150; }
  if (e.unit === 'segundos') { repsMin = p.experience === 'iniciante' ? 20 : 30; repsMax = p.experience === 'iniciante' ? 30 : 45; restSec = 45; }
  if (!e.compound && e.group !== 'core') { repsMin = Math.max(repsMin, 10); repsMax = Math.max(repsMax, 15); }
  if (['barra_fixa', 'pike'].includes(e.id)) { repsMin = p.experience === 'iniciante' ? 3 : 5; repsMax = p.experience === 'avancado' ? 12 : 8; }
  if (p.limitations.includes('cardiaco')) restSec = Math.max(restSec, 90);
  if (deload) sets = Math.max(1, Math.round(sets * 0.6));
  return { exerciseId: e.id, sets, repsMin, repsMax, restSec };
}

/** Tempo estimado (min) de um dia: ~40 s por série + descanso + 1 min de troca por exercício. */
export function estimateMinutes(exs: PlannedExercise[]) {
  const sec = exs.reduce((t, x) => {
    const ex = EXERCISE_MAP[x.exerciseId];
    if (ex?.unit === 'minutos') return t + x.repsMax * 60;
    return t + x.sets * 40 + (x.sets - 1) * x.restSec + 60;
  }, 0);
  return Math.round(sec / 60) + 5; // + aquecimento
}

export function generateWorkoutPlan(p: Profile, opts: { deload?: boolean } = {}): WorkoutPlan {
  const equip = availableEquipment(p);
  const days = [...p.trainingDays].sort((a, b) => a - b);
  const split = splitFor(days.length);
  const deload = !!opts.deload;
  const usedTemplateCount: Record<string, number> = {};

  const out: WorkoutDay[] = days.map((weekday, i) => {
    const tpl = split.days[i % split.days.length];
    const variant = (usedTemplateCount[tpl.name] = (usedTemplateCount[tpl.name] ?? -1) + 1);
    const used = new Set<string>();
    const exs: PlannedExercise[] = [];
    for (const slot of tpl.slots) {
      const allowed = S[slot].filter((id) => !used.has(id) && isExerciseAllowed(EXERCISE_MAP[id], equip, p.limitations));
      if (!allowed.length) continue;
      const id = allowed[variant % Math.min(allowed.length, 2)];
      used.add(id);
      exs.push(prescription(p, EXERCISE_MAP[id], deload));
    }
    // Cardio para emagrecimento/definição
    if (p.goal === 'emagrecer' || p.goal === 'definir') {
      const cardio = ['bike', 'caminhada', 'polichinelo'].find((id) => isExerciseAllowed(EXERCISE_MAP[id], equip, p.limitations));
      if (cardio) {
        const min = p.goal === 'emagrecer' ? 20 : 15;
        exs.push({ exerciseId: cardio, sets: 1, repsMin: min, repsMax: min, restSec: 0 });
      }
    }
    // Ajusta ao tempo disponível: remove exercícios do fim (exceto cardio) e depois reduz séries.
    while (estimateMinutes(exs) > p.sessionMinutes && exs.filter((x) => EXERCISE_MAP[x.exerciseId].group !== 'cardio').length > 3) {
      const idx = exs.map((x) => EXERCISE_MAP[x.exerciseId].group !== 'cardio').lastIndexOf(true);
      exs.splice(idx, 1);
    }
    let guard = 0;
    while (estimateMinutes(exs) > p.sessionMinutes && guard++ < 20) {
      const big = exs.find((x) => x.sets > 2);
      if (big) big.sets--; else {
        const c = exs.find((x) => EXERCISE_MAP[x.exerciseId].group === 'cardio' && x.repsMax > 10);
        if (c) { c.repsMax -= 5; c.repsMin = c.repsMax; } else break;
      }
    }
    return { weekday, name: tpl.name, focus: tpl.focus, exercises: exs };
  });

  return { id: 'current', splitName: split.name, location: p.location, days: out, deload, generatedAt: Date.now(), updatedAt: Date.now() };
}

/** Exercícios alternativos para o mesmo padrão de movimento/grupo. */
export function alternativesFor(exerciseId: string, p: Profile) {
  const ex = EXERCISE_MAP[exerciseId];
  const equip = availableEquipment(p);
  return EXERCISES.filter((e) => e.id !== exerciseId && (e.pattern === ex.pattern || e.group === ex.group) && isExerciseAllowed(e, equip, p.limitations));
}

// ───────────────────────── Progressão de carga
export interface ProgressionAdvice { suggestedWeight: number | null; message: string; kind: 'subir' | 'manter' | 'reduzir' | 'novo' }

/** Dupla progressão: ao completar todas as séries no topo da faixa, sobe a carga. */
export function progressionFor(target: PlannedExercise, lastSession?: WorkoutSession): ProgressionAdvice {
  const ex = EXERCISE_MAP[target.exerciseId];
  const log = lastSession?.exercises.find((e) => e.exerciseId === target.exerciseId);
  const done = log?.sets.filter((s) => s.done) ?? [];
  if (!log || !done.length) return { suggestedWeight: null, message: 'Primeira vez: escolha uma carga que permita completar as repetições com 2–3 de sobra.', kind: 'novo' };
  const maxW = Math.max(...done.map((s) => s.weight));
  const allTop = done.length >= target.sets && done.every((s) => s.reps >= target.repsMax);
  const anyBelow = done.some((s) => s.reps < target.repsMin);
  const lower = ['quadriceps', 'posterior', 'gluteos'].includes(ex.group);
  const step = maxW === 0 ? 0 : ex.compound && lower ? 5 : ex.compound ? 2.5 : 1;
  const unit = ex.unit === 'segundos' ? 's' : 'reps';
  if (allTop) {
    if (maxW === 0) return { suggestedWeight: 0, message: `Você completou ${target.repsMax} ${unit} em todas as séries. Aumente as repetições/tempo ou use uma variação mais difícil.`, kind: 'subir' };
    return { suggestedWeight: maxW + step, message: `Todas as séries no topo da faixa. Suba para ${maxW + step} kg.`, kind: 'subir' };
  }
  if (anyBelow && maxW > 0) {
    const w = Math.max(0, Math.round(maxW * 0.9 * 2) / 2);
    return { suggestedWeight: w, message: `Algumas séries ficaram abaixo de ${target.repsMin} reps. Considere ${w} kg e foque na técnica.`, kind: 'reduzir' };
  }
  return { suggestedWeight: maxW, message: `Mantenha ${maxW} kg e tente somar repetições até chegar a ${target.repsMax} em todas as séries.`, kind: 'manter' };
}
