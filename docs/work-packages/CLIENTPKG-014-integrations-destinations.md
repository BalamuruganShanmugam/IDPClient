# CLIENTPKG-014 Integrations Destinations

## Enterprise Work Package

### Status

Draft Baseline

- Task: T-403 (REQ-INTEGRATIONS-001-TF §6). Depends on CLIENTPKG-012 (foundation, shell and **every shared primitive**), CLIENTPKG-013 (`TestConnectionDialog` pattern; it reuses the 012 `TestResultPanel`), CLIENTPKG-015 (the Create and Rotate variable dialog bodies behind the 012 `VariableDialogsProvider`) and server task T-107.
- Normative sources: `docs/integrations/Integrations-API-Contract.md` (the "contract", v1.0 as amended: §1.2, §3.1, §5, §7.1 to §7.4, §10, SR-01, SR-04, SR-08, SR-10, SR-11, SR-20, SR-21), `docs/integrations/REQ-INTEGRATIONS-001-Requirements.md` §6, §9, §12.4, `docs/integrations/Implementation-Completeness-Contract.md` (the "ICC"), `docs/integrations/Integrations-Connector-Config-Schemas.md` (per-connector fields; the form is schema-driven per contract §3.1).
- Implementation starts with the Context Gate (`AGENTS.md`). Nothing here authorises reading `src/**` before `CONTEXT READY`.
- CLIENTPKG-012 is the single owner of every shared primitive, the four convention tables (URL state, drawer and dialog sizes, test-ID prefixes, canonical copy, 012 §7.8) and the `ConnectorForm` extension points (012 §10.8). This package **uses** them by name and states only deltas. Where this document and the contract differ the contract wins; points still open are in **Contract gaps found** (end of file).

### Objective

Deliver the **Destinations** tab of the Integrations screen (SCR-013): operators configure where approved results go, test and enable a destination, see per-destination delivery health, inspect every delivery attempt with redacted request and response detail, replay failed deliveries, and preview the SQL a database destination would run.

Business goal: approved data leaves the platform only through a configured, tested, observable destination, and a failed delivery is never silent.

### Scope

#### Included
- Destinations tab content at `/integrations?tab=destinations`: card grid, toolbar (search, filters, sort), pager
- Destination card: connector, detail, status pill, last delivery time, delivery counters (delivered, failed, dead-lettered, queued), event types, health error line, server `warnings[]`, actions Test connection, Edit, View deliveries, Enable or Disable, Delete
- Add destination: `ConnectorPickerDialog` (five destination types) then `ConnectorForm` in an `IntegrationDrawer` (size `form`)
- The full `MappingEditor` body (replaces the 012 baseline in place): rows, path autocomplete from `GET /integrations/document-types`, rule options, JSON view, errors by key, payload preview, `mappingVersion` display and idempotency-key warning
- `documentTypes` field override, fixed `retryPolicy` component (top-level body member), override fields for plain HTTP and unencrypted connections (operator-gated)
- Webhook signing-secret rotation entry (opens the 012 `openRotate`; overlap is a field of that dialog, contract §6.2)
- Test connection (012 `TestResultPanel`), Enable, Disable, Delete (contract §5.2 rule)
- Deliveries view at `/integrations?tab=destinations&view=deliveries&destination=<destinationId>`: filters, table, detail drawer (size `wide`) with attempts timeline and redacted request and response previews, per-row Retry for `Failed` and `DeadLettered` only, polling of in-flight deliveries
- "Deliver a document" with the `force` confirmation; SQL dry-run preview (`sql-database` only)
- Tenant kill-switch indicator (GAP-SEC-10, read through `GET /integrations/settings`)
- Extension point for the reconciliation summary (not implemented)

#### Excluded
- Sources, batch upload, mobile links (CLIENTPKG-013); public upload page (CLIENTPKG-016)
- Shell, tab bar, `apiRoutes`, bearer auth, envelope parsing, `ConnectorForm`, `ConnectionStatusPill`, `ConfirmDialog`, `OneTimeSecretPanel`, `WriteOnlySecretInput`, `TestResultPanel`, `ConnectorPickerDialog`, `IntegrationDrawer`, `ActionMenu`, `CardGrid`, `IntegrationsTable`, `Pager`, state primitives, toasts, formatters, copy mechanism, query-key conventions, test-ID convention, permission gating, `checkbox` and `radio-group` primitives (all CLIENTPKG-012)
- Environment-variable dialog bodies (CLIENTPKG-015)
- Reconciliation summary UI (Hardening wave; see Follow-On Readiness)
- Any settings UI: the client never calls `PUT /integrations/settings` in Phase 1 (no kill-switch toggle, no egress allow-list editor)
- Bulk retry, cancelling a delivery, exporting deliveries or audit (`GET /integrations/audit/export`), delivery charts
- Editing the document-type schema; server-side mapping execution
- Any server, database or connector-engine logic

### Business Requirements

#### User Story 1
As an integration administrator, I want to add a destination and prove it works before enabling it, so that approved data never goes to an unverified endpoint.

#### User Story 2
As an operator, I want to see delivered, failed, dead-lettered and queued counts per destination and drill into a failed delivery, so that I can fix the cause and replay it.

#### User Story 3
As an integration administrator, I want to define exactly which extracted fields are sent and see a preview, so that no unmapped data leaves the platform (DST-C08, DST-C09).

#### User Story 4
As a security officer, I want plain-HTTP endpoints blocked unless a tenant administrator records a reason, and signing secrets rotated without ever being displayed, so that data in transit and credentials stay protected.

### Functional Requirements

| ID | Requirement |
|---|---|
| FR-014-01 | The Destinations tab lists `GET /api/v1/integrations/destinations` as cards, server-paged (`pageSize` 24), with search `q`, filters `kind` (repeatable), `state`, `health`, and sort `name:asc` (default), `createdAtUtc:desc` or `lastDeliveryAtUtc:desc` (contract §1.2 sortable fields). |
| FR-014-02 | Each card shows the destination name, connector display name, server-composed `detail`, status pill (012 `ConnectionStatusPill`), last delivery time or "No deliveries yet", the four counters, event types, the health `lastError` summary when `Degraded` or `Failed`, and every `warnings[]` message. |
| FR-014-03 | Card footer: Test connection (`canTest`), Edit (`canManage`), View deliveries (`canRead`), and the `ActionMenu` "More actions for {name}" with Enable or Disable and Delete (`canManage`) plus "Preview SQL" for `sql-database` (`canManage`). Enable is disabled with `canon.enableDisabled` when `requiresTest`; Delete is disabled with `canon.deleteDisabled` when `Enabled`. |
| FR-014-04 | Counter chips link to the deliveries view prefiltered: Delivered, `Succeeded`; Failed, `Failed`; Dead-lettered, `DeadLettered`; Queued, `Queued` and `InProgress`. |
| FR-014-05 | Add destination opens `ConnectorPickerDialog` (`direction="destinations"`) then the `ConnectorForm` drawer. Create is `POST /destinations` with `retryPolicy` as a top-level member; the result is `Disabled`; the success toast offers "Test connection" and shows the first `warnings[]` message when present. |
| FR-014-06 | Edit loads `GET /destinations/{id}`, sends `PUT` with `version`, and handles `409 INT-VERSION-CONFLICT` with the 012 §11.9 banner. `kind` is read-only. |
| FR-014-07 | The `mapping` widget edits `configuration.mapping` per contract §7.4: key grammar, path roots, rule members, 200 entries. Server errors arrive as `configuration.mapping["<key>"]` (and `…["<key>"].path`) and are shown on the offending key. |
| FR-014-08 | Event types use the schema `items.enum` through the 012 multiselect; the `mapping` editor receives them as context. After a save, `warnings[]` of the response is shown (contract §7.1). |
| FR-014-09 | The `documentTypes` override offers the tenant's document types from `GET /integrations/document-types`; empty means all. |
| FR-014-10 | While the mapping differs from the saved one, the editor shows `mappingVersion` and a warning that saving creates the next version and changes the idempotency key. |
| FR-014-11 | For `webhook`, a user who may rotate secrets opens the 012 rotate dialog for the signing-secret variable from the credential row (`renderRoleActions`); the value is never displayed. |
| FR-014-12 | The override fields `allowInsecureHttp` + `insecureHttpReason` (`rest-api`, `webhook`) and `allowUnencryptedConnection` + `unencryptedConnectionReason` (`sql-database`) are schema fields; this package renders them as operator-gated controls (editable only with `canSecret`), adds the warning text and blocks a plain `http://` URL while the override is off. |
| FR-014-13 | Test connection calls `POST …/test` and renders the 012 `TestResultPanel`; a failed test is a normal result; `429` shows the canonical countdown. |
| FR-014-14 | Enable calls `POST …/enable`; Disable and Delete require a confirmation naming the destination. Delete states that queued deliveries become Cancelled (contract §5.2). |
| FR-014-15 | The deliveries view lists `GET …/deliveries` with filters `status` (repeatable), `documentId`, `fromUtc`, `toUtc` (both inclusive, on `createdAtUtc`), default sort `createdAtUtc:desc`, `pageSize` 25. Filters and `page` live in the URL; sort and the open drawer do not. |
| FR-014-16 | Selecting a row opens a drawer from `GET …/deliveries/{deliveryId}` with summary fields and the attempts timeline; request and response previews are shown as received and never un-redacted. |
| FR-014-17 | Retry is offered only for `Failed` and `DeadLettered`, needs confirmation, calls `POST …/retry` and reports the new attempt number. |
| FR-014-18 | Deliveries that are `Queued`, `InProgress`, or `Failed` with `nextAttemptAtUtc` within 60 s are polled every 5 s while the page is visible; polling stops when none remain and pauses after three consecutive poll failures. |
| FR-014-19 | "Deliver a document" calls `POST …/deliver` with `{ documentId, eventType? }`; a `200` (a `DeliveryDto`, already delivered) leads to a force step that sends `force: true` and a required `reason` of 10 to 500 characters. |
| FR-014-20 | For `sql-database`, "Preview SQL" calls `POST …/deliver` with `dryRun: true` and shows `statement` and `parameters[]` (masked values as received); no delivery is created and the destination need not be `Enabled`. |
| FR-014-21 | When `outboundEnabled` is `false` a banner states that deliveries are paused; it is visible to every user with `Integration.Read`. |
| FR-014-22 | Every screen has loading, empty, error, success, partial, forbidden and timeout handling as in the State Matrix; all strings come from the copy table or the 012 canonical keys; all timestamps render in the user's locale from UTC values. |

### Client Contract

#### URL state

Defined by 012 §7.8 Table 1; this package adds nothing to it. Drawers, dialogs and wizards are **never** in the URL.

| View | URL | Parameters (owner 014) |
|---|---|---|
| Card grid | `/integrations?tab=destinations` | `kind` (repeatable), `state`, `health`, `q`, `page` |
| Deliveries | `/integrations?tab=destinations&view=deliveries&destination=<destinationId>` | `status` (repeatable), `documentId`, `fromUtc`, `toUtc`, `page` |

Sort selections (card sort, deliveries Created) are component state; they reset on reload and tab change because Table 1 lists no `sort` parameter. `view=deliveries` without a GUID in `destination` is replaced by the card grid. A `destination` answered with `404 INT-NOT-FOUND` shows the not-found state with "Back to destinations". Browser Back from the deliveries view returns to the card grid. Closing a drawer or dialog returns focus to its opener.

#### Permission matrix

Permissions come from 012 `useIntegrationPermissions()` (`canRead`, `canManage`, `canTest`, `canSecret`).

| Control | Visible and enabled when | Otherwise |
|---|---|---|
| Tab, cards, deliveries view, drawer, kill-switch banner | `canRead` | Forbidden state |
| Add, Edit (save), Enable, Disable, Delete, Retry, Deliver, Preview SQL | `canManage` | Hidden |
| Test connection | `canTest` | Hidden |
| Rotate signing secret; editing the override fields | `canSecret` (and the tenant-administrator role, contract §1.4) | Rotate hidden; override fields shown read-only |

The server stays the authority (`403 INT-FORBIDDEN` is handled wherever a mutation exists).

#### Navigation flow

```text
/integrations?tab=destinations
  ├─ Add destination → ConnectorPickerDialog → drawer (create) → save → card (Disabled) → toast "Test connection"
  ├─ Card: Test connection → test dialog → [Enable now]
  ├─ Card: Edit → drawer (edit) → save → (server may disable)
  ├─ Card menu: Enable | Disable (confirm) | Delete (confirm) | Preview SQL (sql-database)
  └─ Card: View deliveries / counter chip
       → ?tab=destinations&view=deliveries&destination=<id>[&status=...]
            ├─ row → detail drawer → Retry (confirm)
            └─ Deliver a document → (already delivered?) → force step
```

### API Contract

Types are in the next section. Status codes follow contract C-07 and §10.1. `integrationsHttp` adds `Authorization: Bearer` and `X-Correlation-Id` (012 §8.2). `*` = repeatable parameter, serialised as repeated keys. `apiRoutes.integrations.destinations` members used: `list, catalog, detail(id), test(id), enable(id), disable(id), deliver(id), deliveries(id), delivery(id, deliveryId), retryDelivery(id, deliveryId), health(id)`; also `apiRoutes.integrations.settings` and `apiRoutes.integrations.documentTypes` through the 012 hooks.

| Method | Route (`/api/v1/integrations` + ...) | Permission | Contract | Request | Success | Codes handled |
|---|---|---|---|---|---|---|
| GET | `/destinations/catalog` | Read | §3 | none | `200 CatalogEntry[]` | 401, 403 |
| GET | `/destinations` | Read | §1.2, §5.1 | `page,pageSize,sort,kind*,state,health,q` | `200 Paged<DestinationSummaryDto>` | 400, 403 |
| GET | `/destinations/{destinationId}` | Read | §5.1 | none | `200 DestinationDto` | 403, 404 |
| POST | `/destinations` | Manage | §4.2, §5.2 | `CreateDestinationRequest` | `201 DestinationDto` (with `warnings`) | 400 with `errors[].field` (including SR-20 policy refusals), 403, 409 `INT-NAME-CONFLICT` |
| PUT | `/destinations/{destinationId}` | Manage | §1.3, §5.2 | `UpdateDestinationRequest` | `200 DestinationDto` | 400, 403, 404, 409 `INT-VERSION-CONFLICT`, `INT-NAME-CONFLICT` |
| DELETE | `/destinations/{destinationId}` | Manage | §5.2 | none | `204` | 403, 404, 409 `INT-STATE-INVALID` (not Disabled, or a delivery `InProgress`) |
| POST | `/destinations/{id}/test` | Test | §4.2 | empty | `200 TestResultDto` | 403, 404, 429 + `Retry-After` |
| POST | `/destinations/{id}/enable`, `/disable` | Manage | §2.2 | empty | `200 DestinationDto` | 403, 404, 409 `INT-TEST-REQUIRED` (enable) |
| POST | `/destinations/{id}/deliver` | Manage | §5.2, SR-21 | `DeliverRequest` | `202 DeliverAcceptedDto`; `200 DeliveryDto` (already delivered, no `force`); `200 DryRunResultDto` (`dryRun`) | 400, 403, 404, 409 `INT-DOC-NOT-ELIGIBLE`, `INT-STATE-INVALID` |
| GET | `/destinations/{id}/deliveries` | Read | §5.3 | `page,pageSize,sort,status*,documentId,fromUtc,toUtc` | `200 Paged<DeliverySummaryDto>` | 400, 403, 404 |
| GET | `/destinations/{id}/deliveries/{deliveryId}` | Read | §5.3 | none | `200 DeliveryDto` | 403, 404 |
| POST | `/destinations/{id}/deliveries/{deliveryId}/retry` | Manage | §5.3 | empty | `200 RetryAcceptedDto` | 403, 404, 409 `INT-STATE-INVALID` |
| GET | `/destinations/{id}/health` | Read | §4.1 | none | `200 HealthDetailDto` | 403, 404 |
| GET | `/settings` | Read | §1.4, SR-01 | none | `200 IntegrationSettingsDto` | 403 (012 hook; `404` is `{ supported: false }`) |
| GET | `/document-types` | Read | §7.4 | none | `200 DocumentTypeDto[]` | 403 (012 hook) |

