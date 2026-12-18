import { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Dumbbell, ShieldCheck } from 'lucide-react';
import type { ActivityLevel, DietPref, Equipment, Experience, Goal, Limitation, Profile, Sex, TrainLocation } from '../types';
import { Chips, NumberField, Seg } from '../components/ui';
import { ACTIVITY_LABELS, bmi, bmiLabel, computeTargets, GOAL_LABELS, goalProjection } from '../lib/calc';
import { dec, WEEKDAYS_SHORT } from '../lib/date';
import { BASE_FOODS } from '../data/foods';

type Draft = Omit<Profile, 'heightCm' | 'weightKg' | 'targetWeightKg' | 'age'> & { heightCm: number | ''; weightKg: number | ''; targetWeightKg: number | ''; age: number | '' };

export const LIMITATION_LABELS: Record<Limitation, string> = {
  joelho: 'Joelho', ombro: 'Ombro', lombar: 'Lombar/coluna', punho: 'Punho', quadril: 'Quadril', cardiaco: 'Condição cardíaca', gestante: 'Gestação',
};
export const EQUIP_LABELS: Record<Equipment, string> = {
  academia: 'Academia completa', halteres: 'Halteres', elasticos: 'Elásticos', barra_fixa: 'Barra fixa', peso_corporal: 'Peso corporal',
};
export const DIET_LABELS: Record<DietPref, string> = { vegetariano: 'Vegetariano', vegano: 'Vegano', sem_lactose: 'Sem lactose', sem_gluten: 'Sem glúten' };
const EXP_LABELS: Record<Experience, string> = { iniciante: 'Iniciante', intermediario: 'Intermediário', avancado: 'Avançado' };

function emptyDraft(): Draft {
  return {
    id: 'me', name: '', sex: 'masculino', birthYear: 0, age: '', heightCm: '', weightKg: '', targetWeightKg: '',
    goal: 'emagrecer', activity: 'leve', experience: 'iniciante', trainingDays: [1, 3, 5], sessionMinutes: 60,
    location: 'academia', equipment: [], dietPrefs: [], dislikedFoods: [], limitations: [], limitationNotes: '',
    wakeTime: '06:30', sleepTime: '22:30', workTime: '18:00', mealsPerDay: 5, createdAt: Date.now(), updatedAt: Date.now(),
  };
}

const STEPS = ['Você', 'Objetivo', 'Nível', 'Treino', 'Alimentação', 'Saúde', 'Rotina', 'Resumo'];

