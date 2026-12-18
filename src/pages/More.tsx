import { Link } from 'react-router-dom';
import { Droplets, Moon, Bell, Sparkles, User, Database, Sun, ChevronRight, BookOpen, Smartphone, ShieldCheck } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import type { Profile } from '../types';
import { PageHeader, Sheet } from '../components/ui';
import { GOAL_LABELS } from '../lib/calc';

function Row({ to, icon, label, sub }: { to: string; icon: ReactNode; label: string; sub?: string }) {
  return (
    <Link to={to} className="flex items-center gap-3 py-3">
      <span className="flex h-9 w-9 items-center justify-center rounded-xl" style={{ background: 'var(--surface-2)' }}>{icon}</span>
      <span className="flex-1"><span className="block font-medium">{label}</span>{sub && <span className="muted block text-xs">{sub}</span>}</span>
      <ChevronRight size={18} className="muted" />
    </Link>
  );
}

export default function More({ profile }: { profile: Profile }) {
  const [dark, setDark] = useState(document.documentElement.classList.contains('dark'));
  const [install, setInstall] = useState(false);
  const toggle = () => {
    const next = !dark;
    document.documentElement.classList.toggle('dark', next);
    localStorage.setItem('theme', next ? 'dark' : 'light');
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', next ? '#0a0a0a' : '#f4f4f5');
    setDark(next);
  };
  return (
    <div className="space-y-3">
      <PageHeader title="Mais" />
      <div className="card flex items-center gap-3">
        <div className="flex h-12 w-12 items-center justify-center rounded-full text-lg font-bold" style={{ background: 'var(--accent)', color: 'var(--accent-fg)' }}>{profile.name.charAt(0).toUpperCase()}</div>
        <div><p className="font-semibold">{profile.name}</p><p className="muted text-sm">{GOAL_LABELS[profile.goal]} · {profile.weightKg} kg → {profile.targetWeightKg} kg</p></div>
      </div>
      <div className="card divide-y py-1" style={{ borderColor: 'var(--border)' }}>
        <Row to="/agua" icon={<Droplets size={18} className="text-sky-400" />} label="Hidratação" />
        <Row to="/sono" icon={<Moon size={18} className="text-violet-400" />} label="Sono e recuperação" />
        <Row to="/assistente" icon={<Sparkles size={18} className="accent" />} label="Assistente" />
        <Row to="/lembretes" icon={<Bell size={18} className="text-amber-400" />} label="Lembretes e notificações" />
        <Row to="/exercicios" icon={<BookOpen size={18} />} label="Biblioteca de exercícios" />
      </div>
      <div className="card divide-y py-1">
        <Row to="/perfil" icon={<User size={18} />} label="Editar perfil e metas" />
        <Row to="/dados" icon={<Database size={18} />} label="Meus dados" sub="Exportar, importar ou excluir" />
        <button className="flex w-full items-center gap-3 py-3" onClick={toggle}>
          <span className="flex h-9 w-9 items-center justify-center rounded-xl" style={{ background: 'var(--surface-2)' }}>{dark ? <Moon size={18} /> : <Sun size={18} />}</span>
          <span className="flex-1 text-left font-medium">Tema {dark ? 'escuro' : 'claro'}</span>
          <span className="muted text-sm">Trocar</span>
        </button>
        <button className="flex w-full items-center gap-3 py-3" onClick={() => setInstall(true)}>
          <span className="flex h-9 w-9 items-center justify-center rounded-xl" style={{ background: 'var(--surface-2)' }}><Smartphone size={18} /></span>
          <span className="flex-1 text-left font-medium">Instalar no celular</span><ChevronRight size={18} className="muted" />
        </button>
      </div>
      <div className="muted flex gap-2 px-1 text-xs"><ShieldCheck size={16} className="shrink-0" /><p>FitCoach v0.1 · Seus dados ficam apenas neste aparelho (IndexedDB). Nenhum dado é enviado a servidores. As recomendações são educativas e não substituem médicos, nutricionistas ou profissionais de educação física.</p></div>
      <Sheet open={install} onClose={() => setInstall(false)} title="Instalar o FitCoach">
        <div className="space-y-3 text-sm">
          <p><b>iPhone (Safari):</b> toque em Compartilhar (□↑) → “Adicionar à Tela de Início”.</p>
          <p><b>Android (Chrome):</b> menu ⋮ → “Instalar app” ou “Adicionar à tela inicial”.</p>
          <p><b>Computador (Chrome/Edge):</b> ícone de instalar na barra de endereço.</p>
          <p className="muted">Depois de instalado, o app abre em tela cheia e funciona offline.</p>
        </div>
      </Sheet>
    </div>
  );
}