Also consumed (owned elsewhere): `GET /integrations/environment-variables` (credential pickers, 012); `GET /api/v1/documents` and `GET /api/v1/documents/{documentId}/extraction` (sample and document lookup, CLIENTPKG-006/011). The dry-run `200` is told apart from the already-delivered `200` by the request (`dryRun` was sent) and by the presence of `statement`.

### TypeScript models

Files `src/features/integrations/models/destinations.models.ts` and `mapping.models.ts`. Shared types come from CLIENTPKG-012 §9: `ApiError`, `ApiResponse<T>`, `Paged<T>`, `ListParams`, `ConnectorId`, `CatalogEntry`, `CredentialRole`, `ConnectionState`, `HealthStatus`, `Health`, `HealthLastError`, `TestResultDto`, `ReasonCode`, `IntegrationSettingsDto`, `DocumentTypeDto`, `DocumentTypeField`, `EnvironmentVariableType`. Nullability follows contract §1.2: members shown as `null` in the contract are nullable, every other member is non-null; the three members marked below are the exceptions (open gap G-014-05).

```ts
export type DestinationConnectorId = Extract<ConnectorId, 'rest-api' | 'webhook' | 'sql-database' | 'data-lake' | 'analytics-platform'>;
export type DestinationEventType = 'document.approved' | 'document.completed' | 'document.failed' | 'document.status-changed';
export type DeliveryStatus = 'Queued' | 'InProgress' | 'Succeeded' | 'Failed' | 'DeadLettered' | 'Cancelled';
export type DeliveryAttemptStatus = 'Succeeded' | 'FailedRetryable' | 'FailedPermanent';
export type TransportStatus = 'Http' | 'Sql' | 'ObjectStore' | 'Batch';

export interface DeliveryCounters { delivered: number; failed: number; deadLettered: number; queued: number }
export interface DestinationWarning { code: string; message: string }
export interface RetryPolicyDto {
  maxAttempts: number;          // 1..20, default 8
  initialDelaySeconds: number;  // 5..3600, default 30
  backoffFactor: number;        // 1.0..5.0, default 2.0
  maxDelaySeconds: number;      // 30..86400, default 3600
  jitterPercent: number;        // 0..50, default 20
}

export interface DestinationSummaryDto {
  destinationId: string; name: string; kind: DestinationConnectorId; category: 'Delivery';
  state: ConnectionState; requiresTest: boolean; detail: string; health: Health;
  lastDeliveryAtUtc: string | null;          // exception: null before the first delivery (gap G-014-05)
  counters: DeliveryCounters; eventTypes: DestinationEventType[]; mappingVersion: number;
  warnings: DestinationWarning[];
  version: number; createdAtUtc: string; updatedAtUtc: string;
}
export interface DestinationDto extends DestinationSummaryDto {
  description: string | null;
  configuration: Record<string, unknown>;
  credentials: { role: string; variableName: string; fingerprint: string }[];
  retryPolicy: RetryPolicyDto;
}
export interface CreateDestinationRequest {
  name: string;                           // 1..80
  description?: string;                   // 0..500
  kind: DestinationConnectorId;
  configuration: Record<string, unknown>;
  credentials: Record<string, string>;    // role -> environment variable name; hidden roles absent
  retryPolicy?: RetryPolicyDto;           // top-level, full replace, omitted on create = defaults (contract §5.2)
}
export interface UpdateDestinationRequest extends CreateDestinationRequest { version: number }
export interface DestinationListParams {
  page: number; pageSize: number;
  sort: 'name:asc' | 'createdAtUtc:desc' | 'lastDeliveryAtUtc:desc';
  kind?: DestinationConnectorId[]; state?: ConnectionState; health?: HealthStatus; q?: string;
}

export interface DeliverySummaryDto {
  deliveryId: string; documentId: string; documentName: string; eventType: DestinationEventType;
  status: DeliveryStatus; attempt: number; maxAttempts: number;       // maxAttempts is the cap of the current cycle (SR-04)
  responseCode: number | null; latencyMs: number | null;              // exception: null before the first attempt (gap G-014-05)
  lastAttemptAtUtc: string | null;                                    // exception: same
  nextAttemptAtUtc: string | null; errorSummary: string; createdAtUtc: string;
}
export interface DeliveryAttemptDto {
  attemptNumber: number; status: DeliveryAttemptStatus; startedAtUtc: string; latencyMs: number;
  transportStatus: TransportStatus; responseCode: number; errorDetail: string;
  request: { method: string; url: string; headers: Record<string, string>; bodyPreview: string };
  response: { headers: Record<string, string>; bodyPreview: string };
}
export interface DeliveryDto extends DeliverySummaryDto {
  eventId: string; idempotencyKey: string; mappingVersion: number; payloadReference: string; attempts: DeliveryAttemptDto[];
}
export interface DeliveryListParams {
  page: number; pageSize: number; sort: 'createdAtUtc:desc' | 'createdAtUtc:asc';
  status?: DeliveryStatus[]; documentId?: string; fromUtc?: string; toUtc?: string;
}

export interface DeliverRequest { documentId: string; eventType?: DestinationEventType; force?: boolean; reason?: string; dryRun?: boolean }
export interface DeliverAcceptedDto { deliveryId: string; status: DeliveryStatus }
export interface DryRunParameter { name: string; value: string; masked: boolean }
export interface DryRunResultDto { statement: string; parameters: DryRunParameter[] }
export interface RetryAcceptedDto { deliveryId: string; attempt: number; status: 'Queued' }
export interface HealthDetailDto extends Health { consecutiveFailures: number }
```

The attempt members `errorDetail`, `request`, `response` are typed non-null by the contract rule; the UI still renders a missing value as an em dash and a missing request or response as the copy `drawer.noExchange`, so a server that omits them never crashes the drawer (ICC C-02 spirit).

Unknown enum values (ICC C-02): `DeliveryStatus`, `DeliveryAttemptStatus`, `HealthStatus`, `ConnectionState`, `TestResultDto.outcome`, `transportStatus` and `DestinationEventType` render a neutral pill or text with the raw value and never throw. Unknown response members are ignored.

Mapping models:

```ts
export type FieldRuleType = 'string' | 'number' | 'date' | 'boolean';
export interface FieldRule { path: string; type?: FieldRuleType; format?: string; required?: boolean; default?: unknown; mask?: boolean }
export type MappingValue = Record<string, string | FieldRule>;   // max 200 entries
export interface MappingRow { id: string; key: string; path: string; type?: FieldRuleType; format?: string;
  required?: boolean; defaultText?: string; mask?: boolean }      // id is a client id, never sent
export type RuleMember = 'path' | 'type' | 'format' | 'required' | 'default' | 'mask';
export interface MappingIssue { rowId: string | null; key: string | null; member: RuleMember | null;
  severity: 'error' | 'warning'; source: 'local' | 'server'; message: string }
```

### Component Inventory

Wrapper policy (`Syncfusion-Wrappers.md`): raw Syncfusion controls never appear in feature components when a wrapper exists. "Wrapper" = existing wrapper; "Custom" = plain React over wrappers and tokens. The only new `AppForm` primitives this package adds are `autocomplete` (Syncfusion `AutoCompleteComponent`, mapping path) and `date` (`DatePickerComponent`, deliveries filters); both are documented exceptions recorded in the DoD. `checkbox` and `radio-group` come from CLIENTPKG-012 §10.12.

All files under `src/features/integrations/`.

| Component | Responsibility | Props | Kind |
|---|---|---|---|
| `pages/DestinationsTab` | Tab panel; URL state, toolbar, grid, drawers, dialogs | none | `AppPage` content, `AppToolbar`, 012 `CardGrid`, `Pager` |
| `components/destinations/DestinationsToolbar` | Search, Type, State, Health, Sort, Clear, Add | `{ params; sort; onChange; onSortChange; canManage; onAdd }` | `AppToolbar` + `AppForm` |
| `components/destinations/DestinationCard` | One card | `{ destination: DestinationSummaryDto; entry?: CatalogEntry; perms: IntegrationPermissions; onTest; onEdit; onEnable; onDisable; onDelete; onPreviewSql }` | 012 `ConnectionCard` + `ActionMenu` |
| `components/destinations/DeliveryCounters` | Four counter links | `{ destinationId; counters }` | Custom |
| `components/destinations/DestinationFormDrawer` | Create and edit | `{ mode; connectorId; destinationId?; onClose; onSaved(d: DestinationDto) }` | 012 `IntegrationDrawer` (`size="form"`) + `ConnectorForm` with `fieldOverrides`, `afterFields`, `extraPayload`, `extraErrors`, `extraDirty`, `renderRoleActions`, `onValuesChange`, `onConfigDirtyChange`, `mappingContext` |
| `components/shared/MappingEditor` | Replaces the 012 baseline body in place | `MappingEditorProps` (012 §10.8) | Custom rows over `AppForm` |
| `…/mapping/MappingRow`, `MappingRuleOptions`, `PathAutoComplete`, `AddFieldsPopover`, `MappingJsonView`, `MappingPreview` | Parts of the editor | internal | Custom; `PathAutoComplete` uses the new `autocomplete` primitive |
| `components/destinations/DocumentTypesField` | `fieldOverrides.documentTypes` | `FieldRendererProps` | `AppForm` multiselect |
| `components/destinations/OverrideField` | `fieldOverrides` for the four override members | `FieldRendererProps` | `AppForm` toggle / text |
| `components/destinations/RetryPolicyFields` | Fixed retry-policy component, rendered in `afterFields` | `{ value: RetryPolicyDto; onChange; errors }` | `AppForm` fields |
| `components/destinations/RetryScheduleSummary` | Read-only computed delays | `{ policy }` | Custom |
| `components/destinations/SigningSecretAction` | Role action "Rotate secret..." | `{ variableName: string }` | Custom; calls 012 `useVariableDialogs().openRotate` |
| `components/destinations/DestinationTestDialog` | Runs a test, renders the result | `{ destination: DestinationSummaryDto; onClose; onEnable }` | `AppDialog` (`dialogSize="md"`) + 012 `TestResultPanel` |
| `pages/DeliveriesView` | Deliveries view | none | Custom, `AppToolbar`, `IntegrationsTable` |
| `components/deliveries/DeliveriesToolbar` | Filters, Deliver a document, Preview SQL, Refresh | `{ params; onChange; destination; perms; onDeliver; onPreviewSql }` | `AppToolbar` + `AppForm` (`date` primitive) |
| `components/deliveries/DeliveryStatusPill` | Status label and tone | `{ status: DeliveryStatus \| string; nextAttemptAtUtc: string \| null }` | Pure `span.pill p-ok / p-warn / p-bad / p-n` (same classes as `ConnectionStatusPill`) |
| `components/deliveries/DeliveryDrawer` | Detail drawer | `{ destinationId; deliveryId; onClose }` | 012 `IntegrationDrawer` (`size="wide"`) |
| `components/deliveries/AttemptTimeline`, `HttpExchangePreview` | Attempts and previews with redaction guard | `{ attempts; ... }` | Custom |
| `components/deliveries/RetryDeliveryDialog` | Retry confirmation | `{ item: DeliverySummaryDto; destination: DestinationDto; onClose }` | 012 `ConfirmDialog` (`tone: 'neutral'`) |
| `components/deliveries/DeliverDocumentDialog` | Deliver, force step, SQL dry-run mode | `{ mode: 'deliver' \| 'dry-run'; destination: DestinationSummaryDto; onClose }` | `AppDialog` (`dialogSize="md"`) + `AppForm` |
| `components/deliveries/DryRunResult` | Statement and parameters | `{ result: DryRunResultDto }` | Custom |
| `components/destinations/KillSwitchBanner` | Outbound-paused banner | none (reads `useIntegrationSettings()`) | 012 `InlineBanner` |
| `components/deliveries/LiveUpdatesNotice` | "Live updates paused" | `{ onResume }` | 012 `InlineBanner` |
| `components/deliveries/ReconciliationSlot` | Empty extension point | `{ destinationId }` | Custom, renders `null` |

Pure utilities (`utils/`, unit-tested): `evaluateMapping`, `buildPathSuggestions`, `rowsToMapping`, `mappingToRows`, `validateMappingLocal`, `parseMappingErrorField`, `isMappingChanged`, `computeRetrySchedule`, `toContractUtc`, `localDayRangeToUtc`, `redactHeaders`, `redactUrl`, `deriveDeliveryPill`, `isPlainHttpUrl`.

### Uses of CLIENTPKG-012 (no re-definition)

| 012 element | Used for | Delta or note |
|---|---|---|
| `integrationsHttp`, `IntegrationsApiError`, `detailsOf` | Every request | Defaults 30 000 ms JSON, 60 000 ms `…/test` (§8.2) |
| `integrationsKeys.destinations` (`all, catalog, lists, list, detail(id), health(id), deliveries(id,p), delivery(id,deliveryId), reconciliation`), `invalidateAreaDetails`, `integrationsKeys.settings()`, `integrationsKeys.documentTypes()`, `useIntegrationSettings`, `useDocumentTypes`, `useConnectorCatalog('destinations')` | Data layer | §13.2, §13.3; there is no `details()` member |
| `useIntegrationPermissions`, `useListUrlState`, `useIntegrationsTab` | Gating and URL | §7.4, §7.5 |
| `ConnectionCard`, `CardGrid`, `Pager`, `ActionMenu`, `IntegrationsTable`, `LoadingSkeleton`, `EmptyState`, `ErrorState`, `InlineBanner`, `ErrorReference`, `ConnectorIcon`, `useIntegrationToast` | Layout and states | §10 |
| `ConnectorForm` + extension points | Create and edit | §10.8: `fieldOverrides`, `afterFields`, `extraPayload`, `extraErrors`, `extraDirty`, `renderRoleActions`, `onValuesChange`, `onConfigDirtyChange` / `isConfigDirty`, `mappingContext` |
| Conflict banner, error summary, dirty guard, operator-gated refusal handling | Create and edit | §11.8 to §11.10; no copy is restated here |
| `ConfirmDialog` | Disable, Delete, Retry | §10.2; a rejected `onConfirm` shows the error in the dialog |
| `TestResultPanel`, ids `int-test-*` | Test dialog | §10.11 |
| `VariableDialogsProvider` / `useVariableDialogs` (`available`, `openCreate`, `openRotate`) | Rotate signing secret; Create variable from the picker | §10.9; mounted once by the shell |
| `IntegrationDrawer` `size="form" | "wide"`, dialog sizes | Drawers and dialogs | §7.8 Table 2 |
| Canonical copy `canon.*` | Rate limit, forbidden, timeout, network, enable and delete disabled reasons, health and state filter labels | §7.8 Table 4; keys only below |
| Test-ID prefixes `int-dst-`, `int-dstform-`, `int-deliv-` | Test IDs | §7.8 Table 3 |
| Formatters (`formatDateTime`, `formatRelative`, `formatDuration`) | Dates and durations | §18.7 |

Deltas this package owns: `MappingEditor` body replaced in place (same file, same required props, optional `context` and `serverErrors`); two extra `AppForm` primitives (`autocomplete`, `date`).

### Data Layer

Files: `api/destinations.api.ts` (typed function per route), `queries/destinations.queries.ts`, `models/*`, `utils/*`.

#### Keys and hooks

Keys are the 012 `integrationsKeys.destinations.*` members; this package adds only the delivery members already named there and these client keys:

```ts
export const sampleDocumentKeys = {
  list: (p: ListParams) => [...integrationsKeys.all, 'sample-documents', normalizeParams(p)] as const,
  extraction: (id: string) => [...integrationsKeys.all, 'sample-documents', id, 'extraction'] as const,
};
```

Mutation keys: `['integrations', 'destinations', 'mutate', destinationId?]` (012 §13.2).

