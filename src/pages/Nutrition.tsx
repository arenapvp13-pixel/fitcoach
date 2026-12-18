import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { ChevronLeft, ChevronRight, Plus, Trash2, Search, RefreshCw, ArrowLeftRight, ClipboardCheck, ShoppingCart, Info } from 'lucide-react';
import type { Food, FoodCategory, MealSlot, Profile } from '../types';
import { db, getSetting, setSetting, uid } from '../db/db';
import { Bar, PageHeader, Seg, Sheet, useToast, Empty, NumberField } from '../components/ui';
import { useFoods, useMealPlan, useTargets } from '../store';
import { macrosOf } from '../lib/calc';
import { addDays, dec, formatDateBR, toISODate } from '../lib/date';
import { generateMealPlan, mealTotals, planTotals, shoppingList, SLOT_LABELS, slotsFor } from '../lib/mealPlan';
import { CATEGORY_LABELS, isAllowed, substitutes, TACO } from '../data/foods';

type Tab = 'diario' | 'plano' | 'compras' | 'alimentos';
const fmt = (n: number) => Math.round(n).toLocaleString('pt-BR');

export default function Nutrition({ profile }: { profile: Profile }) {
  const [tab, setTab] = useState<Tab>('diario');
  return (
    <div className="space-y-3">
      <PageHeader title="Nutrição" />
      <Seg<Tab> value={tab} onChange={setTab} options={[{ value: 'diario', label: 'Diário' }, { value: 'plano', label: 'Plano' }, { value: 'compras', label: 'Compras' }, { value: 'alimentos', label: 'Alimentos' }]} />
      <div key={tab} className="anim-in space-y-3">
        {tab === 'diario' && <Diary profile={profile} />}
        {tab === 'plano' && <Plan profile={profile} />}
        {tab === 'compras' && <Shopping />}
        {tab === 'alimentos' && <Foods profile={profile} />}
      </div>
    </div>
  );
}

// ───────────────────────── Diário
function Diary({ profile }: { profile: Profile }) {
  const [date, setDate] = useState(toISODate());
  const t = useTargets(profile)!;
  const logs = useLiveQuery(() => db.foodLogs.where('date').equals(date).toArray(), [date]) ?? [];
  const [adding, setAdding] = useState<MealSlot | null>(null);
  const tot = logs.reduce((a, l) => ({ kcal: a.kcal + l.kcal, protein: a.protein + l.protein, carbs: a.carbs + l.carbs, fat: a.fat + l.fat }), { kcal: 0, protein: 0, carbs: 0, fat: 0 });
  const slots = slotsFor(profile.mealsPerDay);
  const extraSlots = [...new Set(logs.map((l) => l.slot))].filter((s) => !slots.includes(s));
  const isToday = date === toISODate();

  return (<>
    <div className="flex items-center justify-between">
      <button aria-label="Dia anterior" className="rounded-full p-2" style={{ background: 'var(--surface-2)' }} onClick={() => setDate(addDays(date, -1))}><ChevronLeft size={18} /></button>
      <span className="font-semibold">{isToday ? 'Hoje' : formatDateBR(date)}</span>
      <button aria-label="Próximo dia" disabled={isToday} className="rounded-full p-2 disabled:opacity-30" style={{ background: 'var(--surface-2)' }} onClick={() => setDate(addDays(date, 1))}><ChevronRight size={18} /></button>
    </div>
    <div className="card space-y-2.5">
      <div className="flex items-end justify-between">
        <div><p className="muted text-xs">Consumidas</p><p className="text-2xl font-bold tabular-nums">{fmt(tot.kcal)} <span className="text-sm font-normal muted">/ {fmt(t.kcal)} kcal</span></p></div>
        <div className="text-right"><p className="muted text-xs">{tot.kcal <= t.kcal ? 'Restantes' : 'Acima'}</p><p className={`text-xl font-bold tabular-nums ${tot.kcal <= t.kcal ? 'accent' : 'text-amber-500'}`}>{fmt(Math.abs(t.kcal - tot.kcal))}</p></div>
      </div>
      <Bar value={tot.kcal} max={t.kcal} color={tot.kcal > t.kcal ? '#f59e0b' : undefined} />
      <div className="grid grid-cols-3 gap-3 pt-1">
        <Bar label="Prot." value={tot.protein} max={t.protein} unit="g" />
        <Bar label="Carb." value={tot.carbs} max={t.carbs} unit="g" />
        <Bar label="Gord." value={tot.fat} max={t.fat} unit="g" />
      </div>
    </div>
    {[...slots, ...extraSlots].map((slot) => {
      const items = logs.filter((l) => l.slot === slot);
      const k = items.reduce((s, l) => s + l.kcal, 0);
      return (
        <div key={slot} className="card">
          <div className="flex items-center justify-between">
            <p className="font-semibold">{SLOT_LABELS[slot]}</p>
            <div className="flex items-center gap-2">
              <span className="muted text-sm tabular-nums">{fmt(k)} kcal</span>
              <button aria-label={`Adicionar alimento em ${SLOT_LABELS[slot]}`} className="rounded-full p-1.5" style={{ background: 'var(--accent)', color: 'var(--accent-fg)' }} onClick={() => setAdding(slot)}><Plus size={16} /></button>
            </div>
          </div>
          {items.map((l) => (
            <div key={l.id} className="mt-2 flex items-center gap-2 border-t pt-2 text-sm" style={{ borderColor: 'var(--border)' }}>
              <div className="min-w-0 flex-1"><p className="truncate">{l.foodName}</p><p className="muted text-xs">{l.grams} g · P {dec(l.protein)} · C {dec(l.carbs)} · G {dec(l.fat)}</p></div>
              <span className="tabular-nums">{l.kcal}</span>
              <button aria-label="Remover" className="muted p-1" onClick={() => db.foodLogs.delete(l.id)}><Trash2 size={16} /></button>
            </div>
          ))}
        </div>
      );
    })}
    <AddFoodSheet slot={adding} date={date} profile={profile} onClose={() => setAdding(null)} />
  </>);
}

