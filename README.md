# PlanForge — AI Goal Foundry

PlanForge is a three-tier web application where users describe a goal and an OpenAI-backed planner forges a **phase-gated roadmap**: sequential phases, each ending with a **gate** (verifiable exit criteria), tracked on a board with a deterministic "up next" engine and a full activity ledger.

## The governance model

Inspired by tool-backed governance runtimes, plan state is never decided by the UI — it is derived server-side from evidence:

- **Phases (stages)** — a plan is 3–6 sequential phases. Only one phase is workable at a time; later phases are `LOCKED` and the API rejects writes to them (HTTP 409).
- **Gates** — each phase carries concrete exit criteria. When every item in a phase is closed (done or skipped), the gate passes and the next phase unlocks. Reopening an item re-derives everything deterministically.
- **Next action** — the API computes the single next thing to do using a priority ladder: work already in motion → first open step in the active phase → plan complete.
- **Ledger** — every transition (item started/completed, gate passed, phase unlocked, plan refined) is recorded as a `PlanEvent` and shown in the workspace.
- **Refine preserves progress** — refining a plan with AI carries over the status of unchanged items instead of wiping tracking history.

The engine lives in `planforge-api/src/services/governance.ts`.

## Project Structure

- `/planforge-api` — Node.js (TypeScript + Express + Prisma ORM) backend API.
- `/planforge-ui` — React (TypeScript + Vite) frontend client.

## 1. Local Prerequisites

- **Node.js** (v18 or higher) and **NPM**
- **PostgreSQL** (local or hosted, e.g. Railway)

## 2. Backend Setup (`planforge-api`)

1. `cd planforge-api && npm install`
2. Create `.env` (see `.env.example`):
   - `DATABASE_URL` — your PostgreSQL connection string.
   - `OPENAI_API_KEY` — your OpenAI API key.
3. Initialize tables: `npx prisma db push`
4. (Optional) Seed a demo plan without needing an OpenAI key: `node scripts/seed-demo.cjs`
5. Run: `npm run dev` → API at `http://localhost:3001`.

## 3. Frontend Setup (`planforge-ui`)

1. `cd planforge-ui && npm install`
2. Run: `npm run dev` → UI at `http://localhost:3000`.
3. For a deployed backend, set `VITE_API_BASE` (e.g. `https://your-api.up.railway.app/api`) at build time; it defaults to `http://localhost:3001/api`.

## 4. API Endpoints

All endpoints require `Authorization: Bearer <token>` (dev auth stub: the token *is* the user identity).

- `POST /api/plans` — generate a phase-gated plan from `{ prompt, options: { duration, level } }`
- `GET /api/plans` — list plans with phase/step progress and next action
- `GET /api/plans/:id` — full plan: phases, items, ledger events, `nextAction`
- `PATCH /api/plans/:id/items/:itemId` — set item `status` (`TODO | IN_PROGRESS | DONE | SKIPPED`); rejects items in locked phases; cascades gate/phase/plan transitions
- `POST /api/plans/:id/refine` — AI-refine the plan; progress on unchanged items is preserved
- `DELETE /api/plans/:id` — delete a plan

## 5. Deploying to Railway

### Backend
1. New Railway service pointing at this repo, Root Directory `planforge-api`.
2. Env vars: `DATABASE_URL` (link the Railway Postgres), `OPENAI_API_KEY`.
3. Railway runs `npm run build` and `npm start`.

### Frontend
1. Second service, Root Directory `planforge-ui`.
2. Set `VITE_API_BASE` to the deployed API URL (including `/api`).
3. Build `npm run build`, serve `dist`.

## Known dev-only shortcuts

- **Auth is a stub**: any Bearer token is trusted as an identity and auto-creates a user. Replace with real JWT verification before anything public.
- CORS is `*` and there is no rate limiting on the OpenAI-backed endpoints.
