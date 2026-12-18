import { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Camera, Trash2, Scale, Ruler } from 'lucide-react';
import type { MeasureLog, PhotoLog, Profile } from '../types';
import { db, uid } from '../db/db';
import { PageHeader, Seg, NumberField, useToast, Empty, Bar } from '../components/ui';
import { TrendLine, Bars } from '../components/charts';
import { logWeight, useTargets } from '../store';
import { addDays, dec, formatDateBR, toISODate } from '../lib/date';
import { bmi, bmiLabel } from '../lib/calc';
import { EXERCISE_MAP } from '../data/exercises';

type Tab = 'peso' | 'medidas' | 'fotos' | 'treinos' | 'relatorio';

export default function Progress({ profile }: { profile: Profile }) {
  const [tab, setTab] = useState<Tab>('peso');
  return (
    <div className="space-y-3">
      <PageHeader title="Progresso" />
      <div className="-mx-4 overflow-x-auto px-4">
        <div className="min-w-[440px]">
          <Seg<Tab> value={tab} onChange={setTab} options={[{ value: 'peso', label: 'Peso' }, { value: 'medidas', label: 'Medidas' }, { value: 'fotos', label: 'Fotos' }, { value: 'treinos', label: 'Treinos' }, { value: 'relatorio', label: 'Relatório' }]} />
        </div>
      </div>
      <div key={tab} className="anim-in space-y-3">
        {tab === 'peso' && <Weight profile={profile} />}
        {tab === 'medidas' && <Measures />}
        {tab === 'fotos' && <Photos />}
        {tab === 'treinos' && <Training />}
        {tab === 'relatorio' && <Report profile={profile} />}
      </div>
    </div>
  );
}

function Weight({ profile }: { profile: Profile }) {
  const toast = useToast();
  const weights = useLiveQuery(() => db.weights.orderBy('date').toArray(), []) ?? [];
  const [kg, setKg] = useState<number | ''>(profile.weightKg);
  const [date, setDate] = useState(toISODate());
  const [range, setRange] = useState<'30' | '90' | 'all'>('90');
  const cut = range === 'all' ? '' : addDays(toISODate(), -Number(range));
  const data = weights.filter((w) => w.date >= cut).map((w) => ({ label: formatDateBR(w.date), value: w.kg }));
  const first = weights[0], last = weights.at(-1);
  const b = bmi(profile.weightKg, profile.heightCm);
  return (<>
    <div className="card space-y-3">
      <p className="flex items-center gap-2 font-semibold"><Scale size={18} /> Registrar peso</p>
      <div className="grid grid-cols-2 gap-3">
        <NumberField label="Peso" value={kg} onChange={setKg} step={0.1} suffix="kg" />
        <label className="block"><span className="label">Data</span><input type="date" className="input" max={toISODate()} value={date} onChange={(e) => setDate(e.target.value)} /></label>
      </div>
      <button className="btn btn-primary w-full" disabled={!kg || kg < 30 || kg > 350} onClick={async () => { await logWeight(Number(kg), date); toast('Peso registrado'); }}>Salvar</button>
      <p className="muted text-xs">Dica: pese-se em jejum, após ir ao banheiro, 1–3× por semana. Variações diárias de até 1–2 kg são normais (água, sal, intestino).</p>
    </div>
    <div className="grid grid-cols-3 gap-2 text-center">
      <div className="card px-2"><p className="muted text-xs">Atual</p><p className="font-bold">{profile.weightKg} kg</p></div>
      <div className="card px-2"><p className="muted text-xs">Variação</p><p className="font-bold">{first && last ? `${last.kg - first.kg > 0 ? '+' : ''}${(last.kg - first.kg).toFixed(1)}` : '—'} kg</p></div>
      <div className="card px-2"><p className="muted text-xs">Meta</p><p className="font-bold">{profile.targetWeightKg} kg</p></div>
    </div>
    <div className="card">
      <div className="mb-2 flex items-center justify-between"><p className="font-semibold">Evolução</p>
        <div className="flex gap-1">{(['30', '90', 'all'] as const).map((r) => <button key={r} className="chip px-2.5 py-1 text-xs" data-on={r === range} onClick={() => setRange(r)}>{r === 'all' ? 'Tudo' : `${r}d`}</button>)}</div>
      </div>
      {data.length >= 2 ? <TrendLine data={data} unit="kg" goal={profile.targetWeightKg} /> : <p className="muted py-8 text-center text-sm">Registre pelo menos 2 pesagens para ver o gráfico.</p>}
    </div>
    <p className="muted text-xs">IMC atual: {dec(b)} ({bmiLabel(b)}).</p>
    {[...weights].reverse().slice(0, 20).map((w) => (
      <div key={w.id} className="card flex justify-between py-2.5 text-sm">
        <span>{formatDateBR(w.date)}</span>
        <span className="flex items-center gap-3"><b>{w.kg} kg</b><button aria-label="Excluir" className="muted" onClick={() => db.weights.delete(w.id)}><Trash2 size={16} /></button></span>
      </div>
    ))}
  </>);
}

