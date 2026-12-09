import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { getServerConfig } from './src/server/config/env.js';
import { publicRouter } from './src/server/routes/public.js';
import { profileRouter } from './src/server/routes/profile.js';
import { stagePlaceholdersRouter } from './src/server/routes/stagePlaceholders.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const config = getServerConfig();
  const app = express();

  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  // API Routes
  app.use('/api', publicRouter);
  app.use('/api', profileRouter);
  app.use('/api', stagePlaceholdersRouter);

  // Return structured 404 for unknown /api/* routes
  app.use('/api', (_req, res) => {
    res.status(404).json({
      error: 'API route not found',
      code: 'NOT_FOUND',
    });
  });

  if (!config.isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(config.port, config.host, () => {
    console.log(`Browsr server listening on http://${config.host}:${config.port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Browsr server:', err);
  process.exit(1);
});
