import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Bell, BellOff, CalendarPlus, Info, RotateCcw, Plus, X, Send } from 'lucide-react';
import type { Profile, Reminder } from '../types';
import { db } from '../db/db';
import { PageHeader, Sheet, useToast } from '../components/ui';
import { expandTimes, KIND_LABELS, notificationSupport, remindersToICS, requestNotificationPermission, showNotification } from '../lib/reminders';
import { downloadBlob } from '../db/backup';
import { WEEKDAYS_SHORT } from '../lib/date';
import { saveProfile } from '../store';

export default function Reminders({ profile }: { profile: Profile }) {
  const toast = useToast();
  const ORDER = ['agua', 'refeicao', 'treino', 'sono', 'peso', 'metas'];
  const reminders = (useLiveQuery(() => db.reminders.toArray(), []) ?? []).sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind));
  const [sup, setSup] = useState(notificationSupport());
  const [edit, setEdit] = useState<Reminder | null>(null);
  const [help, setHelp] = useState(false);
  const save = (r: Reminder) => db.reminders.put({ ...r, updatedAt: Date.now() });

  const ask = async () => {
    const res = await requestNotificationPermission();
    setSup(notificationSupport());
    toast(res === 'granted' ? 'Notificações ativadas' : 'Permissão não concedida', res === 'denied' ? 'Ative nas configurações do navegador/sistema.' : undefined);
  };
  const exportICS = () => {
    downloadBlob(new Blob([remindersToICS(reminders)], { type: 'text/calendar' }), 'fitcoach-lembretes.ics');
    toast('Arquivo .ics gerado', 'Abra-o para importar no calendário do celular.');
  };

  return (
    <div className="space-y-3">
      <PageHeader back title="Lembretes" right={<button aria-label="Como funcionam" className="rounded-full p-2" style={{ background: 'var(--surface-2)' }} onClick={() => setHelp(true)}><Info size={20} /></button>} />

      <div className="card space-y-2 text-sm">
        {!sup.hasApi ? <p>Este navegador não suporta notificações. Use a exportação para o calendário abaixo.</p>
          : sup.isIOS && !sup.standalone ? <p>📱 No iPhone, as notificações só funcionam com o app <b>instalado na Tela de Início</b> (Compartilhar → Adicionar à Tela de Início), iOS 16.4 ou superior.</p>
          : sup.permission === 'granted' ? <p className="flex items-center gap-2"><Bell size={16} className="accent" /> Notificações permitidas neste aparelho.</p>
          : sup.permission === 'denied' ? <p className="flex items-center gap-2"><BellOff size={16} className="text-red-500" /> Notificações bloqueadas. Libere nas configurações do navegador para este site.</p>
          : <button className="btn btn-primary w-full" onClick={ask}><Bell size={16} /> Permitir notificações</button>}
        {sup.permission === 'granted' && <button className="btn btn-ghost w-full text-sm" onClick={() => showNotification('Teste do FitCoach ✅', 'As notificações estão funcionando.', 'teste')}><Send size={14} /> Enviar notificação de teste</button>}
        <p className="muted text-xs">⚠️ Lembretes do app disparam enquanto ele está aberto ou em segundo plano recente. Com o app fechado, use “Adicionar ao calendário”.</p>
      </div>

      {reminders.map((r) => (
        <div key={r.id} className="card flex items-center gap-3">
          <button className="min-w-0 flex-1 text-left" onClick={() => setEdit(r)}>
            <p className="font-semibold">{KIND_LABELS[r.kind]}</p>
            <p className="muted truncate text-xs">
              {r.intervalMin ? `A cada ${r.intervalMin} min, ${r.start}–${r.end}` : expandTimes(r).join(', ') || 'Sem horários'}
              {' · '}{r.weekdays.length === 7 ? 'todos os dias' : r.weekdays.map((d) => WEEKDAYS_SHORT[d]).join(', ')}
            </p>
          </button>
          <label className="relative inline-flex cursor-pointer items-center">
            <input type="checkbox" className="peer sr-only" checked={r.enabled} onChange={(e) => save({ ...r, enabled: e.target.checked })} aria-label={`Ativar ${KIND_LABELS[r.kind]}`} />
            <span className="h-7 w-12 rounded-full transition-colors" style={{ background: r.enabled ? 'var(--accent)' : 'var(--track)' }} />
            <span className="absolute left-1 top-1 h-5 w-5 rounded-full bg-white shadow transition-transform" style={{ transform: r.enabled ? 'translateX(20px)' : 'none' }} />
          </label>
        </div>
      ))}

      <button className="btn btn-primary w-full" onClick={exportICS}><CalendarPlus size={18} /> Adicionar ao calendário (.ics)</button>
      <button className="btn btn-ghost w-full text-sm" onClick={async () => { if (confirm('Restaurar lembretes padrão com base no seu perfil?')) { await saveProfile(profile, { resetReminders: true }); toast('Lembretes restaurados'); } }}><RotateCcw size={16} /> Restaurar padrão</button>

      <Sheet open={!!edit} onClose={() => setEdit(null)} title={edit ? `Lembrete · ${KIND_LABELS[edit.kind]}` : ''}>
        {edit && <EditReminder r={edit} onSave={async (r) => { await save(r); setEdit(null); toast('Lembrete salvo'); }} />}
      </Sheet>

      <Sheet open={help} onClose={() => setHelp(false)} title="Como funcionam os lembretes">
        <div className="space-y-3 text-sm">
          <p><b>Android (Chrome):</b> após permitir, as notificações aparecem com o app aberto ou minimizado recentemente. O sistema pode suspender o app em segundo plano para economizar bateria.</p>
          <p><b>iPhone (Safari):</b> exige iOS 16.4+ e o app instalado na Tela de Início. Com o app fechado, o iOS não executa o agendador.</p>
          <p><b>Computador:</b> funciona enquanto a aba/janela estiver aberta.</p>
          <p><b>App fechado:</b> navegadores não permitem que um site agende notificações locais sozinho. Isso exige um servidor de Web Push (não incluído nesta versão gratuita e 100% local). A alternativa confiável é <b>exportar para o calendário</b>: o arquivo .ics cria eventos recorrentes com alerta, e o calendário do sistema avisa mesmo com o app fechado.</p>
          <p className="muted">Lembretes perdidos enquanto o app estava fechado não são disparados depois, para não gerar uma enxurrada de avisos.</p>
        </div>
      </Sheet>
    </div>
  );
}