const MEASURES: { key: keyof Omit<MeasureLog, 'id' | 'date' | 'updatedAt'>; label: string; unit: string }[] = [
  { key: 'cintura', label: 'Cintura', unit: 'cm' }, { key: 'quadril', label: 'Quadril', unit: 'cm' }, { key: 'peito', label: 'Peito', unit: 'cm' },
  { key: 'braco', label: 'Braço', unit: 'cm' }, { key: 'coxa', label: 'Coxa', unit: 'cm' }, { key: 'panturrilha', label: 'Panturrilha', unit: 'cm' },
  { key: 'gorduraPct', label: '% gordura', unit: '%' },
];

function Measures() {
  const toast = useToast();
  const logs = useLiveQuery(() => db.measures.orderBy('date').toArray(), []) ?? [];
  const [form, setForm] = useState<Record<string, number | ''>>({});
  const [sel, setSel] = useState<string>('cintura');
  const save = async () => {
    const date = toISODate();
    const existing = await db.measures.where('date').equals(date).first();
    const vals = Object.fromEntries(Object.entries(form).filter(([, v]) => v !== '' && v > 0));
    if (!Object.keys(vals).length) return;
    await db.measures.put({ ...(existing ?? {}), ...vals, id: existing?.id ?? uid(), date, updatedAt: Date.now() } as MeasureLog);
    setForm({}); toast('Medidas salvas');
  };
  const series = logs.filter((l) => (l as any)[sel] !== undefined).map((l) => ({ label: formatDateBR(l.date), value: (l as any)[sel] as number }));
  const m = MEASURES.find((x) => x.key === sel)!;
  return (<>
    <div className="card space-y-3">
      <p className="flex items-center gap-2 font-semibold"><Ruler size={18} /> Medidas de hoje</p>
      <div className="grid grid-cols-2 gap-3">
        {MEASURES.map((x) => <NumberField key={x.key} label={x.label} value={form[x.key] ?? ''} onChange={(v) => setForm({ ...form, [x.key]: v })} step={0.1} suffix={x.unit} />)}
      </div>
      <button className="btn btn-primary w-full" onClick={save}>Salvar medidas</button>
      <p className="muted text-xs">Meça sempre no mesmo horário, com a fita firme sem apertar. % de gordura: informe apenas se medido por avaliação física ou bioimpedância.</p>
    </div>
    <div className="card">
      <div className="mb-2 flex flex-wrap gap-1">{MEASURES.map((x) => <button key={x.key} className="chip px-2.5 py-1 text-xs" data-on={x.key === sel} onClick={() => setSel(x.key)}>{x.label}</button>)}</div>
      {series.length >= 2 ? <TrendLine data={series} unit={m.unit} /> : <p className="muted py-8 text-center text-sm">Registre ao menos 2 medições de {m.label.toLowerCase()} para ver a evolução.</p>}
    </div>
    {[...logs].reverse().map((l) => (
      <div key={l.id} className="card py-2.5 text-sm">
        <div className="flex justify-between"><b>{formatDateBR(l.date)}</b><button aria-label="Excluir" className="muted" onClick={() => db.measures.delete(l.id)}><Trash2 size={16} /></button></div>
        <p className="muted text-xs">{MEASURES.filter((x) => (l as any)[x.key] !== undefined).map((x) => `${x.label} ${(l as any)[x.key]}${x.unit}`).join(' · ')}</p>
      </div>
    ))}
  </>);
}

async function compressImage(file: File, max = 1080): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('Falha ao processar imagem'))), 'image/jpeg', 0.82));
}

function PhotoThumb({ p, onDelete }: { p: PhotoLog; onDelete?: () => void }) {
  const url = useMemo(() => URL.createObjectURL(p.blob), [p.blob]);
  useEffect(() => () => URL.revokeObjectURL(url), [url]);
  return (
    <div className="relative overflow-hidden rounded-2xl" style={{ background: 'var(--surface-2)' }}>
      <img src={url} alt={`Foto ${p.pose} em ${formatDateBR(p.date)}`} className="aspect-[3/4] w-full object-cover" />
      <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/80 px-2 py-1.5 text-xs text-white">
        <span>{formatDateBR(p.date)} · {p.pose}</span>
        {onDelete && <button aria-label="Excluir foto" onClick={onDelete}><Trash2 size={14} /></button>}
      </div>
    </div>
  );
}