| Hook | Key | `staleTime` | Refetch | Notes |
|---|---|---|---|---|
| `useDestinations(params)` | `destinations.list(params)` | 15 s | 30 s while visible, `refetchIntervalInBackground: false`, on window focus | `keepPreviousData`, `pageSize` 24 |
| `useDestination(id, enabled)` | `destinations.detail(id)` | 0 | none | Edit drawer and deliveries view (012 §13.1: an edit form starts from the server `version`) |
| `useDestinationHealth(id, enabled)` | `destinations.health(id)` | 0 | on drawer open | Edit drawer only |
| `useDeliveries(id, params)` | `destinations.deliveries(id, params)` | 5 s | function below | `keepPreviousData` |
| `useDelivery(id, deliveryId)` | `destinations.delivery(id, deliveryId)` | 5 s | 3 s while `Queued` or `InProgress` | |
| `useIntegrationSettings()` | `integrationsKeys.settings()` | 60 s | on window focus | 012 hook; `404` is `{ supported: false }` |
| `useDocumentTypes()` | `integrationsKeys.documentTypes()` | 10 min | none | 012 hook; path suggestions and `documentTypes` options |
| `useSampleDocuments(types)` | `sampleDocumentKeys.list` | 60 s | none | Repository list, business status Completed, `pageSize` 20, newest first (gap G-014-07) |
| `useSampleExtraction(id)` | `sampleDocumentKeys.extraction(id)` | 5 min | none | |

Delivery polling function:

```ts
refetchInterval: (query) => {
  if (query.state.errorUpdateCount >= 3) return false;           // paused; LiveUpdatesNotice shown
  const items = query.state.data?.items ?? [];
  const now = Date.now();
  const inFlight = items.some(i => i.status === 'Queued' || i.status === 'InProgress' ||
    (i.status === 'Failed' && i.nextAttemptAtUtc && Date.parse(i.nextAttemptAtUtc) - now <= 60_000));
  if (inFlight) return outboundEnabled === false ? 30_000 : 5_000;
  return items.some(i => i.status === 'Failed' && i.nextAttemptAtUtc) ? 30_000 : false;
}
```

`LiveUpdatesNotice.onResume` calls `refetch()` and resets the error count.

#### Defaults, timeouts, abort

Query defaults are 012 §13.1: `retry` is `isRetryable(error) && failureCount < 2` with delay `1000 * 2^failureCount` ms, `networkMode: 'always'`, queries pass `signal`, a caller abort (`kind: 'aborted'`) is never shown, **no optimistic updates**. Timeouts are the 012 defaults (30 000 ms; `…/test` 60 000 ms); expiry is `kind: 'timeout'`. A mutation that times out has an unknown outcome; copy states this (`error.mutationTimeout`) and the recovery is "Refresh", which invalidates the affected keys. The test mutation is not aborted when its dialog closes; the result then arrives as a toast.

#### Mutations and invalidation (012 rule: own-area lists, `setQueryData` on the detail, nothing else unless stated)

| Mutation | On success | On error |
|---|---|---|
| `useCreateDestination` | invalidate `destinations.lists()`; toast `toast.created` | field errors to the form; `409 INT-NAME-CONFLICT` to Name |
| `useUpdateDestination` | `setQueryData(detail(id))`; patch matching items in `lists()` with `setQueriesData`; invalidate `lists()`; toast `toast.updatedDisabled` when the response `state` is `Disabled` and the previous was `Enabled` | `409 INT-VERSION-CONFLICT` to the 012 banner (host refetches `detail(id)` first) |
| `useDeleteDestination` | `removeQueries(detail(id))`, `removeQueries` of `deliveries(id, *)`, invalidate `lists()` | `409 INT-STATE-INVALID`, message by cause (Copy table) |
| `useEnableDestination` / `useDisableDestination` | `setQueryData(detail(id))`, patch `lists()` items, invalidate `lists()` | `409 INT-TEST-REQUIRED`: toast and invalidate `detail(id)` and `lists()` |
| `useTestDestination` | result held by the dialog; invalidate `detail(id)` and `lists()` | `429` countdown |
| `useRetryDelivery` | invalidate `deliveries(id, *)` and `lists()` | `409 INT-STATE-INVALID`: toast and invalidate `deliveries(id, *)` |
| `useDeliverDocument` | `202`: invalidate `deliveries(id, *)` and `lists()`; `200` already delivered and `200` dry run: no invalidation | `409` inline in the dialog |

A rotation of an environment variable (CLIENTPKG-015) invalidates the connector areas through `invalidateAreaDetails` and `lists()`; that rule is stated in 015. No full-grid skeleton replaces cards on refetch; a mutation disables only the controls of its own card (`useIsMutating` with the mutation key) and sets `aria-busy="true"` on it; cards are keyed by `destinationId`.

### Screens

#### Destinations tab

Layout type: Administration Layout; page type: Management Page (`Page-Layouts.md` §2.2: toolbar, filters, cards, dialogs). Regions top to bottom inside the shell content: kill-switch banner (conditional), partial-state banner (conditional), toolbar, card grid, pagination.

Toolbar order: search (`q`, 300 ms debounce), Type (multiselect of the five destination types), State (select with the canonical labels `canon.state.*`: All states, Enabled, Disabled), Health (select with the canonical labels `canon.health.*`: All health, Active, Degraded, Error, Not yet checked; the query values are `Healthy`, `Degraded`, `Failed`, `Unknown`), Sort (select: Name (A-Z) `name:asc`, Newest first `createdAtUtc:desc`, Last delivery `lastDeliveryAtUtc:desc`), "Clear filters" (shown only when a filter is active), and the single primary action "Add destination" at the right (hidden without `Integration.Manage`).

Card anatomy (`.card`, inside `grid c3`), top to bottom:

1. Header row: connector icon (from `catalogEntry.icon` via the CLIENTPKG-012 icon map; fallback generic icon), destination `name` (heading level 3, truncates with `title`), `ConnectionStatusPill` aligned right.
2. Connector display name (supporting text) and `detail` (monospace, one line, ellipsis, `title` with the full value).
3. `requiresTest` line (warning text, shown only when true): "Test required before it can be enabled." Health error line when `Degraded` or `Failed`: "Last error: {summary}" (single line, `title` full). Warnings: one line per `warnings[]` entry, `{message}` verbatim with a warning icon and the visually hidden prefix "Warning:" (more than one shows the first and a "+{n} more" button that expands the rest). The message text is the server's; `code` is not displayed.
4. Counters block: four links (Delivered, Failed, Dead-lettered, Queued) each "value + label"; a count of 0 renders in muted text; a non-zero Failed uses `--warn`, non-zero Dead-lettered uses `--bad`; plus the link "View deliveries" at the right.
5. Meta row: "Events: document.approved" and "Last delivery {time}" or "No deliveries yet".
6. Footer: buttons Test connection (secondary, `canTest`), Edit (secondary, `canManage`), View deliveries (tertiary, `canRead`), then `ActionMenu` "More actions for {name}" with items in this order: Enable or Disable (`canManage`; Enable disabled with `canon.enableDisabled`, or `canon.enableDisabledNoTest` when the user lacks `canTest`), Preview SQL (`canManage`, only for `sql-database`), Delete (`canManage`, destructive tone, disabled with `canon.deleteDisabled` when `Enabled`). While `useIsMutating({ mutationKey: ['integrations','destinations','mutate', id] })` is above 0 every footer button and menu item of that card is disabled and the card has `aria-busy="true"`; other cards stay usable.

#### Deliveries view

Regions: breadcrumb "Integrations › Destinations › {name} › Deliveries" (links except last), title "Deliveries", subtitle "{name} · {connector display name}", status pill of the destination, kill-switch banner, reconciliation slot (empty), toolbar, grid, pagination, live-updates notice.

Toolbar: Status (multiselect of six), Document ID (text), From and To (date), "Clear filters", right-aligned "Deliver a document" (hidden without Manage; disabled with the reason "Enable this destination first" when `state = Disabled`), "Preview SQL" (`sql-database` only, `canManage`; enabled whatever the destination state, contract SR-21) and "Refresh".

Grid columns (≥ 1280 px): Document (button opening the drawer; shows `documentName`), Event, Status (`DeliveryStatusPill`; for `Failed` a second line "Retry {relative time}" from `nextAttemptAtUtc`), Attempt (`{attempt} / {maxAttempts}`), Response (code, monospace, or "—"), Latency (`812 ms` / `4.2 s` / "—"), Created (`createdAtUtc`, second line "Last attempt {time}" when present; sortable), Error (`errorSummary`, two lines, `title` full), Actions (Retry for `Failed` and `DeadLettered` only). Below 1280 px: Event and Latency columns are hidden and Error moves to a second line inside the Document cell. Sorting: only Created, `createdAtUtc:desc` default and `createdAtUtc:asc`.

Delivery status labels and tones (`deriveDeliveryPill`):

| `DeliveryStatus` | Label | Tone | Notes |
|---|---|---|---|
| `Queued` | Queued | neutral | |
| `InProgress` | In progress | neutral, `busy` | spinner icon, `aria-label` "In progress" |
| `Succeeded` | Delivered | ok | |
| `Failed` | Failed | warn | tooltip "An attempt failed. A retry is scheduled." |
| `DeadLettered` | Dead-lettered | bad | tooltip "Delivery failed permanently or retries are exhausted. Retry it manually." |
| `Cancelled` | Cancelled | neutral | |
| any other string | the raw value | neutral | ICC C-02 |

Attempt status: `Succeeded` → "Succeeded" ok; `FailedRetryable` → "Failed, will retry" warn; `FailedPermanent` → "Failed permanently" bad.

Drawer (`IntegrationDrawer` `size="wide"`, 012 §7.8 Table 2; modal): header = `documentName` + status pill + close; actions row = Retry (when eligible), "Open document" (link to `/documents/{documentId}`, new tab, `rel="noopener noreferrer"`); summary list = Delivery ID, Event ID, Idempotency key (each with Copy), Event type, Mapping version, Payload reference, Created, Last attempt, Next attempt, Attempt `n / max`; then "Attempts" (count) and the timeline, newest first. Each attempt: status dot and pill, "Attempt {n}", start time, latency, `transportStatus`, response code, `errorDetail`, and two disclosure buttons "Request" and "Response" (`aria-expanded`). Request shows `method` and `url` (monospace), a headers table, and `bodyPreview` in a `<pre>` (max height 240 px, scroll); response shows headers and `bodyPreview`. A line under each preview: "Redacted and truncated to 4 KiB." All previews are rendered as text nodes only (never HTML). Defence in depth (`redactHeaders`, `redactUrl`): header values whose name matches `/authori[sz]ation|api[-_]?key|token|secret|signature|cookie|password/i` and are not already `[redacted]` display `[redacted]`; query-string values whose parameter name matches `/key|token|secret|sig|signature|password/i` display `[redacted]`.

### Mapping editor

`MappingEditor` is the 012 `mapping` widget. 012 ships a baseline (012 §11.6); this package replaces its body in place (same file and required props; optional `context: MappingEditorContext` and `serverErrors` per 012 §10.8, passed by `ConnectorForm` through `mappingContext`). Without `context` it behaves as the 012 baseline. It edits `configuration.mapping` (contract §7.4): an object whose keys are destination field names (`.` produces nesting) and whose values are a path string or a field rule. Maximum 200 entries.

**Layout** (top to bottom): header (label from schema `x-ui.label`, default "Field mapping"; counter "{n} of 200"); `Table | JSON` segmented switch; the active view; the Preview panel; the mapping-version line and warning.

**Table view.** An ordered list (`ol`, `aria-label="Field mapping"`) with one block per entry, in insertion order; the editor sits in the 480 px form drawer, so each block stacks its controls: *Destination field* (label "Column" for `sql-database` and `analytics-platform`, otherwise "Field"), *Source path*, then a row of the buttons "Options" and "Remove". Order is not significant and rows cannot be reordered.

- **Add mapping** appends an empty row and focuses its key input. Disabled at 200 rows with the hint "Limit of 200 mappings reached."
- **Add fields…** (shown only when document-type fields are available and at least one `documentTypes` entry is selected) opens a popover with a checklist of the scoped types' extraction fields not yet mapped (checkbox per field, search box, "Select all shown"); **Add selected** appends one row per field with key = `fieldName` (for a table column: `<table>_<column>`) and path = `extraction.<fieldName>` (`extraction.<table>[].<column>`). Duplicate keys get the suffix `_2`, `_3`. Suggestions and the field checklist come from `useDocumentTypes()` (`DocumentTypeDto[]`: `documentType`, `fields[{ name, type, columns? }]`); a `table` field contributes one entry per column.
- **Key input**: free text, trimmed on blur.
- **Source path input**: `PathAutoComplete`. Free text is always accepted. Suggestions open on focus and on typing, filtered case-insensitively by "contains", at most 50 shown, grouped *Extracted fields*, *Document*, *Approval*, *Constant*. Each extracted-field suggestion reads `extraction.invoiceNumber` with the secondary text "string · Invoice" (type, document type). Document group: `document.documentId`, `document.fileName`, `document.documentType`, `document.receivedAtUtc`, `document.sourceKind`, `document.sourceExternalId`. Approval group: `approval.approvalVersion`, `approval.approvedAtUtc`, `approval.approvedBy`. Constant group: one entry `const:` with secondary text "A fixed text value"; choosing it inserts `const:` and keeps focus in the input with the caret at the end. Table columns appear as `extraction.<table>[].<column>` (the value is an array of scalars, one per row, contract §7.4). When the field source is unavailable only the Document, Approval and Constant groups appear (see State Matrix).
- **Options** button per row (`aria-expanded`, `aria-controls`) toggles an inline panel under the row. The button label is "Options" and shows a dot and the suffix "set" when any rule member is set. Fields in the panel:

| Field | Control | Rule | Serialised as |
|---|---|---|---|
| Type | select: "As extracted" (unset), string, number, date, boolean | When the path resolves to a known field, the hint "Detected type: {dataType}" is shown | `type` |
| Format | text | Enabled only when Type is `date`; helper ".NET custom date format, for example yyyy-MM-dd. Leave empty for ISO-8601." Other types: disabled with helper "Format applies to the date type only." | `format` |
| Required | switch | Label "Fail the delivery if this value is missing"; helper "A missing required value fails the delivery permanently (MAPPING_REQUIRED_MISSING) and is not retried." | `required: true` only when on |
| Default | text (number input when Type is `number`, select true/false when `boolean`) | Blank means no default | `default`, typed by Type; omitted when blank |
| Mask in delivery logs | select: "Automatic (mask sensitive fields)" (unset), "Always mask" (`true`), "Never mask" (`false`) | Helper "Applies to delivery logs and previews only. The delivered value is not masked." (contract SR-10) | `mask` |

- **Serialisation** (`rowsToMapping`): a row with only a path serialises to the plain string; a row with any rule member set serialises to `{ path, …members }` containing only members that are set. `required: false`, empty `format`, blank default and unset `mask` are omitted. `mappingToRows` is the inverse and round-trips exactly (unit-tested both ways).
- **Remove** (button, accessible name "Remove mapping {key}") deletes the row and shows an `info` toast "Mapping "{key}" removed." with action "Undo" (8 s). Undo restores the row at its previous index.

**Local validation** (errors block Save; warnings do not):

| Check | Severity | Message |
|---|---|---|
| Key empty | error | "Enter a destination field name." |
| Key repeated (case-sensitive) | error | ""{key}" is already mapped. Each field can be mapped once." |
| Key does not match `^[A-Za-z_][A-Za-z0-9_]*(\.[A-Za-z_][A-Za-z0-9_]*)*$` (contract §7.4) | error | ""{key}" isn't a valid field name. Use letters, digits and underscores, with single dots for nesting." |
| More than 200 rows | error | "A mapping can have at most 200 entries." |
| Path empty | error | "Enter a source path or choose one from the list." |
| Path root not one of `extraction.`, `document.`, `approval.`, `const:` | error | ""{path}" isn't a valid source. Start with extraction., document., approval. or const:." |
| `document.<x>` where `<x>` is not one of the six names; `approval.<x>` not one of the three | error | ""{path}" isn't a known document or approval value." |
| `extraction.` with empty field name or `[]` without a column | error | ""{path}" is incomplete." |
| Format set but Type is not `date` | error | "Format only applies to the date type." |
| Default not parseable as the chosen Type | error | "Enter a default that matches the type ({type})." |
| Key is a dotted prefix of another key (`a` and `a.b`) | error | ""{a}" and "{a.b}" can't both exist in the payload." (contract SR-10: a validation error naming both) |
| `extraction.<field>` not defined in one or more selected document types | warning | ""{field}" isn't defined in {types}. Documents of those types send null." |
| No rows and a data-bearing event type selected | warning | "No fields are mapped. Events are delivered with an empty data object." |

