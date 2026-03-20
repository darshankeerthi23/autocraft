# AutoCraft — AI-Powered QA Automation Platform

## Features

- **Intake**: Import Document of Understandings (DOUs) via URL or direct file upload.
- **Requirements & Scenarios**: Auto-extract requirements and generate AI-driven test scenarios.
- **Approval-Gated Pipeline**: Granular control over UI/API test cases with scenario approval constraints.
- **Workflow & Rework**: Stateful tracking of QA artifacts through generation, review, and rework cycles.
- **Workspaces**: Multi-project management and settings per project.

## Quick Start

```bash
cd autocraft
npm install

# Copy env and set your Neon credentials
cp .env.example .env
# Edit .env → set DATABASE_URL and DIRECT_URL

# Prisma setup
npm run prisma:generate
npm run prisma:migrate    # or: npm run prisma:push (for first-time Neon setup)
npm run prisma:seed

# Run
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) — login with `admin@autocraft.dev` / `admin123`.

## Environment Variables

| Variable | Description |
|----------|-------------|
| `DATABASE_URL` | Neon **pooled** connection string (may contain `-pooler` in hostname) |
| `DIRECT_URL` | Neon **direct** connection string (**must NOT** contain `-pooler`). Required for migrations. |
| `AI_PROVIDER` | `mock` \| `openai` \| `anthropic` |
| `JWT_SECRET` | Random 64-char hex string |

## Running from Repo Root

```bash
npm --prefix autocraft run prisma:generate
npm --prefix autocraft run prisma:migrate
npm --prefix autocraft run dev
```

## Prisma Scripts

| Script | Purpose |
|--------|---------|
| `npm run prisma:generate` | Generate Prisma Client types |
| `npm run prisma:migrate` | Create & apply migrations (uses `DIRECT_URL`) |
| `npm run prisma:deploy` | Apply existing migrations (production) |
| `npm run prisma:push` | Push schema to DB without migration files |
| `npm run prisma:seed` | Seed database with demo data |
| `npm run prisma:studio` | Open Prisma Studio GUI |

## Troubleshooting

### Migration fails with connection error
- Confirm `DIRECT_URL` host does **not** contain `-pooler`
- Neon requires direct (non-pooled) connections for migrations

### `Error: P1012 — datasource url not supported`
- You are running Prisma **v7** CLI instead of v6
- Delete any root-level `node_modules/` and `package.json` that install Prisma v7
- Run `npx prisma --version` from inside `autocraft/` — it must show `6.x`

### Schema not found
- All prisma scripts include `--schema=./prisma/schema.prisma`
- Always run from inside the `autocraft/` directory, or use `npm --prefix autocraft run ...`

## Tech Stack

- **Frontend:** Next.js 16 (App Router) + TypeScript + Tailwind CSS
- **Database:** PostgreSQL (Neon) + Prisma v6
- **AI:** Provider abstraction (Mock / OpenAI / Anthropic)
- **Auth:** JWT with cookie sessions (jose)
- **Workflow:** React Flow canvas
