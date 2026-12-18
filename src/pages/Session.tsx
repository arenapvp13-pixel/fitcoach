import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { Check, Info, Plus, Minus, X, Timer, SkipForward } from 'lucide-react';
import type { Profile, WorkoutSession } from '../types';
import { db, uid } from '../db/db';
import { PageHeader, Sheet, useToast } from '../components/ui';
import { useWorkoutPlan } from '../store';
import { EXERCISE_MAP } from '../data/exercises';
import { progressionFor } from '../lib/workoutGen';
import { formatDuration, toISODate } from '../lib/date';
import { ExerciseInfo, prescriptionText } from './Workout';
import { showNotification } from '../lib/reminders';

function beep() {
  try {
    const AC = window.AudioContext || (window as any).webkitAudioContext;
    const ctx = new AC();
    [0, 0.25, 0.5].forEach((t) => {
      const o = ctx.createOscillator(); const g = ctx.createGain();
      o.frequency.value = 880; o.connect(g); g.connect(ctx.destination);
      g.gain.setValueAtTime(0.25, ctx.currentTime + t); g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + t + 0.2);
      o.start(ctx.currentTime + t); o.stop(ctx.currentTime + t + 0.2);
    });
    setTimeout(() => ctx.close(), 1200);
  } catch { /* sem áudio */ }
  navigator.vibrate?.([200, 100, 200]);
}

/** Cronômetro baseado em horário final — continua correto com a tela bloqueada/aba em segundo plano. */
function RestTimer({ endAt, total, onAdd, onSkip }: { endAt: number; total: number; onAdd: (s: number) => void; onSkip: () => void }) {
  const [now, setNow] = useState(Date.now());
  const fired = useRef(false);
  useEffect(() => { fired.current = false; }, [endAt]);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, []);
  const left = Math.max(0, Math.ceil((endAt - now) / 1000));
  useEffect(() => {
    if (left === 0 && !fired.current) {
      fired.current = true;
      beep();
      if (document.visibilityState !== 'visible') showNotification('Descanso concluído ⏱️', 'Hora da próxima série!', 'rest');
    }
  }, [left]);
  const pct = total > 0 ? (1 - left / total) * 100 : 100;
  return (
    <div className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t px-4 pt-3 backdrop-blur-xl anim-in" style={{ background: 'color-mix(in srgb, var(--surface) 92%, transparent)', borderColor: 'var(--border)' }}>
      <div className="mx-auto max-w-lg">
        <div className="track mb-3 h-1.5"><div className="fill" style={{ width: `${pct}%`, transition: 'width .25s linear' }} /></div>
        <div className="flex items-center gap-3 pb-1">
          <Timer className="accent" />
          <div className="flex-1">
            <p className="muted text-xs">{left === 0 ? 'Descanso concluído!' : 'Descanso'}</p>
            <p className="text-3xl font-bold tabular-nums">{formatDuration(left)}</p>
          </div>
          <button className="btn btn-ghost px-3" onClick={() => onAdd(-15)} aria-label="Menos 15 segundos"><Minus size={16} />15</button>
          <button className="btn btn-ghost px-3" onClick={() => onAdd(15)} aria-label="Mais 15 segundos"><Plus size={16} />15</button>
          <button className="btn btn-primary px-3" onClick={onSkip} aria-label="Pular descanso"><SkipForward size={18} /></button>
        </div>
      </div>
    </div>
  );
}

