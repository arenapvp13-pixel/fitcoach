import { useState } from 'react';
import type { Profile } from '../types';
import { EXERCISES, GROUP_LABELS } from '../data/exercises';
import { PageHeader, Sheet } from '../components/ui';
import { ExerciseInfo } from './Workout';
import { availableEquipment, isExerciseAllowed } from '../lib/workoutGen';
import { EQUIP_LABELS, LIMITATION_LABELS } from './Onboarding';

export default function ExerciseLibrary({ profile }: { profile: Profile }) {
  const [group, setGroup] = useState<string>('todos');
  const [open, setOpen] = useState<string | null>(null);
  const equip = availableEquipment(profile);
  const list = EXERCISES.filter((e) => group === 'todos' || e.group === group);
  const sel = EXERCISES.find((e) => e.id === open);
  return (
    <div className="space-y-3">
      <PageHeader back title="Exercícios" subtitle={`${EXERCISES.length} exercícios com instruções`} />
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
        {['todos', ...Object.keys(GROUP_LABELS)].map((g) => <button key={g} className="chip shrink-0" data-on={g === group} onClick={() => setGroup(g)}>{g === 'todos' ? 'Todos' : GROUP_LABELS[g]}</button>)}
      </div>
      {list.map((e) => {
        const ok = isExerciseAllowed(e, equip, profile.limitations);
        return (
          <button key={e.id} className="card flex w-full items-center justify-between py-3 text-left" onClick={() => setOpen(e.id)}>
            <span><span className="block font-medium">{e.name}</span><span className="muted text-xs">{GROUP_LABELS[e.group]} · {e.equipment.map((q) => EQUIP_LABELS[q]).join(', ')}</span></span>
            {!ok && <span className="shrink-0 pl-2 text-xs text-amber-500">{e.avoidIf.some((l) => profile.limitations.includes(l)) ? 'Evitar' : 'Sem equip.'}</span>}
          </button>
        );
      })}
      <Sheet open={!!sel} onClose={() => setOpen(null)} title={sel?.name ?? ''}>
        {sel && (<>
          <ExerciseInfo id={sel.id} />
          {sel.avoidIf.length > 0 && <p className="mt-3 text-xs text-amber-500">Evitado automaticamente em caso de: {sel.avoidIf.map((l) => LIMITATION_LABELS[l]).join(', ')}.</p>}
        </>)}
      </Sheet>
    </div>
  );
}
