import { useNavigate } from 'react-router-dom';
import type { Profile } from '../types';
import Onboarding from './Onboarding';
import { saveProfile } from '../store';
import { useToast } from '../components/ui';

export default function ProfileEdit({ profile }: { profile: Profile }) {
  const nav = useNavigate();
  const toast = useToast();
  return (
    <div className="-mx-4">
      <Onboarding initial={profile} onCancel={() => nav(-1)} onDone={async (p) => {
        const workoutChanged = ['trainingDays', 'sessionMinutes', 'location', 'equipment', 'limitations', 'experience', 'goal'].some((k) => JSON.stringify((p as any)[k]) !== JSON.stringify((profile as any)[k]));
        const mealsChanged = ['weightKg', 'heightCm', 'age', 'sex', 'goal', 'activity', 'dietPrefs', 'dislikedFoods', 'mealsPerDay', 'wakeTime', 'sleepTime'].some((k) => JSON.stringify((p as any)[k]) !== JSON.stringify((profile as any)[k]));
        await saveProfile(p, { regenerateWorkout: workoutChanged, regenerateMeals: mealsChanged });
        toast('Perfil atualizado', [workoutChanged && 'treino regenerado', mealsChanged && 'cardápio regenerado'].filter(Boolean).join(' · ') || undefined);
        nav('/mais');
      }} />
    </div>
  );
}