export function AddFoodSheet({ slot, date, profile, onClose }: { slot: MealSlot | null; date: string; profile: Profile; onClose: () => void }) {
  const { all } = useFoods();
  const toast = useToast();
  const [q, setQ] = useState('');
  const [food, setFood] = useState<Food | null>(null);
  const [grams, setGrams] = useState<number | ''>(100);
  const recent = useLiveQuery(() => db.foodLogs.orderBy('updatedAt').reverse().limit(40).toArray(), []) ?? [];
  const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const list = useMemo(() => {
    const ids = [...new Set(recent.map((r) => r.foodId))];
    const base = q ? all.filter((f) => norm(f.name).includes(norm(q))) : [...ids.map((id) => all.find((f) => f.id === id)).filter(Boolean) as Food[], ...all.filter((f) => !ids.includes(f.id))];
    return base.slice(0, 60);
  }, [q, all, recent]);
  const close = () => { setFood(null); setQ(''); setGrams(100); onClose(); };
  const add = async () => {
    if (!food || !slot || !grams) return;
    const m = macrosOf(food, grams);
    await db.foodLogs.add({ id: uid(), date, slot, foodId: food.id, foodName: food.name, grams, ...m, createdAt: Date.now(), updatedAt: Date.now() });
    toast('Adicionado', `${food.name} · ${m.kcal} kcal`);
    close();
  };
  const m = food && grams ? macrosOf(food, grams) : null;
  return (
    <Sheet open={!!slot} onClose={close} title={food ? food.name : `Adicionar · ${slot ? SLOT_LABELS[slot] : ''}`}>
      {!food ? (<>
        <div className="relative mb-3">
          <Search size={16} className="muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input className="input pl-9" placeholder="Buscar alimento" value={q} onChange={(e) => setQ(e.target.value)} autoFocus />
        </div>
        <div className="space-y-1">
          {list.map((f) => (
            <button key={f.id} className="flex w-full items-center justify-between rounded-xl px-2 py-2.5 text-left text-sm active:opacity-60" style={{ background: 'var(--surface-2)' }}
              onClick={() => { setFood(f); setGrams(f.unit?.grams ?? 100); }}>
              <span className="min-w-0 flex-1 truncate">{f.name}{!isAllowed(f, profile.dietPrefs) && <span className="ml-1 text-xs text-amber-500">(fora das suas preferências)</span>}</span>
              <span className="muted shrink-0 pl-2 text-xs">{f.kcal} kcal/100g</span>
            </button>
          ))}
          {list.length === 0 && <p className="muted py-4 text-center text-sm">Nada encontrado. Cadastre o alimento na aba "Alimentos" com os dados do rótulo.</p>}
        </div>
      </>) : (
        <div className="space-y-3">
          <NumberField label="Quantidade" value={grams} onChange={setGrams} suffix="g" />
          {food.unit && (
            <div className="flex flex-wrap gap-2">
              {[0.5, 1, 2, 3].map((n) => <button key={n} className="chip" onClick={() => setGrams(Math.round(food.unit!.grams * n))}>{n === 0.5 ? '½' : n} × {food.unit!.label}</button>)}
            </div>
          )}
          {m && (
            <div className="card grid grid-cols-4 gap-2 text-center text-sm">
              <div><p className="font-bold">{m.kcal}</p><p className="muted text-xs">kcal</p></div>
              <div><p className="font-bold">{m.protein}</p><p className="muted text-xs">prot. g</p></div>
              <div><p className="font-bold">{m.carbs}</p><p className="muted text-xs">carb. g</p></div>
              <div><p className="font-bold">{m.fat}</p><p className="muted text-xs">gord. g</p></div>
            </div>
          )}
          <p className="muted text-xs">Fonte: {food.source}</p>
          <div className="flex gap-2">
            <button className="btn btn-ghost flex-1" onClick={() => setFood(null)}>Voltar</button>
            <button className="btn btn-primary flex-1" disabled={!grams} onClick={add}>Adicionar</button>
          </div>
        </div>
      )}
    </Sheet>
  );
}

