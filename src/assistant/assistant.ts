import type { FoodLog, Profile, SleepLog, Targets, WaterLog, WeightLog, WorkoutPlan, WorkoutSession } from '../types';
import { addDays, toISODate, WEEKDAYS } from '../lib/date';
import { GOAL_LABELS, recommendedSleepHours } from '../lib/calc';

// ───────────── Contrato do assistente ─────────────
// Hoje: RuleBasedAssistant (regras e cálculos, 100% local).
// Futuro: um provedor de IA pode implementar a mesma interface. A chamada deve
// passar por um backend próprio (nunca colocar chave de API no app) e só com
// consentimento explícito do usuário para enviar dados.
export interface AssistantContext {
  profile: Profile;
  targets: Targets;
  today: string;
  foodLogs: FoodLog[]; // últimos 14 dias
  water: WaterLog[]; // últimos 14 dias
  sleep: SleepLog[]; // últimos 14 dias
  weights: WeightLog[]; // todos
  sessions: WorkoutSession[]; // últimos 30 dias
  plan?: WorkoutPlan;
}
export type InsightLevel = 'positivo' | 'atencao' | 'info' | 'alerta';
export interface Insight { id: string; level: InsightLevel; title: string; text: string; action?: { label: string; to: string } }

export interface AssistantProvider {
  readonly name: string;
  insights(ctx: AssistantContext): Insight[];
  answer(question: string, ctx: AssistantContext): Promise<string>;
}

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const avg = (xs: number[]) => (xs.length ? sum(xs) / xs.length : 0);

export function dayTotals(logs: FoodLog[], date: string) {
  const l = logs.filter((x) => x.date === date);
  return { kcal: sum(l.map((x) => x.kcal)), protein: sum(l.map((x) => x.protein)), carbs: sum(l.map((x) => x.carbs)), fat: sum(l.map((x) => x.fat)), count: l.length };
}

export function weightTrend(weights: WeightLog[], days = 28) {
  const sorted = [...weights].sort((a, b) => a.date.localeCompare(b.date));
  const cut = addDays(toISODate(), -days);
  const recent = sorted.filter((w) => w.date >= cut);
  if (recent.length < 2) return null;
  const first = recent[0], last = recent[recent.length - 1];
  const spanDays = Math.max(1, (new Date(last.date).getTime() - new Date(first.date).getTime()) / 86400000);
  return { change: last.kg - first.kg, perWeek: ((last.kg - first.kg) / spanDays) * 7, from: first, to: last };
}

export function recoveryStatus(ctx: AssistantContext) {
  const last3 = ctx.sleep.filter((s) => s.date >= addDays(ctx.today, -3));
  const avgSleep = avg(last3.map((s) => s.hours));
  const avgQ = avg(last3.map((s) => s.quality));
  const lastSessions = [...ctx.sessions].filter((s) => s.finishedAt).sort((a, b) => b.startedAt - a.startedAt).slice(0, 2);
  const highSore = lastSessions.some((s) => (s.soreness ?? 0) >= 4);
  const highEffort = lastSessions.length === 2 && lastSessions.every((s) => (s.effort ?? 0) >= 9);
  const reasons: string[] = [];
  if (last3.length && avgSleep < 6) reasons.push(`sono médio de ${avgSleep.toFixed(1)} h nos últimos dias`);
  if (last3.length && avgQ > 0 && avgQ <= 2) reasons.push('qualidade de sono baixa');
  if (highSore) reasons.push('dor muscular alta no último treino');
  if (highEffort) reasons.push('esforço muito alto nos dois últimos treinos');
  return { reduce: reasons.length > 0, reasons, avgSleep, hasData: last3.length > 0 || lastSessions.length > 0 };
}

export function weeksTrainedConsecutively(sessions: WorkoutSession[], today: string) {
  let weeks = 0;
  for (let w = 0; w < 12; w++) {
    const end = addDays(today, -7 * w), start = addDays(end, -6);
    if (sessions.some((s) => s.finishedAt && s.date >= start && s.date <= end)) weeks++; else break;
  }
  return weeks;
}

export class RuleBasedAssistant implements AssistantProvider {
  readonly name = 'Assistente por regras (local)';