function Photos() {
  const toast = useToast();
  const photos = useLiveQuery(() => db.photos.orderBy('date').toArray(), []) ?? [];
  const [pose, setPose] = useState<PhotoLog['pose']>('frente');
  const [busy, setBusy] = useState(false);
  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    try {
      const blob = await compressImage(file);
      await db.photos.add({ id: uid(), date: toISODate(), pose, blob, updatedAt: Date.now() });
      toast('Foto salva no aparelho');
    } catch (err) { toast('Não foi possível salvar a foto', String((err as Error).message)); } finally { setBusy(false); }
  };
  const poses = photos.filter((p) => p.pose === pose);
  return (<>
    <Seg<PhotoLog['pose']> value={pose} onChange={setPose} options={[{ value: 'frente', label: 'Frente' }, { value: 'lado', label: 'Lado' }, { value: 'costas', label: 'Costas' }]} />
    <label className={`btn btn-primary w-full cursor-pointer ${busy ? 'opacity-50' : ''}`}>
      <Camera size={18} /> {busy ? 'Salvando…' : 'Adicionar foto'}
      <input type="file" accept="image/*" className="hidden" onChange={onFile} disabled={busy} />
    </label>
    <p className="muted text-xs">As fotos ficam salvas apenas neste aparelho (comprimidas). Use mesma luz, roupa e distância para comparar.</p>
    {poses.length >= 2 && (
      <div className="card"><p className="mb-2 font-semibold">Antes × Depois</p>
        <div className="grid grid-cols-2 gap-2"><PhotoThumb p={poses[0]} /><PhotoThumb p={poses.at(-1)!} /></div>
      </div>
    )}
    {poses.length === 0 ? <Empty icon={<Camera />} title="Nenhuma foto" text="Tire a primeira foto para acompanhar a evolução visual." /> : (
      <div className="grid grid-cols-3 gap-2">{[...poses].reverse().map((p) => <PhotoThumb key={p.id} p={p} onDelete={() => confirm('Excluir esta foto?') && db.photos.delete(p.id)} />)}</div>
    )}
  </>);
}

function Training() {
  const sessions = useLiveQuery(() => db.sessions.orderBy('startedAt').toArray(), []) ?? [];
  const done = sessions.filter((s) => s.finishedAt);
  const [ex, setEx] = useState<string>('');
  const weeks = Array.from({ length: 8 }, (_, i) => addDays(toISODate(), -7 * (7 - i)));
  const weekly = weeks.map((start) => {
    const end = addDays(start, 6);
    const ss = done.filter((s) => s.date > addDays(start, -1) && s.date <= end);
    return { label: formatDateBR(start), value: Math.round(ss.reduce((t, s) => t + s.exercises.reduce((a, e) => a + e.sets.filter((x) => x.done).reduce((b, x) => b + x.reps * x.weight, 0), 0), 0)), count: ss.length };
  });
  const exIds = [...new Set(done.flatMap((s) => s.exercises.filter((e) => e.sets.some((x) => x.done && x.weight > 0)).map((e) => e.exerciseId)))];
  const sel = ex || exIds[0];
  const exSeries = done.flatMap((s) => {
    const e = s.exercises.find((x) => x.exerciseId === sel);
    const sets = e?.sets.filter((x) => x.done && x.weight > 0) ?? [];
    return sets.length ? [{ label: formatDateBR(s.date), value: Math.max(...sets.map((x) => x.weight)) }] : [];
  });
  if (!done.length) return <Empty icon={<Scale />} title="Sem treinos concluídos" text="Conclua um treino para ver gráficos de volume e cargas." />;
  return (<>
    <div className="grid grid-cols-2 gap-2 text-center">
      <div className="card"><p className="muted text-xs">Treinos concluídos</p><p className="text-2xl font-bold">{done.length}</p></div>
      <div className="card"><p className="muted text-xs">Últimas 4 semanas</p><p className="text-2xl font-bold">{weekly.slice(-4).reduce((s, w) => s + w.count, 0)}</p></div>
    </div>
    <div className="card"><p className="mb-1 font-semibold">Volume semanal (kg × reps)</p><Bars data={weekly} unit="kg" /></div>
    {exIds.length > 0 && (
      <div className="card">
        <p className="mb-2 font-semibold">Evolução de carga</p>
        <select className="input mb-2" value={sel} onChange={(e) => setEx(e.target.value)}>{exIds.map((id) => <option key={id} value={id}>{EXERCISE_MAP[id]?.name ?? id}</option>)}</select>
        {exSeries.length >= 2 ? <TrendLine data={exSeries} unit="kg" /> : <p className="muted py-6 text-center text-sm">Registre esse exercício em mais um treino para ver a evolução.</p>}
      </div>
    )}
  </>);
}

