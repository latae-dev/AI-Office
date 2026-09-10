# AI Office

Single-page 3D office for a website team of AI agents. The floor shows the whole team, live tasks, and workflow. Each agent can call an LLM and persist artifacts in PostgreSQL.

## Setup

See **[SETUP.md](./SETUP.md)** for full installation, production deployment, LLM configuration, and troubleshooting.

Quick start:

1. Copy `.env.example` to `.env` and set `LLM_API_KEY` (OpenAI-compatible; also set `LLM_BASE_URL` and `LLM_MODEL` if needed).
2. Start PostgreSQL: `npm run db:up`
3. Apply schema and seed the six agents: `npm run db:migrate` then `npm run db:seed`
4. Run the app: `npm run dev`

Open [http://localhost:3000](http://localhost:3000) and create a project. Agents run in workflow order: PM → UX → Architect → Frontend and Backend → QA. Every deliverable pauses in the review queue until the operator approves it or returns it to the same agent with required feedback. A QA failure can be accepted as findings and routed back to the affected developers; only an approved passing QA report completes the project.

Automatic dispatch runs while the Office page is open. Approval gates are enforced by the server for both automatic and manual runs.

## Test without an external LLM

Set these values in `.env` and restart the development server:

```env
LLM_MOCK_MODE=true
LLM_MOCK_DELAY_MS=1200
```

Mock mode produces deterministic role-specific artifacts and never makes an external LLM request. Set `LLM_MOCK_MODE=false` to use the configured OpenAI-compatible endpoint again.
