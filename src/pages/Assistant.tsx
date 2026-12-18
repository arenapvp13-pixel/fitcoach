import { useEffect, useRef, useState } from 'react';
import { Send, Sparkles } from 'lucide-react';
import type { Profile } from '../types';
import { PageHeader } from '../components/ui';
import { useAssistantContext } from '../assistant/useAssistantContext';
import { assistant } from '../assistant/assistant';
import { InsightCard } from './Dashboard';

const QUICK = ['Quantas calorias ainda posso comer?', 'Como está minha proteína?', 'Qual meu treino de hoje?', 'Como está meu peso?', 'Quanto de água falta?', 'Que horas devo dormir?'];

export default function Assistant({ profile }: { profile: Profile }) {
  const ctx = useAssistantContext(profile);
  const [chat, setChat] = useState<{ from: 'user' | 'bot'; text: string }[]>([]);
  const [q, setQ] = useState('');
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth' }); }, [chat]);
  if (!ctx) return null;
  const ask = async (text: string) => {
    if (!text.trim()) return;
    setQ('');
    const answer = await assistant.answer(text, ctx);
    setChat((c) => [...c, { from: 'user', text }, { from: 'bot', text: answer }]);
  };
  const insights = assistant.insights(ctx);
  return (
    <div className="space-y-3">
      <PageHeader back title="Assistente" subtitle={assistant.name} />
      {insights.map((i) => <InsightCard key={i.id} i={i} />)}
      <div className="card space-y-3">
        <p className="flex items-center gap-2 font-semibold"><Sparkles size={18} className="accent" /> Pergunte</p>
        <div className="flex flex-wrap gap-2">{QUICK.map((x) => <button key={x} className="chip text-xs" onClick={() => ask(x)}>{x}</button>)}</div>
        <div className="space-y-2">
          {chat.map((m, i) => (
            <div key={i} className={`anim-in max-w-[85%] rounded-2xl px-3 py-2 text-sm ${m.from === 'user' ? 'ml-auto' : ''}`}
              style={m.from === 'user' ? { background: 'var(--accent)', color: 'var(--accent-fg)' } : { background: 'var(--surface-2)' }}>{m.text}</div>
          ))}
          <div ref={end} />
        </div>
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); ask(q); }}>
          <input className="input" placeholder="Ex.: quanto de proteína falta hoje?" value={q} onChange={(e) => setQ(e.target.value)} />
          <button className="btn btn-primary px-3" aria-label="Enviar" disabled={!q.trim()}><Send size={18} /></button>
        </form>
        <p className="muted text-xs">Respostas geradas por regras a partir dos seus dados, sem internet. Não substituem orientação médica ou nutricional.</p>
      </div>
    </div>
  );
}
