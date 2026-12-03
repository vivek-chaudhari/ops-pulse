import { EventEmitter } from 'events';
import path from 'path';
import { Request, Response } from 'express';
import { createApp, CreateAppOptions } from '../src/index';

interface MockResponse {
  statusCode: number;
  headers: Record<string, string>;
  body: Record<string, unknown> | string;
  sentFile?: string;
}

function invokeApp(method: string, url: string, options?: CreateAppOptions): Promise<MockResponse> {
  const app = createApp(options);

  return new Promise((resolve, reject) => {
    const req = new EventEmitter() as unknown as Request;
    Object.assign(req, {
      method,
      url,
      originalUrl: url,
      headers: {},
      connection: {},
      socket: {},
    });

    const resState: MockResponse = {
      statusCode: 200,
      headers: {},
      body: {},
    };

    const res = new EventEmitter() as unknown as Response;
    Object.assign(res, {
      statusCode: 200,
      locals: {},
      setHeader(name: string, value: string) {
        resState.headers[name.toLowerCase()] = String(value);
        return this;
      },
      getHeader(name: string) {
        return resState.headers[name.toLowerCase()];
      },
      removeHeader(name: string) {
        delete resState.headers[name.toLowerCase()];
      },
      status(code: number) {
        resState.statusCode = code;
        return this;
      },
      json(payload: Record<string, unknown>) {
        resState.body = payload;
        resolve(resState);
        return this;
      },
      sendFile(filePath: string) {
        resState.sentFile = filePath;
        resolve(resState);
        return this;
      },
      send(payload: unknown) {
        resState.body =
          typeof payload === 'string' ? JSON.parse(payload) : (payload as Record<string, unknown>);
        resolve(resState);
        return this;
      },
      end() {
        resolve(resState);
        return this;
      },
    });

    (app as unknown as (req: Request, res: Response, next: (err?: unknown) => void) => void)(
      req,
      res,
      (err?: unknown) => {
        if (err) reject(err);
      }
    );
  });
}

describe('OpsPulse API routes', () => {
  it('serves /api/health and /api/services', async () => {
    const health = await invokeApp('GET', '/api/health');
    expect(health.statusCode).toBe(200);
    expect((health.body as Record<string, unknown>).status).toBe('ok');

    const services = await invokeApp('GET', '/api/services');
    expect(services.statusCode).toBe(200);
    const servicesBody = services.body as Record<string, unknown>;
    expect(Array.isArray(servicesBody.services)).toBe(true);
    expect((servicesBody.services as unknown[]).length).toBe(8);
  });

  it('returns default 7-day dashboard payload and validates bad parameters with 400', async () => {
    const ok = await invokeApp('GET', '/api/dashboard');
    expect(ok.statusCode).toBe(200);
    const okBody = ok.body as { filters: { from: string; to: string } };
    expect(okBody.filters.from).toBe('2026-10-24');
    expect(okBody.filters.to).toBe('2026-10-30');

    const badService = await invokeApp('GET', '/api/dashboard?service=unknown-svc');
    expect(badService.statusCode).toBe(400);

    const badRange = await invokeApp('GET', '/api/dashboard?from=2026-10-20&to=2026-10-10');
    expect(badRange.statusCode).toBe(400);

    const badDate = await invokeApp('GET', '/api/dashboard?from=not-a-date');
    expect(badDate.statusCode).toBe(400);
  });

  it('returns 404 JSON for unknown /api routes and serves SPA index.html for client routes in production', async () => {
    const uiDistDir = path.resolve(__dirname, '..', '..', 'ui', 'dist');

    const apiNotFound = await invokeApp('GET', '/api/nonexistent', { staticDir: uiDistDir });
    expect(apiNotFound.statusCode).toBe(404);
    expect(apiNotFound.sentFile).toBeUndefined();
    expect((apiNotFound.body as Record<string, unknown>).error).toBe('API route not found');

    const spaFallback = await invokeApp('GET', '/services/search', { staticDir: uiDistDir });
    expect(spaFallback.statusCode).toBe(200);
    expect(spaFallback.sentFile).toBe(path.join(uiDistDir, 'index.html'));
  });
});