function Report({ profile }: { profile: Profile }) {
  const t = useTargets(profile)!;
  const [period, setPeriod] = useState<'7' | '30'>('7');
  const n = Number(period);
  const today = toISODate();
  const start = addDays(today, -(n - 1));
  const data = useLiveQuery(async () => ({
    food: await db.foodLogs.where('date').aboveOrEqual(start).toArray(),
    water: await db.water.where('date').aboveOrEqual(start).toArray(),
    sleep: await db.sleep.where('date').aboveOrEqual(start).toArray(),
    sessions: await db.sessions.where('date').aboveOrEqual(start).toArray(),
    weights: await db.weights.orderBy('date').toArray(),
  }), [start]);
  if (!data) return null;
  const dates = Array.from({ length: n }, (_, i) => addDays(start, i));
  const foodDays = dates.filter((d) => data.food.some((f) => f.date === d));
  const kcalByDay = foodDays.map((d) => data.food.filter((f) => f.date === d).reduce((s, f) => s + f.kcal, 0));
  const protByDay = foodDays.map((d) => data.food.filter((f) => f.date === d).reduce((s, f) => s + f.protein, 0));
  const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
  const kcalOk = kcalByDay.filter((k) => Math.abs(k - t.kcal) <= t.kcal * 0.1).length;
  const protOk = protByDay.filter((p) => p >= t.protein * 0.9).length;
  const waterByDay = dates.map((d) => data.water.filter((w) => w.date === d).reduce((s, w) => s + w.ml, 0));
  const waterOk = waterByDay.filter((w) => w >= t.waterMl).length;
  const sessions = data.sessions.filter((s) => s.finishedAt).length;
  const plannedSessions = Math.round((profile.trainingDays.length * n) / 7);
  const inPeriod = data.weights.filter((w) => w.date >= start);
  const wChange = inPeriod.length >= 2 ? inPeriod.at(-1)!.kg - inPeriod[0].kg : null;
  const sleepAvg = avg(data.sleep.map((s) => s.hours));
  const score = Math.round(((kcalOk / n) + (protOk / n) + (waterOk / n) + Math.min(1, sessions / Math.max(1, plannedSessions))) / 4 * 100);

  return (<>
    <Seg<'7' | '30'> value={period} onChange={setPeriod} options={[{ value: '7', label: 'Semanal' }, { value: '30', label: 'Mensal' }]} />
    <div className="card text-center">
      <p className="muted text-xs">Aderência às metas ({formatDateBR(start)} – {formatDateBR(today)})</p>
      <p className="accent text-5xl font-bold">{score}%</p>
      <p className="muted text-xs">média de calorias, proteína, água e treinos cumpridos</p>
    </div>
    <div className="card space-y-3">
      <Bar label="Treinos realizados" value={sessions} max={Math.max(1, plannedSessions)} />
      <Bar label="Dias na meta calórica (±10%)" value={kcalOk} max={n} />
      <Bar label="Dias com proteína ≥ 90% da meta" value={protOk} max={n} />
      <Bar label="Dias com meta de água" value={waterOk} max={n} />
      <Bar label="Noites com sono registrado" value={data.sleep.length} max={n} />
    </div>
    <div className="grid grid-cols-2 gap-2 text-sm">
      <div className="card"><p className="muted text-xs">Média de calorias</p><p className="font-bold">{foodDays.length ? Math.round(avg(kcalByDay)) : '—'} kcal</p><p className="muted text-xs">{foodDays.length} dias registrados</p></div>
      <div className="card"><p className="muted text-xs">Média de proteína</p><p className="font-bold">{foodDays.length ? Math.round(avg(protByDay)) : '—'} g</p></div>
      <div className="card"><p className="muted text-xs">Média de água</p><p className="font-bold">{Math.round(avg(waterByDay))} ml</p></div>
      <div className="card"><p className="muted text-xs">Sono médio</p><p className="font-bold">{data.sleep.length ? sleepAvg.toFixed(1).replace('.', ',') : '—'} h</p></div>
      <div className="card col-span-2"><p className="muted text-xs">Variação de peso no período</p><p className="font-bold">{wChange === null ? 'Precisa de 2+ pesagens no período' : `${wChange > 0 ? '+' : ''}${wChange.toFixed(1)} kg`}</p></div>
    </div>
  </>);
}
