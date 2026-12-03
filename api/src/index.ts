import express, { Express, NextFunction, Request, Response } from 'express';
import helmet from 'helmet';
import { getAppConfig } from './config/env';
import { dashboardRouter } from './routes/dashboard.route';

export function createApp(): Express {
  const app = express();
  app.use(helmet());
  app.use(express.json());

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok' });
  });

  app.use('/api', dashboardRouter);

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
  app.listen(config.port, () => {
    console.info(`OpsPulse API (${config.nodeEnv}) listening on http://localhost:${config.port}`);
  });
}