Existence warnings are produced only when the field source is available and `documentTypes` is not empty. The server remains the authority.

**Server errors by key.** `ConnectorForm` routes every server error whose `field` starts with `configuration.mapping` to the editor (012 §11.8). `parseMappingErrorField(field, keys)` accepts the contract §7.4 shapes `configuration.mapping["totals.gross"]` and `configuration.mapping["totals.gross"].path` (the key is the quoted segment, so dotted keys are unambiguous; a trailing `.path|type|format|required|default|mask` is the member). A `field` of any other shape, or a key with no matching row, goes to the "Mapping errors" list. Each server error becomes an issue with `source: 'server'`: it is shown under the row (below the control that matches `member`, default the path input), the row gets `aria-invalid` on that control and `aria-describedby` to the message, and the message is prefixed with the key: ""totals.gross": {server message}". Errors that match no row render in a list above the table ("Mapping errors"). Server issues for a row clear when that row is edited. The form-level error summary lists each as a link that expands the row, scrolls it into view and focuses the control.

**JSON view.** A monospace textarea showing the canonical JSON of the current mapping (2-space indent, rows in table order). "Apply" parses it: invalid JSON → error "This isn't valid JSON." (no parser detail is echoed); the root must be an object whose values are a string or an object with only the members `path, type, format, required, default, mask` (others → ""{key}" has an unknown member "{member}"."); `type` must be one of the four; more than 200 keys → the limit error. On success the rows are replaced and the switch returns to Table. Switching to Table with un-applied text asks nothing and discards it only after the inline notice "Unapplied JSON changes were discarded." The JSON view counts as dirty while its text differs from the canonical JSON.

**Preview** ("Preview payload", collapsible, expanded by default when at least one row exists). The label says "Approximate preview. The server produces the final payload." Sample source select: each of the 20 most recent documents (business status Completed, restricted to the scoped document types when any) as "{fileName} · {documentType}", plus "Placeholder values". With a document the client reads `GET /documents/{id}/extraction` (`fieldName`, `fieldValue`; scalar fields only) and the repository item (`documentId`, file name, `documentType`, received time, `sourceKind`, `sourceExternalId`, `approvalVersion`; `approvedAtUtc` and `approvedBy` are shown as `"<sample approvedAtUtc>"` and `"<sample approvedBy>"`). With placeholders each referenced `extraction.<f>` yields `"<f>"`. `evaluateMapping` then applies §7.4: unresolved path → `default` or `null`; `type` coercion (`string` via `String`, `number` via `Number` on the trimmed text and rejecting `NaN`, `date` to ISO-8601 without milliseconds, `boolean` only for `true`/`false` case-insensitively); coercion failure → `null` with issue MAPPING_COERCION_FAILED; `required` with no value → issue MAPPING_REQUIRED_MISSING; dotted keys nest. `format` is not applied (the output is ISO-8601 with the note "Format "{format}" is applied by the server."). Table paths (`[]`) show a one-element array placeholder (`["<column>"]`) with the issue note "Table values are resolved by the server." (the extraction read model does not define table rows, gap G-014-06). Output is a read-only monospace block (JSON, 2 spaces); each issue is listed below as ""{key}": {message}" with the code. Keys with `mask: true` carry the suffix "(masked in logs)" in the issue list, not in the JSON.

**mappingVersion and the idempotency warning.** In edit mode the editor header shows "Mapping version {mappingVersion}"; in create mode "Mapping version 1 on first save". When `isMappingChanged(initial, current)` (order-insensitive, plain string path equal to `{ path }` rule) is true, a callout with `role="status"` is shown: "Saving a changed mapping creates mapping version {mappingVersion + 1}. The idempotency key includes the mapping version, so a document delivered again after this change creates a new record at the receiver instead of being de-duplicated." The callout is absent in create mode and when the mapping equals the saved one.

### Forms

Fields come from the catalogue `configurationSchema` for the connector (contract §3.1; per-connector detail in `Integrations-Connector-Config-Schemas.md`) and are rendered by 012 `ConnectorForm` with no connector-specific code. Client-side validation of schema keywords, error summary, focus rules, conflict banner, re-test warning and dirty guard are CLIENTPKG-012 §11.5 to §11.10 and are not restated. This package adds only what follows.

#### Fields owned here

| Field | Control | Required | Default | Validation (client) | Error text | Shown |
|---|---|---|---|---|---|---|
| `configuration.eventTypes` | 012 multiselect from the schema `items.enum` and `x-ui.enumLabels` (no override) | yes (schema `minItems`) | `["document.approved"]` | schema | 012 form copy | under the field |
| `configuration.documentTypes` | `DocumentTypesField` override | no | `[]` | each value one of `useDocumentTypes()` names | "Choose document types from the list." | under the field |
| `configuration.mapping` | `MappingEditor` | by schema | `{}` | see Mapping editor | per table | per row and summary |
| `configuration.allowInsecureHttp` / `insecureHttpReason` (`rest-api`, `webhook`) | `OverrideField` | no / yes while the toggle is on | `false` / none | reason 10..500 characters (schema) | "Enter a reason of 10 to 500 characters." | under the field |
| `configuration.allowUnencryptedConnection` / `unencryptedConnectionReason` (`sql-database`) | `OverrideField` | no / yes while on | `false` / none | reason 10..500 | as above | under the field |
| `credentials.<role>` | 012 `CredentialRolePicker` | by role | none | 012 | 012 | under the select |
| `retryPolicy.maxAttempts` | integer | yes | 8 | 1..20 | "Enter a whole number from 1 to 20." | under the field |
| `retryPolicy.initialDelaySeconds` | integer | yes | 30 | 5..3600 | "Enter a delay from 5 to 3600 seconds." | |
| `retryPolicy.backoffFactor` | decimal, step 0.1 | yes | 2.0 | 1.0..5.0 | "Enter a factor from 1.0 to 5.0." | |
| `retryPolicy.maxDelaySeconds` | integer | yes | 3600 | 30..86400 | "Enter a delay from 30 to 86400 seconds." | |
| `retryPolicy.jitterPercent` | integer | yes | 20 | 0..50 | "Enter a percentage from 0 to 50." | |

`name` (1..80), `description` (0..500) and every other schema field are 012.

**Event types.** Rendered by 012 from the schema (the catalogue already limits `webhook` to four values and the other four connectors to `document.approved` and `document.completed`, contract §7.1). There is no client-side duplicate-data warning: the server returns it in `warnings[]` (contract §7.1), shown after save on the card and in the success toast. When no selected event type is data-bearing, `MappingEditor` shows the note "Mapping applies to Document approved and Document completed events only." (it receives `eventTypes` in `mappingContext`) and stays editable.

**Document types.** Options from `useDocumentTypes()`; the value stays a `string[]`. Empty selection shows the placeholder "All document types"; helper "Leave empty to deliver every document type. A document whose type is not selected is skipped without a delivery record." While loading: "Loading document types..." and the field is disabled; on failure a free-text tag input (values trimmed, duplicates ignored) with the notice "Couldn't load document types. Type names exactly as they appear in your schema."

**Retry policy.** A fixed component (not schema-driven, contract §5.2) rendered in `afterFields` inside the Advanced disclosure; its values are merged at the top level of the request body by `extraPayload` as `retryPolicy` (always the full object; full replace on `PUT`); its validation errors go to `extraErrors`; its dirtiness goes to `extraDirty`; server errors `retryPolicy.<member>` map to its fields. `RetryScheduleSummary` follows: "Attempt 1 is sent immediately. Attempt 2 after 30 s, attempt 3 after 1 min, ... attempt 8 after 32 min. Each delay varies by +/-20 % and can be longer than the maximum delay by that margin. A manual retry starts the schedule again. A Retry-After from the receiver can lengthen a delay up to the maximum delay." Delays use contract §5.2 (`min(maxDelay, initialDelay x backoffFactor^(n-2))`), shown in `s`, `min` or `h`, listing at most the first three and the last attempt. When `maxDelaySeconds < initialDelaySeconds` a warning shows: "The maximum delay is shorter than the initial delay, so every retry waits the maximum delay."

**Operator-gated overrides (contract SR-01, SR-11, GAP-SEC-01).** The four override members are ordinary schema properties (toggle with `showWhen` on the reason, in Advanced). `OverrideField` (a `fieldOverrides` entry for each) adds three behaviours: (1) the toggle and the reason are editable only when the user holds `canSecret` (and the tenant-administrator role, contract §1.4); otherwise they render read-only with the helper "Only tenant administrators can change this."; their values are still sent unchanged (the form keeps them), so saving never silently removes an override; (2) while the toggle is on, a warning `InlineBanner` sits under it: for plain HTTP "Events, including extracted business data, will be sent without encryption. The reason you enter is recorded in the audit log."; for an unencrypted database connection "The connection to the database will not be encrypted. The reason you enter is recorded in the audit log."; (3) for `rest-api` and `webhook`, when `configuration.url` starts with `http://` (case-insensitive, `isPlainHttpUrl`) and the toggle is off, the host reports an `extraErrors` entry on `url`: "Plain HTTP isn't allowed. Turn on Allow insecure HTTP under Advanced settings (tenant administrators only), or use an https:// address." and does not submit. The server stays the authority: a `400` on `configuration.url` or on an override member, including the fixed policy refusal `canon.policyRefusal` ("Not permitted by your administrator's policy.", contract SR-20), is shown verbatim by 012 on that field with no extra detail and no suggestion to bypass it.

**Webhook signing secret (contract §6.2, DST-W05).** For `webhook`, `renderRoleActions(role, current)` returns `SigningSecretAction` for the role `secretVariableName` when `current` is set and the user holds `canSecret`: button "Rotate secret..." (accessible name "Rotate signing secret {variableName}"). If `useVariableDialogs().available` is true it calls `openRotate({ name: current, context: 'webhook-signing', onRotated })`; otherwise it renders the 012 fallback link "Rotate in Environment variables". The 015 dialog explains that deliveries are signed with the new secret from the next attempt, offers the optional overlap (`overlapSeconds`, 0 to 86400, during which the previous value stays valid, contract §6.2 and §7.5) and lists every connector using the variable. The credential row shows the current fingerprint ("Fingerprint sha256:9f2c...e71a", 012 §11.7) and never a value. `onRotated` shows the toast "Signing secret rotated for {variableName}. Update your receiver." with the action "Test connection" (saved destination and `canTest`). 015 invalidates the destination detail and list keys.

**Submit.** Footer: "Add destination" or "Save changes" (012 §10.5) and "Cancel"; in edit mode also "Test connection" (`canTest`), disabled while the form is dirty with the reason "Save your changes before testing." (the test runs on the saved version). After a successful save the drawer closes, the toast of FR-014-05 or `toast.updated` is shown (with the first `warnings[]` message as its text when present), and when the response `state` is `Disabled` while the destination was `Enabled`, `toast.updatedDisabled` replaces it (contract §2.2).

### Enable, Disable and Delete

- **Enable** (no confirmation) calls `POST …/enable`; `409 INT-TEST-REQUIRED` shows the 012 mapping (toast, invalidate).
- **Disable** opens `ConfirmDialog` (neutral): title `Disable "{name}"?`, body "Disabling stops delivery to this destination. Deliveries already queued stay queued and resume when you enable it again. Its delivery history is kept." (contract SR-08), confirm "Disable destination".
- **Delete** opens `ConfirmDialog` (destructive): title `Delete "{name}"?`, body "This removes the destination and its configuration. Deliveries that are still queued become Cancelled. Delivery history is kept read-only for the retention period. This can't be undone.", confirm "Delete destination". The menu item is disabled with `canon.deleteDisabled` while the destination is `Enabled`. `409 INT-STATE-INVALID` (a delivery is `InProgress`, or the destination was enabled meanwhile) shows `error.stateDelete` in the dialog.

### Deliver a document and SQL preview

`DeliverDocumentDialog` (dialog size `md`), `mode` = `deliver` (title "Deliver a document") or `dry-run` (title "Preview SQL"):

- **Document**: combobox. Typing 2 or more characters searches the repository by file name (document lookup adapter, gap G-014-07) and lists up to 20 results "{fileName} · {documentType}" (business status Completed); pasting a GUID selects that id directly. Required; a value that is neither a chosen result nor a GUID gives "Choose a document or paste its ID." The result list is `role="listbox"`.
- **Event**: shown only when more than one option exists; options are the destination's `eventTypes` that are `document.approved` or `document.completed`; default `document.approved` when present.
- Buttons "Cancel" and "Deliver" (`deliver`) or "Preview SQL" (`dry-run`).

`deliver` flow: submit sends `{ documentId, eventType }`. `202` closes the dialog and shows the toast `toast.deliverQueued` with action "View" (the deliveries view filtered by `documentId`). `200` (a `DeliveryDto`: the same approval was already delivered, contract §5.2) switches to the **force step**: heading "Already delivered", text "\"{documentName}\" was already delivered to {name}. Delivering it again sends a new event with a new event ID, and the receiver may create a duplicate record. The reason is recorded in the audit log.", required "Reason" textarea (10 to 500 characters, counter, error "Enter a reason of 10 to 500 characters."), buttons "Back" and "Deliver again" (destructive tone). It sends `{ documentId, eventType, force: true, reason }`; `202` as above. `409 INT-DOC-NOT-ELIGIBLE` shows `deliver.notEligible` in the dialog; `409 INT-STATE-INVALID` shows `deliver.notEnabled`. Input is kept on every error.

`dry-run` flow (`sql-database` only; requires `canManage`, an eligible document, the destination need not be `Enabled`; contract §5.2, SR-21): submit sends `{ documentId, eventType, dryRun: true }`. The `200` body `{ statement, parameters[] }` replaces the form with `DryRunResult`: a "Statement" block (`<pre>`, monospace, text only, "Copy statement" button), a "Parameters" table with columns Name, Value, Masked (a masked value is shown exactly as received, with the label "Masked"; the client never unmasks), and the note "Preview only. Nothing was written to the database and no delivery was created." Buttons "Preview another" (back to the form) and "Close". `409 INT-DOC-NOT-ELIGIBLE` shows `deliver.notEligible`; a `400` shows the 012 validation mapping.

### Test connection

`DestinationTestDialog` (dialog size `md`) runs `POST …/test` when it opens and renders the 012 `TestResultPanel` with `resourceKind="destination"` and these owner `actions`: "Enable now" (`int-test-enable`, only when `outcome = Passed`, the destination is `Disabled` and `canManage`), "Edit" (`int-test-edit`, opens the edit drawer), "Test again" (`int-test-again`, disabled during the 429 countdown) and "Close" (`int-test-close`). All states, texts and ids are the shared panel's (012 §10.11): running, Passed, Failed (message or reason sentence, checks up to the failing one), rate-limited (canonical text and countdown) and other errors with `Reference:`. Closing the dialog while the test runs does not abort it; the result then arrives as a toast (`toast.testPassed` or `toast.testFailed`).

### Kill-switch indicator and reconciliation slot

`KillSwitchBanner` renders when `useIntegrationSettings()` returns `{ supported: true, settings.outboundEnabled === false }`: an `InlineBanner tone=warning` with `role="status"`: "Outbound delivery is paused for this tenant. Deliveries stay queued and resume when a tenant administrator turns it back on." It appears above the card grid and above the deliveries toolbar for every user with `Integration.Read` (contract §1.4: `GET /settings` is a Read route). With `supported: false` or `outboundEnabled: true` nothing renders. The client never calls `PUT /integrations/settings`.

