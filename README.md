# Workout Tracker

A mobile-first full-stack web application for logging workouts, browsing exercises, and tracking progress.

**Stack:** React 18 + Vite + Tailwind CSS (client) | Node 20 + Express + Prisma + PostgreSQL (server)

---

## Prerequisites

- **Node.js** >= 20.0.0
- **npm** >= 10.0.0 (ships with Node 20)
- **PostgreSQL** >= 14

---

## Local Development

1. Clone the repo and install dependencies:
   ```bash
   git clone <repo-url>
   cd workout-tracker
   cp .env.example .env
   # Edit .env — set DATABASE_URL, JWT_SECRET, etc.
   npm install
   ```

2. Run database migrations:
   ```bash
   npx prisma migrate dev --prefix server
   # Or: npm run prisma:migrate
   ```

3. (Optional) Seed the database:
   ```bash
   npm run seed
   ```

4. Start the development servers:
   ```bash
   npm run dev
   ```
   This starts:
   - Express server on `http://localhost:4000`
   - Vite dev server on `http://localhost:5173` (proxies `/api` to Express)

   Open `http://localhost:5173` in your browser.

---

## Build & Run (Production)

```bash
npm run build
npm start
```

The server listens on `PORT` (default: `4000`) and serves both the API and the built React app.

Verify:
```bash
curl http://localhost:4000/api/health   # → {"ok":true,"version":"0.1.0"}
curl http://localhost:4000/             # → HTML (React app)
```

---

## Deploy to Railway

1. Create a new Railway project and provision a **PostgreSQL** plugin.
2. Set the following environment variables in the Railway dashboard:

| Variable | Description |
|---|---|
| `DATABASE_URL` | Automatically set by Railway Postgres plugin |
| `JWT_SECRET` | Generate with: `openssl rand -base64 32` |
| `PORT` | Set by Railway automatically |
| `NODE_ENV` | Set to `production` |
| `OPENROUTER_API_KEY` | Optional — for AI recommendations (Sprint 8+) |

3. Push to your Railway-connected branch (e.g., `main`). Railway nixpacks will:
   - **Build:** `npm install && npm run build`
   - **Start:** `npx --workspace server prisma migrate deploy && npm start`

The app runs as a single service on a single port.

---

## Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start both Express (port 4000) and Vite (port 5173) concurrently |
| `npm run build` | Build client (Vite) and server (tsc) |
| `npm start` | Start compiled production server |
| `npm test` | Run all tests (Vitest) |
| `npm run typecheck` | TypeScript check (no emit) for both workspaces |
| `npm run seed` | Run database seed script |
| `npm run prisma:migrate` | Run `prisma migrate dev` on the server workspace |
| `npm run prisma:generate` | Run `prisma generate` on the server workspace |

---

## Project Structure

```
workout-tracker/
├── client/              # React + Vite + Tailwind frontend
│   ├── src/
│   │   ├── App.tsx
│   │   ├── main.tsx
│   │   └── index.css
│   ├── index.html
│   ├── vite.config.ts
│   └── package.json
├── server/              # Express + Prisma backend
│   ├── src/
│   │   ├── index.ts     # Entry point (listen)
│   │   ├── app.ts       # Express app (routes, middleware)
│   │   ├── version.ts   # App version constant
│   │   └── routes/
│   │       └── health.ts
│   ├── prisma/
│   │   ├── schema.prisma
│   │   └── seed.ts
│   └── package.json
├── .env.example
├── railway.json
└── package.json         # Root workspace orchestrator
```
