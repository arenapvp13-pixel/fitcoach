import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { Play, RefreshCw, Timer, BookOpen, Repeat, AlertTriangle, History, BatteryLow } from 'lucide-react';
import type { PlannedExercise, Profile, TrainLocation, WorkoutSession } from '../types';
import { db } from '../db/db';
import { PageHeader, Seg, Sheet, useToast, Empty } from '../components/ui';
import { saveProfile, useWorkoutPlan } from '../store';
import { EXERCISE_MAP, GROUP_LABELS } from '../data/exercises';
import { alternativesFor, estimateMinutes, generateWorkoutPlan, progressionFor } from '../lib/workoutGen';
import { formatDateBR, toISODate, WEEKDAYS, WEEKDAYS_SHORT } from '../lib/date';
import { useAssistantContext } from '../assistant/useAssistantContext';
import { recoveryStatus } from '../assistant/assistant';

export function prescriptionText(x: PlannedExercise) {
  const unit = EXERCISE_MAP[x.exerciseId]?.unit;
  if (unit === 'minutos') return `${x.repsMax} min`;
  const r = x.repsMin === x.repsMax ? `${x.repsMin}` : `${x.repsMin}–${x.repsMax}`;
  return `${x.sets} × ${r}${unit === 'segundos' ? ' s' : ''}`;
}

export function ExerciseInfo({ id }: { id: string }) {
  const e = EXERCISE_MAP[id];
  return (
    <div className="space-y-3 text-sm">
      <p className="muted">{GROUP_LABELS[e.group]} · {e.compound ? 'Multiarticular' : 'Isolado'}</p>
      <div><p className="mb-1 font-semibold">Como executar</p>
        <ol className="list-decimal space-y-1 pl-5">{e.howTo.map((s) => <li key={s}>{s}</li>)}</ol>
      </div>
      <div><p className="mb-1 font-semibold">Dicas</p>
        <ul className="list-disc space-y-1 pl-5">{e.tips.map((s) => <li key={s}>{s}</li>)}</ul>
      </div>
      <p className="muted text-xs">Pare se sentir dor aguda ou articular. Dúvidas sobre técnica? Peça ajuda a um profissional de educação física.</p>
    </div>
  );
}

