import { db, uid } from '../db/db';
import type { Profile, Reminder, ReminderKind } from '../types';
import { minToTime, pad, timeToMin, toISODate } from './date';
import { mealTimes, slotsFor, SLOT_LABELS } from './mealPlan';

// ───────────── Limitações reais das notificações em PWA ─────────────
// • Enquanto o app está aberto (ou em segundo plano recente) o agendador abaixo
//   dispara notificações locais via Service Worker — funciona em Android, desktop
//   e iPhone (iOS 16.4+, somente com o app instalado na Tela de Início).
// • Com o app FECHADO, navegadores não executam código agendado. Notificações
//   nesse caso exigem Web Push vindo de um servidor (estrutura preparada no
//   sw.ts, mas não há servidor nesta versão gratuita/local).
// • Alternativa que funciona com o app fechado: exportar os lembretes para o
//   calendário do celular (.ics) — o calendário do sistema faz os alertas.

export const KIND_LABELS: Record<ReminderKind, string> = {
  agua: 'Água', treino: 'Treino', refeicao: 'Refeições', sono: 'Sono', peso: 'Peso', metas: 'Metas do dia',
};

export function defaultReminders(p: Profile): Reminder[] {
  const now = Date.now();
  const all = [0, 1, 2, 3, 4, 5, 6];
  const wake = timeToMin(p.wakeTime);
  const sleep = timeToMin(p.sleepTime);
  const slots = slotsFor(p.mealsPerDay);
  const times = mealTimes(p, slots);
  const trainMin = timeToMin(p.workTime) - 30;
  return [
    { id: uid(), kind: 'agua', title: 'Hora de beber água 💧', body: 'Um copo agora ajuda a bater sua meta do dia.', enabled: true, times: [], intervalMin: 90, start: minToTime(wake + 30), end: minToTime(sleep - 60), weekdays: all, updatedAt: now },
    { id: uid(), kind: 'refeicao', title: 'Refeição', body: 'Hora da próxima refeição do seu plano.', enabled: true, times, weekdays: all, updatedAt: now },
    { id: uid(), kind: 'treino', title: 'Treino de hoje 🏋️', body: 'Seu treino começa em 30 minutos.', enabled: true, times: [minToTime(trainMin)], weekdays: [...p.trainingDays], updatedAt: now },
    { id: uid(), kind: 'sono', title: 'Prepare-se para dormir 😴', body: 'Desligue as telas e diminua as luzes.', enabled: true, times: [minToTime(sleep - 30)], weekdays: all, updatedAt: now },
    { id: uid(), kind: 'peso', title: 'Registrar peso ⚖️', body: 'Pese-se em jejum, após ir ao banheiro.', enabled: true, times: [minToTime(wake + 10)], weekdays: [1], updatedAt: now },
    { id: uid(), kind: 'metas', title: 'Revisão do dia ✅', body: 'Confira suas metas de água, calorias e treino.', enabled: true, times: [minToTime(sleep - 90)], weekdays: all, updatedAt: now },
  ];
}

export function slotLabelForTime(t: string, p: Profile) {
  const slots = slotsFor(p.mealsPerDay);
  const times = mealTimes(p, slots);
  const i = times.indexOf(t);
  return i >= 0 ? SLOT_LABELS[slots[i]] : 'Refeição';
}

/** Todos os horários (HH:MM) em que o lembrete dispara num dia. */
export function expandTimes(r: Reminder): string[] {
  if (r.intervalMin && r.start && r.end) {
    const out: string[] = [];
    const s = timeToMin(r.start), e = timeToMin(r.end);
    for (let m = s; m <= e; m += r.intervalMin) out.push(minToTime(m));
    return out;
  }
  return [...r.times].sort();
}

export function notificationSupport() {
  const ua = navigator.userAgent;
  const isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const standalone = window.matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true;
  const hasApi = 'Notification' in window;
  return {
    isIOS, standalone, hasApi,
    permission: hasApi ? Notification.permission : ('unsupported' as const),
    canNotify: hasApi && (!isIOS || standalone),
  };
}

export async function requestNotificationPermission() {
  if (!('Notification' in window)) return 'unsupported' as const;
  return Notification.requestPermission();
}

export async function showNotification(title: string, body: string, tag?: string) {
  if (!('Notification' in window) || Notification.permission !== 'granted') return false;
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) { await reg.showNotification(title, { body, tag, icon: './icons/icon-192.png', badge: './icons/icon-192.png' }); return true; }
    new Notification(title, { body, tag, icon: './icons/icon-192.png' });
    return true;
  } catch { return false; }
}

type Listener = (r: { title: string; body: string }) => void;
let timer: number | undefined;

/**
 * Agendador local: a cada 20 s verifica lembretes do minuto atual.
 * Cada disparo é marcado (data+hora+id) para não repetir.
 * Lembretes perdidos com o app fechado NÃO são disparados em atraso.
 */
export function startReminderScheduler(onInApp: Listener) {
  stopReminderScheduler();
  const tick = async () => {
    const now = new Date();
    const hhmm = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
    const day = now.getDay();
    const reminders = await db.reminders.toArray();
    for (const r of reminders) {
      if (!r.enabled || !r.weekdays.includes(day)) continue;
      if (!expandTimes(r).includes(hhmm)) continue;
      const key = `fired:${toISODate(now)}:${hhmm}:${r.id}`;
      if (localStorage.getItem(key)) continue;
      localStorage.setItem(key, '1');
      const ok = await showNotification(r.title, r.body, `${r.kind}-${hhmm}`);
      if (!ok || document.visibilityState === 'visible') onInApp({ title: r.title, body: r.body });
    }
    cleanupFiredKeys();
  };
  tick();
  timer = window.setInterval(tick, 20_000);
}
export function stopReminderScheduler() { if (timer) window.clearInterval(timer); timer = undefined; }

function cleanupFiredKeys() {
  const today = toISODate();
  for (let i = localStorage.length - 1; i >= 0; i--) {
    const k = localStorage.key(i);
    if (k?.startsWith('fired:') && !k.startsWith(`fired:${today}`)) localStorage.removeItem(k);
  }
}

// ───────────── Exportação para calendário (.ics) ─────────────
const ICS_DAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
const esc = (s: string) => s.replace(/[\\;,]/g, (m) => '\\' + m).replace(/\n/g, '\\n');

export function remindersToICS(reminders: Reminder[], start = new Date()): string {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//FitCoach//Lembretes//PT-BR', 'CALSCALE:GREGORIAN'];
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const d = `${start.getFullYear()}${pad(start.getMonth() + 1)}${pad(start.getDate())}`;
  for (const r of reminders.filter((x) => x.enabled && x.weekdays.length)) {
    for (const t of expandTimes(r)) {
      const [h, m] = t.split(':');
      lines.push(
        'BEGIN:VEVENT',
        `UID:${r.id}-${h}${m}@fitcoach.local`,
        `DTSTAMP:${stamp}`,
        `DTSTART:${d}T${h}${m}00`,
        'DURATION:PT5M',
        `RRULE:FREQ=WEEKLY;BYDAY=${r.weekdays.map((w) => ICS_DAYS[w]).join(',')}`,
        `SUMMARY:${esc(r.title)}`,
        `DESCRIPTION:${esc(r.body)}`,
        'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(r.title)}`, 'TRIGGER:PT0M', 'END:VALARM',
        'END:VEVENT',
      );
    }
  }
  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}