export default function Onboarding({ initial, onDone, onCancel }: { initial?: Profile; onDone: (p: Profile) => Promise<void> | void; onCancel?: () => void }) {
  const [d, setD] = useState<Draft>(initial ? { ...initial } : emptyDraft());
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((x) => ({ ...x, [k]: v }));

  const errors = useMemo(() => {
    const e: string[] = [];
    if (step === 0) {
      if (!d.name.trim()) e.push('Informe seu nome.');
      if (d.age === '' || d.age < 14 || d.age > 100) e.push('Idade entre 14 e 100 anos.');
      if (d.heightCm === '' || d.heightCm < 120 || d.heightCm > 230) e.push('Altura entre 120 e 230 cm.');
      if (d.weightKg === '' || d.weightKg < 35 || d.weightKg > 300) e.push('Peso entre 35 e 300 kg.');
    }
    if (step === 1 && (d.targetWeightKg === '' || d.targetWeightKg < 35 || d.targetWeightKg > 300)) e.push('Informe um peso desejado válido.');
    if (step === 3) {
      if (!d.trainingDays.length) e.push('Escolha ao menos 1 dia de treino.');
      if (d.location === 'casa' && !d.equipment.length) e.push('Marque ao menos "Peso corporal".');
    }
    return e;
  }, [d, step]);

  const profile: Profile | null = d.age !== '' && d.heightCm !== '' && d.weightKg !== '' && d.targetWeightKg !== ''
    ? { ...d, age: d.age, heightCm: d.heightCm, weightKg: d.weightKg, targetWeightKg: d.targetWeightKg, birthYear: new Date().getFullYear() - d.age }
    : null;

  const next = async () => {
    if (errors.length) return;
    if (step < STEPS.length - 1) { setStep(step + 1); window.scrollTo(0, 0); return; }
    if (!profile) return;
    setSaving(true);
    try { await onDone(profile); } finally { setSaving(false); }
  };

  return (
    <div className="mx-auto flex min-h-full max-w-lg flex-col px-4 pb-6 safe-top">
      <div className="flex items-center gap-3 pt-4">
        {step > 0 ? (
          <button aria-label="Voltar" className="rounded-full p-2" style={{ background: 'var(--surface-2)' }} onClick={() => setStep(step - 1)}><ArrowLeft size={18} /></button>
        ) : onCancel ? (
          <button className="muted text-sm" onClick={onCancel}>Cancelar</button>
        ) : <Dumbbell className="accent" />}
        <div className="flex flex-1 gap-1">
          {STEPS.map((_, i) => <div key={i} className="h-1 flex-1 rounded-full" style={{ background: i <= step ? 'var(--accent)' : 'var(--track)' }} />)}
        </div>
        <span className="muted text-xs tabular-nums">{step + 1}/{STEPS.length}</span>
      </div>

      <div key={step} className="anim-in flex-1 space-y-5 pt-6">
        {step === 0 && (<>
          <div>
            <h1 className="text-3xl font-bold tracking-tight">{initial ? 'Editar perfil' : <>Bem-vindo ao <span className="accent">FitCoach</span></>}</h1>
            <p className="muted mt-1">Vamos personalizar treino, alimentação e metas para você. Seus dados ficam só neste aparelho.</p>
          </div>
          <label className="block"><span className="label">Nome</span><input className="input" value={d.name} onChange={(e) => set('name', e.target.value)} autoComplete="given-name" /></label>
          <div><span className="label">Sexo biológico (usado na fórmula de gasto calórico)</span>
            <Seg<Sex> value={d.sex} onChange={(v) => set('sex', v)} options={[{ value: 'masculino', label: 'Masculino' }, { value: 'feminino', label: 'Feminino' }]} />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <NumberField label="Idade" value={d.age} onChange={(v) => set('age', v)} suffix="anos" />
            <NumberField label="Altura" value={d.heightCm} onChange={(v) => set('heightCm', v)} suffix="cm" />
            <NumberField label="Peso" value={d.weightKg} onChange={(v) => set('weightKg', v)} step={0.1} suffix="kg" />
          </div>
          {d.heightCm !== '' && d.weightKg !== '' && d.heightCm > 100 && (
            <p className="muted text-sm">IMC: <b className="text-[var(--text)]">{dec(bmi(d.weightKg, d.heightCm))}</b> — {bmiLabel(bmi(d.weightKg, d.heightCm))}. O IMC é só uma referência e não avalia composição corporal.</p>
          )}
        </>)}

        {step === 1 && (<>
          <h2 className="text-2xl font-bold">Qual é o seu objetivo?</h2>
          <div className="grid gap-2">
            {(Object.keys(GOAL_LABELS) as Goal[]).map((g) => (
              <button key={g} className="card flex items-center justify-between text-left" style={d.goal === g ? { borderColor: 'var(--accent)', background: 'var(--accent-soft)' } : {}} onClick={() => set('goal', g)}>
                <span className="font-semibold">{GOAL_LABELS[g]}</span>{d.goal === g && <Check className="accent" size={20} />}
              </button>
            ))}
          </div>
          <NumberField label="Peso desejado" value={d.targetWeightKg} onChange={(v) => set('targetWeightKg', v)} step={0.1} suffix="kg" />
        </>)}

        {step === 2 && (<>
          <h2 className="text-2xl font-bold">Nível de atividade</h2>
          <div className="grid gap-2">
            {(Object.keys(ACTIVITY_LABELS) as ActivityLevel[]).map((a) => (
              <button key={a} className="card py-3 text-left text-sm" style={d.activity === a ? { borderColor: 'var(--accent)', background: 'var(--accent-soft)' } : {}} onClick={() => set('activity', a)}>{ACTIVITY_LABELS[a]}</button>
            ))}
          </div>
          <div><span className="label">Experiência na academia</span>
            <Seg<Experience> value={d.experience} onChange={(v) => set('experience', v)} options={(Object.keys(EXP_LABELS) as Experience[]).map((v) => ({ value: v, label: EXP_LABELS[v] }))} />
          </div>
        </>)}

        {step === 3 && (<>
          <h2 className="text-2xl font-bold">Disponibilidade para treinar</h2>
          <div><span className="label">Dias da semana</span>
            <Chips<number> value={d.trainingDays} onChange={(v) => set('trainingDays', v)} options={WEEKDAYS_SHORT.map((l, i) => ({ value: i, label: l }))} />
          </div>
          <div><span className="label">Tempo por treino</span>
            <Chips<number> multi={false} value={[d.sessionMinutes]} onChange={(v) => set('sessionMinutes', v[0])} options={[30, 45, 60, 75, 90].map((m) => ({ value: m, label: `${m} min` }))} />
          </div>
          <label className="block"><span className="label">Horário preferido de treino</span><input type="time" className="input" value={d.workTime} onChange={(e) => set('workTime', e.target.value)} /></label>
          <div><span className="label">Onde vai treinar?</span>
            <Seg<TrainLocation> value={d.location} onChange={(v) => set('location', v)} options={[{ value: 'academia', label: 'Academia' }, { value: 'casa', label: 'Em casa' }]} />
          </div>
          <div><span className="label">Equipamentos que você tem em casa</span>
            <Chips<Equipment> value={d.equipment} onChange={(v) => set('equipment', v)} options={(['peso_corporal', 'halteres', 'elasticos', 'barra_fixa'] as Equipment[]).map((e) => ({ value: e, label: EQUIP_LABELS[e] }))} />
            <p className="muted mt-2 text-xs">Usados no modo "Em casa". Você pode alternar entre academia e casa a qualquer momento.</p>
          </div>
        </>)}

        {step === 4 && (<>
          <h2 className="text-2xl font-bold">Alimentação</h2>
          <div><span className="label">Preferências e restrições</span>
            <Chips<DietPref> value={d.dietPrefs} onChange={(v) => set('dietPrefs', v)} options={(Object.keys(DIET_LABELS) as DietPref[]).map((k) => ({ value: k, label: DIET_LABELS[k] }))} />
          </div>
          <div><span className="label">Refeições por dia</span>
            <Chips<number> multi={false} value={[d.mealsPerDay]} onChange={(v) => set('mealsPerDay', v[0])} options={[3, 4, 5, 6].map((n) => ({ value: n, label: String(n) }))} />
          </div>
          <div><span className="label">Alimentos que você não come (alergia, intolerância ou gosto)</span>
            <div className="max-h-64 overflow-y-auto rounded-xl p-1">
              <Chips<string> value={d.dislikedFoods} onChange={(v) => set('dislikedFoods', v)} options={BASE_FOODS.map((f) => ({ value: f.id, label: f.name.split(',')[0] }))} />
            </div>
          </div>
        </>)}

        {step === 5 && (<>
          <h2 className="text-2xl font-bold">Limitações físicas</h2>
          <p className="muted text-sm">Exercícios que costumam sobrecarregar essas regiões serão evitados. Isso não substitui avaliação médica ou fisioterapêutica.</p>
          <Chips<Limitation> value={d.limitations} onChange={(v) => set('limitations', v)} options={(Object.keys(LIMITATION_LABELS) as Limitation[]).map((k) => ({ value: k, label: LIMITATION_LABELS[k] }))} />
          {(d.limitations.includes('cardiaco') || d.limitations.includes('gestante')) && (
            <div className="card text-sm" style={{ borderColor: '#f59e0b' }}>⚠️ Para condição cardíaca ou gestação, obtenha liberação médica antes de treinar. O app usará intensidade mais conservadora.</div>
          )}
          <label className="block"><span className="label">Observações (opcional)</span><textarea className="input min-h-24" value={d.limitationNotes} onChange={(e) => set('limitationNotes', e.target.value)} placeholder="Ex.: cirurgia no joelho em 2022" /></label>
        </>)}

        {step === 6 && (<>
          <h2 className="text-2xl font-bold">Sua rotina</h2>
          <div className="grid grid-cols-2 gap-3">
            <label className="block"><span className="label">Acordo às</span><input type="time" className="input" value={d.wakeTime} onChange={(e) => set('wakeTime', e.target.value)} /></label>
            <label className="block"><span className="label">Durmo às</span><input type="time" className="input" value={d.sleepTime} onChange={(e) => set('sleepTime', e.target.value)} /></label>
          </div>
          <p className="muted text-sm">Esses horários definem os horários sugeridos de refeições, lembretes de água e a rotina de sono.</p>
        </>)}

        {step === 7 && profile && <Summary p={profile} />}
      </div>

      {errors.length > 0 && <p className="mt-4 text-sm text-red-500">{errors[0]}</p>}
      <button className="btn btn-primary mt-4 w-full py-4 text-base" disabled={errors.length > 0 || saving} onClick={next}>
        {step === STEPS.length - 1 ? (saving ? 'Gerando plano…' : initial ? 'Salvar alterações' : 'Criar meu plano') : 'Continuar'} <ArrowRight size={18} />
      </button>
    </div>
  );
}

