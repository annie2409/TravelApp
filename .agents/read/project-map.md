# Project Map

Context: .agents/read/project-map.md

WanderSync is a TypeScript monorepo for collaborative travel planning.

## Runtime

| Area | Stack | Primary paths |
|---|---|---|
| Backend | Node.js, Express, Prisma, PostgreSQL, Socket.io | `backend/src/`, `backend/prisma/` |
| Frontend | Next.js 14 App Router, React 18, Zustand, Tailwind | `frontend/src/` |
| Realtime | Socket.io rooms and JWT auth | `backend/src/socket/index.ts`, `frontend/src/lib/socket.ts`, `frontend/src/hooks/useSocket.ts` |
| Docs and process | Markdown plus GitHub Actions | `AGENTS.md`, `Architecture.md`, `PRODUCT_SPEC.md`, `CI_CD.md`, `change_log/` |
| Agent harness | Repo-local context, principles, checks | `.agents/read/`, `docs/agent-harness/`, `scripts/` |

## Commands

| Purpose | Command |
|---|---|
| Root setup | `npm run setup` |
| Full dev stack | `npm run dev` |
| Backend tests | `npm test --prefix backend` |
| Backend typecheck | `npm run typecheck --prefix backend` |
| Frontend tests | `npm test --prefix frontend` |
| Frontend typecheck | `npm run typecheck --prefix frontend` |
| Refresh agent context | `npm run agent:context` |
| Check agent harness | `npm run agent:check` |

## Architectural Guardrails

- Backend routes validate inbound request bodies with Zod and stay thin.
- Business logic belongs in `backend/src/services/` when it grows past adapter code.
- Prisma is imported only through `backend/src/lib/prisma.ts`.
- Socket handlers verify membership before joining or emitting to trip rooms.
- Frontend state stays in flat Zustand stores with selector-based subscriptions.
- Tailwind is preferred; custom CSS belongs in `frontend/src/app/globals.css`.

## Change Process

- Meaningful changes require a `change_log/NNNN-*.md` entry under 300 words.
- Update `change_log/README.md` in the same PR.
- Update `Architecture.md` when adding a new layer, external system, or workflow surface.
- Put harness changes through `npm run agent:check`.
