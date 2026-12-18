import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Droplets, Plus, Trash2, Bell } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { Profile } from '../types';
import { db } from '../db/db';
import { addWater, useTargets } from '../store';
import { PageHeader, Ring, NumberField } from '../components/ui';
import { Bars } from '../components/charts';
import { formatDateBR, lastNDates, toISODate } from '../lib/date';

export default function Water({ profile }: { profile: Profile }) {
  const t = useTargets(profile)!;
  const today = toISODate();
  const days = lastNDates(7);
  const logs = useLiveQuery(() => db.water.where('date').aboveOrEqual(days[0]).toArray(), [days[0]]) ?? [];
  const [custom, setCustom] = useState<number | ''>('');
  const todayLogs = logs.filter((l) => l.date === today).sort((a, b) => b.at - a.at);
  const total = todayLogs.reduce((s, l) => s + l.ml, 0);
  const chart = days.map((d) => ({ label: formatDateBR(d), value: logs.filter((l) => l.date === d).reduce((s, l) => s + l.ml, 0) }));

  return (
    <div className="space-y-3">
      <PageHeader back title="Hidratação" subtitle={`Meta de hoje: ${t.waterMl} ml`} />
      <div className="card flex flex-col items-center gap-4 py-6">
        <Ring value={total} max={t.waterMl} size={180} stroke={14}>
          <Droplets className="text-sky-400" />
          <span className="text-3xl font-bold tabular-nums">{total}</span>
          <span className="muted text-xs">de {t.waterMl} ml · {Math.round((total / t.waterMl) * 100)}%</span>
        </Ring>
        <div className="grid w-full grid-cols-4 gap-2">
          {[150, 250, 350, 500].map((ml) => <button key={ml} className="btn btn-ghost px-1 py-3 text-sm" onClick={() => addWater(ml)}><Plus size={14} />{ml}</button>)}
        </div>
        <div className="flex w-full items-end gap-2">
          <div className="flex-1"><NumberField label="Outra quantidade" value={custom} onChange={setCustom} suffix="ml" /></div>
          <button className="btn btn-primary" disabled={!custom || custom <= 0} onClick={() => { addWater(Number(custom)); setCustom(''); }}>Adicionar</button>
        </div>
      </div>
      <p className="muted text-xs">Meta estimada: ~35 ml por kg de peso{profile.trainingDays.includes(new Date().getDay()) ? ' + 500 ml por ser dia de treino' : ''}. Calor intenso e suor aumentam a necessidade. Pessoas com doença renal ou cardíaca devem seguir orientação médica.</p>
      <div className="card">
        <p className="mb-2 font-semibold">Últimos 7 dias</p>
        <Bars data={chart} unit="ml" goal={t.waterMl} color="#38bdf8" />
      </div>
      <div className="card">
        <p className="mb-1 font-semibold">Registros de hoje</p>
        {todayLogs.length === 0 && <p className="muted text-sm">Nenhum registro ainda.</p>}
        {todayLogs.map((l) => (
          <div key={l.id} className="flex items-center justify-between border-t py-2 text-sm" style={{ borderColor: 'var(--border)' }}>
            <span>{new Date(l.at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</span>
            <span className="flex items-center gap-3"><b>{l.ml} ml</b><button aria-label="Remover" className="muted" onClick={() => db.water.delete(l.id)}><Trash2 size={16} /></button></span>
          </div>
        ))}
      </div>
      <Link to="/lembretes" className="btn btn-ghost w-full"><Bell size={16} /> Configurar lembretes de água</Link>
    </div>
  );
}