function Summary({ p }: { p: Profile }) {
  const t = computeTargets(p);
  const proj = goalProjection(p, t);
  return (<>
    <h2 className="text-2xl font-bold">Seu ponto de partida</h2>
    <div className="grid grid-cols-2 gap-3">
      <div className="card"><p className="muted text-xs">Metabolismo basal</p><p className="text-xl font-bold">{t.bmr} <span className="text-sm font-normal">kcal</span></p></div>
      <div className="card"><p className="muted text-xs">Gasto diário estimado</p><p className="text-xl font-bold">{t.tdee} <span className="text-sm font-normal">kcal</span></p></div>
      <div className="card col-span-2" style={{ borderColor: 'var(--accent)' }}>
        <p className="muted text-xs">Meta diária</p>
        <p className="text-3xl font-bold accent">{t.kcal} kcal</p>
        <p className="mt-1 text-sm">Proteína {t.protein} g · Carboidratos {t.carbs} g · Gorduras {t.fat} g</p>
        <p className="muted mt-1 text-sm">Água: {(t.waterMl / 1000).toFixed(2).replace('.', ',')} L/dia</p>
      </div>
    </div>
    {proj.weeks && <p className="text-sm">Ritmo estimado: <b>{dec(Math.abs(proj.weeklyKg), 2)} kg/semana</b> → cerca de <b>{proj.weeks} semanas</b> para {p.targetWeightKg} kg (estimativa; o corpo não responde de forma linear).</p>}
    {[...t.notes, ...proj.warnings].map((n) => <div key={n} className="card text-sm" style={{ borderColor: '#f59e0b' }}>⚠️ {n}</div>)}
    <div className="card flex gap-3 text-xs muted">
      <ShieldCheck className="accent shrink-0" size={20} />
      <p>Valores são estimativas baseadas em fórmulas populacionais (Mifflin-St Jeor) e não constituem diagnóstico ou prescrição médica/nutricional. Em caso de doenças, gestação ou uso de medicamentos, consulte um profissional.</p>
    </div>
  </>);
}
