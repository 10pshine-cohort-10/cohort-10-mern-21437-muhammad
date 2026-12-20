import { randomUUID } from 'node:crypto';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import pinoHttp from 'pino-http';

import env from './config/env';
import logger from './config/logger';
import { createDefaultDeps } from './container';
import { createApiRouter } from './routes';
import type { ApiDeps } from './routes';
import { notFoundHandler, errorHandler } from './middleware/errorHandler';

export function createApp(deps: ApiDeps): express.Express {
  const app = express();

  app.use(helmet());
  app.use(cors({ origin: env.corsOrigin, exposedHeaders: ['Content-Disposition'] }));

  // log first so even requests rejected by the body parser leave a trace
  app.use(
    pinoHttp({
      logger,
      // never trust a client supplied id, it ends up in the logs
      genReqId: (_req, res) => {
        const id = randomUUID();
        res.setHeader('X-Request-Id', id);
        return id;
      },
      customLogLevel: (_req, res, err) => {
        if (err || res.statusCode >= 500) return 'error';
        if (res.statusCode >= 400) return 'warn';
        return 'info';
      },
      customProps: (req) => ({ userId: (req as express.Request).user?.id }),
    }),
  );
  // notes carry rich text and imports carry many notes, but nothing needs more than this
  app.use(express.json({ limit: '2mb' }));

  app.use('/api', createApiRouter(deps));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

export default createApp(createDefaultDeps());
