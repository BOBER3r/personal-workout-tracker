import 'dotenv/config';
import { app } from './app';

const PORT = Number(process.env.PORT ?? 4000);

const server = app.listen(PORT, () => {
  // eslint-disable-next-line no-console
  console.log(`[server] listening on http://localhost:${PORT} (NODE_ENV=${process.env.NODE_ENV ?? 'development'})`);
});

process.on('SIGTERM', () => {
  server.close(() => process.exit(0));
});