function EditReminder({ r, onSave }: { r: Reminder; onSave: (r: Reminder) => void }) {
  const [d, setD] = useState<Reminder>(structuredClone(r));
  const [newTime, setNewTime] = useState('12:00');
  const isInterval = !!d.intervalMin;
  return (
    <div className="space-y-4">
      <label className="block"><span className="label">Título</span><input className="input" value={d.title} onChange={(e) => setD({ ...d, title: e.target.value })} /></label>
      <label className="block"><span className="label">Mensagem</span><input className="input" value={d.body} onChange={(e) => setD({ ...d, body: e.target.value })} /></label>
      {isInterval ? (
        <div className="grid grid-cols-3 gap-2">
          <label className="block"><span className="label">A cada (min)</span><input className="input" type="number" min={15} step={15} value={d.intervalMin} onChange={(e) => setD({ ...d, intervalMin: Math.max(15, Number(e.target.value)) })} /></label>
          <label className="block"><span className="label">Início</span><input className="input" type="time" value={d.start} onChange={(e) => setD({ ...d, start: e.target.value })} /></label>
          <label className="block"><span className="label">Fim</span><input className="input" type="time" value={d.end} onChange={(e) => setD({ ...d, end: e.target.value })} /></label>
        </div>
      ) : (
        <div>
          <span className="label">Horários</span>
          <div className="mb-2 flex flex-wrap gap-2">
            {d.times.map((t) => <span key={t} className="chip">{t}<button aria-label={`Remover ${t}`} onClick={() => setD({ ...d, times: d.times.filter((x) => x !== t) })}><X size={14} /></button></span>)}
          </div>
          <div className="flex gap-2"><input type="time" className="input" value={newTime} onChange={(e) => setNewTime(e.target.value)} /><button className="btn btn-ghost" onClick={() => !d.times.includes(newTime) && setD({ ...d, times: [...d.times, newTime].sort() })}><Plus size={16} /></button></div>
        </div>
      )}
      <div><span className="label">Dias</span>
        <div className="flex flex-wrap gap-1.5">{WEEKDAYS_SHORT.map((l, i) => <button key={i} className="chip px-3" data-on={d.weekdays.includes(i)} onClick={() => setD({ ...d, weekdays: d.weekdays.includes(i) ? d.weekdays.filter((x) => x !== i) : [...d.weekdays, i].sort() })}>{l}</button>)}</div>
      </div>
      <button className="btn btn-primary w-full" onClick={() => onSave(d)}>Salvar</button>
    </div>
  );
}