export default function Workout({ profile }: { profile: Profile }) {
  const plan = useWorkoutPlan();
  const nav = useNavigate();
  const toast = useToast();
  const ctx = useAssistantContext(profile);
  const sessions = useLiveQuery(() => db.sessions.orderBy('startedAt').reverse().limit(60).toArray(), []) ?? [];
  const todayIdx = new Date().getDay();
  const defaultDay = plan?.days.find((d) => d.weekday === todayIdx)?.weekday ?? plan?.days.find((d) => d.weekday > todayIdx)?.weekday ?? plan?.days[0]?.weekday ?? 0;
  const [sel, setSel] = useState<number | null>(null);
  const [info, setInfo] = useState<{ idx: number; id: string } | null>(null);
  const weekday = sel ?? defaultDay;
  const day = plan?.days.find((d) => d.weekday === weekday);
  const rec = ctx ? recoveryStatus(ctx) : null;

  const lastByExercise = useMemo(() => {
    const m: Record<string, WorkoutSession> = {};
    for (const s of sessions) if (s.finishedAt) for (const e of s.exercises) if (!m[e.exerciseId] && e.sets.some((x) => x.done)) m[e.exerciseId] = s;
    return m;
  }, [sessions]);

  if (!plan) return <Empty icon={<Timer />} title="Gerando plano…" />;

  const regenerate = async (deload = plan.deload, location: TrainLocation = profile.location) => {
    const p = { ...profile, location };
    if (location !== profile.location) await saveProfile(p);
    await db.workoutPlan.put(generateWorkoutPlan(p, { deload }));
  };
  const swap = async (idx: number, newId: string) => {
    if (!day) return;
    const days = plan.days.map((d) => d.weekday !== day.weekday ? d : { ...d, exercises: d.exercises.map((x, i) => i === idx ? { ...x, exerciseId: newId } : x) });
    await db.workoutPlan.put({ ...plan, days, updatedAt: Date.now() });
    setInfo(null);
    toast('Exercício substituído');
  };
  const inProgress = sessions.find((s) => !s.finishedAt && s.date === toISODate());

  return (
    <div className="space-y-3">
      <PageHeader title="Treino" subtitle={`${plan.splitName}${plan.deload ? ' · Deload' : ''}`}
        right={<Link to="/exercicios" aria-label="Biblioteca de exercícios" className="rounded-full p-2" style={{ background: 'var(--surface-2)' }}><BookOpen size={20} /></Link>} />

      <Seg<TrainLocation> value={profile.location} onChange={(v) => regenerate(plan.deload, v).then(() => toast(v === 'casa' ? 'Plano para treinar em casa' : 'Plano para academia'))}
        options={[{ value: 'academia', label: '🏋️ Academia' }, { value: 'casa', label: '🏠 Em casa' }]} />

      <div className="flex gap-2 overflow-x-auto pb-1">
        {plan.days.map((d) => (
          <button key={d.weekday} className="chip shrink-0" data-on={d.weekday === weekday} onClick={() => setSel(d.weekday)}>
            {WEEKDAYS_SHORT[d.weekday]}{d.weekday === todayIdx && ' • hoje'}
          </button>
        ))}
      </div>

      {rec?.reduce && (
        <div className="card flex gap-3 text-sm" style={{ borderColor: '#f59e0b' }}>
          <BatteryLow className="shrink-0 text-amber-500" size={20} />
          <p><b>Recuperação baixa:</b> {rec.reasons.join(', ')}. Hoje, faça 1 série a menos por exercício ou troque por caminhada leve.</p>
        </div>
      )}

      {day ? (
        <div className="card anim-in space-y-1" key={day.weekday}>
          <div className="mb-2 flex items-start justify-between">
            <div>
              <p className="text-lg font-bold">{day.name}</p>
              <p className="muted text-sm">{WEEKDAYS[day.weekday]} · {day.focus} · ~{estimateMinutes(day.exercises)} min</p>
            </div>
          </div>
          {day.exercises.map((x, i) => {
            const e = EXERCISE_MAP[x.exerciseId];
            const adv = progressionFor(x, lastByExercise[x.exerciseId]);
            return (
              <button key={i} className="flex w-full items-center gap-3 rounded-xl py-2.5 text-left active:opacity-60" onClick={() => setInfo({ idx: i, id: x.exerciseId })}>
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold" style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}>{i + 1}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{e.name}</span>
                  <span className="muted block text-xs">{prescriptionText(x)}{x.restSec ? ` · descanso ${x.restSec}s` : ''}{adv.suggestedWeight ? ` · sugestão ${adv.suggestedWeight} kg` : ''}</span>
                </span>
              </button>
            );
          })}
          <button className="btn btn-primary mt-3 w-full py-3.5" onClick={() => nav(`/treino/sessao/${day.weekday}`)}>
            <Play size={18} /> {inProgress ? 'Continuar treino' : 'Iniciar treino'}
          </button>
        </div>
      ) : <Empty icon={<Timer />} title="Sem treino neste dia" />}

      <div className="grid grid-cols-2 gap-2">
        <button className="btn btn-ghost text-sm" onClick={() => regenerate().then(() => toast('Plano regenerado'))}><RefreshCw size={16} /> Regenerar</button>
        <button className="btn btn-ghost text-sm" onClick={() => regenerate(!plan.deload).then(() => toast(plan.deload ? 'Deload desativado' : 'Deload ativado: volume reduzido em ~40%'))}>
          <Repeat size={16} /> {plan.deload ? 'Sair do deload' : 'Semana deload'}
        </button>
      </div>
      {profile.limitations.length > 0 && (
        <p className="muted flex gap-2 text-xs"><AlertTriangle size={14} className="shrink-0" /> Exercícios incompatíveis com suas limitações foram excluídos automaticamente.</p>
      )}

      <h2 className="flex items-center gap-2 pt-3 font-semibold"><History size={18} /> Histórico</h2>
      {sessions.filter((s) => s.finishedAt).length === 0 ? <p className="muted text-sm">Nenhum treino concluído ainda.</p> :
        sessions.filter((s) => s.finishedAt).slice(0, 15).map((s) => {
          const vol = s.exercises.reduce((t, e) => t + e.sets.filter((x) => x.done).reduce((a, x) => a + x.reps * x.weight, 0), 0);
          const sets = s.exercises.reduce((t, e) => t + e.sets.filter((x) => x.done).length, 0);
          return (
            <div key={s.id} className="card flex items-center justify-between py-3 text-sm">
              <div><p className="font-semibold">{s.dayName}</p><p className="muted text-xs">{formatDateBR(s.date)} · {Math.round(((s.finishedAt ?? s.startedAt) - s.startedAt) / 60000)} min · {sets} séries</p></div>
              <div className="text-right"><p className="font-semibold tabular-nums">{Math.round(vol).toLocaleString('pt-BR')} kg</p><p className="muted text-xs">volume{s.effort ? ` · esforço ${s.effort}/10` : ''}</p></div>
            </div>
          );
        })}

      <Sheet open={!!info} onClose={() => setInfo(null)} title={info ? EXERCISE_MAP[info.id].name : ''}>
        {info && (<>
          <ExerciseInfo id={info.id} />
          <p className="mt-4 mb-2 text-sm font-semibold">Trocar por</p>
          <div className="flex flex-wrap gap-2">
            {alternativesFor(info.id, profile).slice(0, 8).map((a) => <button key={a.id} className="chip" onClick={() => swap(info.idx, a.id)}>{a.name}</button>)}
          </div>
        </>)}
      </Sheet>
    </div>
  );
}
