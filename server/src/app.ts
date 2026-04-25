import path from 'node:path';
import fs from 'node:fs';
import express, { type Express, type Request, type Response } from 'express';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import { healthRouter } from './routes/health';
import { authRouter } from './routes/auth';
import { exercisesRouter } from './routes/exercises';
import { workoutsRouter } from './routes/workouts';
import { statsRouter } from './routes/stats';
import { aiRouter } from './routes/ai';
import { plansRouter } from './routes/plans';
import { authRateLimiter } from './middleware/rateLimit';

export const app: Express = express();

// 0. Security + compression — MUST come before everything else
app.use(compression());
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        // Recharts injects inline style attributes on SVG elements at runtime,
        // so 'unsafe-inline' is required to keep charts working.
        styleSrc: ["'self'", "'unsafe-inline'"],
        scriptSrc: ["'self'"],
        // Exercise images are served from raw.githubusercontent.com (free-exercise-db).
        imgSrc: ["'self'", 'data:', 'https://raw.githubusercontent.com'],
        connectSrc: ["'self'"],
        fontSrc: ["'self'", 'data:'],
        objectSrc: ["'none'"],
        frameAncestors: ["'none'"],
      },
    },
    crossOriginResourcePolicy: { policy: 'same-origin' },
  }),
);

// 1. Core middleware
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());

// 2. CORS — only needed in dev (Vite proxy still benefits when client hits server directly)
if (process.env.NODE_ENV !== 'production') {
  app.use(
    cors({
      origin: ['http://localhost:5173', 'http://127.0.0.1:5173'],
      credentials: true,
    }),
  );
}

// 3. API routes — MOUNT BEFORE STATIC + SPA FALLBACK
app.use('/api/health', healthRouter);
app.use('/api/auth', authRateLimiter, authRouter);
app.use('/api/exercises', exercisesRouter);
app.use('/api/workouts', workoutsRouter);
app.use('/api/stats', statsRouter);  // requireAuth is already applied inside the router
app.use('/api/ai', aiRouter);        // requireAuth is already applied inside the router
app.use('/api/plans', plansRouter);  // requireAuth is already applied inside the router

// 4. JSON 404 for unknown /api/* — prevents SPA fallback from swallowing them
app.use('/api', (_req: Request, res: Response) => {
  res.status(404).json({ error: 'Not found' });
});

// 5. Production-only static asset serving
if (process.env.NODE_ENV === 'production') {
  const clientDist = path.resolve(__dirname, '../../client/dist');
  if (fs.existsSync(clientDist)) {
    app.use(express.static(clientDist));
    // SPA fallback — explicit non-/api regex; do NOT use app.get('*', ...) which matches /api too
    app.get(/^\/(?!api).*/, (_req: Request, res: Response) => {
      res.sendFile(path.join(clientDist, 'index.html'));
    });
  }
}