`ReconciliationSlot` is mounted in the deliveries view header with `data-testid="int-deliv-reconciliation-slot"` and renders `null`. The Hardening wave replaces its body with a read-only summary fed by `GET /integrations/destinations/{id}/reconciliation?fromUtc&toUtc` (contract §8.4) through the reserved key `integrationsKeys.destinations.reconciliation(id, range)`; no other file changes.

### Security Model

- Authorisation is server-enforced; hiding controls is a convenience (contract §1.4). `403 INT-FORBIDDEN` on any call shows the canonical forbidden copy (`canon.forbidden.read` for a failed read, `canon.forbidden.mutation` for a mutation) and never retries.
- Tenant isolation: the client never sends a tenant id. `404` for another tenant's destination is rendered as not found (contract C-08).
- Secrets: the client holds none. Credentials are variable *names* and fingerprints only. No value is ever requested, displayed, cached or logged by this package; the rotate dialog is CLIENTPKG-015's and follows its secret handling.
- Delivery request/response previews are rendered as text only (no `dangerouslySetInnerHTML`, no URL auto-linking of preview content). Redaction guard (`redactHeaders`, `redactUrl`) is applied on top of the server's redaction and tested with hostile fixtures.
- External links (`Open document`) use `rel="noopener noreferrer"`.
- URL parameters are those of the URL-state table only; `kind` is validated against the five connector ids, `destination` and `documentId` against a GUID pattern, `status` against the six delivery statuses, `fromUtc` and `toUtc` as ISO timestamps; invalid values are dropped.
- Overrides: the plain-HTTP and unencrypted-connection overrides are schema members that only a tenant administrator can change (the client shows them read-only otherwise); the reason is required (10..500 characters) and travels in the save request for audit. The client never hides or pre-empts the server's policy refusal (`canon.policyRefusal`) and offers no way around it.
- Never logged or stored client-side: header values, payload previews, reasons, environment-variable values. Nothing from this package is written to `localStorage`, `sessionStorage`, cookies or the URL except the non-sensitive list filters listed in Routes. No analytics event carries delivery content.
- Dependencies: no new runtime dependency is added by this package (the new `AppForm` primitives wrap Syncfusion components already in the repository).

### Validation Rules

Collected for traceability (details in Forms and Mapping editor):

- Name 1..80; description 0..500; names are unique per tenant case-insensitively (server).
- `eventTypes` non-empty and within contract §7.1; `documentTypes` optional.
- Mapping: at most 200 entries; keys matching `^[A-Za-z_][A-Za-z0-9_]*(\.[A-Za-z_][A-Za-z0-9_]*)*$`, unique, and none a dotted prefix of another; paths rooted at `extraction.`, `document.` (six names), `approval.` (three names) or `const:`; rule members only `path, type, format, required, default, mask`; `type` in `string | number | date | boolean`.
- `retryPolicy` ranges per contract §5.2.
- Override reasons 10..500 characters (schema); force reason 10..500 characters (contract §5.2).
- Filters: `documentId` must be a GUID; `fromUtc ≤ toUtc`; `pageSize` ≤ 100.
- Dates: the local calendar day is converted to UTC by `localDayRangeToUtc`: `fromUtc` = local start of day, `toUtc` = local 23:59:59 of the end day, both ISO-8601 with `Z` and no milliseconds (`toContractUtc`).

### Audit Requirements

The client writes no audit records; the server does (contract §9). The client must produce requests that cause the right events, and tests assert the requests:

| UI action | Request | Server audit action (contract §9.2) |
|---|---|---|
| Save new | `POST /destinations` | `integration.destination.created` |
| Save edit | `PUT` | `integration.destination.updated`; plus `…disabled` with reason `ConfigurationChanged` when applicable |
| Enable / Disable | `POST …/enable`, `…/disable` | `integration.destination.enabled` / `…disabled` |
| Delete | `DELETE` | `integration.destination.deleted` |
| Test | `POST …/test` | `integration.destination.tested` |
| Retry | `POST …/retry` | `integration.delivery.retried` |
| Force deliver | `POST …/deliver` with `force: true, reason` | `integration.destination.deliver-forced` |
| Plain HTTP override | save with `allowInsecureHttp` and `insecureHttpReason` | `integration.override.insecure-http` (reason 10..500) |
| Unencrypted database connection | save with `allowUnencryptedConnection` and `unencryptedConnectionReason` | not named in the contract §9.2 catalogue (gap G-014-02) |
| SQL preview | `POST …/deliver` with `dryRun: true` | none specified (no delivery is created) |

Every request carries `X-Correlation-Id`; the `correlationId` of a failed response is shown as "Reference: {id}" in error text so support can trace it end to end (NFR-10).

### Accessibility

Target WCAG 2.1 AA.

**Structure.** The page heading level 1 is the shell's "Integrations"; the tab panel content starts at level 2 ("Destinations" / "Deliveries"); card names are level 3. Card grid `role="list"`, card `role="listitem"` containing `<article aria-labelledby="int-dst-card-title-{id}">`. Counter chips are links with the accessible name "{value} {label} deliveries for {name}". Every card button has an accessible name that starts with its visible label: "Test connection for {name}", "Edit {name}", "Enable {name}", "Disable {name}", "Delete {name}". Status is conveyed by pill text, never colour alone.

**Table.** The deliveries grid has `aria-label="Deliveries for {name}"`, column headers, `aria-sort` on Created, `aria-rowcount`/`aria-rowindex` on server paging, and `aria-busy` while refetching. Each row's Document cell is a `button` (accessible name "{documentName}, {status}, attempt {n} of {max}") that opens the drawer. The Retry button name is "Retry delivery of {documentName}".

**Dialogs and drawer.** All use `AppDialog` with `role="dialog"`, `aria-modal="true"`, `aria-labelledby` the title, `aria-describedby` the lead text; focus is trapped; initial focus: first invalid or first field for forms, Cancel for destructive confirmations, the heading for the drawer; focus returns to the opener on close. If the opener no longer exists (a deleted card, a Retry button that disappears after status changes) focus goes to: the next card's title, else the "Destinations" heading; for the drawer, the row's Document button, else the grid heading.

**Mapping editor.** Ordered list labelled "Field mapping"; each input has a label (visually hidden in rows: "Destination field for row {n}", "Source path for row {n}"); Options button `aria-expanded` and `aria-controls`; the autocomplete uses `role="combobox"`, `aria-expanded`, `aria-controls`, `aria-activedescendant`, `role="listbox"` and `role="option"` with group labels; invalid controls have `aria-invalid="true"` and `aria-describedby` the error id.

**Keyboard map.**

| Context | Keys | Result |
|---|---|---|
| Anywhere | Tab / Shift+Tab | Move through controls in visual order |
| Card grid | Enter / Space on a button or link | Activates it |
| Dialog or drawer | Esc | Closes (a dirty form asks first; pending confirmations do not close) |
| Dialog | Tab at last control | Wraps to first (trap) |
| Deliveries grid | Enter on the Document button | Opens the drawer |
| Drawer | Enter / Space on Request or Response | Toggles the disclosure |
| Mapping path input | ArrowDown / ArrowUp | Moves in the suggestion list; Alt+ArrowDown opens it |
| | Enter | Chooses the highlighted suggestion; with none highlighted it keeps the typed text |
| | Esc | Closes the list (a second Esc does nothing in the field) |
| Mapping Options button | Enter / Space | Toggles the rule panel |
| Toast action | Tab to it from the toast region | Enter activates (Undo) |

**Live regions.** One polite region per page (`role="status"`, `aria-atomic="true"`) announces: "Loaded {n} destinations.", "Filter applied. {n} deliveries.", "Mapping row added. {n} of 200.", "Mapping "{key}" removed.", "Test running.", "Test passed." / "Test failed.", "Retry queued.", "Live updates paused.". Errors from mutations use `role="alert"` (toast and inline alerts). The 429 countdown announces once at start. Polling refreshes do not announce unless a visible status changes: then "Delivery {documentName} is now {status}." (at most one announcement per refresh, summarised if several change: "{n} deliveries changed status.").

**Reduced motion.** No animation when `prefers-reduced-motion: reduce`; spinners fall back to static text.

### Responsive behaviour

Supported width is **1024 px and above** (UI-10, REQ §9.3). Defined behaviour:

| Viewport | Card grid | Toolbar | Deliveries grid | Panels |
|---|---|---|---|---|
| ≥ 1280 px | 3 columns | One row | All columns | Form drawer 480 px; wide drawer 720 px |
| 1024 – 1279 px | 2 columns | Wraps to two rows | Event and Latency hidden, Error inside Document cell | Form drawer 440 px; wide drawer 640 px |
| 768 – 1023 px (not a supported target, must not break) | 2 columns | Wraps | As 1024 | Drawers 100 %; dialogs 100 % minus 32 px (012 Table 2) |
| < 768 px | 1 column | Stacked | Table container scrolls horizontally inside its own box; the page never scrolls horizontally | Drawers 100 %; dialogs 100 % minus 32 px |

The card grid never scrolls horizontally at any width. Drawer and dialog widths are the named size tokens of 012 §7.8 Table 2 (no pixel values here). Mapping rows are always stacked (key above path) because the editor lives in the form drawer. The column-visibility decision is made by a `useMediaQuery('(min-width: 1280px)')` hook that tests can mock.

### State Matrix

Text shown is exact (key in Copy table). "Reference: {id}" is the response `correlationId` when present. Recovery action in the last column. `n/a` rows state why.

#### Destinations tab (card grid)

| State | Trigger | Visible text | Recovery |
|---|---|---|---|
| loading | first load, no data | skeleton of 6 cards; `role="status"` "Loading destinations…" | none (automatic) |
| empty (none) | `totalCount = 0`, no filters | "No destinations yet" / "Add a destination to send approved results to your own systems." (without Manage: "No destinations have been set up. A tenant administrator can add one.") | Button "Add destination" (Manage only) |
| empty (filtered) | `totalCount = 0`, filters active | "No destinations match your filters." | Button "Clear filters" |
| error | non-timeout failure | "Couldn't load destinations" / "Something went wrong. Reference: {id}" | Button "Try again" |
| success | data present | cards | — |
| partial | catalogue failed, list OK | banner "Some connector details couldn't be loaded. Destinations are shown with their type ID." ; cards show `kind` in place of the display name | Button "Retry" in banner |
| partial | a card has a pending action | that card's buttons disabled, its pill unchanged, the active button shows "Testing…" / "Enabling…" / "Disabling…" / "Deleting…" | — |
| forbidden | `403` | `canon.forbidden.read` "You don't have permission to view this." / `canon.forbidden.hint` "Ask an administrator for the Integration.Read permission." | none |
| timeout | `kind: 'timeout'` | `ErrorState` timeout text of 012 §14.3: "This is taking longer than expected" / "The server hasn't answered yet. Try again." | Button "Try again" |

#### Destination card

| State | Visible text | Recovery |
|---|---|---|
| loading | n/a (cards render from list data) | — |
| empty counters | counters show 0 each; "No deliveries yet" | — |
| error health | `Degraded`/`Failed`: "Last error: {summary}" | Test connection |
| success | as anatomy | — |
| partial | `Unknown` health: pill "Active" neutral with tooltip "Not yet checked" | — |
| forbidden | controls absent per permissions | — |
| timeout | n/a (list level) | — |
| disabled reason | Enable disabled with tooltip and `aria-describedby` text "Run a successful test first"; Delete disabled with "Disable this destination before deleting it" | the named step |

#### Add destination picker

Owned by 012 `ConnectorPickerDialog` (states in 012 §14.2: loading tiles, "No connector types are available.", error with `Reference:`, no-match search, forbidden, network and timeout). This package passes `direction="destinations"` and the catalogue entries and adds no state.

#### Destination form drawer

| State | Visible text | Recovery |
|---|---|---|
| loading (edit) | "Loading destination…" skeleton of fields | — |
| empty | n/a (create shows empty fields) | — |
| error (load) | "Couldn't load this destination. Reference: {id}" ; `404`: "This destination doesn't exist or was deleted." | "Try again" / "Back to destinations" |
| error (save) | 012 error summary "There is a problem" + field errors; unfielded: "Some values are not valid. Fix the highlighted fields and try again." | edit and save again |
| success | panel closes; toast `created` or `updated` | — |
| partial | version conflict banner (012 §11.9); or document types / fields unavailable (see Mapping editor and document types field) | "Load latest values" / "Save my changes anyway" |
| forbidden | `403` on save: inline alert `canon.forbidden.mutation` "You don't have permission to do this." | "Close" |
| timeout | inline alert "We could not confirm that the change was saved. Refresh to check, then try again." | Button "Refresh" (reloads the record into the panel only after the dirty-discard prompt) |

#### Mapping editor

| State | Visible text | Recovery |
|---|---|---|
| loading | fields loading: hint under the path column "Loading document fields…" (editor usable) | — |
| empty | "No fields are mapped yet." | Buttons "Add mapping" and "Add fields…" |
| error | fields failed: notice "Couldn't load document fields. You can still type paths; field names aren't checked here." | Button "Retry" |
| success | rows | — |
| partial | server errors on some rows: "Mapping errors" list and row messages | fix rows |
| forbidden | n/a (inherits panel) | — |
| timeout | notice "Loading document fields is taking too long. You can still type paths." | Button "Retry" |
| preview loading | "Loading sample…" | — |
| preview empty | no completed documents: "No completed documents to preview. Showing placeholder values." (placeholder mode auto-selected) | — |
| preview error | "Couldn't load the sample document. Choose another or use placeholder values." | select again |

#### Test connection dialog

Owned by 012 `TestResultPanel` (012 §10.11, §14.3). `DestinationTestDialog` adds only its action buttons (Enable now, Edit, Test again, Close) and the "result arrives as a toast when the dialog was closed" behaviour; the rate-limit text and countdown are `canon.rateLimited.*`, other transport errors use the canonical network, timeout and server texts.

#### Deliveries view

| State | Visible text | Recovery |
|---|---|---|
| loading | skeleton rows; `role="status"` "Loading deliveries…" | — |
| empty (none) | "No deliveries yet" / "Deliveries appear here after a document is approved and sent to {name}." | none |
| empty (filtered) | "No deliveries match your filters." | "Clear filters" |
| error | "Couldn't load deliveries" / "Something went wrong. Reference: {id}" | "Try again" |
| success | rows | — |
| partial | poll failed three times: notice "Live updates paused. Showing the last loaded data." | "Resume" |
| partial | destination detail failed: header shows "Destination" and no connector name | automatic on retry |
| forbidden | `canon.forbidden.read` "You don't have permission to view this." / "Ask an administrator for the Integration.Read permission." | none |
| timeout | `canon.timeout.title` "This is taking longer than expected" / `canon.timeout.text` "The server hasn't answered yet. Try again." | "Try again" |
| not found | "This destination doesn't exist or was deleted." | "Back to destinations" |

#### Delivery drawer

| State | Visible text | Recovery |
|---|---|---|
| loading | "Loading delivery…" | — |
| empty | no attempts: "No attempts have been made yet." | — |
| error | "Couldn't load this delivery. Reference: {id}" ; `404`: "This delivery no longer exists." | "Try again" / "Close" |
| success | summary and timeline | — |
| partial | attempt without `request` or `response`: "No request details were recorded for this attempt." | — |
| forbidden | `canon.forbidden.read` "You don't have permission to view this." | "Close" |
| timeout | `canon.timeout.title` / `canon.timeout.text` | "Try again" |

#### Retry confirmation and Deliver dialog

