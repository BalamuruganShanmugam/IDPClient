# S-011 Home, Monitor and Analytics

Spec format: leaf-v3
Specification ID: S-011
Domain: operate
Repository: client

Work item: IDP-0010 (task FEAT-0001)
Server counterpart: `bold-idp-server` `openspec/specs/monitoring-analytics/spec.md` (ST-011)
Depends on: S-010 (role-based access), S-004R (review), S-009 (upload and intake sources)

## 1. Scope
- Home (`/dashboard`): KPI cards, upload drop zone, pipeline right now, needs your attention, documents per day.
- Monitor (`/monitor`): Overview (per-schema health, 3 charts, 30 s refresh), Transactions (filters in the URL, event log, open for review), Errors (search, filters, CSV export).
- Analytics (`/analytics`): 7 / 30 day range, 4 KPI cards, STP over time, most corrected fields, documents by source.
- Every number comes from the server (`/api/v1/analytics/*`, `/api/v1/monitor/*`, `/api/v1/documents`); nothing is mocked.

Out of scope: AI insights and recommendations, Cancel/Restart of transactions, executive and SLA metrics, push updates (pages poll).

## 2. Behaviour
### Home
- KPI cards: Documents today (vs yesterday), Straight-through rate (last 7 days, points this week), Waiting for review ("About N min of work"), Average time to complete (seconds faster or slower). Improvement in the success colour, decline in the error colour. Skeletons while loading; each card has its own error with Retry.
- Drop zone: same validation and upload service as the Upload page; lists only the formats the Upload page accepts; Enter or Space opens the picker; refused files are named with the reason; success refreshes the page data.
- Pipeline: counts for Ingest, Classify, Extract, Validate, Review, Export. Review opens the Review queue; other stages open Monitor > Transactions filtered by stage when the role can open Monitor; otherwise the stages are not interactive.
- Needs your attention: up to 10 review items (file name, type, source, received, confidence, Review button) and up to 10 failed items (file name, reason, View). "All clear." when empty. No Review buttons without review access.
- Documents per day: last 7 days by weekday, 0 for empty days. Roles with Analytics read use the server series; other roles count the same 7 days from the document list Home already loads.

### Monitor
- Overview by default: Schema, Type, Queue / throughput per hour, STP rate, Accuracy, Health ("Stuck, investigate" or "Healthy"). Row click opens Transactions for that schema. Throughput, Queue and Average duration (s) charts for the last 6 hours. Refreshes every 30 s and shows the last update time.
- Transactions: Transaction, ID, Schema, Stage, Status, Received, newest first, paged. Schema, Stage, Status and Period filters live in the URL. Name opens the event log; "Open for review" when the item needs review and the role allows it. Empty: "No transactions match. Try a different filter."
- Errors: Date, Transaction ID, Event, Schema, Step, Description, newest first; search by ID or description; Event, Schema and Period filters; ID opens the event log; Export to CSV downloads the filtered list (server-side escaping, 10,000 rows, notice when truncated).

### Analytics
- Range chips Last 7 days (default) and Last 30 days; changing the range reloads every card and chart.
- KPI cards: STP rate, Classifier accuracy, Field extraction accuracy, Documents without corrections. No data shows "—" with "No data in this period".
- STP is the same definition on every page, with the tooltip "Completed with no corrections".
- Charts: STP rate over time (%), Most corrected fields (top 5; error colour from 25%, warning 10-25%, accent below 10%), Documents by source (donut with legend). Empty data shows an empty state.

### Access
- Home for every role. Each Home card is enabled or greyed out ("Not available for your role") from the user's roles; cards are never removed. Monitor for Tenant Administrator, Schema Designer, Document Processor and Processing Supervisor; Analytics for Tenant Administrator, Schema Designer and Processing Supervisor (`canAccess` in `src/app/access/roleAccess.ts`). Sections a role cannot open stay in the menu, greyed out; a direct address shows the access-denied page. (Product decision 2026-11-30: Monitor stays open for Document Processor; enable/disable instead of hide.)

## 3. Contract
`GET /api/v1/analytics/summary|timeseries|corrections|sources`, `GET /api/v1/monitor/pipeline|overview|errors` (and `format=csv`), `GET /api/v1/documents?stage&schema&status&from&to`, `GET /api/v1/documents/{id}/history`, `POST /api/v1/documents/upload`. `analytics/summary` and `monitor/pipeline` need sign-in only (Home shows them to every role, decision with the user); the other endpoints need `Analytics.Read` (403). Tenant isolation is enforced on the server. Failed list items carry an optional `failureReason`.

## 4. Implementation
- Services: `src/services/analytics.service.ts`, `src/services/monitor.service.ts` (CSV download keeps `X-Truncated`); hooks in `src/modules/monitoring/useMonitoringQueries.ts` (Monitor overview and 6-hour charts refetch every 30 s); shared display rules in `src/modules/monitoring/format.ts` and cards in `src/modules/monitoring/components/MetricCards.tsx`.
- Home: `src/modules/dashboard/pages/DashboardPage.tsx` with `HomeKpis`, `UploadDropZone`, `PipelineTracker`, `AttentionList`, `DocumentsPerDayChart`.
- Monitor: `src/modules/monitor/pages/MonitorPage.tsx` (tab and Transactions filters in the URL) with `OverviewTab`, `TransactionsTab`, `ErrorsTab`, `EventLogDialog` (React portal `ModalShell`, not Syncfusion Dialog).
- Analytics: `src/modules/analytics/pages/AnalyticsPage.tsx`.
- Charts use the existing `src/shared/reference/ReferenceVisuals.tsx` SVG charts (the reference design's own charts; Syncfusion Charts is not a dependency of this client). `LineChart` now handles flat series.
- `roleAccess.ts`: Monitor includes Document Processor again (product decision 2026-11-30).
- Removed: `MonitorPreview.tsx`, `AnalyticsPreview.tsx` (mock layouts) and the under-development test for these two pages.

# Implementation Log
| Task | Scope | Notes |
|---|---|---|
| FEAT-0001 (IDP-0010) | Home, Monitor and Analytics from real server data; Monitor access without Document Processor | Tests: services, format rules, Home (KPIs, deltas, "—", per-card retry, drop zone, stage links by role, attention list), Monitor (tabs, URL filters, 30 s refresh, event log, Open for review, CSV and truncation), Analytics (range switch, colours, empty states), role access. `harness.py gate run --lane inner` PASS (tests 1036). `tsc -b` and `npm run build` pass. ESLint NOT RUN (no eslint binary in node_modules). End-to-end: server on PostgreSQL with two tenants and two roles (Tenant Administrator, Document Processor); values, 403s, 422 and tenant isolation checked over HTTP; no browser available in the sandbox for a visual check. |
| T-273473 | 2026-11-30 | Merged with the role-based enable/disable model: Home cards greyed out by role, Monitor open for Document Processor. |
| BUG-0002 | UploadPage (`src/modules/upload/pages/UploadPage.tsx`, `src/styles/global.css`) | Removed unused Document Information section (Document Type and Notes fields) from Upload Documents page; added regression test in `src/modules/upload/pages/UploadPage.test.tsx`. `npm run test:run -- src/modules/upload/pages/UploadPage.test.tsx` (6 passed), `npm run type-check`, and `npm run lint` (0 errors) passed. |
