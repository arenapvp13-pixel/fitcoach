import { Link } from 'react-router-dom';
import { Droplets, Moon, Dumbbell, Sparkles, ChevronRight, Plus, Flame, CheckCircle2, AlertTriangle, Info } from 'lucide-react';
import type { Profile } from '../types';
import { Bar, Ring, PageHeader } from '../components/ui';
import { useTargets, useWorkoutPlan, addWater } from '../store';
import { useAssistantContext } from '../assistant/useAssistantContext';
import { assistant, dayTotals } from '../assistant/assistant';
import { addDays, WEEKDAYS } from '../lib/date';
import type { Insight } from '../assistant/assistant';

export const LEVEL_ICON = {
  alerta: <AlertTriangle size={18} className="text-red-500" />,
  atencao: <AlertTriangle size={18} className="text-amber-500" />,
  info: <Info size={18} className="text-sky-500" />,
  positivo: <CheckCircle2 size={18} className="accent" />,
};

export function InsightCard({ i }: { i: Insight }) {
  return (
    <div className="card flex gap-3">
      <div className="pt-0.5">{LEVEL_ICON[i.level]}</div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">{i.title}</p>
        <p className="muted text-sm">{i.text}</p>
        {i.action && <Link to={i.action.to} className="accent mt-1 inline-block text-sm font-semibold">{i.action.label} →</Link>}
      </div>
    </div>
  );
}

export default function Dashboard({ profile }: { profile: Profile }) {
  const t = useTargets(profile)!;
  const ctx = useAssistantContext(profile);
  const plan = useWorkoutPlan();
  if (!ctx) return null;
  const today = ctx.today;
  const tot = dayTotals(ctx.foodLogs, today);
  const water = ctx.water.filter((w) => w.date === today).reduce((s, w) => s + w.ml, 0);
  const lastSleep = [...ctx.sleep].sort((a, b) => b.date.localeCompare(a.date))[0];
  const todayDay = plan?.days.find((d) => d.weekday === new Date().getDay());
  const doneToday = ctx.sessions.some((s) => s.date === today && s.finishedAt);
  const insights = assistant.insights(ctx).slice(0, 3);
  const hour = new Date().getHours();
  const greet = hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite';
  const remaining = t.kcal - tot.kcal;

  // metas da semana (segunda a domingo)
  const now = new Date();
  const monday = addDays(today, -((now.getDay() + 6) % 7));
  const weekSessions = ctx.sessions.filter((s) => s.finishedAt && s.date >= monday).length;
  const weekWaterDays = new Set(Array.from({ length: 7 }, (_, i) => addDays(monday, i)).filter((d) => d <= today && ctx.water.filter((w) => w.date === d).reduce((s, w) => s + w.ml, 0) >= t.waterMl)).size;
  const weekSleep = ctx.sleep.filter((s) => s.date >= monday);
  const daysSoFar = ((now.getDay() + 6) % 7) + 1;

  return (
    <div className="space-y-3">
      <PageHeader title={`${greet}, ${profile.name.split(' ')[0]}`} subtitle={now.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })} />

      <Link to="/nutricao" className="card anim-in flex items-center gap-4">
        <Ring value={tot.kcal} max={t.kcal} size={118}>
          <Flame size={16} className="accent" />
          <span className="text-2xl font-bold tabular-nums">{Math.abs(remaining)}</span>
          <span className="muted text-[11px]">{remaining >= 0 ? 'kcal restantes' : 'kcal acima'}</span>
        </Ring>
        <div className="flex-1 space-y-2.5">
          <Bar label="Proteína" value={tot.protein} max={t.protein} unit="g" />
          <Bar label="Carboidratos" value={tot.carbs} max={t.carbs} unit="g" />
          <Bar label="Gorduras" value={tot.fat} max={t.fat} unit="g" />
          <p className="muted text-xs">{tot.kcal} de {t.kcal} kcal consumidas</p>
        </div>
      </Link>

      <div className="card anim-in">
        <div className="flex items-center justify-between">
          <Link to="/agua" className="flex items-center gap-2 font-semibold"><Droplets size={18} className="text-sky-400" /> Água</Link>
          <span className="text-sm tabular-nums"><b>{(water / 1000).toFixed(2).replace('.', ',')}</b><span className="muted"> / {(t.waterMl / 1000).toFixed(2).replace('.', ',')} L</span></span>
        </div>
        <div className="track my-3 h-3"><div className="fill" style={{ width: `${Math.min(100, (water / t.waterMl) * 100)}%`, background: '#38bdf8' }} /></div>
        <div className="flex gap-2">
          {[200, 300, 500].map((ml) => (
            <button key={ml} className="btn btn-ghost flex-1 gap-1 whitespace-nowrap px-2 py-2 text-sm" onClick={() => addWater(ml)}><Plus size={14} />{ml} ml</button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Link to="/treino" className="card anim-in flex flex-col gap-1">
          <Dumbbell size={20} className="accent" />
          <p className="muted text-xs">Treino de hoje</p>
          {todayDay ? (<>
            <p className="font-semibold leading-tight">{todayDay.name}</p>
            <p className={`text-xs ${doneToday ? 'accent' : 'muted'}`}>{doneToday ? '✓ Concluído' : `${todayDay.exercises.length} exercícios`}</p>
          </>) : <p className="font-semibold">Descanso</p>}
        </Link>
        <Link to="/sono" className="card anim-in flex flex-col gap-1">
          <Moon size={20} className="text-violet-400" />
          <p className="muted text-xs">Último sono</p>
          {lastSleep ? (<>
            <p className="font-semibold">{lastSleep.hours.toString().replace('.', ',')} h</p>
            <p className="muted text-xs">Qualidade {'★'.repeat(lastSleep.quality)}{'☆'.repeat(5 - lastSleep.quality)}</p>
          </>) : <p className="text-sm font-semibold">Registrar</p>}
        </Link>
      </div>

      <div className="card anim-in">
        <p className="mb-3 font-semibold">Metas da semana</p>
        <div className="space-y-3">
          <Bar label="Treinos" value={weekSessions} max={profile.trainingDays.length} />
          <Bar label="Dias com meta de água" value={weekWaterDays} max={daysSoFar} />
          <Bar label="Noites com sono registrado" value={weekSleep.length} max={daysSoFar} />
        </div>
        {plan && <p className="muted mt-3 text-xs">Dias de treino: {plan.days.map((d) => WEEKDAYS[d.weekday].slice(0, 3)).join(' · ')}</p>}
      </div>

      <div className="flex items-center justify-between pt-2">
        <h2 className="flex items-center gap-2 font-semibold"><Sparkles size={18} className="accent" /> Assistente</h2>
        <Link to="/assistente" className="muted flex items-center text-sm">Ver tudo <ChevronRight size={16} /></Link>
      </div>
      {insights.map((i) => <InsightCard key={i.id} i={i} />)}
    </div>
  );
}