// ───────────────────────── Plano alimentar
function Plan({ profile }: { profile: Profile }) {
  const plan = useMealPlan();
  const { map, all } = useFoods();
  const t = useTargets(profile)!;
  const toast = useToast();
  const [sub, setSub] = useState<{ mi: number; ii: number } | null>(null);
  if (!plan) return <Empty icon={<RefreshCw />} title="Sem plano" action={<button className="btn btn-primary" onClick={() => db.mealPlan.put(generateMealPlan(profile, t, map))}>Gerar plano</button>} />;
  const total = planTotals(plan, map);
  const diff = total.kcal - t.kcal;

  const regenerate = async () => { await db.mealPlan.put(generateMealPlan(profile, t, map)); toast('Novo cardápio gerado'); };
  const logMeal = async (mi: number) => {
    const meal = plan.meals[mi];
    const date = toISODate();
    await db.foodLogs.bulkAdd(meal.items.filter((i) => map[i.foodId]).map((i) => ({
      id: uid(), date, slot: meal.slot, foodId: i.foodId, foodName: map[i.foodId].name, grams: i.grams, ...macrosOf(map[i.foodId], i.grams), createdAt: Date.now(), updatedAt: Date.now(),
    })));
    toast(`${SLOT_LABELS[meal.slot]} registrado no diário`);
  };
  const applySub = async (foodId: string, grams: number) => {
    if (!sub) return;
    const meals = structuredClone(plan.meals);
    meals[sub.mi].items[sub.ii] = { foodId, grams };
    await db.mealPlan.put({ ...plan, meals, updatedAt: Date.now() });
    setSub(null);
  };
  const setGrams = async (mi: number, ii: number, grams: number) => {
    const meals = structuredClone(plan.meals);
    meals[mi].items[ii].grams = Math.max(0, grams);
    await db.mealPlan.put({ ...plan, meals, updatedAt: Date.now() });
  };
  const subItem = sub ? plan.meals[sub.mi].items[sub.ii] : null;

  return (<>
    <div className="card">
      <div className="flex justify-between text-sm"><span className="muted">Total do plano</span><span className="font-semibold tabular-nums">{fmt(total.kcal)} kcal <span className="muted">(meta {fmt(t.kcal)})</span></span></div>
      <p className="muted mt-1 text-xs">P {Math.round(total.protein)}/{t.protein} g · C {Math.round(total.carbs)}/{t.carbs} g · G {Math.round(total.fat)}/{t.fat} g</p>
      {Math.abs(diff) > t.kcal * 0.08 && <p className="mt-2 text-xs text-amber-500">O plano ficou {diff > 0 ? 'acima' : 'abaixo'} da meta em {fmt(Math.abs(diff))} kcal. Ajuste as quantidades tocando nos alimentos.</p>}
    </div>
    {plan.meals.map((meal, mi) => {
      const mt = mealTotals(meal.items, map);
      return (
        <div key={mi} className="card">
          <div className="mb-1 flex items-center justify-between">
            <div><p className="font-semibold">{SLOT_LABELS[meal.slot]}</p><p className="muted text-xs">{meal.time} · {fmt(mt.kcal)} kcal · P {Math.round(mt.protein)} g</p></div>
            <button className="btn btn-ghost px-3 py-1.5 text-xs" onClick={() => logMeal(mi)}><ClipboardCheck size={14} /> Comi</button>
          </div>
          {meal.items.map((it, ii) => {
            const f = map[it.foodId];
            if (!f) return null;
            return (
              <div key={ii} className="flex items-center gap-2 border-t py-2 text-sm" style={{ borderColor: 'var(--border)' }}>
                <div className="min-w-0 flex-1">
                  <p className="truncate">{f.name}</p>
                  <p className="muted text-xs">{f.unit && it.grams % f.unit.grams === 0 && f.unit.grams <= 60 ? `${it.grams / f.unit.grams} × ${f.unit.label} · ` : ''}{macrosOf(f, it.grams).kcal} kcal</p>
                </div>
                <input aria-label={`Gramas de ${f.name}`} className="input w-20 py-1.5 text-center text-sm" type="number" inputMode="numeric" value={it.grams} onChange={(e) => setGrams(mi, ii, Number(e.target.value))} />
                <span className="muted text-xs">g</span>
                <button aria-label={`Substituir ${f.name}`} className="rounded-full p-1.5" style={{ background: 'var(--surface-2)' }} onClick={() => setSub({ mi, ii })}><ArrowLeftRight size={15} /></button>
              </div>
            );
          })}
        </div>
      );
    })}
    <button className="btn btn-ghost w-full" onClick={regenerate}><RefreshCw size={16} /> Gerar outro cardápio</button>
    <p className="muted flex gap-2 text-xs"><Info size={14} className="shrink-0" /> Quantidades referem-se ao alimento pronto (cozido), exceto quando indicado "peso cru". Valores nutricionais: {TACO}. Este plano é uma sugestão educativa e não substitui um nutricionista.</p>

    <Sheet open={!!sub} onClose={() => setSub(null)} title="Substituir alimento">
      {subItem && map[subItem.foodId] && (<>
        <p className="muted mb-3 text-sm">Trocas com calorias equivalentes a {subItem.grams} g de {map[subItem.foodId].name} ({macrosOf(map[subItem.foodId], subItem.grams).kcal} kcal):</p>
        <div className="space-y-1">
          {substitutes(map[subItem.foodId], subItem.grams, all, profile.dietPrefs, profile.dislikedFoods).map((s) => (
            <button key={s.food.id} className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm" style={{ background: 'var(--surface-2)' }} onClick={() => applySub(s.food.id, s.grams)}>
              <span>{s.food.name}{s.food.cheap && <span className="accent ml-1 text-xs">• econômico</span>}</span>
              <span className="muted text-xs">{s.grams} g · P {s.protein} g</span>
            </button>
          ))}
        </div>
      </>)}
    </Sheet>
  </>);
}

