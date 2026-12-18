import 'fake-indexeddb/auto';
import { describe, it, expect } from 'vitest';
import { db } from '../src/db/db';
import { exportData, importData, deleteAllData } from '../src/db/backup';

(globalThis as any).localStorage ??= { store: {} as Record<string, string>, getItem(k: string) { return this.store[k] ?? null; }, setItem(k: string, v: string) { this.store[k] = v; }, clear() { this.store = {}; } };

describe('backup', () => {
  it('exporta, apaga e importa de volta', async () => {
    await db.weights.put({ id: 'w1', date: '2026-12-01', kg: 80, updatedAt: 1 });
    await db.profile.put({ id: 'me', name: 'A' } as any);
    const json = JSON.stringify(await exportData());
    await deleteAllData();
    expect(await db.weights.count()).toBe(0);
    await importData(json);
    expect((await db.weights.get('w1'))?.kg).toBe(80);
    expect((await db.profile.get('me'))?.name).toBe('A');
  });
  it('rejeita arquivos inválidos', async () => {
    await expect(importData('{"x":1}')).rejects.toThrow('não é um backup');
    await expect(importData('lixo')).rejects.toThrow('JSON');
  });
});
