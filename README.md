# FitCoach — personal trainer, nutrição e hábitos (PWA)

**App publicado:** https://arenapvp13-pixel.github.io/fitcoach/

React + TypeScript + Tailwind CSS (Vite), PWA instalável, dados 100% locais em IndexedDB (Dexie).

## Rodar
```
npm install
npm run dev        # desenvolvimento
npm test           # testes (vitest)
npm run build      # build de produção em dist/
npm run preview    # servir o build (teste de PWA/offline)
```
Para instalar no celular, publique a pasta `dist/` em qualquer hospedagem estática gratuita com HTTPS
(GitHub Pages, Netlify, Cloudflare Pages, Vercel). Service worker e notificações exigem HTTPS (ou localhost).

## Arquitetura
- `src/types.ts` — modelos (todo registro tem `id` + `updatedAt`, pronto para sincronização).
- `src/db/` — banco IndexedDB (Dexie) e backup (exportar/importar/excluir).
- `src/lib/calc.ts` — TMB (Mifflin-St Jeor), gasto diário, metas de macros, água, sono.
- `src/lib/workoutGen.ts` — gerador de treinos (divisão por dias, equipamento, limitações, tempo) e progressão de carga.
- `src/lib/mealPlan.ts` — cardápio, horários, substituições, lista de compras.
- `src/lib/reminders.ts` — agendador de notificações locais + exportação .ics.
- `src/assistant/` — interface `AssistantProvider` + implementação por regras (troca futura por IA via backend).
- `src/sync/` — contrato `SyncAdapter` para sincronização futura (inativo).
- `src/data/` — base de alimentos (TACO) e biblioteca de exercícios.
- `src/sw.ts` — service worker (precache offline, clique em notificação, push futuro).