  insights(ctx: AssistantContext): Insight[] {
    const out: Insight[] = [];
    const { profile: p, targets: t, today } = ctx;
    const tot = dayTotals(ctx.foodLogs, today);
    const water = sum(ctx.water.filter((w) => w.date === today).map((w) => w.ml));
    const hour = new Date().getHours();

    // Alimentação
    if (tot.count === 0 && hour >= 11) out.push({ id: 'food-none', level: 'info', title: 'Nenhuma refeição registrada hoje', text: 'Registrar o que você come é o que permite ajustar as metas com precisão.', action: { label: 'Registrar', to: '/nutricao' } });
    else if (tot.count > 0) {
      const protPct = tot.protein / t.protein;
      if (hour >= 18 && protPct < 0.6) out.push({ id: 'prot-low', level: 'atencao', title: 'Proteína abaixo da meta', text: `Você está em ${Math.round(tot.protein)} g de ${t.protein} g. Inclua ovos, frango, feijão ou iogurte nas próximas refeições.`, action: { label: 'Ver plano', to: '/nutricao' } });
      if (tot.kcal > t.kcal * 1.15) out.push({ id: 'kcal-high', level: 'atencao', title: 'Calorias acima da meta', text: `${tot.kcal} kcal de ${t.kcal}. Sem culpa: um dia não define o resultado. Retome o plano na próxima refeição.` });
      if (hour >= 21 && tot.kcal < t.kcal * 0.6) out.push({ id: 'kcal-low', level: 'atencao', title: 'Comeu bem menos que a meta', text: 'Déficits muito grandes prejudicam treino, recuperação e massa muscular. Se esqueceu de registrar, complete o diário.' });
    }
    // Hidratação
    const expected = Math.min(1, Math.max(0, (hour - 7) / 14)) * t.waterMl;
    if (water < expected * 0.6 && hour >= 10) out.push({ id: 'water-behind', level: 'atencao', title: 'Hidratação atrasada', text: `${water} ml de ${t.waterMl} ml. Beba um copo agora.`, action: { label: 'Registrar água', to: '/agua' } });
    else if (water >= t.waterMl) out.push({ id: 'water-ok', level: 'positivo', title: 'Meta de água batida! 💧', text: `${water} ml hoje.` });

    // Recuperação
    const rec = recoveryStatus(ctx);
    if (rec.reduce) out.push({ id: 'recovery', level: 'alerta', title: 'Recuperação comprometida', text: `Detectado: ${rec.reasons.join(', ')}. Hoje, reduza 1 série por exercício ou faça um treino leve/caminhada. Se a dor for articular ou persistente, pare e procure um profissional.`, action: { label: 'Ver treino', to: '/treino' } });

    // Sono
    const [minH] = recommendedSleepHours(p.age);
    const week = ctx.sleep.filter((s) => s.date >= addDays(today, -7));
    if (week.length >= 3) {
      const a = avg(week.map((s) => s.hours));
      if (a < minH) out.push({ id: 'sleep-low', level: 'atencao', title: 'Sono abaixo do recomendado', text: `Média de ${a.toFixed(1)} h na semana (recomendado: ${minH} h ou mais). Tente dormir às ${p.sleepTime}.`, action: { label: 'Sono', to: '/sono' } });
      else out.push({ id: 'sleep-ok', level: 'positivo', title: 'Sono em dia', text: `Média de ${a.toFixed(1)} h na última semana.` });
    }

    // Treino
    const todayIdx = new Date().getDay();
    const day = ctx.plan?.days.find((d) => d.weekday === todayIdx);
    const doneToday = ctx.sessions.some((s) => s.date === today && s.finishedAt);
    if (day && !doneToday) out.push({ id: 'train-today', level: 'info', title: `Hoje é dia de ${day.name}`, text: day.focus, action: { label: 'Começar', to: '/treino' } });
    if (doneToday) out.push({ id: 'train-done', level: 'positivo', title: 'Treino concluído hoje 💪', text: 'Agora capriche na proteína e no sono para recuperar.' });
    const weeks = weeksTrainedConsecutively(ctx.sessions, today);
    if (weeks >= 6 && !ctx.plan?.deload) out.push({ id: 'deload', level: 'info', title: `${weeks} semanas seguidas de treino`, text: 'Considere uma semana de deload (volume reduzido) para recuperar e continuar progredindo.', action: { label: 'Ativar deload', to: '/treino' } });

    // Peso
    const trend = weightTrend(ctx.weights);
    if (trend) {
      const pct = (trend.perWeek / p.weightKg) * 100;
      if (p.goal === 'emagrecer' && pct < -1.2) out.push({ id: 'loss-fast', level: 'alerta', title: 'Perda de peso rápida demais', text: `Ritmo de ${trend.perWeek.toFixed(2)} kg/semana (> 1% do peso). Aumente um pouco as calorias para preservar massa muscular.` });
      else if (p.goal === 'emagrecer' && trend.perWeek > -0.1 && ctx.weights.length >= 4) out.push({ id: 'loss-stall', level: 'atencao', title: 'Peso estável', text: 'Seu peso não caiu nas últimas semanas. Confira se está registrando tudo; se sim, reduza ~100–150 kcal ou aumente passos diários.' });
      else if (p.goal === 'ganhar_massa' && trend.perWeek > 0.5) out.push({ id: 'gain-fast', level: 'atencao', title: 'Ganho de peso rápido', text: `+${trend.perWeek.toFixed(2)} kg/semana. Acima de ~0,25–0,5 kg/semana tende a acumular mais gordura.` });
      else if (p.goal === 'ganhar_massa' && trend.perWeek < 0.05 && ctx.weights.length >= 4) out.push({ id: 'gain-stall', level: 'atencao', title: 'Peso estável', text: 'Para ganhar massa, acrescente ~150 kcal por dia (ex.: 1 banana + 1 punhado de amendoim).' });
      else out.push({ id: 'trend', level: 'info', title: 'Tendência de peso', text: `${trend.change > 0 ? '+' : ''}${trend.change.toFixed(1)} kg nas últimas semanas (${trend.perWeek.toFixed(2)} kg/semana).` });
    } else out.push({ id: 'weigh', level: 'info', title: 'Registre seu peso', text: 'Com 2 ou mais pesagens o assistente avalia sua tendência.', action: { label: 'Progresso', to: '/progresso' } });

    if (p.limitations.length) out.push({ id: 'limits', level: 'info', title: 'Limitações consideradas', text: 'Exercícios incompatíveis com suas limitações foram retirados. Sentiu dor? Pare e procure um profissional de saúde.' });
    const order: Record<InsightLevel, number> = { alerta: 0, atencao: 1, info: 2, positivo: 3 };
    return out.sort((a, b) => order[a.level] - order[b.level]);
  }