// ───────────────────────── Lista de compras
function Shopping() {
  const plan = useMealPlan();
  const { map } = useFoods();
  const [days, setDays] = useState(7);
  const checked = useLiveQuery(() => getSetting<string[]>('shoppingChecked', []), []) ?? [];
  if (!plan) return null;
  const list = shoppingList(plan, map, days);
  const toggle = (id: string) => setSetting('shoppingChecked', checked.includes(id) ? checked.filter((x) => x !== id) : [...checked, id]);
  const byCat = list.reduce<Record<string, typeof list>>((acc, x) => { (acc[x.food.category] ??= []).push(x); return acc; }, {});
  const qty = (g: number) => g >= 1000 ? `${(g / 1000).toFixed(1).replace('.', ',')} kg` : `${Math.round(g)} g`;
  return (<>
    <div className="flex items-center gap-2">
      <ShoppingCart size={18} className="accent" />
      <span className="flex-1 text-sm">Para</span>
      {[3, 7, 14].map((d) => <button key={d} className="chip" data-on={d === days} onClick={() => setDays(d)}>{d} dias</button>)}
    </div>
    {Object.entries(byCat).map(([cat, items]) => (
      <div key={cat} className="card">
        <p className="mb-1 text-xs font-semibold uppercase tracking-wide muted">{CATEGORY_LABELS[cat as FoodCategory]}</p>
        {items.map(({ food, grams }) => {
          const on = checked.includes(food.id);
          return (
            <label key={food.id} className="flex cursor-pointer items-center gap-3 py-2 text-sm">
              <input type="checkbox" className="h-5 w-5 accent-[var(--accent)]" checked={on} onChange={() => toggle(food.id)} />
              <span className={`flex-1 ${on ? 'muted line-through' : ''}`}>{food.name}</span>
              <span className="muted tabular-nums">{qty(grams)}{food.unit && food.unit.grams <= 60 ? ` (~${Math.ceil(grams / food.unit.grams)} un.)` : ''}</span>
            </label>
          );
        })}
      </div>
    ))}
    <p className="muted text-xs">Quantidades somadas do plano, no estado em que serão consumidas (ex.: arroz e feijão já cozidos rendem mais que o peso cru). Itens priorizados: alimentos básicos e econômicos.</p>
    {checked.length > 0 && <button className="btn btn-ghost w-full text-sm" onClick={() => setSetting('shoppingChecked', [])}>Desmarcar tudo</button>}
  </>);
}

