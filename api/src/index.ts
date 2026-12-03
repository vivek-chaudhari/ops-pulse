import fs from 'fs';
import path from 'path';
import express, { Express, NextFunction, Request, Response } from 'express';
import helmet from 'helmet';
import { getAppConfig } from './config/env';
import { dashboardRouter } from './routes/dashboard.route';

export interface CreateAppOptions {
  staticDir?: string;
}

function resolveStaticDir(explicitDir?: string): string | null {
  if (explicitDir) {
    return fs.existsSync(path.join(explicitDir, 'index.html')) ? explicitDir : null;
  }

  const isProdOrCompiled =
    process.env.NODE_ENV === 'production' ||
    (process.env.NODE_ENV !== 'test' && path.basename(__dirname) === 'dist');
  if (!isProdOrCompiled) {
    return null;
  }

  const uiDistDir = path.resolve(__dirname, '..', '..', 'ui', 'dist');
  return fs.existsSync(path.join(uiDistDir, 'index.html')) ? uiDistDir : null;
}

export function createApp(options: CreateAppOptions = {}): Express {
  const app = express();
  app.use(helmet());
  app.use(express.json());

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok' });
  });

  app.use('/api', dashboardRouter);

  app.use('/api', (req: Request, res: Response) => {
    res.status(404).json({
      statusCode: 404,
      timestamp: new Date().toISOString(),
      path: req.originalUrl,
      error: 'API route not found',
    });
  });

  const staticDir = resolveStaticDir(options.staticDir);
  if (staticDir) {
    app.use(express.static(staticDir));
    app.get('*', (req: Request, res: Response, next: NextFunction) => {
      if (req.path.startsWith('/api')) {
        next();
        return;
      }
      res.sendFile(path.join(staticDir, 'index.html'));
    });
  }

  app.use((err: Error, req: Request, res: Response, _next: NextFunction) => {
    console.error(`[${req.method} ${req.originalUrl}] Unhandled API error:`, err.message);
    res.status(500).json({
      statusCode: 500,
      timestamp: new Date().toISOString(),
      path: req.originalUrl,
      error: 'Internal server error',
    });
  });

  return app;
}

if (require.main === module) {
  const config = getAppConfig();
  const app = createApp();
  app.listen(config.port, '0.0.0.0', () => {
    console.info(`OpsPulse server (${config.nodeEnv}) listening on http://0.0.0.0:${config.port}`);
  });
}
