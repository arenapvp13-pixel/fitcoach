// Estrutura para sincronização futura entre dispositivos.
// Nada aqui é ativado nesta versão: os dados ficam somente no aparelho.
//
// Estratégia prevista: cada registro tem `id` (UUID) e `updatedAt`. Um adaptador
// envia as mudanças locais desde o último sync e recebe as remotas; conflitos
// são resolvidos por "última escrita vence" (maior updatedAt). Exclusões
// precisarão de "tombstones" (registro marcado como apagado) quando o sync existir.
//
// Possíveis adaptadores gratuitos: arquivo no Google Drive/iCloud do próprio
// usuário, Supabase/Firebase no plano gratuito, ou servidor próprio.
// Chaves e tokens NUNCA devem ficar no código do app; usar OAuth do usuário
// ou um backend próprio.
import { db } from '../db/db';

export interface SyncChange { table: string; record: { id?: string; key?: string; updatedAt: number } & Record<string, unknown> }

export interface SyncAdapter {
  name: string;
  push(changes: SyncChange[]): Promise<void>;
  pull(since: number): Promise<SyncChange[]>;
}

const SYNC_TABLES = ['profile', 'foodLogs', 'customFoods', 'mealPlan', 'workoutPlan', 'sessions', 'water', 'sleep', 'weights', 'measures', 'reminders'];

export async function collectLocalChanges(since: number): Promise<SyncChange[]> {
  const out: SyncChange[] = [];
  for (const table of SYNC_TABLES) {
    const rows = await (db as any)[table].toArray();
    for (const r of rows) if ((r.updatedAt ?? 0) > since) out.push({ table, record: r });
  }
  return out;
}

export async function applyRemoteChanges(changes: SyncChange[]) {
  for (const c of changes) {
    const table = (db as any)[c.table];
    if (!table) continue;
    const key = c.record.id ?? c.record.key;
    const local = key ? await table.get(key) : undefined;
    if (!local || (local.updatedAt ?? 0) < c.record.updatedAt) await table.put(c.record);
  }
}

export async function runSync(adapter: SyncAdapter, lastSync: number) {
  await adapter.push(await collectLocalChanges(lastSync));
  await applyRemoteChanges(await adapter.pull(lastSync));
  return Date.now();
}
