import { EventEmitter } from 'events';
import { Request, Response } from 'express';
import { createApp } from '../src/index';

interface MockResponse {
  statusCode: number;
  headers: Record<string, string>;
  body: Record<string, unknown>;
}

function invokeApp(method: string, url: string): Promise<MockResponse> {
  const app = createApp();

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
    expect(health.body.status).toBe('ok');

    const services = await invokeApp('GET', '/api/services');
    expect(services.statusCode).toBe(200);
    expect(Array.isArray(services.body.services)).toBe(true);
    expect((services.body.services as unknown[]).length).toBe(8);
  });

  it('returns default 7-day dashboard payload and validates bad parameters with 400', async () => {
    const ok = await invokeApp('GET', '/api/dashboard');
    expect(ok.statusCode).toBe(200);
    expect((ok.body.filters as { from: string; to: string }).from).toBe('2026-10-24');
    expect((ok.body.filters as { from: string; to: string }).to).toBe('2026-10-30');

    const badService = await invokeApp('GET', '/api/dashboard?service=unknown-svc');
    expect(badService.statusCode).toBe(400);

    const badRange = await invokeApp('GET', '/api/dashboard?from=2026-10-20&to=2026-10-10');
    expect(badRange.statusCode).toBe(400);

    const badDate = await invokeApp('GET', '/api/dashboard?from=not-a-date');
    expect(badDate.statusCode).toBe(400);
  });
});
