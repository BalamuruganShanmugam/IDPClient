# Bold IDP — Integrations API Contract (Normative Addendum)

- **Document ID:** REQ-INTEGRATIONS-001-API
- **Version:** 1.0
- **Status:** Draft Baseline
- **Parent:** [REQ-INTEGRATIONS-001-Requirements.md](REQ-INTEGRATIONS-001-Requirements.md) (requirement IDs `SRC-*`, `DST-*`, `CFG-*`, `TEN-*`, `REL-*`, `PIPE-*`, `NFR-*`, `UI-*`)
- **Audience:** the coding assistant or engineer implementing the server (`bold-idp-server`, ASP.NET Core / .NET 10) **and** the client (`bold-idp`, React / TypeScript)
- **Precedence:** where this addendum and the parent requirement differ, this addendum wins, and the difference is recorded in [Integrations-Reconciliation-Register.md](Integrations-Reconciliation-Register.md). Where this addendum is silent, the parent requirement applies.

## 0. Why this document exists

REQ-INTEGRATIONS-001 fixes the capability, the route list and four request examples. It does not define most request and response bodies, the status vocabularies, the error codes, the connector configuration fields, the mapping language, the event payloads or several security controls. An implementer who has to invent those will make different choices on the server and the client. This document fixes them once, so both sides can be built and tested against the same contract.

Every section below is normative unless it is marked *Informative*. Words **MUST**, **MUST NOT**, **SHOULD** and **MAY** carry their RFC 2119 meaning.

---

## 1. Conventions

### 1.1 Transport and envelope

