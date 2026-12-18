import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { addDays, toISODate } from '../lib/date';
import { useTargets, useWorkoutPlan } from '../store';
import type { Profile } from '../types';
import type { AssistantContext } from './assistant';

export function useAssistantContext(profile: Profile): AssistantContext | null {
  const targets = useTargets(profile);
  const plan = useWorkoutPlan();
  const today = toISODate();
  const since14 = addDays(today, -14), since30 = addDays(today, -30);
  const data = useLiveQuery(async () => ({
    foodLogs: await db.foodLogs.where('date').aboveOrEqual(since14).toArray(),
    water: await db.water.where('date').aboveOrEqual(since14).toArray(),
    sleep: await db.sleep.where('date').aboveOrEqual(since14).toArray(),
    weights: await db.weights.toArray(),
    sessions: await db.sessions.where('date').aboveOrEqual(since30).toArray(),
  }), [today]);
  if (!targets || !data) return null;
  return { profile, targets, today, plan, ...data };
}
