import { db } from './db';

// Backup completo em JSON. Fotos são convertidas para data URL (base64).
export const BACKUP_VERSION = 1;
const TABLES = ['profile', 'foodLogs', 'customFoods', 'mealPlan', 'workoutPlan', 'sessions', 'water', 'sleep', 'weights', 'measures', 'reminders', 'settings'] as const;

const blobToDataURL = (b: Blob) => new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result as string); r.onerror = rej; r.readAsDataURL(b); });
const dataURLToBlob = async (u: string) => (await fetch(u)).blob();

export async function exportData() {
  const data: Record<string, unknown[]> = {};
  for (const t of TABLES) data[t] = await (db as any)[t].toArray();
  const photos = await db.photos.toArray();
  data.photos = await Promise.all(photos.map(async (p) => ({ ...p, blob: await blobToDataURL(p.blob) })));
  return { app: 'fitcoach', version: BACKUP_VERSION, exportedAt: new Date().toISOString(), data };
}

export async function downloadBackup() {
  const json = JSON.stringify(await exportData());
  const blob = new Blob([json], { type: 'application/json' });
  downloadBlob(blob, `fitcoach-backup-${new Date().toISOString().slice(0, 10)}.json`);
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export async function importData(text: string) {
  let parsed: any;
  try { parsed = JSON.parse(text); } catch { throw new Error('Arquivo inválido: não é um JSON.'); }
  if (parsed?.app !== 'fitcoach' || typeof parsed.data !== 'object') throw new Error('Este arquivo não é um backup do FitCoach.');
  if (parsed.version > BACKUP_VERSION) throw new Error('Backup criado por uma versão mais nova do app.');
  const d = parsed.data;
  if (!Array.isArray(d.profile)) throw new Error('Backup incompleto: perfil ausente.');
  const photos = await Promise.all((d.photos ?? []).map(async (p: any) => ({ ...p, blob: await dataURLToBlob(p.blob) })));
  await db.transaction('rw', db.tables, async () => {
    for (const t of db.tables) await t.clear();
    for (const t of TABLES) if (Array.isArray(d[t])) await (db as any)[t].bulkPut(d[t]);
    if (photos.length) await db.photos.bulkPut(photos);
  });
}

export async function deleteAllData() {
  await db.transaction('rw', db.tables, async () => { for (const t of db.tables) await t.clear(); });
  const keep = localStorage.getItem('theme');
  localStorage.clear();
  if (keep) localStorage.setItem('theme', keep);
}