// ───────────────────────── Alimentos (base + personalizados)
function Foods({ profile }: { profile: Profile }) {
  const { all } = useFoods();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ name: '', category: 'outro' as FoodCategory, kcal: '' as number | '', protein: '' as number | '', carbs: '' as number | '', fat: '' as number | '', unitLabel: '', unitGrams: '' as number | '' });
  const custom = all.filter((x) => x.custom);
  const valid = f.name.trim() && f.kcal !== '' && f.protein !== '' && f.carbs !== '' && f.fat !== '';
  const save = async () => {
    if (!valid) return;
    await db.customFoods.add({
      id: `custom_${uid()}`, name: f.name.trim(), category: f.category, kcal: Number(f.kcal), protein: Number(f.protein), carbs: Number(f.carbs), fat: Number(f.fat),
      unit: f.unitLabel && f.unitGrams ? { label: f.unitLabel, grams: Number(f.unitGrams) } : undefined, tags: [], source: 'Cadastrado por você (rótulo)', custom: true, updatedAt: Date.now(),
    });
    setOpen(false); toast('Alimento cadastrado');
    setF({ name: '', category: 'outro', kcal: '', protein: '', carbs: '', fat: '', unitLabel: '', unitGrams: '' });
  };
  return (<>
    <button className="btn btn-primary w-full" onClick={() => setOpen(true)}><Plus size={18} /> Cadastrar alimento do rótulo</button>
    {custom.length > 0 && (
      <div className="card">
        <p className="mb-1 font-semibold">Seus alimentos</p>
        {custom.map((x) => (
          <div key={x.id} className="flex items-center justify-between border-t py-2 text-sm" style={{ borderColor: 'var(--border)' }}>
            <span>{x.name}<span className="muted block text-xs">{x.kcal} kcal · P {x.protein} · C {x.carbs} · G {x.fat} /100 g</span></span>
            <button aria-label="Excluir" className="muted p-1" onClick={() => db.customFoods.delete(x.id)}><Trash2 size={16} /></button>
          </div>
        ))}
      </div>
    )}
    <div className="card">
      <p className="font-semibold">Base de alimentos</p>
      <p className="muted mb-2 text-xs">Valores por 100 g · {TACO}. Confira com a tabela oficial ou o rótulo.</p>
      {all.filter((x) => !x.custom).map((x) => (
        <div key={x.id} className={`flex justify-between border-t py-2 text-sm ${isAllowed(x, profile.dietPrefs, profile.dislikedFoods) ? '' : 'opacity-40'}`} style={{ borderColor: 'var(--border)' }}>
          <span className="min-w-0 flex-1 truncate">{x.name}</span>
          <span className="muted shrink-0 pl-2 text-xs tabular-nums">{x.kcal} kcal · P {x.protein} · C {x.carbs} · G {x.fat}</span>
        </div>
      ))}
    </div>
    <Sheet open={open} onClose={() => setOpen(false)} title="Novo alimento">
      <div className="space-y-3">
        <label className="block"><span className="label">Nome</span><input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
        <label className="block"><span className="label">Categoria</span>
          <select className="input" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value as FoodCategory })}>
            {Object.entries(CATEGORY_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        <p className="muted text-xs">Valores por 100 g (veja a tabela nutricional do rótulo e converta da porção para 100 g).</p>
        <div className="grid grid-cols-2 gap-3">
          <NumberField label="Calorias" value={f.kcal} onChange={(v) => setF({ ...f, kcal: v })} suffix="kcal" />
          <NumberField label="Proteínas" value={f.protein} onChange={(v) => setF({ ...f, protein: v })} step={0.1} suffix="g" />
          <NumberField label="Carboidratos" value={f.carbs} onChange={(v) => setF({ ...f, carbs: v })} step={0.1} suffix="g" />
          <NumberField label="Gorduras" value={f.fat} onChange={(v) => setF({ ...f, fat: v })} step={0.1} suffix="g" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <label className="block"><span className="label">Porção (opcional)</span><input className="input" placeholder="ex.: scoop" value={f.unitLabel} onChange={(e) => setF({ ...f, unitLabel: e.target.value })} /></label>
          <NumberField label="Gramas da porção" value={f.unitGrams} onChange={(v) => setF({ ...f, unitGrams: v })} suffix="g" />
        </div>
        <button className="btn btn-primary w-full" disabled={!valid} onClick={save}>Salvar</button>
      </div>
    </Sheet>
  </>);
}
