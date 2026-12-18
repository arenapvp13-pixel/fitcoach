import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Moon, Sun, Trash2, BedDouble } from 'lucide-react';
import type { Profile } from '../types';
import { db, uid } from '../db/db';
import { PageHeader } from '../components/ui';
import { Bars } from '../components/charts';
import { sleepHoursBetween, sleepSchedule } from '../lib/calc';
import { dec, formatDateBR, lastNDates, toISODate } from '../lib/date';
import { useToast } from '../components/ui';

const QUALITY = ['Péssima', 'Ruim', 'Regular', 'Boa', 'Ótima'];

export default function Sleep({ profile }: { profile: Profile }) {
  const toast = useToast();
  const sched = sleepSchedule(profile.wakeTime, profile.age);
  const days = lastNDates(14);
  const logs = useLiveQuery(() => db.sleep.where('date').aboveOrEqual(days[0]).toArray(), [days[0]]) ?? [];
  const [date, setDate] = useState(toISODate());
  const [bed, setBed] = useState(profile.sleepTime);
  const [wake, setWake] = useState(profile.wakeTime);
  const [quality, setQuality] = useState(4);
  const hours = sleepHoursBetween(bed, wake);
  const sorted = [...logs].sort((a, b) => b.date.localeCompare(a.date));
  const week = logs.filter((l) => l.date >= days[7]);
  const avg = week.length ? week.reduce((s, l) => s + l.hours, 0) / week.length : 0;
  const avgQ = week.length ? week.reduce((s, l) => s + l.quality, 0) / week.length : 0;

  const save = async () => {
    const existing = await db.sleep.where('date').equals(date).first();
    await db.sleep.put({ id: existing?.id ?? uid(), date, bedTime: bed, wakeTime: wake, hours, quality, updatedAt: Date.now() });
    toast('Sono registrado', `${hours.toString().replace('.', ',')} h · ${QUALITY[quality - 1]}`);
  };

  let recovery = 'Registre algumas noites para receber recomendações de recuperação.';
  if (week.length >= 3) {
    if (avg < sched.range[0] - 1 || avgQ < 2.5) recovery = 'Sono insuficiente nesta semana: reduza o volume do treino (1 série a menos) e priorize ir para a cama no horário. Evite treinos máximos até recuperar.';
    else if (avg < sched.range[0]) recovery = 'Sono um pouco abaixo do ideal. Mantenha o treino, mas evite cafeína após as 16 h e telas antes de dormir.';
    else recovery = 'Sono adequado: boa condição para progredir nas cargas. Mantenha pelo menos 1 dia de descanso entre treinos do mesmo grupo muscular.';
  }

  return (
    <div className="space-y-3">
      <PageHeader back title="Sono e recuperação" />
      <div className="card">
        <p className="muted text-xs">Recomendado para sua idade: {sched.range[0]}–{sched.range[1]} h</p>
        <div className="mt-2 grid grid-cols-2 gap-3">
          <div className="flex items-center gap-2"><Moon className="text-violet-400" /><div><p className="muted text-xs">Deitar</p><p className="text-2xl font-bold">{sched.bedTime}</p></div></div>
          <div className="flex items-center gap-2"><Sun className="text-amber-400" /><div><p className="muted text-xs">Acordar</p><p className="text-2xl font-bold">{sched.wakeTime}</p></div></div>
        </div>
        <p className="muted mt-3 text-xs">Por ciclos de ~90 min (estimativa): deitar às {sched.cycles.map((c) => `${c.bedTime} (${dec(c.hours)} h)`).join(' ou ')} — inclui ~15 min para pegar no sono.</p>
      </div>

      <div className="card space-y-3">
        <p className="flex items-center gap-2 font-semibold"><BedDouble size={18} /> Registrar noite</p>
        <label className="block"><span className="label">Data em que acordou</span><input type="date" className="input" max={toISODate()} value={date} onChange={(e) => setDate(e.target.value)} /></label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block"><span className="label">Dormiu às</span><input type="time" className="input" value={bed} onChange={(e) => setBed(e.target.value)} /></label>
          <label className="block"><span className="label">Acordou às</span><input type="time" className="input" value={wake} onChange={(e) => setWake(e.target.value)} /></label>
        </div>
        <div>
          <span className="label">Qualidade: <b className="text-[var(--text)]">{QUALITY[quality - 1]}</b></span>
          <div className="flex gap-2">{[1, 2, 3, 4, 5].map((q) => <button key={q} aria-label={QUALITY[q - 1]} className="chip flex-1 justify-center text-lg" data-on={q <= quality} onClick={() => setQuality(q)}>★</button>)}</div>
        </div>
        <button className="btn btn-primary w-full" onClick={save}>Salvar · {hours.toString().replace('.', ',')} h</button>
      </div>

      <div className="card">
        <div className="mb-2 flex justify-between"><p className="font-semibold">Últimas 2 semanas</p>{week.length > 0 && <p className="muted text-sm">média 7d: {avg.toFixed(1).replace('.', ',')} h</p>}</div>
        <Bars data={days.map((d) => ({ label: formatDateBR(d), value: logs.find((l) => l.date === d)?.hours ?? 0 }))} unit="h" goal={sched.range[0]} color="#a78bfa" />
      </div>
      <div className="card text-sm"><p className="mb-1 font-semibold">Recuperação</p><p className="muted">{recovery}</p></div>

      {sorted.map((l) => (
        <div key={l.id} className="card flex items-center justify-between py-3 text-sm">
          <div><p className="font-semibold">{formatDateBR(l.date)} · {l.hours.toString().replace('.', ',')} h</p><p className="muted text-xs">{l.bedTime} → {l.wakeTime} · {QUALITY[l.quality - 1]}</p></div>
          <button aria-label="Excluir" className="muted" onClick={() => db.sleep.delete(l.id)}><Trash2 size={16} /></button>
        </div>
      ))}
    </div>
  );
}
