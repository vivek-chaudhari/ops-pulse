# OpsPulse — Service Operations Dashboard

OpsPulse is an operational health, cost, and reliability dashboard designed to help an operations lead assess 30 days of telemetry across eight services within a ten-minute morning review.

## Objective

Surface actionable operational decisions rather than raw telemetry:

- Highlight overall traffic volume, weighted error rate, and operational cost with prior-period comparisons.
- Automatically detect services deteriorating against their own historical 7-day baseline.
- Provide transparent data quality reporting while preserving the source dataset untouched.

## Technology Stack

- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, Recharts, Lucide React
- **Backend:** Node.js, Express.js, TypeScript, `tsx` (dev), Jest + `ts-jest` (unit tests)
- **Monorepo:** npm workspaces (`api`, `ui`), `concurrently`, Vite `/api` proxy, single root `package-lock.json`

## Installation & Running

Install all workspace dependencies from the repository root:

```bash
npm install
```

Start both the Express API (`http://localhost:3000`) and Vite UI (`http://localhost:5173`) concurrently:

```bash
npm start
```

Open `http://localhost:5173` in your browser. Vite proxies all `/api/*` requests to `http://localhost:3000`.

### Other Root Commands

```bash
npm test             # Run Jest unit tests for backend data handling and analytics
npm run lint         # Run ESLint rules and kebab-case filename checks
npm run typecheck    # Run strict TypeScript checks across api and ui
npm run format:check # Verify Prettier formatting
npm run build        # Type-check and build both api and ui workspaces
npm run start:prod   # Start the compiled Express server (serves API + ui/dist)
```

## Deploying to Render (Single Free Web Service)

1. Push this repository to GitHub and create a **New Web Service** on Render connected to the repository.
2. Configure the service settings:
   - **Environment:** `Node`
   - **Root Directory:** _(leave blank / repository root)_
   - **Build Command:** `npm install && npm run build`
   - **Start Command:** `npm run start:prod`
   - **Health Check Path:** `/api/health`
   - **Instance Type:** `Free`
3. Optional environment variables:
   - `NODE_ENV=production` (automatically set by Render; causes Express to serve compiled static assets from `ui/dist` with SPA fallback excluding `/api/*`).
   - `PORT` is automatically injected by Render (falls back to `3000` locally); the Express server binds to `0.0.0.0`.

In production, Express serves both `/api/*` endpoints and the compiled React bundle from `ui/dist` on a single port, while `api/data/service-usage.json` is loaded relative to the compiled `api/dist` directory. Local development (`npm start`) continues to run `tsx watch` on port `3000` and Vite on port `5173` with `/api` proxying.

## API Endpoints

- `GET /api/health` — Service liveness check (`{ "status": "ok" }`)
- `GET /api/services` — Canonical service list and dataset date bounds (`minDate`, `maxDate`, `totalDays`)
- `GET /api/dashboard?service=&from=&to=` — Aggregated summary KPIs, service-level metrics, daily trends, automated insights, and data quality report. Defaults to the latest 7 calendar days anchored to `maxDate` across all services. Returns `400` on invalid dates, `from > to`, or unknown service names.

## Data Quality & Handling Assumptions

The source file `api/data/service-usage.json` is preserved unmodified. During ingestion, the backend inspects and resolves the following anomalies:

1. **Exact duplicate records:** `2026-10-12` `payments-api` appears twice identically; the duplicate is removed before aggregation.
2. **Missing latency measurements:** `2026-10-05` `media-resize` and `2026-10-15` `auth-api` have `p95_ms: null`. Valid `requests`, `errors`, and `cost_usd` are retained; `null` latency is excluded from the average daily P95 denominator rather than zero-filled.
3. **Negative cost values:** `2026-10-09` `search` has `cost_usd: -130.28`. Valid `requests`, `errors`, and `p95_ms` are retained; the negative cost is excluded from cost totals and flagged.
4. **Inconsistent service names & conflicting records:** `2026-10-19` includes `"Payments-API"` (`588,035` requests, `p95_ms: 46`) alongside a canonical `"payments-api"` entry (`95,398` requests), while `web-gateway` is missing on that date. Because identity is ambiguous, `"Payments-API"` is excluded rather than merged or reassigned.
5. **Missing service-day records:** `web-gateway` has no authoritative record on `2026-10-19` (`239 / 240` expected service-days present).
6. **Chronologically unordered records:** `2026-10-25` `ledger` appears after `2026-10-26` entries; all records are sorted chronologically by date.

## Analytics & Automated Degradation Thresholds

- **Weighted Error Rate:** Computed strictly as `totalErrors / totalRequests × 100`.
- **Average Daily P95 Latency:** Computed as the mean of non-null daily P95 measurements and labeled explicitly as Average Daily P95.
- **Automated Insights:** Compares each service's latest 7 calendar days against its preceding 7 calendar days using its own historical baseline:
  - **Coverage guardrail:** Requires at least `5` valid days in both windows (and `≥ 1,000` requests for error-rate checks); insufficient coverage suppresses comparison.
  - **Error Rate:** Warning at `≥ 25%` relative and `≥ 0.25 pp` absolute increase; Critical at `≥ 100%` relative or `≥ 1.0 pp`.
  - **Average Daily P95 Latency:** Warning at `≥ 25%` relative and `≥ 25 ms` absolute increase; Critical at `≥ 100%` relative or `≥ 200 ms`.
  - **Operational Cost (daily average):** Warning at `≥ 20%` relative and `≥ $10/day` increase; Critical at `≥ 50%` relative or `≥ $50/day`. Normalizing by valid cost days prevents missing-day gaps from causing false cost alerts.