| State | Visible text | Recovery |
|---|---|---|
| Retry loading | confirm button "Retrying…", dialog not dismissible | — |
| Retry success | toast `retryQueued`; drawer/grid refresh | — |
| Retry error | inline "Couldn't queue the retry. Reference: {id}" ; `409`: "This delivery can't be retried in its current state." | "Close" (list refreshes) |
| Retry forbidden | `canon.forbidden.mutation` "You don't have permission to do this." | "Close" |
| Retry timeout | "We could not confirm that the retry was queued. Refresh to check." | "Refresh" |
| Deliver loading | button "Delivering…" | — |
| Deliver success | toast `deliverQueued` | — |
| Deliver partial | force step (already delivered) | "Back" / "Deliver again" |
| Deliver error | `INT-DOC-NOT-ELIGIBLE` text or generic | edit and retry |
| Deliver forbidden / timeout | as Retry forbidden / timeout, with "deliver" in the timeout text | |
| SQL preview loading / success | button "Previewing..." / statement, parameters and the "Preview only" note | "Preview another" / "Close" |
| SQL preview error / empty | `deliver.notEligible` or the 012 mapped error / n/a (a statement is always returned) | edit and retry |
| Deliver empty lookup | "No matching completed documents." | change the search |

#### Kill-switch banner

| State | Visible text |
|---|---|
| loading / error / unsupported / enabled | nothing rendered |
| success (paused) | "Outbound delivery is paused for this tenant. Deliveries stay queued and resume when a tenant administrator turns it back on." |

### Copy table

Keys are under `integrations.destinations.`. `{x}` are placeholders. Strings are final. Canonical strings of CLIENTPKG-012 §7.8 Table 4 (`canon.rateLimited.*`, `canon.forbidden.*`, `canon.policyRefusal`, `canon.timeout.*`, `canon.network.*`, `canon.deleteDisabled`, `canon.enableDisabled`, `canon.enableDisabledNoTest`, `canon.health.*`, `canon.state.*`) are used by key and never restated; conflict, discard and error-summary copy is 012 §11.8 to §11.10; test-panel copy is 012 §10.11. Quotation marks and apostrophes are straight.

| Key | Text |
|---|---|
| `tab.label` | Destinations |
| `title.deliveries` | Deliveries |
| `toolbar.search.placeholder` | Search destinations |
| `toolbar.search.label` | Search destinations by name |
| `toolbar.type` / `toolbar.state` / `toolbar.health` / `toolbar.sort` | Type / State / Health / Sort |
| `toolbar.clear` | Clear filters |
| `toolbar.add` | Add destination |
| `card.noDetail` | No target details |
| `card.lastDelivery` | Last delivery {time} |
| `card.noDeliveries` | No deliveries yet |
| `card.events` | Events: {list} |
| `card.lastError` | Last error: {summary} |
| `counters.delivered` / `.failed` / `.deadLettered` / `.queued` | Delivered / Failed / Dead-lettered / Queued |
| `counters.aria` | {value} {label} deliveries for {name} |
| `card.viewDeliveries` | View deliveries |
| `action.test` / `.edit` / `.enable` / `.disable` / `.delete` | Test connection / Edit / Enable / Disable / Delete |
| `action.testing` / `.enabling` / `.disabling` / `.deleting` | Testing… / Enabling… / Disabling… / Deleting… |
| `reason.saveBeforeTest` | Save your changes before testing. |
| `reason.enableFirst` | Enable this destination first |
| `confirm.disable.title` | Disable "{name}"? |
| `confirm.disable.confirm` | Disable destination |
| `confirm.delete.title` | Delete "{name}"? |
| `confirm.delete.confirm` | Delete destination |
| `confirm.cancel` | Cancel |
| `confirm.retry.title` | Retry this delivery? |
| `confirm.retry.confirm` | Retry delivery |
| `confirm.retry.pending` | Retrying… |
| `state.loading` | Loading destinations… |
| `state.empty.title` | No destinations yet |
| `state.empty.body` | Add a destination to send approved results to your own systems. |
| `state.empty.bodyReadOnly` | No destinations have been set up. A tenant administrator can add one. |
| `state.filtered` | No destinations match your filters. |
| `state.error.title` | Couldn't load destinations |
| `state.error.body` | Something went wrong. Reference: {id} |
| `state.retry` | Try again |
| `state.notFound` | This destination doesn't exist or was deleted. |
| `state.backToList` | Back to destinations |
| `form.title.create` | Add {connector} destination |
| `form.title.edit` | Edit {name} |
| `form.submit.create` / `.edit` | Add destination / Save changes |
| `form.cancel` | Cancel |
| `form.loading` | Loading destination… |
| `form.error.generic` | Some values are not valid. Fix the highlighted fields and try again. |
| `form.error.nameConflict` | A destination named "{name}" already exists. |
| `form.error.mutationTimeout` | We could not confirm that the change was saved. Refresh to check, then try again. |
| `form.refresh` | Refresh |
| `form.name.error` | Enter a name (1 to 80 characters). |
| `form.description.error` | Keep the description under 500 characters. |
| `events.mappingNote` | Mapping applies to Document approved and Document completed events only. |
| `docTypes.label` | Document types |
| `docTypes.placeholder` | All document types |
| `docTypes.help` | Leave empty to deliver every document type. A document whose type is not selected is skipped without a delivery record. |
| `docTypes.loading` | Loading document types… |
| `docTypes.fallback` | Couldn't load document types. Type names exactly as they appear in your schema. |
| `docTypes.error` | Choose document types from the list. |
| `retry.section` | Retry policy |
| `retry.maxAttempts` / `.initialDelay` / `.backoffFactor` / `.maxDelay` / `.jitter` | Maximum attempts / Initial delay (seconds) / Backoff factor / Maximum delay (seconds) / Jitter (%) |
| `retry.error.maxAttempts` | Enter a whole number from 1 to 20. |
| `retry.error.initialDelay` | Enter a delay from 5 to 3600 seconds. |
| `retry.error.backoff` | Enter a factor from 1.0 to 5.0. |
| `retry.error.maxDelay` | Enter a delay from 30 to 86400 seconds. |
| `retry.error.jitter` | Enter a percentage from 0 to 50. |
| `retry.warnMax` | The maximum delay is shorter than the initial delay, so every retry waits the maximum delay. |
| `secret.rotate` | Rotate secret… |
| `secret.rotate.aria` | Rotate signing secret {variableName} |
| `secret.fingerprint` | Fingerprint {fingerprint} |
| `map.title` | Field mapping |
| `map.counter` | {n} of 200 |
| `map.view.table` / `.json` | Table / JSON |
| `map.col.field` / `.column` / `.path` / `.options` | Field / Column / Source path / Options |
| `map.add` | Add mapping |
| `map.addFields` | Add fields… |
| `map.addSelected` | Add selected |
| `map.limit` | Limit of 200 mappings reached. |
| `map.empty` | No fields are mapped yet. |
| `map.remove.aria` | Remove mapping {key} |
| `map.removed` | Mapping "{key}" removed. |
| `map.undo` | Undo |
| `map.errors.title` | Mapping errors |
| `map.err.keyEmpty` | Enter a destination field name. |
| `map.err.keyDup` | "{key}" is already mapped. Each field can be mapped once. |
| `map.err.limit` | A mapping can have at most 200 entries. |
| `map.err.pathEmpty` | Enter a source path or choose one from the list. |
| `map.err.pathRoot` | "{path}" isn't a valid source. Start with extraction., document., approval. or const:. |
| `map.err.pathName` | "{path}" isn't a known document or approval value. |
| `map.err.pathIncomplete` | "{path}" is incomplete. |
| `map.err.format` | Format only applies to the date type. |
| `map.err.default` | Enter a default that matches the type ({type}). |
| `map.warn.field` | "{field}" isn't defined in {types}. Documents of those types send null. |
| `map.warn.empty` | No fields are mapped. Events are delivered with an empty data object. |
| `map.server` | "{key}": {message} |
| `map.opt.type` / `.format` / `.required` / `.default` / `.mask` | Type / Format / Fail the delivery if this value is missing / Default / Mask in delivery logs |
| `map.opt.type.none` | As extracted |
| `map.opt.type.detected` | Detected type: {dataType} |
| `map.opt.format.help` | .NET custom date format, for example yyyy-MM-dd. Leave empty for ISO-8601. |
| `map.opt.format.disabled` | Format applies to the date type only. |
| `map.opt.required.help` | A missing required value fails the delivery permanently (MAPPING_REQUIRED_MISSING) and is not retried. |
| `map.opt.mask.auto` / `.always` / `.never` | Automatic (mask sensitive fields) / Always mask / Never mask |
| `map.opt.mask.help` | Applies to delivery logs and previews only. The delivered value is not masked. |
| `map.json.apply` | Apply |
| `map.json.invalid` | This isn't valid JSON. |
| `map.json.member` | "{key}" has an unknown member "{member}". |
| `map.json.discarded` | Unapplied JSON changes were discarded. |
| `map.fields.loading` | Loading document fields… |
| `map.fields.error` | Couldn't load document fields. You can still type paths; field names aren't checked here. |
| `map.fields.timeout` | Loading document fields is taking too long. You can still type paths. |
| `map.version.edit` | Mapping version {n} |
| `map.version.create` | Mapping version 1 on first save |
| `map.version.warn` | Saving a changed mapping creates mapping version {next}. The idempotency key includes the mapping version, so a document delivered again after this change creates a new record at the receiver instead of being de-duplicated. |
| `map.preview.title` | Preview payload |
| `map.preview.note` | Approximate preview. The server produces the final payload. |
| `map.preview.sample` | Sample document |
| `map.preview.placeholder` | Placeholder values |
| `map.preview.loading` | Loading sample… |
| `map.preview.none` | No completed documents to preview. Showing placeholder values. |
| `map.preview.error` | Couldn't load the sample document. Choose another or use placeholder values. |
| `map.preview.format` | Format "{format}" is applied by the server. |
| `map.preview.missing` | "{key}": required value missing (MAPPING_REQUIRED_MISSING). |
| `map.preview.coercion` | "{key}": cannot convert the value to {type} (MAPPING_COERCION_FAILED). |
| `del.breadcrumb` | Integrations › Destinations › {name} › Deliveries |
| `del.subtitle` | {name} · {connector} |
| `del.filter.status` / `.document` / `.from` / `.to` | Status / Document ID / From / To |
| `del.filter.docError` | Enter a valid document ID (GUID). |
| `del.filter.dateError` | The end date must be on or after the start date. |
| `del.refresh` | Refresh |
| `del.deliver` | Deliver a document |
| `del.col.document` / `.event` / `.status` / `.attempt` / `.response` / `.latency` / `.created` / `.error` / `.actions` | Document / Event / Status / Attempt / Response / Latency / Created / Error / Actions |
| `del.lastAttempt` | Last attempt {time} |
| `del.retryAt` | Retry {time} |
| `del.attemptOf` | {n} / {max} |
| `del.row.aria` | {documentName}, {status}, attempt {n} of {max} |
| `del.retry` | Retry |
| `del.retry.aria` | Retry delivery of {documentName} |
| `del.status.queued` / `.inProgress` / `.succeeded` / `.failed` / `.deadLettered` / `.cancelled` | Queued / In progress / Delivered / Failed / Dead-lettered / Cancelled |
| `del.status.failedTip` | An attempt failed. A retry is scheduled. |
| `del.attempt.succeeded` / `.retryable` / `.permanent` | Succeeded / Failed, will retry / Failed permanently |
| `del.loading` | Loading deliveries… |
| `del.empty.title` / `.body` | No deliveries yet / Deliveries appear here after a document is approved and sent to {name}. |
| `del.filtered` | No deliveries match your filters. |
| `del.error.title` | Couldn't load deliveries |
| `del.live.paused` | Live updates paused. Showing the last loaded data. |
| `del.live.resume` | Resume |
| `drawer.loading` | Loading delivery… |
| `drawer.error` | Couldn't load this delivery. Reference: {id} |
| `drawer.notFound` | This delivery no longer exists. |
| `drawer.noAttempts` | No attempts have been made yet. |
| `drawer.noExchange` | No request details were recorded for this attempt. |
| `drawer.openDoc` | Open document |
| `drawer.attempts` | Attempts ({n}) |
| `drawer.attempt` | Attempt {n} |
| `drawer.request` / `.response` | Request / Response |
| `drawer.redacted` | Redacted and truncated to 4 KiB. |
| `drawer.redactedValue` | [redacted] |
| `drawer.copy` | Copy |
| `drawer.copied` | Copied |
| `drawer.f.deliveryId` / `.eventId` / `.idempotencyKey` / `.eventType` / `.mappingVersion` / `.payloadRef` / `.created` / `.lastAttempt` / `.nextAttempt` / `.attempts` | Delivery ID / Event ID / Idempotency key / Event type / Mapping version / Payload reference / Created / Last attempt / Next attempt / Attempts |
| `deliver.title` | Deliver a document |
| `deliver.document` | Document |
| `deliver.document.error` | Choose a document or paste its ID. |
| `deliver.document.none` | No matching completed documents. |
| `deliver.event` | Event |
| `deliver.submit` / `.pending` | Deliver / Delivering… |
| `deliver.force.title` | Already delivered |
| `deliver.force.body` | "{documentName}" was already delivered to {name}. Delivering it again sends a new event with a new event ID, and the receiver may create a duplicate record. The reason is recorded in the audit log. |
| `deliver.force.reason` | Reason |
| `deliver.force.error` | Enter a reason of 10 to 500 characters. |
| `deliver.force.back` / `.confirm` | Back / Deliver again |
| `deliver.notEligible` | This document can't be delivered to "{name}". Only completed, approved documents in the destination's document types can be delivered. |
| `deliver.notEnabled` | Enable "{name}" before delivering a document. |
| `kill.banner` | Outbound delivery is paused for this tenant. Deliveries stay queued and resume when a tenant administrator turns it back on. |
| `toolbar.all.types` | All types |
| `sort.name` / `sort.newest` / `sort.lastDelivery` | Name (A-Z) / Newest first / Last delivery |
| `card.requiresTest` | Test required before it can be enabled. |
| `card.warning` | Warning: {message} |
| `card.warningMore` | +{n} more |
| `action.previewSql` | Preview SQL |
| `reason.deleteInFlight` | A delivery is in progress |
| `confirm.disable.body` | Disabling stops delivery to this destination. Deliveries already queued stay queued and resume when you enable it again. Its delivery history is kept. |
| `confirm.delete.body` | This removes the destination and its configuration. Deliveries that are still queued become Cancelled. Delivery history is kept read-only for the retention period. This can't be undone. |
| `confirm.retry.body` | "{documentName}" will be sent to "{name}" again. A manual retry resets the retry budget, so up to {maxAttempts} more attempts can be made. This action is recorded in the audit log. |
| `state.partial.catalog` | Some connector details couldn't be loaded. Destinations are shown with their type ID. |
| `events.mappingNote` | Mapping applies to Document approved and Document completed events only. |
| `override.readOnly` | Only tenant administrators can change this. |
| `override.http.warning` | Events, including extracted business data, will be sent without encryption. The reason you enter is recorded in the audit log. |
| `override.db.warning` | The connection to the database will not be encrypted. The reason you enter is recorded in the audit log. |
| `override.reason.error` | Enter a reason of 10 to 500 characters. |
| `override.http.error` | Plain HTTP isn't allowed. Turn on Allow insecure HTTP under Advanced settings (tenant administrators only), or use an https:// address. |
| `secret.rotate.fallback` | Rotate in Environment variables |
| `secret.toast` | Signing secret rotated for {variableName}. Update your receiver. |
| `retry.summary` | Attempt 1 is sent immediately. {schedule} Each delay varies by +/-{jitter} % and can be longer than the maximum delay by that margin. A manual retry starts the schedule again. A Retry-After from the receiver can lengthen a delay up to the maximum delay. |
| `map.err.keyGrammar` | "{key}" isn't a valid field name. Use letters, digits and underscores, with single dots for nesting. |
| `map.err.keyPrefix` | "{a}" and "{b}" can't both exist in the payload. |
| `map.preview.table` | Table values are resolved by the server. |
| `del.status.deadTip` | Delivery failed permanently or retries are exhausted. Retry it manually. |
| `deliver.dry.title` | Preview SQL |
| `deliver.dry.submit` / `.pending` | Preview SQL / Previewing... |
| `deliver.dry.statement` / `.parameters` / `.copy` | Statement / Parameters / Copy statement |
| `deliver.dry.col.name` / `.value` / `.masked` | Name / Value / Masked |
| `deliver.dry.note` | Preview only. Nothing was written to the database and no delivery was created. |
| `deliver.dry.another` | Preview another |
| `error.stateDelete` | "{name}" can't be deleted right now. A delivery is in progress, or it was enabled in the meantime. Disable it, wait for deliveries to finish, then try again. |
| `error.mutationTimeoutRetry` | We could not confirm that the retry was queued. Refresh to check. |
| `toast.created` | Destination "{name}" created. Test it, then enable it. |
| `toast.updated` | Destination "{name}" saved. |
| `toast.updatedDisabled` | Destination "{name}" saved and disabled because its configuration changed. Run a test, then enable it again. |
| `toast.enabled` / `.disabled` / `.deleted` | Destination "{name}" enabled. / disabled. / deleted. |
| `toast.testPassed` / `.testFailed` | Connection test passed for "{name}". / Connection test failed for "{name}". |
| `toast.retryQueued` | Retry queued for "{documentName}" (attempt {attempt}). |
| `toast.deliverQueued` | Delivery of "{documentName}" queued. |
| `toast.view` | View |
| `error.testRequired` | Run a successful test before enabling "{name}". |
| `error.stateRetry` | This delivery can't be retried in its current state. |
| `error.unknown` | Something went wrong. Reference: {id} |
| `error.mutationTimeout` | We could not confirm that the change was saved. Refresh to check, then try again. |