| # | Rule |
|---|---|
| C-01 | Base path `/api/v1/integrations`. Controllers carry `[ApiVersion("1.0")]`. |
| C-02 | JSON is `camelCase`. Enum values are `PascalCase` strings except connector IDs, which are `kebab-case`. |
| C-03 | Every route except the upload-link public routes (§8.7), the OAuth routes (§8.8), the inbound notification route (§8.9) and the CSV downloads (`GET /integrations/audit/export`, `GET /integrations/batch-uploads/{id}/report`, which return `text/csv` on success and the envelope on error) returns the `ApiResponse<T>` envelope: `{ "succeeded": bool, "message": string, "correlationId": string, "data": T \| null, "errors": ApiError[] }`. |
| C-04 | `ApiError` is `{ "code": string, "message": string, "field": string \| null, "details": object \| null }`. `details` carries machine-readable context where stated (for example `{ "syncRunId": "…" }` on `INT-SYNC-IN-PROGRESS`, `{ "kind": "destination", "id": "…", "name": "…" }` on `INT-SECRET-REFERENCED`); the client never parses `message`. `code` is from the catalogue in §10. `field` is the JSON path of the offending request member, for example `configuration.siteId`. |
| C-05 | Timestamps are ISO-8601 UTC with a `Z` suffix and a field name ending `Utc` or `At`. The client converts to the user's locale for display only. |
| C-06 | Identifiers are GUIDs except `clientId` (opaque string), environment-variable `name` (see §8.5) and `connectorId` (kebab-case string). |
| C-07 | Status codes: `200` read/update/action, `201` create (with `Location`), `202` queued work, `204` delete, `400` validation, `401` unauthenticated, `403` forbidden, `404` not found (also returned for another tenant's resource), `409` state conflict, `429` rate limited. A route never returns `500` for an expected condition. |
| C-08 | `404` is returned instead of `403` when the caller's tenant does not own the resource, so existence is not disclosed. |
| C-09 | Request bodies reject unknown members with `400 INT-VALIDATION` (`CFG-01`). |
| C-10 | `correlationId` equals the `X-Correlation-Id` request header when supplied and well-formed (`^[A-Za-z0-9_.-]{1,64}$`), otherwise the server generates one. It is echoed in the response header and propagated to jobs, deliveries, outbound HTTP calls (`X-Correlation-Id`) and audit records (`NFR-10`). |
| C-11 | "MB" means 1 048 576 bytes. CORS for the application origin exposes `Retry-After` and `X-Correlation-Id`. |

### 1.2 Paging, sorting, filtering

List routes accept `page` (1-based, default 1), `pageSize` (default 25, maximum 100), `sort` (`field:asc` or `field:desc`, default stated per route) and the filters stated per route. They return:

```json
{ "items": [ ], "page": 1, "pageSize": 25, "totalCount": 0 }
```

Sortable fields: sources `name`, `createdAtUtc`, `lastSyncAtUtc`; destinations `name`, `createdAtUtc`, `lastDeliveryAtUtc`; deliveries `createdAtUtc`; sync runs `startedAtUtc`; API clients, environment variables, upload links `name`, `createdAtUtc`. `fromUtc` / `toUtc` filter `createdAtUtc` (sync runs: `startedAtUtc`), both inclusive. Members shown as `null` in examples are nullable; every other member is non-null. An unknown `sort` field or a `pageSize` above 100 is `400 INT-VALIDATION`. Default sort is `createdAtUtc:desc` unless stated.

### 1.3 Optimistic concurrency

Every connection (`source`, `destination`) and `api client` carries an integer `version`, starting at `1` and incremented by every mutation. `PUT` bodies MUST include the `version` the caller last read. A mismatch is `409 INT-VERSION-CONFLICT`. The client handles it by reloading the record and showing a non-destructive message (see CLIENTPKG-012 §11.9).

### 1.4 Authorization map

| Permission claim | Grants |
|---|---|
| `Integration.Read` | All `GET` routes under `/integrations` (including `GET /integrations/settings`, so read-only users see the outbound kill-switch state) except upload-link usage by the public token |
| `Integration.Manage` | Create, update, delete, enable, disable, sync, deliver, retry, upload-link issue/revoke, API-client mutations |
| `Integration.Test` | `…/test` routes |
| `Integration.Secret` | Environment-variable create, rotate, delete. Also requires the tenant-administrator role (`TEN-05`). |
| Existing upload permission (the one guarding `POST /api/v1/documents/upload`) | `POST /integrations/batch-uploads`, `GET /integrations/batch-uploads/**` and `GET /integrations/upload-policy` |

A route listed with no permission is a defect. Missing permission is `403 INT-FORBIDDEN`; missing or invalid authentication is `401 INT-UNAUTHENTICATED`.

The tenant-administrator role required by `TEN-05` is, for the client, whatever role claim the platform exposes for Tenant Administrator (Phase 0 RBAC); its constant is confirmed at the CLIENTPKG-012 Context Gate (INT-D12). The client shows secret controls only when the user holds `Integration.Secret` **and** that role, and treats a `403` as authoritative.

**Client permission mapping.** The Screen Catalog names the screen permission `integrations.manage` (lower-case dotted style, as for every other screen). The client resolves screen and control visibility from the claims above as follows. The exact claim constants MUST be confirmed against the client permission module when CLIENTPKG-012 starts (Context Gate), and the table updated rather than the code guessing.

| UI element | Visible / enabled when the user holds |
|---|---|
| `/integrations` route and nav entry | `Integration.Read` |
| Add / Edit / Enable / Disable / Delete / Sync now / Retry / Revoke / Issue link | `Integration.Manage` |
| Test connection | `Integration.Test` |
| Create / Rotate / Delete environment variable | `Integration.Secret` |
| Batch upload action | the existing upload permission |

A control the user cannot use is **hidden**, not disabled, unless the control explains a state (for example *Enable* disabled with the reason "Run a successful test first"). The server remains the authority; the client never relies on hiding for security.

---

## 2. Shared enumerations

### 2.1 Connector identity

| `connectorId` | `kind` (`SourceKind` on documents) | Direction | Category |
|---|---|---|---|
| `web-upload` | `WebUpload` | Source | UserChannel |
| `batch-upload` | `BatchUpload` | Source | UserChannel |
| `mobile-upload` | `MobileUpload` | Source | UserChannel |
| `sharepoint` | `SharePoint` | Source | Storage |
| `onedrive` | `OneDrive` | Source | Storage |
| `google-drive` | `GoogleDrive` | Source | Storage |
| `shared-folder` | `SharedFolder` | Source | Storage |
| `network-drive` | `NetworkDrive` | Source | Storage |
| `sftp` | `Sftp` | Source | Storage |
| `azure-blob` | `AzureBlob` | Source | Storage |
| `amazon-s3` | `AmazonS3` | Source | Storage |
| `rest-api` | — | Destination | Delivery |
| `webhook` | — | Destination | Delivery |
| `sql-database` | — | Destination | Delivery |
| `data-lake` | — | Destination | Delivery |
| `analytics-platform` | — | Destination | Delivery |

In every request and response `kind` carries the **kebab-case `connectorId`** (as in the parent requirement's examples, `"kind": "sharepoint"`). `SourceKind` (PascalCase, from the table) is used only on **document** records and the repository API, and additionally takes the values `Unknown` (documents created before this feature) and `ApiClient` (documents submitted through the REST API by an API client, §8.8). Every document read model that exposes `source` MUST expose `sourceKind`, `sourceConnectorId` (nullable GUID of the connection record), `sourceConnectorName` (nullable) and `sourceExternalId` (nullable), `sourceExternalVersion` (nullable change key, for example ETag, version id or modified time, so a re-ingested modified item is distinguishable), `sourceLocation` (nullable) `sourceRetrievedAtUtc` and `sourceTrust` (`Trusted` \| `Unrecognised`, GAP-SEC-11) (`SRC-C05`, `PIPE-03`).

### 2.2 State, health and the status pill

| Concept | Values | Rules |
|---|---|---|
| `state` | `Disabled`, `Enabled` | Created `Disabled` (`SRC-C03`, `DST-C03`). |
| `health.status` | `Unknown`, `Healthy`, `Degraded`, `Failed`, `Disabled` | `Disabled` exactly when `state = Disabled`. `Unknown` only for an Enabled connection that has not yet completed a health check. |
| `requiresTest` | boolean | `true` until a test has succeeded against the **current** `version`. Any successful `PUT` that changes `configuration` or `credentials` sets it back to `true` and, if the connection was `Enabled`, sets `state = Disabled` and writes an audit event `…disabled` with reason `ConfigurationChanged`. A `PUT` that changes only `name` or `description` does neither. |
| Enable precondition | `requiresTest = false` | Otherwise `409 INT-TEST-REQUIRED`. |

**Status pill** (client derivation, identical on every card and table):

| Condition | Label | Pill class (`UI-02`) |
|---|---|---|
| `state = Disabled` | Disabled | `p-n` |
| `Enabled` and `health.status = Healthy` | Active | `p-ok` |
| `Enabled` and `health.status = Unknown` | Active | `p-n` (neutral; "Not yet checked" tooltip) |
| `Enabled` and `health.status = Degraded` | Degraded | `p-warn` |
| `Enabled` and `health.status = Failed` | Error | `p-bad` |

Health transitions: a successful test or sync/delivery sets `Healthy`; one failed attempt after a success sets `Degraded`; three consecutive failed attempts (or a failed test) set `Failed`; the next success returns to `Healthy`. `Degraded` and `Failed` never change `state`. Health checks are rate-limited to one per connection per 10 seconds (`REL-06`); an excess call is `429 INT-RATE-LIMITED` with `Retry-After`.

### 2.3 Work-item statuses

| Entity | Statuses |
|---|---|
| Sync run | `Queued`, `Running`, `Succeeded`, `PartiallySucceeded`, `Failed`, `Cancelled` |
| Sync item outcome | `Ingested`, `SkippedDuplicate`, `SkippedUnchanged`, `SkippedUnsupported`, `Rejected`, `Failed` |
| Delivery | `Queued`, `InProgress`, `Succeeded`, `Failed` (an attempt failed and a retry is scheduled), `DeadLettered` (also set immediately by a `FailedPermanent` attempt; manually retryable), `Cancelled` |
| Delivery attempt | `Succeeded`, `FailedRetryable`, `FailedPermanent` |
| Batch upload | `Processing`, `Completed`, `CompletedWithErrors`, `Failed` |
| Batch item outcome | `Accepted`, `Rejected`, `Duplicate`, `DryRunValid` |
| Upload link | `Active`, `Exhausted`, `Expired`, `Revoked` |
| API client | `Active`, `Revoked` |

A *Failed* delivery counts under "failed" in the destination counters; `DeadLettered` is counted separately (`§9.2` of the parent requirement).

### 2.4 Environment-variable types

`secret`, `connectionString`, `privateKey`, `password`, `token`, `jsonKey`, and (Should, `SRC-AB05`; **deferred**, decision INT-D19: not used by any Phase 1 schema, and a tenant-named vault resolved with the platform identity is a confused-deputy risk until a per-tenant vault allow-list exists) `keyVaultReference` whose value is `keyvault://<vault>/<secret>[/<version>]`, resolved at use time through the platform managed identity by a `KeyVaultReferenceResolver`; the Key Vault value is never stored. All types are write-only (`CFG-06`); the type validates format on write (`privateKey` must parse as PEM/OpenSSH, `jsonKey` as JSON, `connectionString` as a non-empty key/value list) and lets the UI show a hint. A connector credential role (§5) accepts only the listed types.

---

## 3. Connector catalogue contract

`GET /integrations/sources/catalog` and `GET /integrations/destinations/catalog` return `data: CatalogEntry[]` (not paged).

```json
{
  "connectorId": "sharepoint",
  "direction": "Source",
  "category": "Storage",
  "displayName": "SharePoint",
  "description": "Pull documents from a SharePoint document library.",
  "schemaVersion": "1.0",
  "icon": "sharepoint",
  "capabilities": { "pull": true, "push": false, "schedule": true, "eventTrigger": false, "dryRun": false },
  "configurationSchema": { },
  "credentialRoles": [
    { "name": "secretVariableName", "label": "Client secret", "required": true, "variableTypes": ["secret"] }
  ],
  "defaults": { "scheduleMinutes": 15 }
}
```

### 3.1 The configuration schema subset

`configurationSchema` is JSON Schema 2020-12 restricted to the keywords below, plus `x-ui` hints. The client form renderer MUST support exactly this subset, so a new connector never needs client code (`SRC-C09`, `NFR-11`). A schema using anything else is a server defect caught by the catalogue contract test.

| Keyword | Use |
|---|---|
| `type` | `string`, `integer`, `number`, `boolean`, `array` (of scalars only), `object` (one nesting level, used for `mapping`) |
| `properties`, `required`, `additionalProperties: false` | Always present at the top level |
| `enum`, `default`, `minimum`, `maximum`, `minLength`, `maxLength`, `pattern`, `format` (`uri`, `hostname`, `email`) | Validation, mirrored client-side |
| `x-ui.label`, `x-ui.helpText`, `x-ui.placeholder`, `x-ui.group`, `x-ui.order` | Presentation |
| `x-ui.widget` | `text`, `textarea`, `number`, `toggle`, `select`, `multiselect`, `mapping`, `folderPath` |
| `x-ui.showWhen` | `{ "field": "authType", "equals": "Bearer" }` — conditional visibility; a hidden field is neither validated nor sent |
| `x-ui.advanced` | `true` places the field under an "Advanced" disclosure |
| `items`, `maxItems` | Arrays of scalars only: `{ "type": "array", "items": { "type": "string" }, "maxItems": 20 }` |
| `x-ui.disabledValues` | Enum values shown disabled with the hint "Not available yet" (server also rejects them) |
| `x-ui.enumLabels` | Display labels for `enum` values, same order: `["Bearer token", "Basic"]` |

The schema `default` is authoritative for every field. `defaults` in the catalogue entry mirrors those values for convenience and MUST equal them (catalogue contract test); where they differ the schema `default` wins.

Each `credentialRoles` entry may carry `showWhen` (same form as `x-ui.showWhen`); `required` then means required while visible, and a role that is not visible MUST be absent from `credentials` (`400`, `field = credentials.<role>`). Array keywords are `items` (`type`, `enum`, `pattern`, `minLength`, `maxLength`), `minItems`, `maxItems`. The rules for defaults, hidden fields, `required` with `showWhen`, boolean `equals` and server-only cross-field rules are R-1 to R-5 in Integrations-Connector-Config-Schemas.md §3.2 and are normative.

Secrets are **never** schema properties. They are `credentialRoles` and are chosen from the environment-variable list; the form renders a select of variable names (filtered by `variableTypes`) with a link "Create variable". The server validates the same schema on every `POST` and `PUT` (`CFG-01`) and returns every violation, not only the first, as `errors[]` with `field`.

### 3.2 Per-connector fields

The fields, defaults, validation and credential roles of all 16 connectors are in [Integrations-Connector-Config-Schemas.md](Integrations-Connector-Config-Schemas.md). That document is the single definition; this file does not repeat it.

---

## 4. Source routes — bodies

### 4.1 `SourceSummaryDto` (list item) and `SourceDto` (detail)

```json
{
  "sourceId": "3b7c1e4a-8d92-4f21-9f3e-7a1d5c9e2b40",
  "name": "Finance SharePoint",
  "kind": "sharepoint",
  "category": "Storage",
  "state": "Enabled",
  "requiresTest": false,
  "detail": "contoso.sharepoint.com › /Shared Documents/Invoices",
  "health": {
    "status": "Healthy",
    "lastCheckedAtUtc": "2026-11-05T09:30:00Z",
    "lastSuccessAtUtc": "2026-11-05T09:30:00Z",
    "lastError": null
  },
  "schedule": { "mode": "Interval", "intervalMinutes": 15, "nextRunAtUtc": "2026-11-05T09:45:00Z" },
  "lastSyncAtUtc": "2026-11-05T09:30:00Z",
  "counters": { "ingestedLast24h": 42, "failedLast24h": 0 },
  "version": 3,
  "createdAtUtc": "2026-11-05T09:14:22Z",
  "updatedAtUtc": "2026-11-05T09:29:10Z"
}
```

`SourceDto` additionally carries `description` (nullable), `configuration` (object, the validated non-secret fields) and `credentials`: `[ { "role": "secretVariableName", "variableName": "SHAREPOINT_CLIENT_SECRET", "fingerprint": "sha256:9f2c…e71a" } ]`. `detail` is composed by the server (for example site › folder, bucket/prefix, host/path) so the client never knows connector-specific field names. `health.lastError` is `{ "code": string, "summary": string, "atUtc": string }` with a redacted, single-sentence summary. `schedule.mode` is `Interval` or `Manual`; `Manual` has `intervalMinutes = null` and `nextRunAtUtc = null`. For user-channel sources (`web-upload`, `batch-upload`, `mobile-upload`) `schedule` is `null`.

### 4.2 Requests

`POST /sources` — `{ "name": string(1..80), "description"?: string(0..500), "kind": connectorId, "configuration": object, "credentials": { "<role>": "<environment variable name>" } }`. The parent requirement's example (`"credentials": { "secretVariableName": "…" }`) is the single-role case of this shape. Response `201` with `SourceDto`. Name is unique per tenant, case-insensitively (`SRC-C02`, `409 INT-NAME-CONFLICT`). A referenced variable that does not exist is `400 INT-VALIDATION` with `field = credentials.<role>`.

`PUT /sources/{sourceId}` — same body plus `"version": int`. `kind` is immutable (`400` if it differs). Response `200` with `SourceDto`.

`DELETE /sources/{sourceId}` — `204`. Produced documents are retained and keep `sourceConnectorId`; the repository then shows `sourceConnectorName` from a tombstone copy stored on the document, so the name survives deletion. Delete of an `Enabled` connection is `409 INT-STATE-INVALID` (disable first).

`POST /sources/{id}/test` — body empty. Response `200`:

```json
{ "outcome": "Passed", "durationMs": 812, "checks": [
    { "name": "Authenticate", "passed": true, "message": "Token acquired." },
    { "name": "Resolve folder", "passed": true, "message": "Folder found." },
    { "name": "List items", "passed": true, "message": "12 supported items found." } ],
  "requiresTest": false, "reason": null, "message": null }
```

Each check is `{ "name", "passed", "reasonCode", "message" }`; `reasonCode` is present on the failing check and on an informational check such as `EMPTY_FOLDER` (§10.2). On `"outcome": "Failed"` the top-level `reason` is a code from §10.2 and `message` is the fixed client-safe sentence for it.

A failed test is still `200` with `"outcome": "Failed"`, `checks[]` showing the first failing check and no further checks, and a redacted `message`. It is never `5xx` and never echoes a provider's raw error body (`REL-08`). A passed test sets `requiresTest = false` for the tested `version`.

`POST /sources/{id}/enable`, `…/disable` — `200` with `SourceDto`. Disable cancels the schedule and any `Queued` sync run; a `Running` run completes its current item and stops (`SRC-C04`).

`POST /sources/{id}/sync` — `202` `{ "jobId": guid, "syncRunId": guid, "status": "Queued" }`. Only for `Enabled` sources with `capabilities.pull`; otherwise `409 INT-STATE-INVALID`. At most one `Queued`/`Running` run per source; a second request returns `409 INT-SYNC-IN-PROGRESS` with `errors[0].details = { "syncRunId": "<active run>" }`.

`counts.failed` = items with outcome `Failed` or `Rejected`; the cursor commits when no item is `Failed`; a run with any `Failed` item is `PartiallySucceeded` (or `Failed` when nothing was ingested). `GET /sources/{id}/sync-runs` — paged, default `startedAtUtc:desc`. Item `SyncRunDto`:

```json
{ "syncRunId": "guid", "trigger": "Schedule", "status": "PartiallySucceeded", "startedAtUtc": "…", "finishedAtUtc": "…",
  "counts": { "discovered": 40, "ingested": 36, "skipped": 3, "failed": 1 }, "error": null }
```

`trigger` is `Schedule`, `Manual` or `Event`. `finishedAtUtc` is `null` until the run finishes. `error` is `{ "code": string, "summary": string, "atUtc": string }` or `null`. `SourceDto` and `SourceSummaryDto` carry `isBuiltIn` (bool); built-in sources are listed by `GET /sources`. Naming a `Disabled` source in `POST /batch-uploads` is `409 INT-STATE-INVALID`; on the legacy `POST /documents/upload` the status is `409` but the body keeps that route's existing non-envelope error shape; issuing an upload link while the `mobile-upload` source is `Disabled` is `409 INT-STATE-INVALID`.

`GET /sources/{id}/sync-runs/{syncRunId}/items` — paged (`outcome` filter, single-valued). Item `{ "externalId", "location", "fileName", "sizeBytes", "outcome", "documentId"?, "reason"?, "processedAtUtc" }`. `reason` is a client-safe code from §10.3.

`GET /sources/{id}/sync-runs/{syncRunId}` — `200` `SyncRunDto` (same shape as a list item). `SourceSummaryDto` and `SourceDto` carry `currentSyncRunId` (guid or null) so the client can resume polling after a reload.

`GET /sources/{id}/health` — `200` `{ "status", "lastCheckedAtUtc", "lastSuccessAtUtc", "lastError", "consecutiveFailures" }`.

`GET /sources` filters: `kind` (connectorId, repeatable), `state`, `health` (HealthStatus), `q` (name contains). Default sort `name:asc`.

---

## 5. Destination routes — bodies

### 5.1 `DestinationSummaryDto` and `DestinationDto`

As `SourceSummaryDto` with `destinationId` in place of `sourceId`, no `schedule` and `lastSyncAtUtc` replaced by `lastDeliveryAtUtc`, plus:

```json
"counters": { "delivered": 120, "failed": 2, "deadLettered": 1, "queued": 0 },
"eventTypes": ["document.approved"],
"mappingVersion": 4,
"warnings": [ ]
```

`counters` are all-time totals per destination (cheap aggregates maintained by the server); `queued` includes `Queued` and `InProgress`. `DestinationDto` additionally carries `description`, `configuration`, `credentials` (as sources) and `retryPolicy`.

### 5.2 Requests

`POST`, `PUT`, `DELETE`, `test`, `enable`, `disable`, `health`, list filters behave as for sources (§4.2). `PUT` that changes `configuration.mapping` increments `mappingVersion` (this changes the idempotency key, §7.3, so a changed mapping legitimately produces a new downstream record on re-delivery). `DELETE` of a destination is allowed only when it is `Disabled` and has no `InProgress` delivery; its `Queued` deliveries become `Cancelled` (audited). Otherwise `409 INT-STATE-INVALID`; deliveries history is retained read-only for the retention period and is reachable only by the audit/export route (§9), not by the destination routes.

`retryPolicy` is an optional top-level member of the `POST`/`PUT /destinations` body (full replace; omitted on create = defaults) and is rendered by a fixed client component, not by the connector schema. Values (all destinations; editable under "Advanced"): `{ "maxAttempts": 8 (1..20), "initialDelaySeconds": 30 (5..3600), "backoffFactor": 2.0 (1.0..5.0), "maxDelaySeconds": 3600 (30..86400), "jitterPercent": 20 (0..50) }`. Within a manual-retry cycle the backoff index restarts: *n* below is `attempt − attemptAtCycleStart + 1`. Delay before attempt *n* (n ≥ 2) = `min(maxDelay, initialDelay × backoffFactor^(n-2))` then ± jitter (`REL-03`, `DST-C06`). A `429`/`503` `Retry-After` overrides the computed delay when larger, capped at `maxDelaySeconds`.

`POST /destinations/{id}/deliver` — body `{ "documentId": guid, "eventType"?: "document.approved", "force"?: bool, "dryRun"?: bool }`. `reason` (10..500 characters) is required with `force: true`. `dryRun: true` (`sql-database` only, `DST-D08`) returns `200 { "statement": string, "parameters": [ { "name": string, "value": string, "masked": bool } ] }`, performs no write and creates no delivery record. The `200` for an already-delivered document without `force` is a `DeliveryDto`. Forces a delivery for one document. The destination MUST be `Enabled`; the document MUST be `Completed` and `Approved` (`DST-C04`) else `409 INT-DOC-NOT-ELIGIBLE`. The idempotency key (§7.3) is computed as usual, so forcing a delivery that already `Succeeded` for the same approval version returns `200` with the existing delivery and does not send again, unless `"force": true` is supplied, which creates a new delivery with a new `eventId` and is audited with the reason. `202` `{ "deliveryId", "status": "Queued" }` otherwise.

### 5.3 Deliveries

`GET /destinations/{id}/deliveries` — paged, default `createdAtUtc:desc`; filters `status` (repeatable), `documentId`, `fromUtc`, `toUtc`. Item `DeliverySummaryDto`:

```json
{ "deliveryId": "guid", "documentId": "guid", "documentName": "INV-1001.pdf", "eventType": "document.approved",
  "status": "DeadLettered", "attempt": 8, "maxAttempts": 8, "responseCode": 503, "latencyMs": 4210,
  "lastAttemptAtUtc": "…", "nextAttemptAtUtc": null, "errorSummary": "Endpoint returned 503 after 8 attempts.", "createdAtUtc": "…" }
```

`GET /destinations/{id}/deliveries/{deliveryId}` — `DeliveryDto` = summary plus `eventId`, `idempotencyKey`, `mappingVersion`, `payloadReference`, and `attempts[]`:

```json
{ "attemptNumber": 3, "status": "FailedRetryable", "startedAtUtc": "…", "latencyMs": 3100,
  "transportStatus": "Http", "responseCode": 503, "errorDetail": "Service Unavailable",
  "request":  { "method": "POST", "url": "https://erp.tenant.example/idp/events", "headers": { "Idempotency-Key": "…", "Authorization": "[redacted]" }, "bodyPreview": "{…}" },
  "response": { "headers": { }, "bodyPreview": "…" } }
```

`request`/`response` are redacted (headers carrying credentials replaced by `[redacted]`; bodies truncated to 4 KiB; values mapped from fields not marked `mask: false` in the mapping and classified sensitive are masked, `DST-C09`, `DST-R07`). `transportStatus` is the transport-specific outcome (`Http`, `Sql`, `ObjectStore`, `Batch`).

`POST …/deliveries/{deliveryId}/retry` — allowed for `Failed` and `DeadLettered` only (else `409 INT-STATE-INVALID`); `200` with the parent requirement's body (`deliveryId`, `attempt` = next attempt number, `status: "Queued"`). A manual retry resets the retry budget to `maxAttempts` attempts and is audited.

---

## 6. API clients, environment variables, upload links — bodies

### 6.1 API clients

`ApiClientDto`:

```json
{ "clientId": "bidp_7Qm2x9…", "name": "Supplier portal", "description": "…", "flow": "ClientCredentials",
  "scopes": ["documents:write"], "tokenLifetimeSeconds": 3600, "redirectUris": [],
  "status": "Active", "secretFingerprint": "sha256:4a1d…c93b", "version": 2,
  "createdAtUtc": "…", "lastUsedAtUtc": "…", "createdBy": "user-id" }
```

- `flow` is `ClientCredentials` or `AuthorizationCode`. `redirectUris` is required (HTTPS, exact match, no wildcards, `http://localhost` allowed only when the tenant setting `AllowLocalhostRedirects` is on) for `AuthorizationCode` and empty otherwise. The authorization-code flow always requires PKCE (S256).
- Scope catalogue (extensible by the server, listed by `GET /integrations/api-clients/scopes` → `data: [{ "scope", "label", "description" }]`): `documents:write` (submit documents), `documents:read` (read document status and results), `results:read` (read approved results).
- `tokenLifetimeSeconds` default 3600, range 300–86 400.
- `POST /api-clients` → `201` `{ …ApiClientDto, "clientSecret": "<shown once>" }` (`ClientCredentials` and confidential `AuthorizationCode`). `rotate-secret` → `200` `{ "clientId", "clientSecret": "<shown once>", "secretFingerprint", "version" }`. The secret never appears in any later response, log or audit record. After rotation the old secret stays valid for `graceSeconds` (request body, default `0`, maximum `86400`) to allow zero-downtime rotation.
- `DELETE` revokes: `204`; all unexpired tokens for the client are rejected from that moment (`TEN-04`, revocation effective ≤ 60 s). A revoked client stays listed with `status: "Revoked"` for 90 days, then is purged, and cannot be reactivated.
- `POST /api-clients/{id}/test` → `200` `{ "outcome": "Passed" | "Failed", "tokenIssued": bool, "expiresInSeconds"?: int }`. The test runs an internal token issuance without secret verification (the server stores only a hash of the secret) and never returns a token.
- `GET /api-clients` filters: `status`, `q`; default sort `name:asc`. `GET /api-clients/{clientId}` returns one `ApiClientDto` (`Integration.Read`).
- `PUT` body includes `flow`, which must equal the stored value (immutable). `scopes` has at least one entry from the scope catalogue (unknown scope: `400`, `field = scopes[n]`); `redirectUris` at most 10 entries of at most 2048 characters. `PUT`, `rotate-secret` and `test` on a `Revoked` client are `409 INT-STATE-INVALID`; a second `DELETE` is `204`. Create and rotate responses also return `tokenUrl` and (when enabled) `authorizeUrl` so the client can display them.

### 6.2 Environment variables

`EnvironmentVariableDto`:

```json
{ "name": "ERP_WEBHOOK_SIGNING_SECRET", "type": "secret", "description": "…", "fingerprint": "sha256:4a1d…c93b",
  "referencedBy": [ { "kind": "destination", "id": "guid", "name": "ERP Approved Invoice Webhook" } ],
  "createdAtUtc": "…", "updatedAtUtc": "…" }
```

- `name` pattern `^[A-Z][A-Z0-9_]{2,63}$`; unique per tenant; immutable. Not a valid name: any name starting `BOLDIDP_` (reserved).
- `POST` body `{ name, type, value, description? }`, `value` 1..8192 characters (counted as UTF-16 code units), `description` 0..500. `PUT /{name}` body `{ value?, description?, overlapSeconds? }`: `value` present = rotate, absent = description-only edit; `type` is immutable; `overlapSeconds` (0..86400, default 0; only with `value`) keeps the previous value valid for verification during rotation overlap (`DST-W05`). Create, rotate and edit return `EnvironmentVariableDto`, never `value`. A lower-case name is `400`. `fingerprint` = `sha256:` + first 4 and last 4 hex characters of SHA-256 of `HMAC(tenantKey, value)` where `tenantKey = HKDF(platformKey, info = tenantId)`, so equal values do not reveal each other across tenants. Format: `sha256:` + 4 hex + `…` (U+2026) + 4 hex.
- `DELETE` blocked with `409 INT-SECRET-REFERENCED` when `referencedBy` is non-empty; the error `message` names the referencing connectors and `errors[]` carries one entry per referencing connector with `details = { "kind", "id", "name" }` (`UI-09`, parent §9.2).
- `GET` (list) filters `type` (repeatable), `q`; default sort `name:asc`; `referencedBy` is included in list items.
- Secrets are encrypted at rest with envelope encryption (`CFG-03`); a database or log dump MUST NOT reveal any value. Rotation takes effect for the next outbound call without restarting the host or re-saving connectors (`CFG-04`).

### 6.3 Upload links (mobile)

`POST /upload-links` — body `{ "name": string(1..80), "supplierReference"?: string(0..120), "expiresInMinutes": int (5..10080, default 60), "maxUses": int (1..100, default 1), "maxFileSizeMb": int (1..100, default 25) }`. Response `201`:

```json
{ "linkId": "guid", "name": "Supplier visit 12", "url": "https://app.example.com/m/upload/<linkId>#t=<token>",
  "token": "<shown once>", "expiresAtUtc": "…", "maxUses": 1, "uses": 0, "status": "Active", "maxFileSizeMb": 25 }
```

- The token is 256 bits from a CSPRNG, base64url, stored only as a SHA-256 hash. The client's issue panel shows `url` and offers *Copy link*; neither `url` nor `token` is retrievable again (`GET` returns no token and no `url`).
- The token travels in the URL **fragment** (`#t=…`), which browsers never send to the server or write to server logs. The mobile page (CLIENTPKG-016) reads it and sends it in the `X-BoldIdp-Upload-Token` header. A token MUST NOT appear in a query string or a path.
- `GET /upload-links` — paged, default `createdAtUtc:desc`, filter `status`. Item: all fields above except `url`, `token`; plus `supplierReference`, `createdAtUtc`, `lastUsedAtUtc`, `createdBy`.
- `DELETE /upload-links/{linkId}` — revoke, `204`. In-flight uploads that have not committed are rejected.

---

## 7. Behavioural rules the requirement leaves open

### 7.1 Event types and what may be delivered

| Event type | Data-bearing | Fires when | Allowed destinations |
|---|---|---|---|
| `document.approved` | Yes (mapped data) | The document's review is approved | all five |
| `document.completed` | Yes (mapped data) | `DocumentStatus = Completed` and `ReviewStatus = Approved` | all five |
| `document.failed` | **No** (metadata only) | The pipeline sets `DocumentStatus = Failed` | `webhook` only |
| `document.status-changed` | **No** (metadata only) | Any lifecycle state change | `webhook` only |

`DST-C04` governs data-bearing events: extracted business data leaves the platform only for `Completed` + `Approved` documents. Non-data-bearing events carry `{ documentId, fileName, documentType, previousStatus, status, occurredAtUtc }` and no extraction values. The default `eventTypes` is `["document.approved"]`. A destination with `eventTypes` empty is invalid. `rest-api`, `sql-database`, `data-lake` and `analytics-platform` accept only `document.approved` and `document.completed`; at most one of them SHOULD be selected for a given destination to avoid duplicate rows (a warning, not an error, returned in `data.warnings[]` of the `201`/`200` response as `{ "code": string, "message": string }[]`). The version segment of `X-BoldIdp-Event` is `v1` (`DEC-08`), for example `document.approved.v1`.

### 7.2 Event envelope (REST and webhook bodies)

```json
{
  "eventId": "e5b1c2d0-…",
  "eventType": "document.approved",
  "schemaVersion": "1.0",
  "occurredAtUtc": "2026-11-05T10:00:00Z",
  "tenantId": "…",
  "correlationId": "01JQ8Z…",
  "document": { "documentId": "…", "fileName": "INV-1001.pdf", "documentType": "Invoice",
                "source": { "kind": "SharePoint", "connectorId": "…", "externalId": "…" } },
  "approval": { "approvalVersion": 1, "approvedAtUtc": "…", "approvedBy": "user-id" },
  "data": { "invoiceNumber": "INV-1001", "totalAmount": 1234.50, "currency": "USD" }
}
```

`data` is produced only by the destination's `mapping` (§7.4). `approvedBy` is a stable user identifier, never a name or email. For non-data-bearing events `approval` and `data` are absent and `previousStatus`/`status` are present.

### 7.3 Idempotency and event identity

- `approvalVersion` is an integer starting at `1` that increases each time an approved result changes (for example, re-approval after a reopen). It is part of the approved result the server stores and returns on document read models as `approvalVersion` (`null` until first approval).
- **Idempotency key** = lower-case hex of `SHA-256(tenantId | documentId | approvalVersion | connectorId | mappingVersion | eventType | forceSequence)` with `|` separators. For non-data-bearing events `approvalVersion` is replaced by `lifecycleSequence`, a per-document counter incremented on every status or review change, so repeated `document.failed` / `document.status-changed` events are not deduplicated away. `forceSequence` is `0` for a normal delivery and increments by one for each forced re-delivery (§5.2), so a deduplicating target does not ignore a forced send. It is sent as the `Idempotency-Key` header on `rest-api` (`DST-R03`) and as the natural-key tiebreaker for `sql-database` (`DST-D05`), the object key suffix for `data-lake` (`DST-L01`) and the row key for `analytics-platform`. It extends the parent requirement's key (`documentId + connectorId + mappingVersion`) with `tenantId`, `approvalVersion` and `eventType`, so it agrees with the Phase 1 requirement that an export key is derived from tenant, document and approved version.
- `eventId` is a UUIDv5 over the idempotency key, so it is **stable across every attempt of the same delivery** (this is what lets a consumer deduplicate, `DST-W03`); the attempt number travels in `X-BoldIdp-Attempt`. A forced re-delivery (§5.2) gets a fresh `eventId` and `forceSequence + 1`.
- A retry first records the attempt, then sends; if a prior attempt's outcome is unknown (timeout, process crash), the next attempt reuses the same key and the target is expected to deduplicate. Targets that cannot deduplicate are out of the exactly-once guarantee and the delivery log says so (`NFR-09` at-least-once).

### 7.4 Mapping language

`configuration.mapping` is an object whose keys are destination field names and whose values are either a **path string** or a **field rule**. Keys may contain `.` to produce nesting in the payload (`"totals.gross"`). Maximum 200 entries.

| Path root | Resolves to |
|---|---|
| `extraction.<fieldName>` | Extracted field value by schema field name (the client's field name, e.g. `invoiceNumber`) |
| `extraction.<table>[].<column>` | Array of row objects/values for a table field |
| `document.<documentId \| fileName \| documentType \| receivedAtUtc \| sourceKind \| sourceExternalId>` | Document metadata |
| `approval.<approvalVersion \| approvedAtUtc \| approvedBy>` | Approval metadata |
| `const:<literal>` | A string constant |

Field rule: `{ "path": string, "type"?: "string"|"number"|"date"|"boolean", "format"?: string, "required"?: bool (default false), "default"?: any, "mask"?: bool }`. `date` output is ISO-8601 unless `format` (a .NET custom format string) is given. A path that does not resolve yields `default` if present, `null` otherwise; `required: true` with no value fails the delivery as `FailedPermanent` with reason `MAPPING_REQUIRED_MISSING` (no retry). Type coercion failure is `MAPPING_COERCION_FAILED` (permanent). Unmapped extraction fields are never sent (`DST-C09`). The mapping is validated on save (every path root and field exists in the document types the destination is scoped to, when scoped) and **the validation errors name the offending key**.

Mapping errors are reported with `field = configuration.mapping["<key>"]` (and `…["<key>"].path` for a rule's path); dotted keys are quoted in the same way. A key matches `^[A-Za-z_][A-Za-z0-9_]*(\.[A-Za-z_][A-Za-z0-9_]*)*$`. `extraction.<table>[].<column>` yields an array of scalar values (one per row, row order preserved; `null` for an empty cell). The document types and field names available for path autocomplete come from `GET /api/v1/integrations/document-types` → `data: [ { "documentType": string, "fields": [ { "name": string, "type": "string"|"number"|"date"|"boolean"|"table", "columns"?: string[] } ] } ]` (`Integration.Read`).

A destination MAY be scoped with `configuration.documentTypes` (array of document type names; empty = all). A document whose type is not in scope is skipped without a delivery record.

### 7.5 Webhook signature

`X-BoldIdp-Timestamp` is Unix seconds. `X-BoldIdp-Signature` = `v1=` + lower-case hex of `HMAC-SHA256(secret, timestamp + "." + rawBody)`. During rotation overlap (`DST-W05`) the header carries both: `v1=<newHex>,v1=<oldHex>`. Consumers SHOULD reject a timestamp older than 5 minutes. (This signs the timestamp together with the body so a captured request cannot be replayed with a new timestamp; the parent requirement says "over the raw body" and is clarified here.) Also sent: `X-BoldIdp-Event`, `X-BoldIdp-Delivery-Id`, `X-BoldIdp-Attempt`, `X-Correlation-Id`, `Content-Type: application/json`. User-Agent: `BoldIDP-Webhook/1`.

### 7.6 Destination status handling (`rest-api`, `webhook`, `analytics-platform`)

`2xx` success (any body). `408`, `425`, `429` and `5xx` are `FailedRetryable`. Other `4xx` are `FailedPermanent`. Network, DNS, TLS and timeout failures are `FailedRetryable`. Redirects (`3xx`) are **not followed** and count as `FailedPermanent` with reason `REDIRECT_NOT_ALLOWED` so an endpoint cannot be redirected to an internal address. Authentication types (`authType` values): `None`, `Bearer` (static token variable), `OAuthClientCredentials` (`tokenUrl`, `clientId`, `scope` and a secret variable), `Basic`, `ApiKey` (header or query; a query key is redacted in every log and delivery detail).

### 7.7 Documents: eligibility, order and isolation

- Deliveries for **one document and one destination** run strictly in order (`DST-C12`); different documents run in parallel up to the destination's `maxConcurrency` (default 4, range 1–32).
- Delivery never changes the document's processing or review state (`DST-C10`); it writes only delivery records and audit events.
- The repository read model MAY expose a derived `deliverySummary` (`{ destinationCount, delivered, failed, deadLettered }`); it is read-only and optional for Phase 1 UI.

---

## 8. Additional routes (closing gaps in the parent route list)

### 8.1 Batch upload (covers `SRC-W03`, `SRC-W05`, `SRC-B01`–`B06`)

The existing `POST /api/v1/documents/upload` (single file, bare `UploadDocumentResponse`) is **unchanged**. It additionally accepts an optional form field `sourceConnectorId` (a `web-upload` source record id); clients that do not send it behave exactly as today (`PIPE-06`). Multi-file submission is a **new, separately versioned route**, as the parent requirement requires:

`POST /api/v1/integrations/batch-uploads` — `multipart/form-data`: `files` (repeatable, required), `sourceConnectorId` (optional guid of a `web-upload` or `batch-upload` source record; absent = the tenant's built-in `batch-upload` source, created on first use), `dryRun` (bool, default false), `expandArchives` (bool, default false; `.zip` only). Response `202`:

```json
{ "batchId": "guid", "status": "Processing", "dryRun": false, "total": 3, "accepted": 2, "rejected": 1, "duplicates": 0,
  "items": [
    { "index": 0, "fileName": "a.pdf", "sizeBytes": 123456, "outcome": "Accepted", "documentId": "guid", "reason": null },
    { "index": 1, "fileName": "b.exe", "sizeBytes": 999, "outcome": "Rejected", "documentId": null, "reason": "UNSUPPORTED_FILE_TYPE" },
    { "index": 2, "fileName": "c.pdf", "sizeBytes": 123456, "outcome": "Accepted", "documentId": "guid", "reason": null } ] }
```

- Validation is synchronous and per file (type whitelist by extension **and** content sniffing, content-type whitelist, non-empty, size limit, malware scan verdict, duplicate hash); the verdict is in the response. Registration of accepted documents into the pipeline continues asynchronously. One bad file never fails the batch (`SRC-B05`); the batch `status` is `Completed` / `CompletedWithErrors` once every accepted document is registered (`Failed` only if registration itself fails for all files).
- `total` counts submitted files, or archive entries after expansion when `expandArchives` is true.
- Limits (config on the source record; defaults): `web-upload` `maxFilesPerRequest` **20**; `batch-upload` **100** (`SRC-B02`); `maxFileSizeMb` **50** for both; total request size ≤ `maxFilesPerRequest × maxFileSizeMb`. Exceeding the count is `400 INT-VALIDATION` for the whole request (`field = files`); exceeding a size is a per-file `Rejected` with `FILE_TOO_LARGE`. The client mirrors the limits from the catalogue `defaults` and the source record.
- **Archives** (`expandArchives`): at most 500 entries, 200 MB expanded in total, ratio ≤ 100:1, nesting depth 1 (nested archives are rejected `NESTED_ARCHIVE`), entry names containing `..`, an absolute path, a drive letter or a NUL are rejected `PATH_TRAVERSAL` (`SRC-B03`). Entries are reported individually with `fileName` = `archive.zip/entry.pdf`.
- `dryRun = true` validates only: nothing is stored, no document is created, outcomes are `DryRunValid` or `Rejected` (`SRC-B06`). The batch record (outcomes only, no file content) is stored, so `GET /batch-uploads/{batchId}` and `…/report` work for a dry run.
- `GET /api/v1/integrations/upload-policy` (existing upload permission) → `{ "allowedExtensions": ["pdf","docx","png","jpg","jpeg"], "allowedContentTypes": [ … ], "maxFileSizeMb": 50, "maxFilesPerRequest": { "web-upload": 20, "batch-upload": 100 }, "archiveLimits": { "maxEntries": 500, "maxExpandedMb": 200, "maxRatio": 100 } }`. The client pre-validates from this response, never from constants. HEIC and TIFF are not accepted until added to the platform whitelist (Phase 1 HLR "Future" formats).
- `GET /batch-uploads/{batchId}` → same body as the response (`items` paged by `page`/`pageSize`, default 100). `GET /batch-uploads/{batchId}/report` → `text/csv; charset=utf-8` attachment `batch-<batchId>.csv` with columns `index,fileName,sizeBytes,outcome,reason,documentId`. Cells beginning `=`, `+`, `-`, `@`, tab or carriage return are prefixed with `'` (CSV-injection guard). Batch records are tenant-scoped and retained 30 days.

### 8.2 Document source on existing reads

`GET /api/v1/documents` and `GET /api/v1/documents/{documentId}` add the member set in §2.1 and accept the filters `sourceKind` (repeatable) and `sourceConnectorId`. Existing members and the existing `source` string stay (compatibility projection, `PIPE-03`): `source` = the display name of the connector, or the legacy string for `Unknown`. This change is additive (`NFR-12`).

### 8.3 Connection usage view *(Informative, optional for Phase 1)*

Not required. If a "documents from this source" link is wanted, the UI uses the repository filter `sourceConnectorId`, nothing new.

### 8.4 Reconciliation, audit and metrics exports (`REL-09`, `REL-10`, `DST-A06`)

- `GET /integrations/audit` — paged audit events for integration objects; filters `targetType`, `targetId`, `action`, `outcome`, `fromUtc`, `toUtc`, `actor`; permission `Integration.Read`. Item as §9.1.
- `GET /integrations/audit/export` — same filters, `text/csv`; permission `Integration.Manage`; the export is itself audited.
- `GET /integrations/destinations/{id}/reconciliation?fromUtc&toUtc` — `{ "expected": int, "delivered": int, "failed": int, "deadLettered": int, "pending": int, "batches": [ { "batchId", "documentCount", "schemaVersion", "checksum", "createdAtUtc" } ] }`; `expected` = approved eligible documents in range for the destination's scope (`DST-A06`). Phase 1 UI surface: a read-only summary on the destination detail (Hardening wave, CLIENTPKG-014 §Excluded until then).

### 8.5 Environment variables — routing note

`{name}` is the variable name. Names are upper-case, so no URL-encoding is needed; the server compares names ordinally after upper-casing.

### 8.6 Source and destination counts for the page badge *(Informative)*

Tab labels MAY show counts from the list `totalCount` (page size 1 query); there is no dedicated route.

### 8.7 Upload-link public routes

`POST /integrations/upload-links/{linkId}/upload` — `multipart/form-data` field `file` (one file); header `X-BoldIdp-Upload-Token` (required). Anonymous (no bearer). Returns **not** the `ApiResponse` envelope but a minimal body so no tenant data leaks: `201 { "accepted": true, "remainingUses": 0, "referenceId": "<short opaque id>" }`. A `422` body is `{ "error": "FILE_REJECTED", "reason": "<code>" }` where `<code>` is one of `UNSUPPORTED_FILE_TYPE`, `EMPTY_FILE`, `CORRUPT_FILE`, `MALWARE_DETECTED`; a duplicate-content rejection returns `"reason": null` (no hash oracle, GAP-SEC-18). CORS allows the request headers `X-BoldIdp-Upload-Token` and `Idempotency-Key`. `GET` counts toward the per-link rate limit. `remainingUses` in the `201` is the value after this upload. Optional header `Idempotency-Key` (client-generated GUID per file attempt): a repeat of the same key for the same link within 24 h returns the original `201` body without decrementing `remainingUses` or creating a second document, so a retry after a lost response is safe. Errors: `401` invalid or missing token, `410` expired or revoked, `409` exhausted, `413` over `maxFileSizeMb`, `415` unsupported type, `422` rejected by validation (`reason` code), `429` rate limited. Every error response carries `{ "error": "<code>" }` only, where `<code>` is one of `LINK_INVALID`, `LINK_EXPIRED`, `LINK_REVOKED`, `LINK_EXHAUSTED`, `FILE_TOO_LARGE`, `UNSUPPORTED_FILE_TYPE`, `FILE_REJECTED`, `RATE_LIMITED` (with `Retry-After`), with `Cache-Control: no-store`.
`GET …/upload` — same header and the same error codes and statuses; an `Active` link returns `200 { "status": "Active", "expiresAtUtc": "…", "remainingUses": 1, "maxFileSizeMb": 25, "allowedContentTypes": ["application/pdf","image/png","image/jpeg"] }`; no tenant name, supplier name or any other detail.

Controls: rate limit 10 requests/minute/link and 60/minute/IP; the token comparison is constant-time; a link used for an accepted document decrements `remainingUses` in the same transaction as document registration (no double use under concurrency); every request, accepted or not, is audited with link id, IP, user agent and outcome (`SRC-M05`); CORS allows only the tenant's application origin; the document is attributed `SourceKind = MobileUpload`, `sourceConnectorId` = the tenant's built-in `mobile-upload` source, `sourceExternalId` = `linkId`.

### 8.8 OAuth routes (API-client token issuance)

Not under `/integrations`; they are the platform token endpoints, additive under the same version (`G7`). *Proposed by this addendum; the parent requirement names a "token endpoint" (task T-108) without defining it. See decision INT-D07.*

| Method | Route | Purpose |
|---|---|---|
| `POST` | `/api/v1/oauth/token` | `application/x-www-form-urlencoded`: `grant_type` = `client_credentials` \| `authorization_code` \| `refresh_token`; `client_id`, `client_secret` (or HTTP Basic), `scope`, and for the code grant `code`, `redirect_uri`, `code_verifier`. Response (RFC 6749): `{ "access_token", "token_type": "Bearer", "expires_in", "scope", "refresh_token"? }`. Errors use RFC 6749 error codes. |
| `GET` | `/api/v1/oauth/authorize` | Authorization-code flow entry (PKCE S256 mandatory). Redirects through the platform sign-in and consent page. |

Access tokens are opaque or JWT at the server's discretion, carry `tenantId`, `clientId` and `scope`, and never grant any `Integration.*` permission; they authorise only document submission and read per the scope catalogue. A document submitted with such a token has `SourceKind = ApiClient` (that attribution is by token, not by a source record).

---

### 8.9 Inbound source notifications (`SRC-SP06`, `SRC-AB03`, `SRC-S303`) — specified, deferred in Phase 1

Phase 1 connectors declare `capabilities.eventTrigger = false` and ship polling only; the event halves of `SRC-SP06`, `SRC-AB03` and `SRC-S303` (all *Should*) are deferred. The route below is the contract to build when they are accepted (this path wins over any other proposed path).

`POST /api/v1/integrations/sources/{sourceId}/events` — anonymous, outside the envelope like §8.7. Header `X-BoldIdp-Event-Secret` (a secret variable) authenticates `azure-blob` and `amazon-s3` notifications; SharePoint uses the Microsoft Graph `validationToken` handshake and `clientState`. The route only requests a sync run (`trigger = Event`; at most one pending event run per source), returns `202` with no tenant data and `Cache-Control: no-store`, is rate-limited and audited. A request for a `Disabled` source returns `410`.

### 8.10 One `mobile-upload` source per tenant

A tenant has at most one `mobile-upload` source (a second create is `409 INT-STATE-INVALID`). Issuing a link requires it `Enabled`; while it is `Disabled` the public routes answer `410 LINK_REVOKED`.

### 8.11 OAuth-based storage sources (delegated modes) — deferred in Phase 1

Phase 1 ships application-only (`sharepoint`, `onedrive` business) and service-account (`google-drive`) modes. Delegated and authorization-code modes need an interactive connect and callback flow and refresh-token storage that the platform does not yet have. The catalogue schema keeps the enum values but lists them in `x-ui.disabledValues` (rendered disabled with the hint "Not available yet"), and the server rejects them with `400 INT-VALIDATION`, `field = configuration.authMode`. Personal OneDrive drives are likewise refused at save. An in-product consent route (`POST /sources/{id}/oauth/start`, `GET /integrations/oauth/callback`) and encrypted refresh-token storage are a later additive API. Decision INT-D16.

## 9. Audit, metrics, logging

### 9.1 Audit event

Every integration action writes one immutable, tenant-scoped audit event:

```json
{ "eventId": "guid", "tenantId": "guid", "timestampUtc": "…", "correlationId": "…",
  "actor": { "type": "User|ApiClient|UploadLink|System", "id": "…", "ip": "…" },
  "action": "integration.source.enabled", "target": { "type": "source", "id": "guid", "name": "Finance SharePoint" },
  "outcome": "Success|Failure", "reason": null,
  "changes": [ { "field": "configuration.folderPath", "before": "/A", "after": "/B" } ] }
```

`changes` carries `before`/`after` for non-secret fields; for credential references, the variable **name** only (never a value or fingerprint of the value); for secret mutations, `changes` is empty and the event states `valueChanged: true`.

### 9.2 Action catalogue

`integration.source.{created|updated|deleted|enabled|disabled|tested|synced|sync-completed}`, `integration.destination.{created|updated|deleted|enabled|disabled|tested|deliver-forced}`, `integration.delivery.{attempted|succeeded|failed|dead-lettered|retried}`, `integration.apiclient.{created|updated|revoked|secret-rotated|token-issued|test}`, `integration.envvar.{created|rotated|deleted}`, `integration.uploadlink.{issued|used|rejected|revoked}`, `integration.batch.{submitted}`, `integration.audit.exported`, `integration.settings.updated`, `integration.egress-allowlist.{added|removed}`, `integration.override.{insecure-http|host-key-check-disabled}` (the audited overrides in `DST-W07` / `SRC-FT04`, which require a `reason` of 10–500 characters).

### 9.3 Metrics (`REL-10`)

Counters: `bidp_integration_documents_ingested_total{tenant,connector}`, `bidp_integration_sync_runs_total{tenant,connector,status}`, `bidp_integration_deliveries_total{tenant,connector,status}`, `bidp_integration_retries_total{tenant,connector}`, `bidp_integration_dead_letters_total{tenant,connector}`. Histograms: `bidp_integration_delivery_latency_ms`, `bidp_integration_sync_duration_s`. Gauge: `bidp_integration_queue_depth{type}`. `tenant` is a label only if the metrics backend allows per-tenant cardinality; otherwise it is dropped.

### 9.4 Logging

Never log secrets, tokens, passwords, private keys, signature material, document content or extracted values (`REL-08`). Log connector id, tenant, connection id, job id, correlation id, status code, latency and a redacted error summary only.

---

## 10. Error catalogue

### 10.1 API errors

| Code | HTTP | Meaning |
|---|---|---|
| `INT-VALIDATION` | 400 | Body, query or schema validation failed; `errors[]` lists each |
| `INT-UNAUTHENTICATED` | 401 | Missing or invalid credentials |
| `INT-FORBIDDEN` | 403 | Authenticated but lacks the permission or role |
| `INT-NOT-FOUND` | 404 | Not found, or belongs to another tenant |
| `INT-NAME-CONFLICT` | 409 | Name already used in the tenant |
| `INT-VERSION-CONFLICT` | 409 | `version` is stale |
| `INT-TEST-REQUIRED` | 409 | Enable requested but `requiresTest = true` |
| `INT-STATE-INVALID` | 409 | Operation not allowed in the current state |
| `INT-SYNC-IN-PROGRESS` | 409 | A sync run is already queued or running |
| `INT-SECRET-REFERENCED` | 409 | Variable is referenced by a connector |
| `INT-DOC-NOT-ELIGIBLE` | 409 | Document is not Completed and Approved, or outside the destination's scope |
| `INT-RATE-LIMITED` | 429 | Too many requests; `Retry-After` set |
| `LINK_INVALID` / `LINK_EXPIRED` / `LINK_REVOKED` / `LINK_EXHAUSTED` | 401 / 410 / 410 / 409 | Upload-link failures. They are returned only by the public routes, as the short `{ "error": … }` body of §8.7, never in the envelope |

### 10.2 Test-check and delivery reason codes (client-safe)

`AUTH_FAILED`, `PERMISSION_DENIED`, `NOT_FOUND`, `HOST_UNREACHABLE`, `DNS_FAILED`, `TLS_FAILED`, `HOST_KEY_MISMATCH`, `EGRESS_BLOCKED`, `SCAN_UNAVAILABLE`, `TIMEOUT`, `CREDENTIAL_INVALID` (referenced variable missing or unusable), `DEPENDENCY_UNAVAILABLE` (internal scanner or store unavailable), `RATE_LIMITED_BY_TARGET`, `TARGET_REJECTED`, `REDIRECT_NOT_ALLOWED`, `MAPPING_REQUIRED_MISSING`, `MAPPING_COERCION_FAILED`, `SCHEMA_MISMATCH`, `EMPTY_FOLDER` (reachable, no supported items — distinct from `HOST_UNREACHABLE`, `SRC-ND05`), `UNKNOWN`.

### 10.3 Ingestion reason codes (per item)

`UNSUPPORTED_FILE_TYPE`, `FILE_TOO_LARGE`, `EMPTY_FILE`, `CORRUPT_FILE`, `MALWARE_DETECTED`, `SCAN_UNAVAILABLE`, `EGRESS_BLOCKED`, `DUPLICATE`, `UNCHANGED`, `NESTED_ARCHIVE`, `ARCHIVE_LIMIT_EXCEEDED`, `PATH_TRAVERSAL`, `DOWNLOAD_FAILED`, `PERMISSION_DENIED`, `UNKNOWN`. The client maps each code to a fixed user-facing sentence in one table (CLIENTPKG-012 §Copy); an unmapped code shows the generic "Could not process this file."

---

## 11. Security controls added to the requirement

These close gaps the parent requirement leaves open. IDs are `GAP-*` so a reviewer can tell them from the parent's.

| ID | Requirement | Priority |
|---|---|---|
| GAP-SEC-01 | **Outbound SSRF guard.** `rest-api`, `webhook`, `analytics-platform` and OAuth `tokenUrl` targets MUST NOT resolve to loopback, link-local (169.254.0.0/16 including the cloud metadata address), private (RFC 1918), unique-local IPv6 or multicast ranges, unless the host is on the tenant's explicit *internal egress allow-list* (and the operator setting `IntegrationsAllowPrivateSources` is on, GAP-SEC-14) managed by a tenant administrator and audited. DNS is re-resolved and re-checked at connect time (anti-rebinding); redirects are not followed; only ports 80/443 unless allow-listed. The guard also covers `sql-database` hosts (default ports 1433/5432) and `data-lake` / `azure-blob` / `amazon-s3` `endpointUrl` values. Source hosts (`sftp`, `shared-folder`, `network-drive`) and `sql-database` hosts are by nature internal: loopback, link-local and multicast ranges are always denied (never overridable, GAP-SEC-12); private ranges are permitted only when the host is on the tenant allow-list and `IntegrationsAllowPrivateSources` is on; SFTP may use any port, SMB uses 445, SQL its provider port. Managed identity (Azure) and IAM-role (AWS) modes are confused-deputy risks: AWS requires an external id; Azure `ManagedIdentity` is refused for storage accounts not on the operator-managed per-tenant allow-list `IntegrationsManagedIdentityAccounts`. | Must |
| GAP-SEC-02 | **Public upload route.** Token entropy ≥ 256 bits, stored hashed, constant-time compare, per-link and per-IP rate limits, no tenant data in any response, `Cache-Control: no-store`, audited (§8.7). | Must |
| GAP-SEC-03 | **Archive safety.** Limits in §8.1 enforced before extraction, streaming (no full in-memory expansion), temp files in a tenant-scoped directory removed on completion or failure. | Must |
| GAP-SEC-04 | **CSV and export injection.** Any CSV produced by the platform (batch report, audit export) neutralises cells beginning `=`, `+`, `-`, `@`, tab or carriage return. | Must |
| GAP-SEC-05 | **File-type verification** uses content sniffing in addition to the extension and declared content type, for every source (`PIPE-05`). | Must |
| GAP-SEC-06 | **Credential scope.** A connector can only reference environment variables of its own tenant; the server resolves the name at use time and never copies the secret into the connector record, job payload, delivery record or log. | Must |
| GAP-SEC-07 | **Test endpoints** never return provider error bodies, stack traces, tokens or file names from the external system; they return the reason codes of §10.2 and a fixed message. | Must |
| GAP-SEC-08 | **Client display.** The client never stores a secret, client secret, link URL or token in `localStorage`, `sessionStorage`, the query cache, logs, analytics or the DOM after the one-time panel is dismissed (`UI-07`). | Must |
| GAP-SEC-09 | **Dependency gate.** Each connector task runs the dependency vulnerability scan (`RISK-10`); a high or critical finding blocks the merge. | Must |
| GAP-SEC-10 | **Tenant kill-switch.** A tenant administrator can disable all outbound deliveries for the tenant in one action (a tenant setting `IntegrationsOutboundEnabled`, default `true`); disabled deliveries stay `Queued` and resume when re-enabled. | Should |
| GAP-SEC-11 | **Submitter binding (Phase 1 HLR §3).** Every non-interactive channel (shared folder, network drive, SFTP, cloud storage, SharePoint, OneDrive, Google Drive, REST API by API client, mobile link) binds each document to the tenant and to its connection (`sourceConnectorId`), which is the allow-listed submitter: only a configured, enabled connection can ingest. Documents from any path not bound to a connection (for example a future Email channel with an unrecognised sender) are `sourceTrust = Unrecognised`, are routed to human review and are never eligible for Straight Through Processing. The document read model carries `sourceTrust` (`Trusted` \| `Unrecognised`). | Must |
| GAP-SEC-12 | **Non-overridable platform deny list.** Operator-managed `IntegrationsPlatformDenyCidrs` (platform VNet ranges, `169.254.169.254`, `fd00:ec2::254`, `168.63.129.16`, loopback) can never be allow-listed by a tenant; tenant allow-list entries may only name addresses outside it. | Must |
| GAP-SEC-13 | **Mounted paths and integrated identity.** `shared-folder` roots resolve only under operator-defined `IntegrationsMountRoots[tenant]`; `Integrated` credential mode (service identity) only for operator-allow-listed hosts. A tenant can never read another tenant's storage or the platform's own shares. | Must |
| GAP-SEC-14 | **Test route as scanner.** Per-tenant caps: 50 connections, 30 tests per minute. Private-range source hosts require the operator setting `IntegrationsAllowPrivateSources`. Failure detail is limited to the §10.2 codes. | Must |
| GAP-SEC-15 | **DNS rebinding for SDK connectors.** SQL, SMB, SFTP and Graph connections MUST connect to the IP literal validated by the egress guard while keeping the original name for TLS and SNI. A connector whose provider cannot do so records the residual risk in its task card and relies on the platform deny list (GAP-SEC-12). | Must |
| GAP-SEC-16 | **SQL connection strings.** Only an allow-list of provider keywords is accepted. Rejected: `Authentication=Active Directory Managed Identity` and `Default`, unix-socket hosts, `Passfile`, `SslCertificate`, `SslKey`, `RootCertificate`, `Failover Partner`, multiple hosts, `Data Source=np:`. | Must |
| GAP-SEC-17 | **Cloud-account confused deputy.** AWS `roleArn` must not belong to a platform account (`IntegrationsForbiddenAwsAccounts`); the external id is at least 32 characters (platform-generated preferred). Azure `ManagedIdentity` is refused for storage accounts not on `IntegrationsManagedIdentityAccounts`. | Must |
| GAP-SEC-18 | **Public upload hardening.** Verify the token before reading the body; cap the pre-authentication body at 1 MiB; per-IP limits use a configured trusted-proxy list for `X-Forwarded-For`; the link `url` is built from `Integrations:AppBaseUrl`, never from the request Host header; the `Idempotency-Key` replay store is persisted per link for 24 h; a duplicate-content rejection reveals no more than any other `FILE_REJECTED` (no hash oracle) and does not decrement `remainingUses`. | Must |
| GAP-SEC-19 | **Archive and request size.** The 200 MB and 100:1 limits apply to actual decompressed bytes with abort, not declared sizes; encrypted, symlink and duplicate-name entries are rejected; the request is streamed (no buffering) and capped by `maxRequestMb` (default 500). | Must |
| GAP-SEC-20 | **No secrets in URLs.** A configured `url` or `endpointUrl` must not contain a query string or user-info; query-string API keys are limited to the `ApiKey` query authentication type, redacted everywhere. | Must |
| GAP-SEC-21 | **PII in delivery records.** `bodyPreview` and `request_redacted` mask mapped `data` values by default (a rule with `mask: false` opts out), live no longer than `PayloadDays` and are purged with the payload and on document deletion. The append-only audit store is purged only by a separate maintenance role at retention end. | Must |
| GAP-SEC-22 | **Clocks and patterns.** Leases, `not_before`, rate limits and link expiry use the database clock. Every schema `pattern` is written ECMAScript-style (`^…$`, no `\z`, no inline flags) so the client and the server evaluate the same expression. All patterned text fields are single-line: the server rejects any value containing a line break before matching (so a trailing newline cannot pass `$`), and evaluates patterns with a match timeout of 100 ms or a non-backtracking engine. File-name globs use a linear-time matcher. | Must |

---

## 12. Default values (single list)

| Setting | Default | Range |
|---|---|---|
| Page size | 25 | 1–100 |
| Test rate limit per connection | 1 / 10 s | fixed |
| Schedule interval | 15 min | 5–1440 |
| Delivery timeout (REST) | 30 s | 1–120 |
| Delivery timeout (webhook) | 30 s | 1–120 (`DST-W06`) |
| Retry | 8 attempts, 30 s initial, ×2, cap 1 h, ±20 % jitter | §5.2 |
| `web-upload` max files / request | 20 | 1–50 |
| `batch-upload` max files / request | 100 | 1–500 |
| Max file size | 50 MB | 1–100 MB |
| Upload link lifetime / uses / size | 60 min / 1 / 25 MB | §6.3 |
| API token lifetime | 3600 s | 300–86 400 |
| Batch record retention | 30 days | fixed |
| Revoked API client listing | 90 days | fixed |
| Delivery concurrency per destination | 4 | 1–32 |
| Per-connector defaults not listed here (`minFileAgeSeconds`, `maxItemsPerRun`, `maxDepth`, `port`, analytics `flush*` and `maxBatchSize`, `rotationOverlapHours`, archive limits, mobile expiry and use limits) | as defined in the schemas document, which is authoritative for them | per field |

NFR-02 (single delivery ≤ 5 s p95) does not apply to `analytics-platform`, whose latency is `flushIntervalSeconds` plus transport. The platform file-type whitelist is `pdf, docx, png, jpg, jpeg` (lower-case extensions without a leading dot everywhere: policy, `fileTypes`, copy) (Phase 1 HLR §3 Supported Formats) and is published by `GET /integrations/upload-policy`; connector `fileTypes` can only narrow it. TIFF, XLSX, MSG and EML are future formats.

Defaults marked as decisions (file-size limits, file counts, link defaults) are listed in the reconciliation register so a product owner can change them in one place.


---

## 13. Server design resolutions (adopted from the WP-012 / WP-013 gap analysis)

These close gaps found while specifying the server packages; the server WPs (`server-work-packages/`) carry the same wording. Where a WP table of proposals differs, this section wins.

| # | Topic | Resolution |
|---|---|---|
| SR-01 | **Settings route** (`GAP-SEC-01`, `GAP-SEC-10`, `DST-W07`, `SRC-FT04`) | `GET` and `PUT /api/v1/integrations/settings` (`Integration.Manage` plus tenant-administrator role): `{ "outboundEnabled": true, "allowLocalhostRedirects": false, "egressAllowList": [ { "host": "erp.internal.example", "ports": [443], "reason": "…" } ], "version": 1 }`. Audited `integration.settings.updated`. The audited overrides are connector configuration members, accepted only from a tenant administrator with a reason of 10–500 characters: `allowInsecureHttp` + `insecureHttpReason` (`rest-api`, `webhook`, `DST-W07`) `allowUnencryptedConnection` + `unencryptedConnectionReason` (`sql-database`) and `verifyHostKey = false` + `hostKeyOverrideReason` (`sftp`, `SRC-FT04`); names are as in Integrations-Connector-Config-Schemas.md. `GET /settings` also returns `authorizationCodeEnabled` (bool, see SR-07) so the client knows whether `flow = AuthorizationCode` may be offered. |
| SR-02 | **Legacy upload enforcement** (`PIPE-05` vs `PIPE-06`) | The shared validation pipeline (size limit, duplicate detection, malware scan, content sniffing) is applied to `POST /documents/upload` behind a server setting `LegacyUploadEnforcement = ObserveOnly \| Enforce`. Default `ObserveOnly` for one release with a `would_reject` metric; response shapes never change. Switching to `Enforce` is an `api-change` needing product sign-off. Decision INT-D17. |
| SR-03 | **Duplicate semantics** | Duplicate = same tenant and same SHA-256 (`ContentSha256` on the document) as an existing non-failed document. A changed external file (new hash) is a new document, never an overwrite. `SkippedUnchanged` = cursor/version-token skip; `SkippedDuplicate` = hash skip. A ledger hit is honoured only while the referenced document still exists. |
| SR-04 | **Retry accounting** | `attempt` is monotonic; `DeliverySummaryDto.maxAttempts` is the cap of the current cycle (`attemptAtLastManualRetry + retryPolicy.maxAttempts`). The jitter may exceed `maxDelaySeconds` by up to `jitterPercent`. A failed source run is not retried automatically (next schedule or manual sync); transient item failures are retried inside the run up to 3 times. A `FailedPermanent` attempt dead-letters at once. |
| SR-05 | **Health** | `PartiallySucceeded` counts as success for health, failures in `lastError`. The 10 s rate limit applies to `…/test` only; `GET …/health` returns persisted state. Built-in sources start `Unknown` until first use. |
| SR-06 | **Built-in sources** | The tenant's `web-upload`, `batch-upload` and `mobile-upload` sources are provisioned idempotently on the first integration call for the tenant (including `GET /sources`, so their defaults can be edited), `Enabled` with `requiresTest = false` and cannot be deleted (`409 INT-STATE-INVALID`). User-defined sources of those kinds follow `SRC-C03`. |
| SR-07 | **API client bodies** | `POST` `{ name, description?, flow, scopes[], tokenLifetimeSeconds?, redirectUris? }`; `PUT` the same plus `version` (`flow` immutable). All Phase 1 clients are confidential. `test` runs an internal token issuance without secret verification and discards the token. Refresh tokens 30 days, rotating. `/oauth/token`: 30 requests/min per client and per IP. The authorization-code flow is enabled by flag only once a platform sign-in and consent page exist; until then `flow = AuthorizationCode` is `400`. Client names unique per tenant. |
| SR-08 | **Ordering and disabled destinations** | Head-of-line per (document, destination): a later delivery waits until the earlier is `Succeeded`, `DeadLettered` or `Cancelled`. Deliveries to a disabled destination stay `Queued` and resume on enable (as with the kill-switch). `Cancelled` = the document is no longer eligible at attempt time. |
| SR-09 | **Identity and retention** | `eventId` = UUIDv5 with the RFC 4122 DNS namespace `6ba7b810-9dad-11d1-80b4-00c04fd430c8` and the idempotency key as name. Retention defaults: deliveries 365 days, payloads 90 days (frozen at first attempt, encrypted), audit 730 days; configurable. |
| SR-10 | **Mapping details** | `mask` affects log, preview and `bodyPreview` rendering only, never the delivered value. The "classified sensitive" attribute comes from the schema package field; if absent, the delivery task escalates before shipping. Conflicting dotted keys (`a`, `a.b`) are a validation error naming both. Arrays map only to JSON columns for `sql-database`. A present field hidden by `showWhen` is rejected. |
| SR-11 | **Destination specifics** | `data-lake` key = rendered path template with `.<first 16 hex of idempotency key>` inserted before the extension unless the template contains `{idempotencyKey}`; the key is stored as object metadata; an existing object with the same metadata is a no-op success, without it a permanent `TARGET_REJECTED`. `sql-database` tiebreaker: the row stores the idempotency key and the upsert applies only when the incoming `approvalVersion` ≥ the stored one. `analytics-platform` ships one generic SQL-warehouse reference adapter plus the versioned adapter contract. `rest-api` requires HTTPS and `sql-database` requires an encrypted connection, each with the same audited override as webhooks. |
| SR-12 | **Reason codes** | Add `EGRESS_BLOCKED` ("Host is not permitted by the egress policy.") and `SCAN_UNAVAILABLE` to §10.2 and §10.3. `EMPTY_FOLDER` is informational on a passed check and never fails a test. |
| SR-13 | **Rate limits** | Counters (test route, public upload, token endpoint) live in the database or a shared cache; per-process limiters are not acceptable on multi-node deployments. |
| SR-20 | **Operator-gated settings** | Configuration that needs an operator setting (private source hosts, mount roots, integrated identity, managed-identity or AWS accounts, `AuthorizationCode` flow) and is refused returns `400 INT-VALIDATION` with `field` = the offending member and the fixed message "Not permitted by your administrator's policy." No detail about the policy is returned. |
| SR-21 | **Existing documents and dry run** | Documents created before this feature (`sourceKind = Unknown`) have `sourceTrust = Trusted` (authenticated interactive uploads). A destination `dryRun` requires `Integration.Manage`, an eligible document and an `sql-database` destination; the destination need not be `Enabled`. |
| SR-19 | **Load reference and unknown links** | An unknown upload-link id writes a platform security log line and a counter, not a tenant audit row. NFR measurements use the reference environment: application 4 vCPU / 8 GB, PostgreSQL 16 4 vCPU / 16 GB. NFR-05 is a Wave 8 soak measurement. |
| SR-14 | **Mobile upload ownership** | T-109 owns link lifecycle and the public route behind an `IUploadLinkIngestor` seam; T-203 owns the connector registration, built-in source and ingestor. The supplier reference is stored in `sourceLocation`. |
| SR-15 | **Names** | Connection names are unique per tenant and direction (a source and a destination may share a name). `referencedBy.kind` is `source` or `destination`. |
| SR-16 | **Unsupported content** | Google-native files and shortcuts: `SkippedUnsupported`. Archive-tier blobs: `Failed` with `DOWNLOAD_FAILED`. Personal drives: refused at save (SR / §8.11). |
| SR-17 | **Contract citations** | The 60-second revocation target (§6.1) is an unnumbered contract requirement. The parent requirement's create-source example shows `status` and `secretFingerprint`; the shapes in §4.1 govern and the example is informative. |
| SR-18 | **Approval version and lifecycle events** | The server task T-110 adds `ApprovalVersion` and an additive observer seam on the status write path that the delivery scheduler consumes; the lifecycle model is not otherwise changed (`PIPE-02`). If more than one write path exists the task escalates (`TF-06`). |