  async answer(q: string, ctx: AssistantContext): Promise<string> {
    const s = q.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    const { profile: p, targets: t, today } = ctx;
    const tot = dayTotals(ctx.foodLogs, today);
    const water = sum(ctx.water.filter((w) => w.date === today).map((w) => w.ml));
    const has = (...k: string[]) => k.some((w) => s.includes(w));

    if (has('caloria', 'kcal', 'comer', 'quanto posso')) return `Sua meta é ${t.kcal} kcal/dia (gasto estimado ${t.tdee} kcal, objetivo: ${GOAL_LABELS[p.goal].toLowerCase()}). Hoje você registrou ${tot.kcal} kcal — restam ${Math.max(0, t.kcal - tot.kcal)} kcal.`;
    if (has('proteina')) return `Meta de proteína: ${t.protein} g/dia. Hoje: ${Math.round(tot.protein)} g. Fontes baratas: ovos, frango, sardinha, feijão + arroz, fígado.`;
    if (has('agua', 'hidrat')) return `Meta de água: ${t.waterMl} ml (≈35 ml/kg). Hoje: ${water} ml (${Math.round((water / t.waterMl) * 100)}%).`;
    if (has('sono', 'dormir', 'acordar')) {
      const [a, b] = recommendedSleepHours(p.age);
      return `Recomendado: ${a}–${b} h por noite. Para acordar às ${p.wakeTime}, deite por volta de ${p.sleepTime}. Veja horários por ciclos na aba Sono.`;
    }
    if (has('treino', 'treinar', 'exercicio')) {
      const td = ctx.plan?.days.find((d) => d.weekday === new Date().getDay());
      const rec = recoveryStatus(ctx);
      const base = td ? `Hoje: ${td.name} (${td.focus}), ${td.exercises.length} exercícios.` : `Hoje é descanso no seu plano. Dias de treino: ${ctx.plan?.days.map((d) => WEEKDAYS[d.weekday]).join(', ') ?? '—'}.`;
      return rec.reduce ? `${base} Atenção: ${rec.reasons.join(', ')} — considere reduzir o volume hoje.` : base;
    }
    if (has('peso', 'emagrec', 'engord', 'progresso', 'meta')) {
      const tr = weightTrend(ctx.weights);
      return tr ? `Variação recente: ${tr.change > 0 ? '+' : ''}${tr.change.toFixed(1)} kg (${tr.perWeek.toFixed(2)} kg/semana). Peso atual ${tr.to.kg} kg; meta ${p.targetWeightKg} kg.` : 'Ainda não há pesagens suficientes. Registre seu peso na aba Progresso (ideal: 1–3× por semana, em jejum).';
    }
    if (has('substitu', 'trocar')) return 'Na aba Nutrição, toque em um alimento do plano e em "Substituir" — o app mostra opções da mesma categoria com calorias equivalentes.';
    if (has('dor', 'lesao', 'machuc')) return 'Não posso avaliar dores ou lesões. Se a dor for aguda, articular ou persistir, interrompa o exercício e procure um médico ou fisioterapeuta.';
    return 'Sou um assistente por regras e entendo perguntas sobre: calorias, proteína, água, sono, treino, peso/progresso e substituição de alimentos. Uma IA conversacional poderá ser conectada no futuro.';
  }
}

export const assistant: AssistantProvider = new RuleBasedAssistant();
