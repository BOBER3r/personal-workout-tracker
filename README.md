# Workout Tracker

> Mobile-first personal workout tracker — log workouts, browse 870+ exercises,
> track progress with charts, and get AI-generated routines.

<!-- Screenshot placeholders (add when available):
![Mobile view](./docs/screenshot-mobile.png)
![Desktop view](./docs/screenshot-desktop.png)
-->

## Tech Stack

| Layer    | Stack                                        |
|----------|----------------------------------------------|
| Client   | React 18 · Vite · Tailwind CSS · Recharts    |
| Server   | Node 20 · Express · Prisma · PostgreSQL      |
| Auth     | JWT in HTTP-only cookies                     |
| AI       | OpenRouter (optional) + rules-based fallback |
| Deploy   | Railway (single service, single port)        |

## Prerequisites

- Node.js >= 20
- npm >= 10 (ships with Node 20)
- PostgreSQL >= 14 (local or Railway plugin)

## Environment Variables

| Variable              | Required | Default                 | Purpose                                                      |
|-----------------------|----------|-------------------------|--------------------------------------------------------------|
| `DATABASE_URL`        | yes      | —                       | Postgres connection string.                                  |
| `JWT_SECRET`          | yes      | —                       | Cookie signing key (`openssl rand -base64 32`).              |
| `PORT`                | no       | `4000`                  | HTTP listen port.                                            |
| `NODE_ENV`            | no       | `development`           | Set to `production` to serve the built React app.            |
| `OPENROUTER_API_KEY`  | no       | unset                   | Enables AI Coach. Falls back to rules-based when unset.      |
| `OPENROUTER_MODEL`    | no       | `openai/gpt-4o-mini`    | Override the OpenRouter model.                               |
| `OPENROUTER_REFERER`  | no       | `http://localhost:4000` | HTTP-Referer header sent to OpenRouter.                      |

## Local Development

1. Clone and install:
   ```bash
   git clone <repo-url> && cd workout-tracker
   cp .env.example .env
   # Edit .env — set DATABASE_URL and JWT_SECRET
   npm install
   ```

2. Run migrations and start:
   ```bash
   npm run prisma:migrate
   npm run dev
   ```
   Opens the Vite dev server at `http://localhost:5173` (proxies `/api` to Express on port 4000).

3. (Optional) Seed the exercise library:
   ```bash
   npm run seed
   ```

## Test

```bash
npm test
```

Runs Vitest in both workspaces (server + client).

## Build & Run (Production)

```bash
npm run build
npm start
# curl http://localhost:4000/api/health → { ok: true, db: 'up', version: '...' }
```

## Deploy to Railway

1. Create a new Railway project — **New Project** → **Empty Project**.
2. Add the **PostgreSQL** plugin (Railway auto-sets `DATABASE_URL`).
3. **Connect this repo** to the project (Deploy from GitHub).
4. In **Variables**, add `JWT_SECRET` (required) and optionally `OPENROUTER_API_KEY`.
5. Push to main. Railway runs:
   - **Build:** `npm install && npm run build`
   - **Start:** `npx --workspace server prisma migrate deploy && npm start`
   - **Healthcheck:** `/api/health` — Railway waits for a 200 with `db: 'up'` before swapping traffic.

## AI Recommender

The `/coach` page uses a two-tier strategy:

- **Primary:** OpenRouter call (when `OPENROUTER_API_KEY` is set), validated against a strict Zod schema with cross-checked exercise slugs and a 25-second hard cap.
- **Fallback:** Deterministic rules engine — same input always produces the same output. Activates when the key is unset, the call times out, or the response is invalid.

No PII is sent to OpenRouter (only goal, equipment, focus muscles, duration, and a compact summary of the last 5 workouts).

## Scripts

| Command                  | Description                                          |
|--------------------------|------------------------------------------------------|
| `npm run dev`            | Run server (4000) + client (5173) concurrently       |
| `npm run build`          | Build client (Vite) + server (tsc)                   |
| `npm start`              | Run compiled production server                       |
| `npm test`               | Run Vitest in both workspaces                        |
| `npm run typecheck`      | tsc --noEmit (both workspaces)                       |
| `npm run seed`           | Seed exercise library                                |
| `npm run prisma:migrate` | `prisma migrate dev` (server workspace)              |

## Project Structure

```
workout-tracker/
├── client/              # React + Vite + Tailwind frontend
│   ├── src/
│   │   ├── App.tsx
│   │   ├── main.tsx
│   │   ├── components/
│   │   │   ├── AppShell.tsx     # Mobile bottom-nav + desktop topbar
│   │   │   ├── Toaster.tsx      # Toast notification system
│   │   │   └── ...
│   │   └── pages/
│   ├── index.html
│   └── package.json
├── server/              # Express + Prisma backend
│   ├── src/
│   │   ├── app.ts       # Express app (middleware, routes)
│   │   ├── index.ts     # Entry point (listen)
│   │   └── routes/
│   │       └── health.ts  # DB-aware health check
│   ├── prisma/
│   │   ├── schema.prisma
│   │   └── seed.ts
│   └── package.json
├── .env.example
├── railway.json
└── package.json         # Root workspace orchestrator
```

## Credits

- Exercise dataset: [yuhonas/free-exercise-db](https://github.com/yuhonas/free-exercise-db) (Unlicense / public domain).
- Built with React, Express, Prisma, Tailwind CSS, Recharts.

## License

MIT