Network and timeout failures of reads use the canonical `canon.network.*` and `canon.timeout.*` texts through the 012 `ErrorState`. `INT-STATE-INVALID` is mapped by operation: delete (including a delivery `InProgress` or an `Enabled` destination) to `error.stateDelete`; retry to `error.stateRetry`; deliver to `deliver.notEnabled`; any other to the 012 default text. A mutation timeout uses `error.mutationTimeout` (retry: `error.mutationTimeoutRetry`).

### Test IDs

Prefixes and convention are CLIENTPKG-012 §7.8 Table 3 (`int-dst-` tab and card, `int-dstform-` destination drawer, `int-deliv-` deliveries view and its drawer and dialogs). IDs are declared in `types/testIds.ts` only. Shared elements keep the 012 ids: `int-test-*` (test dialog and panel, including `int-test-check-<index>`), `int-confirm-*`, `int-unsaved-*`, `int-drawer*`, `int-menu-*`, `int-table-*`, `int-pager-*`, `int-state-*`, `int-pill`, `int-toast-*`, `int-picker-*`, `int-form-*`, and the baseline mapping ids `int-form-mapping`, `int-form-mapping-row-<index>`, `int-form-mapping-key-<index>`, `int-form-mapping-path-<index>`, `int-form-mapping-add`, `int-form-mapping-remove-<index>`. This package adds only the ids below (children of a repeated parent carry the parent id first; a bare index is used only where unique in the DOM). `{id}` is the destination or delivery GUID.

| Surface | `data-testid` |
|---|---|
| Tab | `int-dst-panel`, `int-dst-toolbar`, `int-dst-search`, `int-dst-filter-kind`, `int-dst-filter-state`, `int-dst-filter-health`, `int-dst-sort`, `int-dst-clear`, `int-dst-add`, `int-dst-grid`, `int-dst-banner-partial`, `int-dst-banner-killswitch` |
| Card | `int-dst-card-{id}`, `int-dst-card-title-{id}`, `int-dst-card-detail-{id}`, `int-dst-card-lasterror-{id}`, `int-dst-card-requirestest-{id}`, `int-dst-card-warnings-{id}`, `int-dst-card-lastdelivery-{id}`, `int-dst-card-events-{id}`, `int-dst-card-view-{id}` (pill is `int-pill`) |
| Counters | `int-dst-counter-delivered-{id}`, `int-dst-counter-failed-{id}`, `int-dst-counter-deadlettered-{id}`, `int-dst-counter-queued-{id}` |
| Card actions | `int-dst-action-test-{id}`, `int-dst-action-edit-{id}`; menu items use `int-menu-item-<action>-{id}` with actions `enable`, `disable`, `delete`, `preview-sql` |
| Drawer | `int-dstform-conflict` is 012's `int-form-conflict-banner`; this package adds `int-dstform-test`, `int-dstform-health`, `int-dstform-field-documenttypes`, `int-dstform-override-<property>`, `int-dstform-override-warning-<property>`, `int-dstform-http-error`, `int-dstform-retry-maxattempts`, `int-dstform-retry-initialdelay`, `int-dstform-retry-backoff`, `int-dstform-retry-maxdelay`, `int-dstform-retry-jitter`, `int-dstform-retry-summary`, `int-dstform-secret-rotate`, `int-dstform-secret-fingerprint` |
| Mapping (additions) | `int-dstform-map-count`, `int-dstform-map-view-table`, `int-dstform-map-view-json`, `int-dstform-map-addfields`, `int-dstform-map-options-<index>`, `int-dstform-map-opt-type-<index>`, `int-dstform-map-opt-format-<index>`, `int-dstform-map-opt-required-<index>`, `int-dstform-map-opt-default-<index>`, `int-dstform-map-opt-mask-<index>`, `int-dstform-map-error-<index>`, `int-dstform-map-errors`, `int-dstform-map-json`, `int-dstform-map-json-apply`, `int-dstform-map-version`, `int-dstform-map-version-warning`, `int-dstform-map-preview`, `int-dstform-map-preview-sample`, `int-dstform-map-preview-output`, `int-dstform-map-preview-issues` |
| Deliveries | `int-deliv-page`, `int-deliv-toolbar`, `int-deliv-filter-status`, `int-deliv-filter-document`, `int-deliv-filter-from`, `int-deliv-filter-to`, `int-deliv-clear`, `int-deliv-refresh`, `int-deliv-deliver`, `int-deliv-preview-sql`, `int-deliv-row-{id}`, `int-deliv-open-{id}`, `int-deliv-pill-{id}`, `int-deliv-retry-{id}`, `int-deliv-live-paused`, `int-deliv-live-resume`, `int-deliv-reconciliation-slot` (grid is `int-table-deliveries`) |
| Detail drawer | `int-deliv-drawer-retry`, `int-deliv-drawer-opendoc`, `int-deliv-field-<name>`, `int-deliv-attempt-<n>`, `int-deliv-attempt-<n>-request`, `int-deliv-attempt-<n>-response`, `int-deliv-attempt-<n>-body` (drawer chrome is `int-drawer`) |
| Deliver and preview | `int-deliv-dialog`, `int-deliv-dialog-document`, `int-deliv-dialog-event`, `int-deliv-dialog-submit`, `int-deliv-force`, `int-deliv-force-reason`, `int-deliv-force-confirm`, `int-deliv-dialog-alert`, `int-deliv-dry-statement`, `int-deliv-dry-copy`, `int-deliv-dry-parameters`, `int-deliv-dry-row-<index>`, `int-deliv-dry-note`, `int-deliv-dry-another` |

### Test Plan

Tooling is what the repository has: `vitest`, Testing Library, jsdom and `msw` (ICC §0). Layout, colour and screen-reader checks are the named human review steps HR-014-01 to HR-014-04 and are never recorded as passed by a test. Test suite IDs use the prefixes below; acceptance criteria use `AC-014-nn` and no test is named with that form (012 §7.8 Table 3). Every test lists the acceptance criteria it proves, or is marked **supplementary** (useful, not required by a criterion).

#### Unit (`vitest`, no DOM)

| ID | Proves | Covers |
|---|---|---|
| DU-01 | `rowsToMapping` and `mappingToRows` round-trip: a path-only row is a string; a rule row keeps only set members; `required: false`, blank default and unset `mask` are omitted | AC-014-13 |
| DU-02 | `validateMappingLocal` returns every error and warning of the Mapping editor table with exact copy (empty key, duplicate key, key grammar, prefix conflict naming both keys, 201 rows, bad root, unknown `document.x`, incomplete table path, format without date, bad default, unknown-field warning, empty-mapping warning) | AC-014-14 |
| DU-03 | `parseMappingErrorField` resolves `configuration.mapping["totals.gross"]` and `…["totals.gross"].path`, a dotted key, a key containing a quote, and returns null for other shapes | AC-014-15 |
| DU-04 | `evaluateMapping`: unresolved path gives default or null; number, date, boolean coercion and failures; required-missing; dotted keys nest; `const:`; table path placeholder array | AC-014-16 |
| DU-05 | `buildPathSuggestions` from `DocumentTypeDto[]`: groups, case-insensitive filter, cap 50, `extraction.<table>[].<column>` | AC-014-13 |
| DU-06 | `isMappingChanged` ignores order and string-versus-`{path}`, detects a changed type | AC-014-17 |
| DU-07 | `computeRetrySchedule` matches contract §5.2 for defaults and for `maxDelay < initialDelay` | AC-014-12 |
| DU-08 | `localDayRangeToUtc` for `TZ=America/New_York` on 2026-11-05 gives `2026-11-05T05:00:00Z` to `2026-11-06T04:59:59Z`, no milliseconds | AC-014-21 |
| DU-09 | `redactHeaders` and `redactUrl` mask Authorization, Cookie, API-key and signature headers and secret-looking query values and keep `Idempotency-Key` | AC-014-23 |
| DU-10 | `deriveDeliveryPill` for six statuses and an unknown string (neutral, raw label) | AC-014-27 |
| DU-11 | `isPlainHttpUrl` accepts `http://` case-insensitively and rejects `https://`, relative and empty values | AC-014-18 |
| DU-12 | Delivery polling function returns 5000, 30000 or false for the specified item sets, 30000 when `outboundEnabled` is false, and false after three poll failures | AC-014-24 |

#### Component (`vitest` + Testing Library + MSW)

| ID | Proves | Covers |
|---|---|---|
| DC-01 | Card shows name, connector name, `detail`, pill states, counters, events, last delivery or "No deliveries yet", health error line and every `warnings[]` message | AC-014-02 |
| DC-02 | Counter links navigate to the deliveries URL with the right `status` values | AC-014-03 |
| DC-03 | Permission subsets (ICC U-05): Read-only hides Add, Edit, menu, Test; Test-only shows only Test; Manage without Test hides Test; Enable disabled with `canon.enableDisabled`/`canon.enableDisabledNoTest`; Delete disabled with `canon.deleteDisabled` when Enabled; Preview SQL only for `sql-database` | AC-014-04 |
| DC-04 | Every Destinations tab state-matrix row renders its exact text and recovery control | AC-014-05, AC-014-29 |
| DC-05 | Enable sends `POST …/enable`; `409 INT-TEST-REQUIRED` shows the message, refetches | AC-014-20 |
| DC-06 | Disable and Delete confirmations name the destination and state their consequence; Cancel sends nothing (ICC U-04); confirm sends the request; `409 INT-STATE-INVALID` shows `error.stateDelete` | AC-014-20 |
| DC-07 | Test dialog uses `TestResultPanel` and `int-test-*`: Passed shows "Enable now" only when Disabled and Manage; Failed; `429` canonical countdown; closing mid-run delivers the result as a toast | AC-014-20, AC-014-29 |
| DC-08 | Add flow: picker lists five entries; create sends exactly the contract members with `retryPolicy` top-level and no unknown keys; toast offers "Test connection" and carries the first warning | AC-014-06 |
| DC-09 | `ConnectorForm` renders the five destination catalogue fixtures and submits without connector-specific code (ICC U-10) | AC-014-07 |
| DC-10 | Edit loads detail, `PUT` carries `version`, `kind` read-only, "Test connection" disabled while dirty; Enabled plus config change yields `toast.updatedDisabled` | AC-014-08 |
| DC-11 | `409 INT-VERSION-CONFLICT` shows the 012 banner, keeps edits (including retry policy); "Load latest values" needs confirmation and resets retry policy; "Save my changes anyway" resubmits with the refetched `version` | AC-014-08 |
| DC-12 | Server `400` field errors appear on their fields, `retryPolicy.<member>` on the retry fields, policy refusal verbatim on its field; focus per 012 §11.8; input kept | AC-014-09 |
| DC-13 | Dirty guard: retry-policy and JSON-view edits count as dirty and trigger the 012 prompt; clean close has no prompt | AC-014-10 |
| DC-14 | Event types come from the schema enum (webhook shows four, rest-api two); empty blocked by the schema rule; no client duplicate warning; mapping note when no data-bearing event | AC-014-11 |
| DC-15 | Document types field: options from `GET /document-types`, empty placeholder, free-text fallback on failure | AC-014-11 |
| DC-16 | Retry policy validates each range with exact copy, summary updates, max-below-initial warning, always sent as the full top-level object | AC-014-12 |
| DC-17 | Mapping editor rows: add focuses key input, remove with Undo restores the index, 200-row cap, duplicate key, Options toggle, Format enabled only for date, mask tri-state | AC-014-13 |
| DC-18 | Autocomplete: groups, `const:` keeps focus, free text accepted, field source unavailable shows only Document, Approval, Constant groups plus the notice | AC-014-13 |
| DC-19 | Server mapping errors (`["key"]` and `["key"].path`) show under the right row and control with the key in the message; editing clears them; unmatched go to "Mapping errors" | AC-014-15 |
| DC-20 | JSON view: invalid JSON, unknown member, over-limit, valid apply; unapplied text discarded with the notice | AC-014-13 |
| DC-21 | Preview: sample document and placeholder modes produce the expected payload and issues; "Approximate preview" note present | AC-014-16 |
| DC-22 | Mapping version line and warning: absent in create, shown only when changed, text uses `mappingVersion + 1` | AC-014-17 |
| DC-23 | Overrides: `OverrideField` editable only with `canSecret`, read-only otherwise and values still sent; warning banners; `http://` with the toggle off blocks submit with `override.http.error`; sql-database uses the unencrypted members; schema without the members renders none | AC-014-18 |
| DC-24 | Signing-secret action: visible only with `canSecret` and a selected variable; calls `openRotate` with `context: 'webhook-signing'`; falls back to the "Rotate in Environment variables" link when `available` is false; no secret value in the DOM | AC-014-19 |
| DC-25 | Deliveries grid: wide and narrow columns (mocked media query), status pills, attempt `n / max`, latency format, Created sort toggles `createdAtUtc:asc`, sort not in the URL | AC-014-21 |
| DC-26 | Filters: repeated `status`, invalid GUID blocked with copy, `from > to` blocked with copy, URL round-trip of the listed parameters only, Clear filters | AC-014-21 |
| DC-27 | Retry offered for `Failed` and `DeadLettered` only, in grid and drawer; confirmation uses the destination's `retryPolicy.maxAttempts`; Cancel sends nothing; confirm sends `POST …/retry`; toast shows `attempt`; `409` message | AC-014-22 |
| DC-28 | Drawer (`size="wide"`): summary fields, attempts newest first, request and response disclosures, `[redacted]` defence on hostile fixtures, text-only rendering of a `<script>` body, empty and missing-exchange copy, not in the URL | AC-014-23, AC-014-05 |
| DC-29 | Polling: in-flight fixture refetches every 5 s (fake timers), stops when none in flight, pauses after three failures and shows the notice, Resume refetches | AC-014-24 |
| DC-30 | Deliver dialog: `202`; `200 DeliveryDto` leads to the force step; force sends `force: true` and a 10 to 500 character `reason`; `INT-DOC-NOT-ELIGIBLE` and `INT-STATE-INVALID` inline; GUID paste; input kept | AC-014-25 |
| DC-31 | SQL preview: only `sql-database`; request has `dryRun: true`; statement and parameters rendered as text, masked values shown as received with the Masked label; works on a Disabled destination; no deliveries invalidated; `409 INT-DOC-NOT-ELIGIBLE` | AC-014-28 |
| DC-32 | Kill-switch banner visible when `outboundEnabled === false`, also for a Read-only user; absent on `404` settings; reconciliation slot renders nothing; no `PUT /settings` is ever sent | AC-014-26 |
| DC-33 | Unknown enum values (`state`, `health.status`, delivery and attempt `status`, `outcome`, `transportStatus`) render neutral fallbacks without throwing (ICC C-02) | AC-014-27 |

#### Route (`vitest` + router test harness)

