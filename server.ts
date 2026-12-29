import express from 'express';
import http from 'http';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { createExpressApp } from './backend/app';
import { connectDatabase } from './backend/config/db';
import { env } from './backend/config/env';
import { attachSocketServer } from './backend/socket/index';

async function bootstrap() {
  const storageMode = await connectDatabase();

  const app = createExpressApp();
  const httpServer = http.createServer(app);
  attachSocketServer(httpServer);

  if (env.IS_PROD) {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  httpServer.listen(env.PORT, '0.0.0.0', () => {
    console.info(
      `[SYNCSPACE] Server listening on port ${env.PORT} (${env.NODE_ENV}) | storage=${storageMode} | maxUpload=${env.MAX_UPLOAD_MB}MB | jwtCustom=${env.USES_CUSTOM_JWT_SECRET} | stun=${env.STUN_SERVER_URLS.length} | turn=${Boolean(env.TURN_SERVER_URL)}`
    );
  });
}

bootstrap().catch((err) => {
  console.error('[SYNCSPACE] Fatal startup error:', err instanceof Error ? err.message : 'Unknown error');
  process.exit(1);
});
