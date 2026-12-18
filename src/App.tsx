import { lazy, Suspense, useEffect } from 'react';
import { NavLink, Route, Routes, useLocation } from 'react-router-dom';
import { Home, Dumbbell, Apple, LineChart, Menu } from 'lucide-react';
import { saveProfile, useProfile } from './store';
import { ToastProvider, useToast } from './components/ui';
import { startReminderScheduler, stopReminderScheduler } from './lib/reminders';
import Onboarding from './pages/Onboarding';
import Dashboard from './pages/Dashboard';

const Workout = lazy(() => import('./pages/Workout'));
const Session = lazy(() => import('./pages/Session'));
const Nutrition = lazy(() => import('./pages/Nutrition'));
const Water = lazy(() => import('./pages/Water'));
const Sleep = lazy(() => import('./pages/Sleep'));
const Progress = lazy(() => import('./pages/Progress'));
const Reminders = lazy(() => import('./pages/Reminders'));
const Assistant = lazy(() => import('./pages/Assistant'));
const More = lazy(() => import('./pages/More'));
const ProfileEdit = lazy(() => import('./pages/ProfileEdit'));
const Data = lazy(() => import('./pages/Data'));
const ExerciseLibrary = lazy(() => import('./pages/ExerciseLibrary'));

const TABS = [
  { to: '/', label: 'Início', icon: Home },
  { to: '/treino', label: 'Treino', icon: Dumbbell },
  { to: '/nutricao', label: 'Nutrição', icon: Apple },
  { to: '/progresso', label: 'Progresso', icon: LineChart },
  { to: '/mais', label: 'Mais', icon: Menu },
];

function Scheduler() {
  const toast = useToast();
  useEffect(() => { startReminderScheduler((r) => toast(r.title, r.body)); return stopReminderScheduler; }, [toast]);
  return null;
}

function BottomNav() {
  const { pathname } = useLocation();
  if (pathname.startsWith('/treino/sessao')) return null;
  return (
    <nav className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t backdrop-blur-xl" style={{ background: 'color-mix(in srgb, var(--surface) 88%, transparent)', borderColor: 'var(--border)' }}>
      <div className="mx-auto flex max-w-lg">
        {TABS.map(({ to, label, icon: Icon }) => (
          <NavLink key={to} to={to} end={to === '/'} className="flex flex-1 flex-col items-center gap-0.5 pt-2 pb-1 text-[11px] font-medium transition-colors"
            style={({ isActive }) => ({ color: isActive ? 'var(--accent)' : 'var(--muted)' })}>
            {({ isActive }) => (<><Icon size={23} strokeWidth={isActive ? 2.4 : 1.8} /><span>{label}</span></>)}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}

export default function App() {
  const profile = useProfile();
  if (profile === undefined) return <div className="flex h-full items-center justify-center"><Dumbbell className="accent animate-pulse" size={40} /></div>;
  if (profile === null) {
    return (
      <ToastProvider>
        <Onboarding onDone={(p) => saveProfile(p, { regenerateWorkout: true, regenerateMeals: true, resetReminders: true })} />
      </ToastProvider>
    );
  }
  return (
    <ToastProvider>
      <Scheduler />
      <main className="mx-auto min-h-full max-w-lg px-4 pb-28">
        <Suspense fallback={<div className="py-20 text-center muted">Carregando…</div>}>
          <Routes>
            <Route path="/" element={<Dashboard profile={profile} />} />
            <Route path="/treino" element={<Workout profile={profile} />} />
            <Route path="/treino/sessao/:weekday" element={<Session profile={profile} />} />
            <Route path="/exercicios" element={<ExerciseLibrary profile={profile} />} />
            <Route path="/nutricao" element={<Nutrition profile={profile} />} />
            <Route path="/agua" element={<Water profile={profile} />} />
            <Route path="/sono" element={<Sleep profile={profile} />} />
            <Route path="/progresso" element={<Progress profile={profile} />} />
            <Route path="/lembretes" element={<Reminders profile={profile} />} />
            <Route path="/assistente" element={<Assistant profile={profile} />} />
            <Route path="/mais" element={<More profile={profile} />} />
            <Route path="/perfil" element={<ProfileEdit profile={profile} />} />
            <Route path="/dados" element={<Data />} />
            <Route path="*" element={<Dashboard profile={profile} />} />
          </Routes>
        </Suspense>
      </main>
      <BottomNav />
    </ToastProvider>
  );
}