| ID | Proves | Covers |
|---|---|---|
| DR-01 | `/integrations?tab=destinations` renders inside the shell with the Destinations tab; without Read the forbidden state shows | AC-014-04 |
| DR-02 | URL state: `kind`, `state`, `health`, `q`, `page` round-trip; `?tab=destinations&view=deliveries&destination=<guid>` renders the deliveries view; invalid GUID falls back to the grid; `404` shows not found with the link back; no drawer or dialog parameter exists (opening a drawer leaves the URL unchanged) | AC-014-21 |

#### API contract (`msw`, one test per function in `destinations.api.ts`; ICC C-01)

| ID | Proves | Covers |
|---|---|---|
| DM-01 | Each function sends the contract method and path, `Authorization: Bearer`, `X-Correlation-Id`, repeated query keys for `kind` and `status`, and parses the fixture | AC-014-01 |
| DM-02 | `POST` and `PUT` bodies contain exactly the contract members (`name, description, kind, configuration, credentials, retryPolicy`, plus `version`); no unknown keys | AC-014-06 |
| DM-03 | Status handling: `201`, `200`, `202`, `204`; `400` with `errors[]` and `field`; `401`; `403`; `404`; `409` with each of `INT-NAME-CONFLICT`, `INT-VERSION-CONFLICT`, `INT-TEST-REQUIRED`, `INT-STATE-INVALID`, `INT-DOC-NOT-ELIGIBLE`; `429` with `Retry-After` | AC-014-29 |
| DM-04 | `deliver`: body is `{ documentId, eventType?, force?, reason?, dryRun? }`; the `200` DeliveryDto, the `200` dry-run body and the `202` are told apart; `force` and `reason` only on the second call | AC-014-25, AC-014-28 |
| DM-05 | Timeouts raise `kind: 'timeout'` at 30 s and 60 s (fake timers) | AC-014-29 |
| DM-06 | Invalidation matrix: after each mutation exactly the listed keys are invalidated | AC-014-30 |
| DM-07 | Cache hygiene: no query or mutation cache entry contains a header value matching the redaction pattern after the full flow | AC-014-23 |

#### Accessibility (Testing Library)

| ID | Proves | Covers |
|---|---|---|
| DA-01 | Roles and names: list and listitem, article labelled by title, button names, table caption and `aria-sort`, dialog and drawer roles, combobox roles, ordered list for mapping | AC-014-31 |
| DA-02 | Keyboard: Tab reaches every control; Enter on the Document button opens the drawer; Esc per the keyboard map; autocomplete arrows, Enter, Esc; Options toggle | AC-014-31 |
| DA-03 | Focus: trap in dialogs and drawer, initial focus, return to opener, fallback when the opener is gone | AC-014-31 |
| DA-04 | Live regions: announcements listed under Accessibility; mutation errors `role="alert"`; countdown announced once | AC-014-31 |
| DA-05 | Colour is never the only signal: every pill has text; invalid controls have `aria-invalid` and an associated message | AC-014-31 |

#### Named human review steps (never recorded as passed by a test)

| ID | Step | Evidence |
|---|---|---|
| HR-014-01 | At 1280 px and at 1024 px, light and dark, the tab, a card with warnings, the form drawer, the mapping editor (rows, JSON, preview) and the delivery drawer show no horizontal scrolling of the page or card grid; layout at 768 px and 375 px as specified | Screenshots on the PR, viewport recorded |
| HR-014-02 | Light and dark appearance matches the reference prototype; pill contrast acceptable; no new hex literal in `git diff` (command output recorded) | Screenshots and command output |
| HR-014-03 | Screen-reader pass (VoiceOver or NVDA) of the card grid, the mapping editor and the delivery drawer | Reviewer name and notes in the task card |
| HR-014-04 | In a real browser, the autocomplete and the two date fields behave per the keyboard map | Notes in the task card |

### Acceptance Criteria

Each criterion is proved by the listed test or command (TF-02). `NOT RUN` is recorded, never `PASS`, when a suite cannot execute.

| ID | Criterion | Proof |
|---|---|---|
| AC-014-01 | The list request carries `page`, `pageSize=24`, `sort`, repeated `kind`, `state`, `health`, `q` exactly as set in the toolbar | DM-01 |
| AC-014-02 | A card shows every field of FR-014-02 including `warnings[]` and the five pill derivations of contract §2.2 | DC-01 |
| AC-014-03 | Counter links produce the URLs of FR-014-04 | DC-02 |
| AC-014-04 | Control visibility equals the permission matrix for each permission subset; the route shows forbidden without Read | DC-03, DR-01 |
| AC-014-05 | Every state-matrix row renders its exact text and recovery control | DC-04, DC-28 |
| AC-014-06 | Create sends exactly the contract body (`retryPolicy` top-level) and the new destination appears Disabled with a "Test connection" toast action | DC-08, DM-02 |
| AC-014-07 | All five destination catalogue fixtures render and submit through `ConnectorForm` with no connector-specific code | DC-09 |
| AC-014-08 | Edit sends `version`; a stale version keeps the user's edits with the two 012 choices | DC-10, DC-11 |
| AC-014-09 | Server field errors, including `retryPolicy.*` and policy refusals, appear on their fields; input is kept | DC-12 |
| AC-014-10 | A dirty drawer (including retry policy and JSON view) prompts through the 012 guard; a clean one does not | DC-13 |
| AC-014-11 | Event types follow the catalogue schema; document types come from `GET /document-types` | DC-14, DC-15 |
| AC-014-12 | Retry-policy ranges and the schedule summary match contract §5.2 | DU-07, DC-16 |
| AC-014-13 | Mapping serialisation, suggestions, editing and JSON view match contract §7.4 | DU-01, DU-05, DC-17, DC-18, DC-20 |
| AC-014-14 | Local mapping validation yields exactly the errors and warnings of the table | DU-02 |
| AC-014-15 | Server mapping errors in the `["key"]` shapes are shown on the offending key | DU-03, DC-19 |
| AC-014-16 | The preview equals the evaluation rules and carries the "Approximate" note | DU-04, DC-21 |
| AC-014-17 | The mapping-version warning appears only for a changed mapping and states version + 1 | DU-06, DC-22 |
| AC-014-18 | Override fields are editable only by tenant administrators, show their warnings, and plain `http://` is blocked without the override | DU-11, DC-23 |
| AC-014-19 | The signing-secret action opens the rotate dialog for Secret holders only and no secret value reaches the DOM | DC-24 |
| AC-014-20 | Test, Enable, Disable and Delete behave per FR-014-13 and FR-014-14 and send nothing on cancel | DC-05, DC-06, DC-07 |
| AC-014-21 | Deliveries filters, sort and URL state behave as specified (listed parameters only) | DU-08, DC-25, DC-26, DR-02 |
| AC-014-22 | Retry is offered only for `Failed` and `DeadLettered`, needs confirmation and reports the attempt number | DC-27 |
| AC-014-23 | The drawer shows attempts newest first and never an un-redacted credential or an executable preview | DU-09, DC-28, DM-07 |
| AC-014-24 | Polling follows the specified intervals and stops or pauses as specified | DU-12, DC-29 |
| AC-014-25 | Deliver without force queues on `202`; the `200` DeliveryDto leads to the force step that sends `force` and `reason` | DM-04, DC-30 |
| AC-014-26 | The kill-switch banner shows only when outbound delivery is off, including for read-only users, and no settings write is made | DC-32 |
| AC-014-27 | Unknown enum values never crash and render neutral fallbacks | DU-10, DC-33 |
| AC-014-28 | SQL preview sends `dryRun: true`, shows `statement` and `parameters[]` with masked values as received, works on a Disabled destination and creates no delivery | DM-04, DC-31 |
| AC-014-29 | Timeouts, network and rate-limit responses produce the canonical states and the unknown-outcome copy for mutations | DM-03, DM-05, DC-04, DC-07 |
| AC-014-30 | Every mutation invalidates exactly the keys of the invalidation table | DM-06 |
| AC-014-31 | Accessibility behaviours of the Accessibility section hold | DA-01 to DA-05 |
| AC-014-32 | `tsc -b && vite build` succeeds; `vitest run` passes with counts recorded | commands (ICC U-12, U-13) |
| AC-014-33 | No new `#rrggbb` literal, no `any`, no `@ts-ignore`, no `console` in production paths | HR-014-02 command output, `tsc -b`, repository search recorded (ICC U-08, U-11) |

### Traceability

| Requirement | Functional requirement | Tests |
|---|---|---|
| REQ §9.2 Destinations tab; contract §5.1 | FR-014-01 to 04, 13, 14 | DC-01 to DC-07 |
| REQ §9.2 picker; contract §3 | FR-014-05, 08, 09 | DC-08, DC-09, DC-14, DC-15 |
| Contract §1.3, §5.2 | FR-014-06 | DC-10, DC-11 |
| Contract §7.4 mapping | FR-014-07, 10 | DU-01 to DU-06, DC-17 to DC-22 |
| Contract §5.2 retry policy | FR-014-05 | DU-07, DC-16 |
| DST-W05; contract §6.2 | FR-014-11 | DC-24 |
| DST-W07; SR-01, SR-11, SR-20 | FR-014-12 | DC-23 |
| REQ §9.2 deliveries; contract §5.3 | FR-014-15 to 18 | DU-08, DC-25 to DC-29 |
| Contract §5.2 deliver, force, dry run; DST-D08; SR-21 | FR-014-19, 20 | DM-04, DC-30, DC-31 |
| GAP-SEC-10; SR-01 | FR-014-21 | DC-32 |
| UI-01 to UI-10 | all | DC-*, DA-*, HR-014-* |
| ICC C-01, C-02, U-01 to U-13 | all | DM-01 to DM-07, DC-33, DA-*, commands |

### Follow-On Readiness

- **Reconciliation summary** (DST-A06, contract §8.4, Hardening wave): replace the body of `ReconciliationSlot` with a read-only summary (`expected`, `delivered`, `failed`, `deadLettered`, `pending`, `batches[]`) using `integrationsKeys.destinations.reconciliation(id, { fromUtc, toUtc })`, `staleTime` 60 s, no polling. The slot, the key entry and the `apiRoutes` member already exist.
- **Server-side mapping preview** (gap G-014-03): `MappingPreview` isolates evaluation behind `usePreviewPayload()`; a server call replaces that hook only.
- **Table values in the preview** (gap G-014-06): the evaluator already returns arrays; only the sample reader changes.
- **New destination type**: appears through the catalogue with no change here (NFR-11).

### Definition of Done

- [ ] CLIENTPKG-012 and CLIENTPKG-013 are merged or their names are confirmed at the Context Gate; the CLIENTPKG-015 variable dialog bodies are available or the documented 012 fallbacks are in use
- [ ] Context Gate recorded `CONTEXT READY`; the real claim constants, the tenant-administrator role claim and the document-lookup parameters (gap G-014-07) are recorded in the task card
- [ ] Every acceptance criterion is evidenced by real command output in the task card Evidence table (TF-08); anything that could not run is `NOT RUN`
- [ ] `tsc -b && vite build` and `vitest run` outputs and counts recorded
- [ ] State matrix: one test per row (ICC U-01); every copy key used, no hard-coded user-visible string in the diff; canonical keys used, not restated
- [ ] The `autocomplete` and `date` `AppForm` primitives exist with tests and `Syncfusion-Wrappers.md` and `Syncfusion-Component-Standards.md` list them as documented exceptions
- [ ] `openspec/uiux/Screen-Catalog.md`, the Integrations spec leaf and architecture notes updated where this package changes them
- [ ] No secret, header value or preview content in `localStorage`, `sessionStorage`, logs or caches (DM-07)
- [ ] Each open gap below has a decision row in `.agent/DECISIONS-REQUIRED.md` (ICC §6) and the shipped behaviour matches the "Ships with" text
- [ ] Human review steps HR-014-01 to HR-014-04 attached to the PR
- [ ] Branch `IDP-<ID>`, commit `<ID>: <summary>`, PR title `Feature(<ID>):`, PR body per the confirmed template; one task, one PR

### Contract gaps found

Re-baselined against contract v1.0 as amended. Resolved items are listed once so reviewers can see where the contract now answers them; only the open items need a decision.

**Resolved by the contract (no action)**

| Former gap | Resolved by |
|---|---|
| Document types and fields for autocomplete and `documentTypes` | `GET /integrations/document-types` (§7.4) |
| Mapping error `field` for dotted keys; key grammar; prefix conflicts; table result shape | `field = configuration.mapping["<key>"]`, grammar and array-of-scalars shape (§7.4); conflicts are errors (SR-10) |
| Meaning of `mask` | Log, preview and `bodyPreview` only, never the delivered value (SR-10) |
| Position of `retryPolicy`; manual-retry backoff restart; jitter above the maximum | Top-level optional member, full replace (§5.2); SR-04 |
| Override request members and admin gate | `allowInsecureHttp` + `insecureHttpReason` (`rest-api`, `webhook`), `allowUnencryptedConnection` + `unencryptedConnectionReason` (`sql-database`), tenant administrator only (SR-01, SR-11, §1.4) |
| Force-deliver `reason`, the `200` body, dry run | §5.2 (`reason` 10..500, `DeliveryDto`, `dryRun` body) |
| Kill-switch read route | `GET /integrations/settings`, `Integration.Read` (§1.4, SR-01) |
| Webhook rotation overlap | `overlapSeconds` on the environment-variable `PUT` (§6.2) |
| Sortable fields; `fromUtc`/`toUtc` semantics; nullability rule | §1.2 |
| Effect of Disable on queued deliveries; delete rule | SR-08, §5.2 (delete only when Disabled and none InProgress; queued become Cancelled) |
| Schema subset lacking `items`, `maxItems`, `enumLabels` | §3.1 amended |
| Extension points the shell lacked | CLIENTPKG-012 §10.8 to §10.13 |
| Operator-gated refusals | `400 INT-VALIDATION`, fixed message (SR-20) |

**Still open**

| ID | Gap | Proposed resolution | Ships with |
|---|---|---|---|
| G-014-01 | `eventType` in the `deliver` body is shown only as `"document.approved"`; whether `document.completed` is accepted is not stated | State that both data-bearing types are accepted when in the destination's `eventTypes` | Both offered, limited to the destination's `eventTypes` |
| G-014-02 | Contract §9.2 names no audit action for the `sql-database` unencrypted-connection override or for a dry run | Add `integration.override.unencrypted-connection` (reason 10..500) and state dry run is unaudited | Request sent as specified; no client assumption about the audit event |
| G-014-03 | No server mapping preview, so client evaluation can diverge (`format`, coercion rules) | Add `POST /destinations/mapping-preview { kind, mapping, documentId } -> { payload, issues[] }` (`Integration.Read`) | Client-side approximate preview with the "Approximate" note; `format` not applied |
| G-014-04 | `DestinationSummaryDto.warnings[].code` values are not catalogued; only `message` is specified for display | Catalogue the codes in §7.1 | `message` shown verbatim, `code` ignored |
| G-014-05 | Nullability of `lastDeliveryAtUtc` (a destination with no deliveries) and of `responseCode`, `latencyMs`, `lastAttemptAtUtc` before the first attempt: the examples show them non-null | Mark them nullable in §5.1 and §5.3 | Typed nullable; UI shows "No deliveries yet" or an em dash |
| G-014-06 | The document extraction read model (CLIENTPKG-011) has no table-row shape, so table values cannot be previewed; `approvedAtUtc` and `approvedBy` are not on document read models | Add table rows to the extraction read model; expose approval metadata | Placeholder arrays and placeholder approval values in the preview |
| G-014-07 | The repository list parameters for text search, status and document type (sample and document pickers) are not in the contract | Confirm `search`, `status`, `documentType`, `pageSize` against CLIENTPKG-006 at the Context Gate and cite them | Adapter `documentLookup`; GUID paste always works |
| G-014-08 | Whether `OverrideField` may be shown to a user holding `Integration.Secret` without the tenant-administrator role (the client has only the claim proxy until INT-D12 confirms the role constant) | Confirm the role claim constant (INT-D12) | Editable when `canSecret` as resolved by 012; `403` is authoritative |