export default function Session(_props: { profile: Profile }) {
  const { weekday } = useParams();
  const nav = useNavigate();
  const toast = useToast();
  const plan = useWorkoutPlan();
  const day = plan?.days.find((d) => d.weekday === Number(weekday));
  const today = toISODate();
  const history = useLiveQuery(() => db.sessions.orderBy('startedAt').reverse().limit(60).toArray(), []);
  const [rest, setRest] = useState<{ endAt: number; total: number } | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [finishing, setFinishing] = useState(false);
  const [effort, setEffort] = useState(7);
  const [soreness, setSoreness] = useState(2);
  const [notes, setNotes] = useState('');
  const [elapsed, setElapsed] = useState(0);
  const creating = useRef(false);

  const session = useMemo(() => history?.find((s) => !s.finishedAt && s.date === today && s.dayName === day?.name), [history, today, day]);
  const lastFor = (id: string) => history?.find((s) => s.finishedAt && s.exercises.some((e) => e.exerciseId === id && e.sets.some((x) => x.done)));

  // cria a sessão ao abrir
  useEffect(() => {
    if (!day || !history || session || creating.current) return;
    creating.current = true;
    const s: WorkoutSession = {
      id: uid(), date: today, dayName: day.name, startedAt: Date.now(), updatedAt: Date.now(),
      exercises: day.exercises.map((x) => {
        const adv = progressionFor(x, history.find((h) => h.finishedAt && h.exercises.some((e) => e.exerciseId === x.exerciseId && e.sets.some((y) => y.done))));
        return { exerciseId: x.exerciseId, target: x, sets: Array.from({ length: x.sets }, () => ({ reps: x.repsMax, weight: adv.suggestedWeight ?? 0, done: false })) };
      }),
    };
    db.sessions.add(s);
  }, [day, history, session, today]);

  useEffect(() => {
    if (!session) return;
    const t = setInterval(() => setElapsed(Math.floor((Date.now() - session.startedAt) / 1000)), 1000);
    return () => clearInterval(t);
  }, [session]);

  if (!plan || !day) return <div className="py-20 text-center muted">Treino não encontrado.</div>;
  if (!session) return <div className="py-20 text-center muted">Preparando treino…</div>;

  const update = (fn: (s: WorkoutSession) => void) => {
    const copy: WorkoutSession = structuredClone(session);
    fn(copy); copy.updatedAt = Date.now();
    return db.sessions.put(copy);
  };
  const totalSets = session.exercises.reduce((t, e) => t + e.sets.length, 0);
  const doneSets = session.exercises.reduce((t, e) => t + e.sets.filter((s) => s.done).length, 0);

  const finish = async () => {
    await update((s) => { s.finishedAt = Date.now(); s.effort = effort; s.soreness = soreness; s.notes = notes; });
    toast('Treino salvo! 💪', `${doneSets} séries concluídas`);
    nav('/treino');
  };
  const discard = async () => {
    if (!confirm('Descartar este treino? Os registros desta sessão serão apagados.')) return;
    await db.sessions.delete(session.id);
    nav('/treino');
  };

  return (
    <div className="space-y-3 pb-24">
      <PageHeader back title={day.name} subtitle={`${formatDuration(elapsed)} · ${doneSets}/${totalSets} séries`}
        right={<button className="rounded-full p-2" style={{ background: 'var(--surface-2)' }} onClick={discard} aria-label="Descartar treino"><X size={18} /></button>} />
      <div className="track h-1.5"><div className="fill" style={{ width: `${(doneSets / totalSets) * 100}%` }} /></div>

      {session.exercises.map((ex, ei) => {
        const e = EXERCISE_MAP[ex.exerciseId];
        const adv = progressionFor(ex.target, lastFor(ex.exerciseId));
        const isTime = e.unit !== 'reps';
        return (
          <div key={ei} className="card anim-in">
            <div className="mb-1 flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-semibold">{e.name}</p>
                <p className="muted text-xs">{prescriptionText(ex.target)}{ex.target.restSec ? ` · descanso ${ex.target.restSec}s` : ''}</p>
              </div>
              <button aria-label="Como executar" className="rounded-full p-1.5" style={{ background: 'var(--surface-2)' }} onClick={() => setInfo(ex.exerciseId)}><Info size={16} /></button>
            </div>
            <p className="mb-2 text-xs" style={{ color: adv.kind === 'subir' ? 'var(--accent)' : adv.kind === 'reduzir' ? '#f59e0b' : 'var(--muted)' }}>{adv.message}</p>
            <div className="grid grid-cols-[2rem_1fr_1fr_2.75rem] items-center gap-2 text-xs muted">
              <span>Série</span><span>{e.unit === 'minutos' ? '—' : 'Carga (kg)'}</span><span>{e.unit === 'segundos' ? 'Segundos' : e.unit === 'minutos' ? 'Minutos' : 'Reps'}</span><span />
            </div>
            {ex.sets.map((s, si) => (
              <div key={si} className="mt-1.5 grid grid-cols-[2rem_1fr_1fr_2.75rem] items-center gap-2">
                <span className="text-center font-semibold">{si + 1}</span>
                {e.unit === 'minutos' ? <span /> : (
                  <input className="input py-2 text-center" type="number" inputMode="decimal" step={0.5} min={0} placeholder="0" value={s.weight || ''}
                    onChange={(v) => update((x) => { x.exercises[ei].sets[si].weight = Number(v.target.value) || 0; })} aria-label={`Carga série ${si + 1}`} />
                )}
                <input className="input py-2 text-center" type="number" inputMode="numeric" min={0} value={s.reps}
                  onChange={(v) => update((x) => { x.exercises[ei].sets[si].reps = Number(v.target.value) || 0; })} aria-label={`${isTime ? 'Tempo' : 'Repetições'} série ${si + 1}`} />
                <button aria-label={s.done ? 'Desmarcar série' : 'Concluir série'} className="flex h-10 items-center justify-center rounded-xl transition-all"
                  style={s.done ? { background: 'var(--accent)', color: 'var(--accent-fg)' } : { background: 'var(--surface-2)', border: '1px solid var(--border)' }}
                  onClick={async () => {
                    const done = !s.done;
                    await update((x) => {
                      x.exercises[ei].sets[si].done = done;
                      // propaga carga para as séries seguintes ainda não feitas
                      if (done) x.exercises[ei].sets.forEach((y, k) => { if (k > si && !y.done && y.weight === 0) y.weight = s.weight; });
                    });
                    if (done && ex.target.restSec > 0) setRest({ endAt: Date.now() + ex.target.restSec * 1000, total: ex.target.restSec });
                  }}>
                  <Check size={18} />
                </button>
              </div>
            ))}
            <div className="mt-2 flex gap-2">
              <button className="muted text-xs font-semibold" onClick={() => update((x) => { const l = x.exercises[ei].sets.at(-1)!; x.exercises[ei].sets.push({ ...l, done: false }); })}>+ série</button>
              {ex.sets.length > 1 && <button className="muted text-xs font-semibold" onClick={() => update((x) => { x.exercises[ei].sets.pop(); })}>− série</button>}
            </div>
          </div>
        );
      })}

      <button className="btn btn-primary w-full py-4" onClick={() => setFinishing(true)} disabled={doneSets === 0}><Check size={18} /> Finalizar treino</button>

      {rest && <RestTimer endAt={rest.endAt} total={rest.total} onSkip={() => setRest(null)} onAdd={(s) => setRest((r) => r && { endAt: Math.max(Date.now(), r.endAt + s * 1000), total: Math.max(1, r.total + s) })} />}

      <Sheet open={!!info} onClose={() => setInfo(null)} title={info ? EXERCISE_MAP[info].name : ''}>{info && <ExerciseInfo id={info} />}</Sheet>

      <Sheet open={finishing} onClose={() => setFinishing(false)} title="Como foi o treino?">
        <div className="space-y-4">
          <div>
            <p className="label">Esforço percebido: <b className="text-[var(--text)]">{effort}/10</b></p>
            <input type="range" min={1} max={10} value={effort} onChange={(e) => setEffort(Number(e.target.value))} className="w-full accent-[var(--accent)]" />
            <p className="muted text-xs">1 = muito leve · 10 = esforço máximo</p>
          </div>
          <div>
            <p className="label">Dor muscular / cansaço: <b className="text-[var(--text)]">{soreness}/5</b></p>
            <input type="range" min={1} max={5} value={soreness} onChange={(e) => setSoreness(Number(e.target.value))} className="w-full accent-[var(--accent)]" />
          </div>
          <label className="block"><span className="label">Observações</span><textarea className="input" value={notes} onChange={(e) => setNotes(e.target.value)} /></label>
          <p className="muted text-xs">Esses dados ajustam as recomendações de recuperação do assistente.</p>
          <button className="btn btn-primary w-full" onClick={finish}>Salvar treino</button>
        </div>
      </Sheet>
    </div>
  );
}
