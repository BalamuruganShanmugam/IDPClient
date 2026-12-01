# WP-012 Integration Framework

> **Authoring and mirroring note.** This document is authored in the client repository (`bold-idp`) to be mirrored **unchanged** into `bold-idp-server` as `docs/work-packages/WP-012-integration-framework.md`. It is the server work package that REQ-INTEGRATIONS-001 and its task-format document (`REQ-INTEGRATIONS-001-TF`) refer to. WP-014 (the UI) is not part of it; it is delivered in the client repository as CLIENTPKG-012 to CLIENTPKG-016.
>
> **Statements about server code are not verified here.** Every statement about what exists in `bold-idp-server` (types, projects, enums, file names, permission constants) comes from REQ-INTEGRATIONS-001 §2, §10 and §13 and from the normative contract (`Integrations-API-Contract.md`). The author of this package could not open the server repository. Each such statement is to be **verified against the server at task start (Context Gate), not assumed**. Where verification changes a deliverable, the task card records the difference and the change is escalated (TF-06) rather than absorbed.
>
> **Contract precedence.** `Integrations-API-Contract.md` wins over this document. Its section 13 resolutions SR-01 to SR-19 and its security controls GAP-SEC-01 to GAP-SEC-22 are implemented here; the earlier proposals of this package are superseded wherever the contract now speaks (see "Contract gaps found").

## 1. Work Package Metadata

| Item | Value |
|---|---|
| Work package ID | WP-012 |
| Name | Integration Framework |
| Repository | `bold-idp-server` (ASP.NET Core, .NET 10) |
| Phase | Phase 1 |
| Module | Integrations (SCR-013 backend) |
| Priority | P0 |
| Status | Proposed |
| Type | Foundation / Infrastructure / Security |
| Delivery target | Server |
| Estimated complexity | Epic (ten tasks, T-101 to T-110; sub-PR splits proposed in CG-02) |
| Tasks | T-101, T-102, T-103, T-104, T-105, T-106, T-107, T-108, T-109, T-110 |
| Normative sources | `Integrations-API-Contract.md` (wins on conflict), `REQ-INTEGRATIONS-001-Requirements.md`, `REQ-INTEGRATIONS-001-TF-Task-Format.md`, `Integrations-Connector-Config-Schemas.md` |
| Consumers | WP-013 (connectors), CLIENTPKG-012..016 (UI) |
| Reviewers | Product, Architecture, Security, QA |

Suite-path aliases used in this document (suggestions; align to the existing test projects at the Context Gate):

| Alias | Path |
|---|---|
| `APP` | `tests/BoldIdp.Application.Tests/Integrations` |
| `INF` | `tests/BoldIdp.Infrastructure.Tests/Integrations` |
| `API` | `tests/BoldIdp.Api.Tests/Integrations` |
| `ARCH` | `tests/BoldIdp.ArchitectureTests` |
| `LOAD` | `tests/BoldIdp.Integrations.LoadTests` |
| `CONN` | `tests/BoldIdp.Infrastructure.Tests/Integrations/Connectors` |

## 2. Objective

Deliver the connector-agnostic foundation that lets Bold IDP ingest documents from external sources and deliver approved results to external destinations without any connector changing the core pipeline:

- a typed, tenant-aware, durable job queue with retry, dead letter and replay (REL-01 to REL-04, NFR-04, NFR-09);
- a persisted integration domain (connections, sync runs, deliveries, API clients, environment variables, upload links, audit) with strict tenant filtering (TEN-01, TEN-02);
- an encrypted, write-only secret store and the environment-variable API (CFG-01 to CFG-08);
- the connector contracts, catalogue, health service, mapping service, delivery orchestrator, sync executor and outbound HTTP client with the SSRF guard (GAP-SEC-01);
- the integration permission set and a placeholder authentication handler that can finally produce 401 and 403 (TEN-03 to TEN-07);
- the full administration route surface of contract sections 4 to 8, the OAuth token endpoints, mobile upload links and document source metadata (PIPE-01 to PIPE-06).

The framework is finished when a test-only connector can be registered, tested, enabled, synced or delivered to, retried, dead-lettered and audited through the API alone, and WP-013 can add all sixteen real connectors without touching framework code (SRC-C09, NFR-11).

## 3. Scope

### 3.1 In scope

All deliverables of tasks T-101 to T-110 in section 6, the route table of section 7, the architecture-test changes of section 9, and the measured performance acceptance of section 10.

### 3.2 Out of scope (package level)

| Item | Where it goes |
|---|---|
| Any concrete connector (SMB, SFTP, Graph, Google, Azure, S3, REST, webhook, SQL, data lake, analytics) | WP-013 |
| The Integrations UI, including the one-time secret panels and the mobile upload page | WP-014 = CLIENTPKG-012..016 in the client repository |
| Real identity provider, real user sign-in and consent page, tenant resolution beyond the default tenant (SDK-015) | Platform work; see RISK-03, RISK-04, contract SR-07 |
| Persistence of the existing document, review and processing repositories (they stay in memory, RISK-01) | Separate platform task; WP-012 handles the consequence by the ledger rule of contract SR-03 |
| Production message broker adapter (DEC-02) | Follow-up behind `IIntegrationJobQueue` |
| Key Vault or HSM key custody (DEC-03) | Follow-up behind `IKeyEncryptionKeyProvider` |
| Malware-scanning provider choice (DEC-07) | The seam and fail-closed modes are in T-102 |
| Multi-tenant administration UI | Out of scope of the whole feature (REQ §4.2) |

## 4. Facts taken from the requirement, to be verified at the Context Gate

| # | Fact (source) | Verify by |
|---|---|---|
| F-01 | `IBackgroundJobQueue.QueueAsync(Guid, …)` is an unbounded, non-durable `Channel<Guid>`, the only production adapter (REQ §2, REL-02) | Read the interface and adapter; confirm no other adapter |
| F-02 | `IDocumentStorageService.SaveAsync(IFormFile, …)` is the only save method (REQ §2) | Read the interface; record the exact parameters the stream overload mirrors |
| F-03 | `BoldIdp.Domain.Documents.Document` is the live repository entity, stored by `InMemoryDocumentRepository`; `DocumentContext` is the legacy aggregate carrying free-text `SourceSystem` (REQ §2, §10.2) | Read both; list every writer and reader of `SourceSystem` |
| F-04 | `SchemaPermissions` and `ReviewPermissions` exist; the placeholder handler grants `ReviewPermissions.All` wholesale (REQ §7.2, §10.2) | Read the handler; record how permission claims are supplied to it today |
| F-05 | All repositories are in memory; no EF Core in the codebase; `ITenantProvider` resolves a hard-coded default tenant (REQ §13, RISK-01, RISK-03) | Confirm; confirm DEC-01 status before T-103 |
| F-06 | `DocumentsController` and `SchemaPackagesController` use `[ApiVersion("1.0")]` and route `api/v{version:apiVersion}/…` (REQ §8.1) | Copy the exact attribute set |
| F-07 | `ArchitectureRulesTests` bans `Syncfusion`, `Azure`, `Abbyy`, `Google`, `Amazon`, `BoldIdp.Infrastructure`, `BoldIdp.Application` prefixes in `BoldIdp.Domain` (REQ §10.3) | Read the rule; extend it, do not replace it |
| F-08 | `POST /api/v1/documents/upload` returns the bare `UploadDocumentResponse`, multipart field `Document` (REQ §8.1) | Capture a golden response before touching anything |
| F-09 | `DocumentStatus` has `Completed`, `Failed`, `Ready` and `ReviewStatus` has `Approved`, `ReviewRequired` (REQ DST-C04) | Read both enums; the eligibility test uses the real members |
| F-10 | `MappingDestination` enum carries SAP, Dynamics365, NetSuite, Oracle, Salesforce, Custom with no execution behind it (REQ §10.2) | Decide with Architecture whether to extend (as REQ states) or leave and use `connectorId` only |
| F-11 | A schema-package read service exists from which document type and field names can be resolved (needed by mapping validation, contract 7.4) | Locate it; if absent, escalate (contract SR-10) |
| F-12 | Where approval is persisted and where status changes are written (needed for the T-110 lifecycle seam, SR-18) | Locate the single write path; if there are several, escalate (TF-06) |
| F-13 | An existing review-routing rule can force a document to human review and exclude it from Straight Through Processing (needed for `sourceTrust`, GAP-SEC-11) | Locate it; if absent, escalate before T-110 closes |
| F-14 | The tenant-administrator role claim and the existing upload-permission constant (contract 1.4, INT-D12) | Read them; record both constants in the task card |

## 5. Architecture and shared design decisions

### 5.1 Layering

| Layer | Contents added by WP-012 |
|---|---|
| `BoldIdp.Domain` | Aggregates and value objects (no vendor types, no persistence types): `IntegrationConnection`, `IntegrationSyncRun`, `IntegrationSyncItem`, `IntegrationDelivery`, `IntegrationDeliveryAttempt`, `ApiClient`, `EnvironmentVariable`, `UploadLink`, `BatchUpload`, `IntegrationAuditEvent`, `IntegrationJob`, `IntegrationIngestLedgerEntry`, `IntegrationBatchManifest`, `IntegrationTenantSettings`, `UploadLinkIdempotencyEntry`, enums of contract 2 |
| `BoldIdp.Application` | Ports and services: `IIntegrationJobQueue`, `IIntegrationJobStore`, `IRetryScheduler`, `IDeadLetterService`, `ISourceConnector`, `IDestinationConnector`, `IConnectorRegistry`, `IIntegrationHealthService`, `IIntegrationMappingService`, `ISecretStore`, `ISecretResolver`, `ICredentialReferenceValidator`, `IOutboundHttpClientFactory`, `IEgressGuard`, `IIntegrationAuditWriter`, `IDocumentIngestionPipeline`, `IDocumentFingerprintIndex`, `IMalwareScanner`, `IDocumentLifecycleEventSink`, repositories, orchestrators |
| `BoldIdp.Infrastructure` | EF Core / PostgreSQL implementations, persistent queue adapter, AES-GCM envelope crypto, outbound factory, in-memory adapters, test-only fake connector assembly reference lives in tests only |
| `BoldIdp.Api` | Controllers of section 7.2, authorization handlers, error envelope |

Connector-specific types never enter Domain or Application (REQ §10.3). The domain vendor ban is extended in T-103 (section 9).

### 5.2 Job state machine

`JobStatus`: `Queued`, `Leased`, `Succeeded`, `RetryScheduled`, `DeadLettered`, `Cancelled`.

| From | To | Trigger |
|---|---|---|
| `Queued` | `Leased` | Worker lease (sets `lease_expires_at`) |
| `Queued` | `Cancelled` | `CancelAsync` |
| `Leased` | `Succeeded` | `CompleteAsync` |
| `Leased` | `RetryScheduled` | `FailAsync` with attempts remaining (sets `not_before_at` from the backoff) |
| `Leased` | `DeadLettered` | `FailAsync` with the attempt count equal to the cap, or a permanent failure |
| `Leased` | `Queued` | Lease expiry (attempt incremented, at-least-once redelivery) |
| `Leased` | `Cancelled` | `CancelAsync` after the handler observed cancellation |
| `RetryScheduled` | `Queued` | `not_before_at` reached |
| `RetryScheduled` | `Cancelled` | `CancelAsync` |
| `DeadLettered` | `Queued` | `ReplayAsync` (fresh budget) |

All other pairs are illegal and throw `InvalidJobTransitionException` (AC-101-09). Domain state machines for deliveries (contract 2.3: `Queued`, `InProgress`, `Succeeded`, `Failed`, `DeadLettered`, `Cancelled`) and sync runs (`Queued`, `Running`, `Succeeded`, `PartiallySucceeded`, `Failed`, `Cancelled`) are owned by their aggregates and map onto job transitions: a delivery is `Failed` while its job is `RetryScheduled`, `DeadLettered` when its job is `DeadLettered`.

### 5.3 At-least-once and the outbox

- The job table **is** the transactional outbox: a state change (create delivery, create sync run) and its job row are written in one database transaction (AC-103-10). A dispatcher leases due rows with `SELECT … FOR UPDATE SKIP LOCKED`.
- A lease has a visibility timeout and is extended by heartbeat. A lease that expires returns the job to `Queued` with `Attempt + 1` (AC-101-04).
- Handlers must be idempotent. Source handlers use the ingest ledger (SRC-C07); delivery handlers record the attempt **before** sending and reuse the idempotency key and frozen payload (contract 7.3, NFR-09). Targets that cannot deduplicate are outside the exactly-once guarantee and the delivery log says so.
- Crash recovery (contract SR-04, REL-04): a `source.sync` job that is dead-lettered or cancelled marks its sync run `Failed` or `Cancelled` and frees the partial unique index slot; a run left `Running` is closed `Failed` when its job is redelivered. A redelivered delivery job closes any `InProgress` attempt row as `FailedRetryable` with reason `UNKNOWN`; that row counts as an attempt. The delivery `attempt` number is the **count of attempt rows**, never the job attempt (AC-106-36, AC-106-37).
- Races are resolved by unique constraints with retry: `sequence_no` per (document, destination), `forceSequence` per delivery key, the sync-run slot, the ingest ledger and the upload-link `uses` counter (AC-106-34).
- The in-memory adapter is a development and test adapter; the host refuses to start in Production with it when `Integrations:Enabled=true` (AC-101-12). A broker adapter (DEC-02) is a later swap behind the same interface and must pass the same `QueueContractTests`.

### 5.4 Retry schedule (contract 5.2, REL-03)

`retryPolicy` defaults: `maxAttempts 8` (1..20), `initialDelaySeconds 30` (5..3600), `backoffFactor 2.0` (1.0..5.0), `maxDelaySeconds 3600` (30..86400), `jitterPercent 20` (0..50).

```csharp
public sealed record RetryPolicy(int MaxAttempts = 8, int InitialDelaySeconds = 30,
    double BackoffFactor = 2.0, int MaxDelaySeconds = 3600, int JitterPercent = 20);

public interface IRetryScheduler
{
    // attemptIndexInCycle n = attempt - attemptAtCycleStart + 1 (contract 5.2). n = 1 has no delay.
    TimeSpan DelayBefore(RetryPolicy policy, int attemptIndexInCycle, TimeSpan? retryAfter, Random rng);
}
// n >= 2: delay = min(maxDelay, initial * factor^(n-2));  delay *= 1 + uniform(-j, +j);  (contract 5.2)
// if retryAfter > delay: delay = min(retryAfter, maxDelay)
```

The contract applies the cap before the jitter, so a jittered delay can exceed `maxDelaySeconds` by up to `jitterPercent` (contract SR-04). `maxAttempts` counts total attempts. After the last failed attempt the delivery is `DeadLettered`; a `FailedPermanent` attempt dead-letters at once. A manual retry starts a new cycle: the attempt number keeps increasing, the backoff index restarts at 1, and the cap becomes `attemptAtRetry + maxAttempts`, which is what `DeliverySummaryDto.maxAttempts` shows (AC-101-18, AC-106-14). A failed source run is not retried automatically; transient item failures are retried inside the run up to 3 times (SR-04, schema document §5.2).

### 5.5 Persistence model (technology neutral; EF Core / PostgreSQL per DEC-01 default)

Rules for every table below: `tenant_id uuid not null`; a global tenant query filter in the data layer; every index that serves a tenant query starts with `tenant_id`; timestamps are `timestamptz` UTC; JSON columns are `jsonb`. The technology can change if DEC-01 is decided otherwise; ports, contract tests and the column list stay.

| Entity (table) | Columns | Keys and indexes | Notes |
|---|---|---|---|
| `IntegrationConnection` (`integration_connections`) | `id`, `tenant_id`, `direction` (Source/Destination), `connector_id`, `name`, `name_normalized`, `description`, `state`, `requires_test`, `version` (concurrency token), `configuration` jsonb, `configuration_schema_version`, `credentials` jsonb (role to variable name only), `is_built_in` (exposed as `isBuiltIn`), `schedule_interval_minutes`, `next_run_at`, `mapping_version`, `health_status`, `health_last_checked_at`, `health_last_success_at`, `consecutive_failures`, `last_error_code`, `last_error_summary`, `last_error_at`, `last_test_requested_at`, `created_at`, `updated_at`, `created_by`, `updated_by` | PK `id`; unique `(tenant_id, direction, name_normalized)`; index `(tenant_id, direction, connector_id)`; index `(tenant_id, direction, state)`; index `(next_run_at)` where `state = Enabled` and `direction = Source` | `credentials` never holds a value. `last_test_requested_at` supports the 1 per 10 s limit with a conditional update (multi-node safe). Uniqueness per direction (SR-15) |
| `IntegrationConnectionSecretRef` | `connection_id`, `tenant_id`, `role`, `variable_name` | PK `(connection_id, role)`; index `(tenant_id, variable_name)`; FK to variable with restrict | Normalised copy of `credentials` so `referencedBy` and delete blocking are race-free |
| `IntegrationSourceCursor` | `connection_id`, `tenant_id`, `cursor_kind`, `cursor_value`, `updated_at` | PK `connection_id` | Opaque per connector; commit rule in WP-013 §3 |
| `IntegrationConnectionStats` | `connection_id`, `tenant_id`, `delivered`, `failed`, `dead_lettered`, `queued`, `last_delivery_at`; hourly buckets table `(connection_id, hour_utc, ingested, failed)` for `ingestedLast24h` | PK `connection_id`; PK `(connection_id, hour_utc)` | Updated in the same transaction as delivery or item transitions; never changes `version` |
| `IntegrationSyncRun` | `id`, `tenant_id`, `connection_id`, `trigger`, `status`, `job_id`, `queued_at`, `started_at`, `finished_at`, `discovered`, `ingested`, `skipped`, `failed`, `error_code`, `error_summary` | PK `id`; index `(tenant_id, connection_id, started_at desc)`; **partial unique `(connection_id)` where `status in (Queued, Running)`** | Enforces `INT-SYNC-IN-PROGRESS` |
| `IntegrationSyncItem` | `id`, `tenant_id`, `sync_run_id`, `connection_id`, `external_id`, `location`, `file_name`, `size_bytes`, `outcome`, `document_id`, `reason`, `processed_at` | PK `id`; index `(sync_run_id, processed_at)`; index `(tenant_id, connection_id, external_id)` | `reason` from contract 10.3 only |
| `IntegrationIngestLedgerEntry` | `tenant_id`, `connection_id`, `external_id`, `change_key`, `content_sha256`, `outcome`, `document_id`, `last_seen_at` | **unique `(connection_id, external_id)`** (latest change key, schema document §5.3); index `(tenant_id, content_sha256)` | Idempotency (SRC-C07); a hit is honoured only while the document still exists (SR-03) |
| `IntegrationDelivery` | `id`, `tenant_id`, `destination_id`, `document_id`, `event_type`, `event_id`, `idempotency_key`, `approval_version`, `lifecycle_sequence`, `force_sequence`, `mapping_version`, `status`, `attempt`, `attempt_cap`, `next_attempt_at`, `last_attempt_at`, `response_code`, `latency_ms`, `error_code`, `error_summary`, `payload_reference`, `sequence_no`, `correlation_id`, `created_at`, `updated_at`, `row_version` | PK `id`; **unique `(tenant_id, destination_id, idempotency_key)`** (a forced re-delivery has a different key because `force_sequence` is part of it; there is no partial index); **unique `(tenant_id, destination_id, document_id, sequence_no)`**; index `(tenant_id, destination_id, created_at desc)`; index `(tenant_id, destination_id, status)` | `sequence_no` orders deliveries per document and destination (DST-C12); `force_sequence` is 0 or the next forced value; `lifecycle_sequence` is set for non-data-bearing events; both sequences are assigned with unique-constraint-with-retry |
| `IntegrationDeliveryAttempt` | `id`, `tenant_id`, `delivery_id`, `attempt_number`, `status`, `started_at`, `latency_ms`, `transport_status`, `response_code`, `error_code`, `error_detail` (redacted), `request_redacted` jsonb, `response_redacted` jsonb | PK `id`; unique `(delivery_id, attempt_number)` | Row written `InProgress` before the send |
| `IntegrationDeliveryPayload` | `payload_reference`, `tenant_id`, `delivery_id`, `ciphertext`, `wrapped_key`, `key_id`, `created_at` | PK `payload_reference` | Frozen payload (AC-106-20), encrypted with the envelope scheme of 5.6 because it holds extracted business data |
| `IntegrationJob` | `job_id`, `tenant_id`, `job_type`, `payload` jsonb (ids only), `status`, `attempt`, `max_attempts`, `not_before_at`, `lease_owner`, `lease_expires_at`, `ordering_key`, `concurrency_key`, `dedupe_key`, `correlation_id`, `created_at`, `completed_at`, `last_error` | PK `job_id`; index `(status, not_before_at)`; **unique `(tenant_id, dedupe_key)` where `dedupe_key is not null` and status not terminal**; index `(tenant_id, ordering_key)` | The outbox |
| `ApiClient` | `client_id` (opaque, unique), `tenant_id`, `name`, `name_normalized`, `description`, `flow`, `scopes`, `token_lifetime_seconds`, `redirect_uris`, `status`, `secret_hash`, `secret_fingerprint`, `previous_secret_hash`, `previous_secret_expires_at`, `version`, `created_at`, `last_used_at`, `created_by`, `revoked_at`, `purge_after` | PK `client_id`; unique `(tenant_id, name_normalized)`; index `(tenant_id, status)` | Secret stored only as a keyed hash |
| `OAuthAuthorizationCode`, `OAuthRefreshToken` | hashes, `client_id`, `tenant_id`, `user_id`, `redirect_uri`, `code_challenge`, `scopes`, `expires_at`, `consumed_at` / `revoked_at`, `family_id` | PK hash; index `(client_id)` | T-108 |
| `EnvironmentVariable` | `id`, `tenant_id`, `name` (upper case), `type`, `description`, `current_version_no`, `fingerprint`, `created_at`, `updated_at`, `created_by` | unique `(tenant_id, name)` | |
| `EnvironmentVariableVersion` | `variable_id`, `version_no`, `ciphertext`, `nonce`, `tag`, `wrapped_key`, `key_id`, `created_at`, `superseded_at`, `overlap_until` | PK `(variable_id, version_no)` | The previous version is kept until `overlap_until` = rotation time + `overlapSeconds` (contract 6.2, DST-W05), then purged |
| `UploadLinkIdempotencyEntry` | `link_id`, `tenant_id`, `idempotency_key`, `response_body`, `created_at` | PK `(link_id, idempotency_key)`; index `(created_at)` | Replay store of contract 8.7, purged after 24 h (GAP-SEC-18) |
| `UploadLink` | `link_id`, `tenant_id`, `name`, `supplier_reference`, `token_hash` (32 bytes), `expires_at`, `max_uses`, `uses`, `max_file_size_mb`, `revoked_at`, `last_used_at`, `created_by`, `created_at` | PK `link_id`; index `(tenant_id, created_at desc)` | Status is derived: Revoked, Expired, Exhausted, Active |
| `BatchUpload`, `BatchUploadItem` | batch: `batch_id`, `tenant_id`, `source_connection_id`, `status`, `dry_run`, `total`, `accepted`, `rejected`, `duplicates`, `created_by`, `created_at`, `expires_at`; item: `batch_id`, `idx`, `file_name`, `size_bytes`, `outcome`, `reason`, `document_id` | PK `batch_id`; PK `(batch_id, idx)`; index `(tenant_id, expires_at)` | Retained 30 days |
| `IntegrationAuditEvent` | `event_id`, `tenant_id`, `timestamp_utc`, `correlation_id`, `actor_type`, `actor_id`, `actor_ip`, `action`, `target_type`, `target_id`, `target_name`, `outcome`, `reason`, `changes` jsonb, `value_changed` | PK `event_id`; index `(tenant_id, timestamp_utc desc)`; index `(tenant_id, target_type, target_id, timestamp_utc desc)`; index `(tenant_id, action, timestamp_utc desc)` | Append-only: update and delete are denied to the application role; only a separate audit-maintenance role deletes, and only at retention end (GAP-SEC-21) |
| `IntegrationBatchManifest` | `batch_id`, `tenant_id`, `destination_id`, `document_count`, `schema_version`, `checksum`, `status`, `created_at` | PK `batch_id`; index `(tenant_id, destination_id, created_at desc)` | Written by T-305, read by the reconciliation route |
| `IntegrationTenantSettings` | `tenant_id`, `outbound_enabled` (default true), `allow_localhost_redirects` (default false), `version`, `updated_at`, `updated_by` | PK `tenant_id` | Contract SR-01 |
| `IntegrationEgressAllowEntry` | `id`, `tenant_id`, `host`, `ports`, `reason`, `created_by`, `created_at` | unique `(tenant_id, host)` | Contract SR-01; entries inside `IntegrationsPlatformDenyCidrs` are refused |

Retention: batches 30 days and revoked API clients 90 days (contract 12); deliveries and attempts 365 days, payloads and delivery previews 90 days, audit 730 days (contract SR-09; `Integrations:Retention:DeliveryDays`, `PayloadDays`, `AuditDays`); the idempotency replay store 24 h. Deleting a document purges its delivery previews and payload. Time-based decisions (leases, `not_before`, rate limits, link expiry, replay expiry, retention) use the **database clock** (GAP-SEC-22, AC-103-18).

Tenant filter rules: global query filter on every tenant entity (AC-103-05); repositories take the tenant explicitly as well; `IgnoreQueryFilters` only in allow-listed classes (AC-103-07); a job handler runs with the tenant of its envelope (AC-101-16); the public upload route establishes the tenant from the link record only after the token verifies.

### 5.6 Secret handling (CFG-02 to CFG-06, GAP-SEC-06)

```csharp
public enum SecretType { Secret, ConnectionString, PrivateKey, Password, Token, JsonKey }

public interface ISecretStore                       // write side, used by the environment-variable API
{
    Task<SecretMetadata> CreateAsync(Guid tenantId, string name, SecretType type, string value, string? description, CancellationToken ct);
    Task<SecretMetadata> RotateAsync(Guid tenantId, string name, string value, string? description, CancellationToken ct);
    Task<SecretMetadata?> GetMetadataAsync(Guid tenantId, string name, CancellationToken ct);
    Task<PagedResult<SecretMetadata>> ListAsync(Guid tenantId, SecretQuery q, CancellationToken ct);
    Task DeleteAsync(Guid tenantId, string name, CancellationToken ct);   // SecretReferencedException lists referrers
}

public interface ISecretResolver                    // read side, internal only, never reachable from a controller
{
    ValueTask<ResolvedSecret> ResolveAsync(Guid tenantId, string name, CancellationToken ct);   // the only resolution call
}

public sealed class ResolvedSecret : IDisposable    // ToString() == "[secret]"; JSON serialisation throws; Dispose zeroes the buffers
{ public ReadOnlySpan<byte> Utf8 { get; } public string AsString();
  public ResolvedSecret? Previous { get; } }        // non-null only while the rotation overlap runs (see below)

public interface ICredentialReferenceValidator       // used by create and update of connections
{ Task<IReadOnlyList<ApiError>> ValidateAsync(Guid tenantId, ConnectorDescriptor d, IReadOnlyDictionary<string,string> credentials, CancellationToken ct); }

public interface IKeyEncryptionKeyProvider           // platform-managed key (DEC-03); Key Vault is an alternative implementation
{ ValueTask<byte[]> WrapAsync(byte[] dek, string keyId, ReadOnlyMemory<byte> aad, CancellationToken ct);
  ValueTask<byte[]> UnwrapAsync(byte[] wrapped, string keyId, ReadOnlyMemory<byte> aad, CancellationToken ct);
  string CurrentKeyId { get; } byte[] DeriveFingerprintKey(Guid tenantId); }
```

Envelope encryption: a random 256-bit data key per secret version; AES-256-GCM with a 96-bit random nonce, 128-bit tag, additional authenticated data `tenantId | name | versionNo`; the data key is wrapped by the key-encryption key and stored with `key_id`; the key-encryption key never reaches the database. Name resolution: names are upper-cased and compared ordinally (contract 8.5); resolution is always `(tenantId, name)`, so a connection can only reach its own tenant's variables. No decrypted-value cache is allowed, so rotation applies to the next call (CFG-04). **Rotation overlap, stated once (contract 6.2 and 7.5):** `PUT /environment-variables/{name}` with `value` and `overlapSeconds` (0..86,400, default 0) creates a new version and keeps the previous one until `overlap_until`; while it runs `ResolvedSecret.Previous` is non-null and the webhook connector signs with both (`v1=<new>,v1=<old>`); there is no second variable, no webhook-level window and no separate previous-value API. Fingerprint (contract 6.2): `sha256:` + first 4 hex + `…` (U+2026) + last 4 hex of SHA-256 of `HMAC(tenantKey, value)` where `tenantKey = HKDF(platformKey, info = tenantId)`. The type `keyVaultReference` is deferred (INT-D19) and refused on write.

### 5.7 Outbound HTTP and the SSRF guard (GAP-SEC-01, RISK-06)

```csharp
public enum EgressPurpose { HttpOutbound, InternalSource /* sftp, shared-folder, network-drive */, InternalTarget /* sql-database, data-lake, azure-blob, amazon-s3 endpoints */ }

public interface IEgressGuard
{   // Resolves, validates every resolved address, returns the address to connect to (anti-rebinding).
    ValueTask<IPEndPoint> ResolveAsync(Guid tenantId, string host, int port, EgressPurpose purpose, CancellationToken ct);
    ValueTask<EgressDecision> EvaluateAsync(Guid tenantId, Uri target, EgressPurpose purpose, CancellationToken ct);   // used at save time
}

public sealed record OutboundHttpProfile(Guid TenantId, Guid ConnectionId, TimeSpan Timeout, bool AllowPlainHttp,
    IReadOnlyList<string> SecretQueryKeys, string CorrelationId);

public interface IOutboundHttpClientFactory { HttpClient Create(OutboundHttpProfile profile); }
```

Rules (all enforced by tests of section 6, T-106):

| Rule | Behaviour |
|---|---|
| Denied ranges for `HttpOutbound` | Loopback, link-local (including 169.254.169.254), RFC 1918, unique-local IPv6, multicast; also unspecified, `100.64.0.0/10`, `240.0.0.0/4`, and IPv4-mapped or NAT64 forms unwrapped before checking |
| Platform deny list (GAP-SEC-12) | Operator setting `IntegrationsPlatformDenyCidrs` (platform VNet ranges, `169.254.169.254`, `fd00:ec2::254`, `168.63.129.16`, loopback) applies to every purpose and can never be allow-listed; a settings `PUT` naming an address inside it is `400` |
| Allow-list | A host on the tenant `IntegrationEgressAllowEntry` list is allowed; each use is audited |
| `InternalSource` / `InternalTarget` (contract GAP-SEC-01) | Private ranges allowed (source hosts additionally need the operator setting `IntegrationsAllowPrivateSources`, GAP-SEC-14); loopback, link-local, multicast and metadata ranges denied unless allow-listed (never the platform deny list) |
| Ports | HTTP: 80 and 443 only unless allow-listed; `sql-database` 1433 and 5432 by default; SMB 445; SFTP any port; `http` scheme only with `AllowPlainHttp`, which is the audited override `allowInsecureHttp` + `insecureHttpReason` (contract SR-01) |
| DNS and IP-literal connect (GAP-SEC-15) | Resolved once per connection attempt, all addresses checked, connection made to the validated **IP literal** with the original name kept for TLS server name and `Host` (`SocketsHttpHandler.ConnectCallback`); SQL, SMB, SFTP and Graph port wrappers do the same through `IEgressGuard.ResolveAsync`; a provider that cannot is not accepted by the library criteria of WP-013 §5 unless Architecture waives it and records the residual risk |
| URLs (GAP-SEC-20) | A configured `url` or `endpointUrl` has no query string and no user-info; query-string API keys exist only for the `ApiKey` query authentication type and are redacted everywhere |
| Redirects | `AllowAutoRedirect = false`; a 3xx is a permanent failure `REDIRECT_NOT_ALLOWED` for deliveries |
| Handler | No cookies, no proxy by default, response buffered to at most 1 MiB, previews truncated to 4 KiB, transport retry disabled (retry belongs to the job scheduler; REQ §10.1 "retry" is read this way) |
| Logging | Method, scheme, host, path, status, latency, correlation id only; never query string, header or body; `X-Correlation-Id` always sent, taken from the request only when it matches `^[A-Za-z0-9_.-]{1,64}$` |
| SDK-based connectors | Route SDK HTTP through the factory handler where the SDK allows it; otherwise call `IEgressGuard.EvaluateAsync` on the configured endpoint before building the client and on every reconnect |

### 5.8 Mapping service (contract 7.4, DST-C08, DST-C09)

```csharp
public sealed record MappingRule(string Path, string? Type, string? Format, bool Required, JsonNode? Default, bool? Mask);

public interface IIntegrationMappingService
{
    MappingValidationResult Validate(IReadOnlyDictionary<string, MappingRule> mapping, MappingValidationContext ctx); // errors name the key
    MappingResult Apply(IReadOnlyDictionary<string, MappingRule> mapping, MappingInput input);                       // payload or permanent failure
}
public sealed record MappingResult(JsonObject? Data, string? FailureReason /* MAPPING_REQUIRED_MISSING | MAPPING_COERCION_FAILED */, string? FailedKey);
```

Semantics: keys are destination field names, `.` creates nesting; a value is a path string (shorthand for a rule with only `path`) or a rule; maximum 200 entries; roots `extraction.<field>`, `extraction.<table>[].<column>`, `document.<…>`, `approval.<…>`, `const:<literal>`; unresolved path yields `default` or `null`; `required: true` with no value is permanent `MAPPING_REQUIRED_MISSING`; coercion failure is permanent `MAPPING_COERCION_FAILED`; `date` is ISO-8601 unless `format`; unmapped extraction fields are never in the output; `mask` affects log, preview and `bodyPreview` rendering only, never the delivered value; mapped `data` values are masked in previews by default and `mask: false` opts out (contract SR-10, GAP-SEC-21). A key matches `^[A-Za-z_][A-Za-z0-9_]*(\.[A-Za-z_][A-Za-z0-9_]*)*$`; conflicting dotted keys (`a`, `a.b`) are an error naming both; errors carry `field = configuration.mapping["<key>"]` (rule path `…["<key>"].path`). Validation checks every root and field exists in the document types the destination is scoped to, through the schema-package read service (F-11) that also serves `GET /document-types`, and names the offending key. The "classified sensitive" attribute comes from the schema package field; if it is absent the task escalates before T-106c closes (SR-10).

### 5.9 Orchestration (what T-106 builds, what WP-013 relies on)

| Component | Behaviour |
|---|---|
| `SyncExecutor` (job `source.sync`) | Creates and advances the `IntegrationSyncRun`; calls `ISourceConnector.PullAsync`; per item: ledger check, `IDocumentIngestionPipeline`, ledger write, item outcome, completion callback; commits the cursor only when the run has no `Failed` item; honours cancellation on disable; records health and metrics; writes `integration.source.synced` and `sync-completed` |
| `SyncScheduler` | Hosted service that enqueues one `source.sync` per due slot for `Enabled` sources with `schedule`, dedupe key `sync:{connectionId}:{slotStartUtc}` |
| `DeliveryPlanner` | Consumes `DocumentLifecycleEvent` (T-110) in `lifecycleSequence` order. Eligibility is evaluated on **every** lifecycle event, not only on the event that names the type: for each `Enabled` destination whose `eventTypes` and `documentTypes` match, data-bearing deliveries are planned as soon as the document is `Completed` + `Approved` (so `document.approved` that fires before `Completed` is planned at the later event and never lost); the delivery is inserted idempotently by its unique key with the next `sequence_no`, and a `destination.deliver` job is enqueued in the same transaction |
| `DeliveryExecutor` (job `destination.deliver`) | Checks kill-switch gate (every destination kind), destination state, eligibility again, predecessor terminal (DST-C12); builds and freezes the payload once; writes the attempt `InProgress`; calls `IDestinationConnector.DeliverAsync`; records the result; schedules retry or dead letter; updates counters, health, metrics, audit |
| `JobGate` | `IJobGate.IsOpen(tenant, jobType)`; closed for `destination.deliver` when `OutboundEnabled = false`; closed jobs stay `Queued` and consume no attempt |

Event identity and idempotency (contract 7.3): `idempotencyKey = lower-hex SHA-256(tenantId \| documentId \| approvalVersion \| connectorId \| mappingVersion \| eventType \| forceSequence)` with literal `|` separators; for non-data-bearing events (`document.failed`, `document.status-changed`) the `approvalVersion` position holds `lifecycleSequence`, a per-document counter incremented on every status or review change, so repeated failures are not deduplicated away; `forceSequence` is 0 for a normal delivery and increases by one per forced re-delivery (contract 5.2), so a deduplicating target does not ignore a forced send. `eventId = UUIDv5(RFC 4122 DNS namespace 6ba7b810-9dad-11d1-80b4-00c04fd430c8, idempotencyKey)` is stable across attempts and different for a forced re-delivery (SR-09). Event envelope: contract 7.2. Non-data-bearing events (`document.failed`, `document.status-changed`) carry no extraction values and are allowed to `webhook` only (contract 7.1).

### 5.10 Operator settings (contract names; not tenant-editable)

| Setting | Purpose | Source requirement |
|---|---|---|
| `IntegrationsPlatformDenyCidrs` | Non-overridable egress deny list | GAP-SEC-12 |
| `IntegrationsMountRoots[tenant]` | Allowed roots for `shared-folder` | GAP-SEC-13 |
| `IntegrationsAllowPrivateSources` | Permit private-range source hosts (default false) | GAP-SEC-14 |
| `IntegrationsManagedIdentityAccounts` | Azure storage accounts a tenant may reach with managed identity | GAP-SEC-01, GAP-SEC-17 |
| `IntegrationsForbiddenAwsAccounts` | AWS accounts a `roleArn` may not belong to | GAP-SEC-17 |
| `Integrations:AppBaseUrl` | Base of upload-link URLs | GAP-SEC-18 |
| `Integrations:TrustedProxies` | Proxies whose `X-Forwarded-For` is honoured | GAP-SEC-18 |
| `Integrations:Retention:DeliveryDays` / `PayloadDays` / `AuditDays` | Retention (365 / 90 / 730) | SR-09, GAP-SEC-21 |
| `Integrations:Validation:LegacyUploadEnforcement` | `ObserveOnly` (default) or `Enforce` | SR-02, INT-D17 |
| `Integrations:Malware:Mode` | `Off` or `Required` | PIPE-05, DEC-07 |
| `Integrations:OAuth:AuthorizationCodeEnabled` | Default `false` until a platform sign-in exists | SR-07 |
| `Integrations:Metrics:TenantLabel` | Keep the `tenant` metric label | contract 9.3 |
| `Integrations:Queue:Adapter`, `Integrations:Enabled` | Queue adapter and master switch | REL-02 |

## 6. Task specifications

Every task is one pull request (TF-01; splits proposed in CG-02 keep the task id with a letter suffix). Each acceptance criterion is observable by the named test (TF-02). Criteria that only a human can judge are listed as review steps under **Verification** (TF-03). Secret handling is restated in every task that touches credentials (TF-07). The Evidence table of each task card is filled with real command output at close time (TF-08); `NOT RUN` is recorded when a suite cannot execute (TF-04).

### 6.1 T-101 Typed integration job envelope and durable queue seam

| Item | Value |
|---|---|
| Work item type | Backend Service / Infrastructure |
| Requirement | REL-01, REL-02, REL-03, REL-04, NFR-04, NFR-09, NFR-10; REQ §10.1 `IIntegrationJobQueue` |
| Depends on | none |
| Risk refs | RISK-02 |

**Deliverables**

```csharp
public sealed record IntegrationJobEnvelope(
    Guid JobId, string JobType /* "source.sync" | "destination.deliver" | "integration.maintenance" */,
    Guid TenantId, string PayloadJson /* ids only, never a secret, at most 64 KiB */,
    int Attempt /* 1-based, +1 per redelivery */, string CorrelationId,
    DateTimeOffset EnqueuedAtUtc, DateTimeOffset NotBeforeUtc,
    string? OrderingKey, string? ConcurrencyKey, string? DedupeKey, string SchemaVersion = "1");

public sealed record IntegrationJobLease(IntegrationJobEnvelope Job, DateTimeOffset LeaseExpiresAtUtc, string LeaseOwner);
public sealed record JobFailure(string ReasonCode, string RedactedSummary, bool Permanent, TimeSpan? RetryAfter);

public interface IIntegrationJobQueue
{
    ValueTask<EnqueueResult> EnqueueAsync(IntegrationJobEnvelope job, CancellationToken ct);           // dedupe on (TenantId, DedupeKey)
    IAsyncEnumerable<IntegrationJobLease> LeaseAsync(JobFilter filter, CancellationToken ct);          // FIFO per JobType, honours OrderingKey, caps
    ValueTask ExtendLeaseAsync(IntegrationJobLease lease, CancellationToken ct);
    ValueTask CompleteAsync(IntegrationJobLease lease, CancellationToken ct);
    ValueTask FailAsync(IntegrationJobLease lease, JobFailure failure, RetryPolicy policy, CancellationToken ct); // schedule retry or dead-letter
    ValueTask<bool> CancelAsync(Guid jobId, CancellationToken ct);
}

public interface IDeadLetterService
{
    Task<PagedResult<IntegrationJobEnvelope>> ListAsync(Guid tenantId, string? jobType, PageRequest page, CancellationToken ct);
    Task ReplayAsync(Guid tenantId, Guid jobId, CancellationToken ct);       // DeadLettered -> Queued, fresh budget, Attempt continues
}

public interface IIntegrationJobHandler { string JobType { get; } Task HandleAsync(IntegrationJobEnvelope job, IJobContext ctx, CancellationToken ct); }
public interface IJobConcurrencyPolicy { int GetLimit(IntegrationJobEnvelope job); }  // destination maxConcurrency (default 4), source 1
public interface IJobGate { bool IsOpen(Guid tenantId, string jobType); }              // kill-switch hook, default always open
```

- `InMemoryIntegrationJobQueue`: development and test adapter, bounded, registered by `Integrations:Queue:Adapter=InMemory`; `IBackgroundJobQueue` and its adapter are not modified.
- `IIntegrationJobStore`: persistence port used by the persistent adapter of T-103; the `QueueContractTests` base class every adapter must pass is delivered here.
- `IntegrationJobWorker`: hosted service; leases per type with a global slot count, `MaxLeasedPerTenant` (default 50) and `IJobConcurrencyPolicy` per `ConcurrencyKey`; extends leases while a handler runs; establishes the tenant scope and the correlation logging scope; cancels the handler token on cancel or shutdown.
- `BackoffCalculator : IRetryScheduler` (section 5.4, backoff index restarts per manual-retry cycle) and the state machine of section 5.2.
- `IntegrationMetrics`: every instrument of contract 9.3 is declared here (`bidp_integration_documents_ingested_total`, `…_sync_runs_total`, `…_deliveries_total`, `…_retries_total`, `…_dead_letters_total`, `…_delivery_latency_ms`, `…_sync_duration_s`, `…_queue_depth{type}`) and recorded by T-101 (queue depth, retries, dead letters) and T-106 (the rest). `Integrations:Metrics:TenantLabel` (default true) drops the `tenant` label when false.
- Startup guard: Production with `Integrations:Enabled=true` and the in-memory adapter fails to start.

**Acceptance criteria**

| ID | Requirement | Acceptance criterion (observable) | Test (suite · type · what it proves) |
|---|---|---|---|
| AC-101-01 | REL-02 | An `IntegrationJobEnvelope` serialised to JSON and back preserves every member (JobId, JobType, TenantId, PayloadJson, Attempt, CorrelationId, OrderingKey, ConcurrencyKey, DedupeKey, NotBeforeUtc). Enqueue refuses `TenantId = Guid.Empty`, an empty `JobType`, and a payload above 64 KiB. | `APP/Jobs/EnvelopeTests` · Unit · field round-trip and invalid-envelope refusal |
| AC-101-02 | REL-02 | FIFO: 1,000 jobs of one type enqueued with equal `NotBeforeUtc` are leased in enqueue order by a single consumer. | `APP/Jobs/QueueContractTests.Fifo` · Unit (runs against every adapter) · ordering |
| AC-101-03 | REL-02 | Cancellation: a `Queued` job cancelled before lease is never leased; a `Leased` job cancelled has its handler `CancellationToken` already signalled when `CancelAsync` returns (no timer involved); cancelling an unknown job returns `false`. | `APP/Jobs/QueueContractTests.Cancel` · Unit · three cancel paths |
| AC-101-04 | REL-02, NFR-09 | Attempt count: when a lease expires without `CompleteAsync`/`FailAsync`, the job is redelivered with `Attempt` incremented by exactly 1 and `Attempt` is visible to the handler. | `APP/Jobs/QueueContractTests.Redelivery` · Unit (fake clock) · attempt increment on redelivery |
| AC-101-05 | NFR-09, REL-01 | At-least-once: a worker killed after the handler side effect and before `CompleteAsync` causes a second invocation; an idempotent test handler produces exactly one effect across 500 randomly crashed runs. | `APP/Jobs/AtLeastOnceTests` · Unit (crash injection) · redelivery plus idempotent handler gives one effect |
| AC-101-06 | REL-03 | Backoff vectors: with the default policy (initial 30 s, factor 2.0, cap 3600 s, jitter 0) the delay before attempts 2..8 is exactly 30, 60, 120, 240, 480, 960, 1920 s; with initial 600 s the delay before attempt 5 and attempt 6 is 3600 s (cap); attempt index 1 has no delay. | `APP/Retry/BackoffCalculatorTests.Vectors` · Unit · formula of contract 5.2 |
| AC-101-07 | REL-03 | Jitter and Retry-After: with `jitterPercent = 20` and a seeded RNG, 10,000 samples of the 120 s delay all fall within 96..144 s; a `Retry-After` larger than the computed delay replaces it (capped at `maxDelaySeconds`); a smaller `Retry-After` is ignored. | `APP/Retry/BackoffCalculatorTests.Jitter` · Unit · bounds and override rule |
| AC-101-08 | REL-04 | Dead letter: a job whose attempt count equals `maxAttempts` and fails again becomes `DeadLettered`, is never leased again, and `IDeadLetterService.ReplayAsync` returns it to `Queued` with a fresh budget and `Attempt` continuing from the previous value. | `APP/Jobs/DeadLetterTests` · Unit · exhaustion and replay |
| AC-101-09 | REL-01 | State machine: every (from, to) pair of `JobStatus` not in the table of WP-012 §5.2 throws `InvalidJobTransitionException`; every pair in the table succeeds. | `APP/Jobs/JobStateMachineTests` · Unit (exhaustive) · legal and illegal transitions |
| AC-101-10 | DST-C12 | Ordering key: with 16 workers and 200 jobs sharing 10 `OrderingKey` values, the maximum number of concurrently leased jobs per key is 1 across 100 repetitions (concurrency counter, no timing). | `APP/Jobs/OrderingKeyTests` · Unit (concurrency) · per-key serialisation |
| AC-101-11 | NFR-04 | Fair scheduling by lease order: with tenant A holding 10,000 queued jobs and tenant B holding 10, all of B's 10 jobs are among the first 60 leases handed out while A still has more than 9,000 queued (`MaxLeasedPerTenant = 50`, 100 worker slots, handlers completing on fake-clock ticks; no wall-clock threshold). | `APP/Jobs/FairnessTests` · Unit (fake clock) · no tenant starvation |
| AC-101-12 | REL-02 | Production guard: the host fails to start when `ASPNETCORE_ENVIRONMENT=Production`, `Integrations:Enabled=true` and the queue adapter is `InMemory`; it starts with `Persistent`; it starts in Development with `InMemory`. | `API/Startup/QueueAdapterGuardTests` · Integration (WebApplicationFactory) · durable adapter required in production |
| AC-101-13 | REL-10 | Metrics: instruments named in contract 9.3 exist with the listed names and label sets (`bidp_integration_queue_depth{type}`, `…_retries_total`, `…_dead_letters_total`, plus the delivery, sync and ingest instruments declared here and recorded by T-106); with `Integrations:Metrics:TenantLabel=false` the `tenant` label is absent. | `APP/Metrics/InstrumentCatalogueTests` · Unit (`MeterListener`) · names, labels, tenant-label switch |
| AC-101-14 | NFR-10 | Correlation: the `CorrelationId` of the envelope is present in the logging scope and the `Activity` baggage of the handler invocation, and is available as `IJobContext.CorrelationId`. | `APP/Jobs/CorrelationTests` · Unit · propagation into job handlers |
| AC-101-15 | PIPE-06, NFR-12 | The existing `IBackgroundJobQueue` and its in-memory adapter are unchanged: a reflection snapshot of their public members equals the committed snapshot, and the existing suite passes without edits. | `ARCH/ExistingQueueContractTests` · Architecture · existing queue contract unchanged |
| AC-101-16 | TEN-01 | Tenant scope: while a handler runs, `ITenantProvider.TenantId` equals the envelope `TenantId`; two jobs of different tenants executing concurrently never observe each other's tenant id (1,000 iterations). | `APP/Jobs/TenantScopeTests` · Unit (concurrency) · ambient tenant is the job tenant |
| AC-101-17 | REL-01 | Duplicate suppression: enqueueing two envelopes with the same non-null `DedupeKey` and tenant while the first is not terminal returns the first job and creates no second job. | `APP/Jobs/QueueContractTests.Dedupe` · Unit · DedupeKey semantics |
| AC-101-18 | REL-03 | Manual-retry cycle (contract 5.2): `DelayBefore` takes the attempt index within the cycle `n = attempt - attemptAtCycleStart + 1`; after a manual retry at attempt 8 (`maxAttempts` 8) the delays before attempts 9, 10, 11 are 0, 30, 60 s and the cycle cap is 16. | `APP/Retry/CycleIndexTests` · Unit · backoff restarts per cycle |
| AC-101-19 | GAP-SEC-22 | Database clock: lease expiry, `not_before` and dedupe windows are evaluated with the database clock; moving the application `TimeProvider` one hour forward or back changes no lease or schedule decision in the persistent adapter (the in-memory adapter uses `TimeProvider` by design). | `INF/Persistence/DatabaseClockTests` · Integration · no app-clock dependence |

**Out of scope (TF-05):** the persistent adapter and its tables (T-103); a broker adapter (DEC-02); any job handler (T-106); any route; changing `IBackgroundJobQueue`.

### 6.2 T-102 Stream-based storage save and the shared upload-validation pipeline

| Item | Value |
|---|---|
| Work item type | Backend Service |
| Requirement | PIPE-01, PIPE-04, PIPE-05, PIPE-06, GAP-SEC-05, GAP-SEC-22 |
| Depends on | none (the persisted duplicate index arrives with T-110; T-102 ships the port and an in-memory index) |
| Risk refs | RISK-05 |

**Deliverables**

```csharp
public interface IDocumentStorageService
{
    Task<StoredDocument> SaveAsync(IFormFile file, /* existing parameters, unchanged */ CancellationToken ct);   // retained, delegates to the stream overload
    Task<StoredDocument> SaveAsync(Stream content, DocumentStorageRequest request, CancellationToken ct);       // new; request mirrors the existing non-IFormFile parameters (F-02)
}
public sealed record DocumentStorageRequest(Guid TenantId, Guid DocumentId, string FileName, string? DeclaredContentType, long? DeclaredLength);

public sealed record IngestionRequest(Guid TenantId, SourceAttribution Source /* kind, connectorId, externalId, location, retrievedAtUtc */,
    string FileName, string? DeclaredContentType, long? DeclaredLength, string? UploadedBy, bool DryRun, string CorrelationId);
public enum IngestionOutcome { Accepted, Rejected, Duplicate, DryRunValid }
public sealed record IngestionResult(IngestionOutcome Outcome, Guid? DocumentId, string? Reason /* contract 10.3 */, bool Scanned);

public interface IDocumentIngestionPipeline { Task<IngestionResult> IngestAsync(IngestionRequest request, Stream content, CancellationToken ct); }

public interface IMalwareScanner { Task<ScanVerdict> ScanAsync(Stream content, string fileName, CancellationToken ct); } // Clean | Infected | Unavailable; default NotConfigured
public interface IDocumentFingerprintIndex { Task<Guid?> FindAsync(Guid tenantId, string sha256, CancellationToken ct); }
```

Pipeline order, one implementation used by the legacy route and every connector (PIPE-05):

1. File-name sanitisation (no path, no control characters, at most 255 characters).
2. Extension whitelist and declared content-type whitelist, **extracted unchanged from the existing validator** (`UploadValidationPolicy`), reason `UNSUPPORTED_FILE_TYPE`. The platform whitelist is `.pdf .docx .png .jpg .jpeg` (contract 12; TIFF, XLSX, MSG, EML are future formats); connector `fileTypes` can only narrow it. The same policy object feeds `GET /integrations/upload-policy` (T-107).
3. Single streaming pass into storage: count bytes (abort above `maxFileSizeMb` with `FILE_TOO_LARGE` and delete the partial file), compute SHA-256, capture the first 8 KiB for content sniffing; empty content is `EMPTY_FILE`.
4. Content sniffing by signature for every whitelisted type; a mismatch with the extension is `UNSUPPORTED_FILE_TYPE`; a recognised container type whose cheap structural check fails is `CORRUPT_FILE`.
5. Malware verdict through the seam: `Infected` is `MALWARE_DETECTED`; with `Integrations:Malware:Mode=Required` an unavailable scanner rejects with `SCAN_UNAVAILABLE` (fail closed; `DEPENDENCY_UNAVAILABLE` on connector test checks); `Mode=Off` accepts with `Scanned=false`. The provider is DEC-07 and is not chosen here.
6. Duplicate check on `(tenantId, sha256)` through `IDocumentFingerprintIndex`; hit is `Duplicate` with reason `DUPLICATE`.
7. Registration through the **same registration service as the browser path** (extracted, not rewritten): document `Registered`, source metadata set, queued through the existing `IBackgroundJobQueue` (PIPE-01).
8. `DryRun` runs steps 1 to 6 against a spooled copy and writes nothing.

The legacy upload route calls the same pipeline (SRC-W04). Because that tightens the legacy route, `Integrations:Validation:LegacyUploadEnforcement = ObserveOnly | Enforce` governs it (contract SR-02, INT-D17; default `ObserveOnly` for one release with a `would_reject` metric); the route's request and response shapes are unchanged in both modes. `IngestionRequest.Source` names a connection or an API client; a request naming neither is registered with `SourceTrust = Unrecognised` (T-110, GAP-SEC-11). The pattern evaluator (`\z` semantics) and the linear-time glob matcher used by every connector live here (AC-102-13).

**Acceptance criteria**

| ID | Requirement | Acceptance criterion (observable) | Test (suite · type · what it proves) |
|---|---|---|---|
| AC-102-01 | PIPE-04 | `IDocumentStorageService` exposes a stream-based save; the `IFormFile` overload still exists, delegates to it, and every pre-existing storage test passes without modification. | `INF/Storage/StreamSaveTests` + existing storage suite · Unit · overload added, old one retained |
| AC-102-02 | PIPE-04 | Streaming at the storage layer: saving a 200 MiB non-seekable stream directly through `IDocumentStorageService` (the pipeline file-size limit is not in this path) raises peak managed heap growth by less than 32 MiB (`GC.GetTotalAllocatedBytes`, `GC.GetGCMemoryInfo`). | `INF/Storage/StreamSaveMemoryTests` · Unit · no full buffering |
| AC-102-03 | PIPE-04, GAP-SEC-05 | File-name handling: names containing `..`, a path separator, a drive letter, NUL or control characters, or longer than 255 characters are sanitised or rejected, and the stored path stays under the tenant root (path-guard pattern of the existing local storage). | `INF/Storage/FileNameGuardTests` · Unit (corpus of 25 names) · no path escape |
| AC-102-04 | PIPE-05, GAP-SEC-05 | Reason matrix: for the fixture set the shared pipeline returns exactly `UNSUPPORTED_FILE_TYPE` (extension not on the platform whitelist `.pdf .docx .png .jpg .jpeg`; a `.pdf` whose bytes are a PNG; `invoice.pdf.exe`; a `.tiff` file), `EMPTY_FILE` (0 bytes), `CORRUPT_FILE` (ZIP-container type with unreadable central directory), `MALWARE_DETECTED` (fake scanner verdict Infected), `DUPLICATE` (same SHA-256 already ingested for the tenant), `FILE_TOO_LARGE` (over limit), and `Accepted` for valid files of every whitelisted type. | `APP/Ingestion/ValidationMatrixTests` · Unit (table-driven) · one reason per fixture, sniffing beats extension |
| AC-102-05 | PIPE-05, PIPE-01 | Parity: the same fixture set submitted through `POST /api/v1/documents/upload` and through `IDocumentIngestionPipeline` yields the same accept/reject decision and reason per file. | `API/Ingestion/UploadParityTests` · Integration · one pipeline for both paths |
| AC-102-06 | PIPE-05 | Size limit is enforced on the byte count read, not only on the declared length: a stream declaring 1 KiB but delivering 60 MiB (limit 50 MiB) is rejected `FILE_TOO_LARGE` and no partial file remains in storage. | `INF/Ingestion/SizeEnforcementTests` · Unit · mid-stream abort and cleanup |
| AC-102-07 | PIPE-05 | SHA-256 is computed in the same single pass as the save and equals an independently computed hash of the fixture; a second ingestion of identical bytes by the same tenant is `Duplicate`, by another tenant is `Accepted`. | `APP/Ingestion/DuplicateTests` · Unit · hash and tenant-scoped duplicate rule |
| AC-102-08 | PIPE-05, GAP-SEC-05 | Scanner seam: verdict `Infected` rejects with `MALWARE_DETECTED`; with `Integrations:Malware:Mode=Required` and the scanner throwing or reporting unavailable the file is rejected with `SCAN_UNAVAILABLE` (fail closed) and nothing is stored; with `Mode=Off` the file is accepted and the outcome carries `scanned=false`. An internal scanner or store outage during a connector test reports `DEPENDENCY_UNAVAILABLE`. | `APP/Ingestion/MalwareSeamTests` · Unit (fake scanner) · modes and reason codes |
| AC-102-09 | PIPE-06, NFR-12 | The existing upload route still returns the bare `UploadDocumentResponse` for a valid file and its existing rejection shapes for invalid files; response bodies equal the committed golden JSON. | `API/Documents/UploadContractGoldenTests` · Integration · legacy contract unchanged |
| AC-102-10 | PIPE-05, PIPE-06 | Legacy enforcement mode (contract SR-02): with `Integrations:Validation:LegacyUploadEnforcement=ObserveOnly` (default) the legacy route accepts a 60 MiB file and increments `bidp_integration_validation_would_reject_total`; with `Enforce` it rejects it using the route's existing rejection shape. Both modes return the same response shape for accepted files. | `API/Documents/LegacyEnforcementTests` · Integration · both modes behave as stated |
| AC-102-11 | PIPE-01 | An accepted stream document is registered and queued through the same registration service as the browser path: the observed status sequence (`Registered` then `Queued`) and queue message equal those of a legacy upload of the same file. | `API/Ingestion/RegistrationParityTests` · Integration · identical lifecycle entry |
| AC-102-12 | PIPE-05 | `dryRun` performs every check and writes nothing: storage write count 0, document count unchanged, ledger rows 0. | `APP/Ingestion/DryRunTests` · Unit · validation without side effects |
| AC-102-13 | GAP-SEC-22 | Pattern and glob safety: the shared `PatternEvaluator` evaluates schema `pattern` values with `\z`-equivalent anchoring (`^[a-z]+$` rejects `abc\n`), and the file-name glob matcher is linear time: a step-counting matcher run on pathological input (`a*a*a*a*a*b` against 10,000 `a`) stays within `patternLength x nameLength` steps. | `APP/Validation/PatternAndGlobTests` · Unit · trailing-newline and complexity guards |

**Out of scope (TF-05):** archive expansion and the multi-file route (T-202); the `ContentSha256` column on `Document` (T-110); a scanning provider (DEC-07); web upload attribution (`sourceConnectorId`, T-201); any UI.

### 6.3 T-103 Integration domain model, persistence, job store, audit and settings

| Item | Value |
|---|---|
| Work item type | Backend Service / Infrastructure |
| Requirement | TEN-01, TEN-02, SRC-C02, SRC-C03, SRC-C07, DST-C02, DST-C03, REL-01, REL-02, REL-07, CFG-07, GAP-SEC-10, GAP-SEC-18, GAP-SEC-21, GAP-SEC-22, NFR-08, NFR-09, REQ §10.3 |
| Depends on | T-101 |
| Blocking decision | DEC-01, TF-Q1, TF-Q8 = INT-D06 (EF Core with PostgreSQL is the adopted default) |
| Risk refs | RISK-01, RISK-03 |

**Deliverables**

- Domain aggregates and enums of section 5.1 with the invariants: new connection `Disabled` and `RequiresTest = true`; `Enable()` refused while `RequiresTest`; a configuration or credential change sets `RequiresTest = true` and disables an `Enabled` connection (audit reason `ConfigurationChanged`); name or description change does neither; `Version` increments on every mutation; mapping change increments `MappingVersion`.
- Repository ports in Application (`IIntegrationConnectionRepository`, `ISyncRunRepository`, `IDeliveryRepository`, `IApiClientRepository`, `IEnvironmentVariableRepository`, `IUploadLinkRepository`, `IBatchUploadRepository`, `IAuditRepository`, `ITenantSettingsRepository`, `IIngestLedger`) with contract tests that any implementation must pass.
- Infrastructure: EF Core and PostgreSQL implementation of the model in section 5.5 with migrations, global tenant query filters, the `IIntegrationJobStore` implementation and `PersistentIntegrationJobQueue` (the outbox dispatcher, `FOR UPDATE SKIP LOCKED`), `ConnectionPurgeJob` (batches 30 days, revoked clients 90 days).
- `IIntegrationAuditWriter` and `AuditChangeBuilder` (contract 9.1: before and after for non-secret fields, variable **name** for credential references, `valueChanged = true` and an empty `changes` list for secret mutations); append-only enforcement in the database with two roles: the application role cannot update or delete, a separate audit-maintenance role purges at retention end (GAP-SEC-21). The migration script creates both roles; the retention job (`DeliveryDays`, `PayloadDays`, `AuditDays`, replay store 24 h) and the database-clock rule (GAP-SEC-22) are delivered here.
- `IIntegrationTenantSettings` read and write service (`OutboundEnabled`, `AllowLocalhostRedirects`, `Version`) and the egress allow-list store; the routes are `GET`/`PUT /settings` of contract SR-01, delivered in T-107.
- Architecture-test changes of section 9.

**Acceptance criteria**

| ID | Requirement | Acceptance criterion (observable) | Test (suite · type · what it proves) |
|---|---|---|---|
| AC-103-01 | TEN-01 | `IntegrationConnection`, `IntegrationSyncRun`, `IntegrationSyncItem`, `IntegrationDelivery`, `IntegrationDeliveryAttempt`, `ApiClient`, `EnvironmentVariable`, `UploadLink`, `UploadLinkIdempotencyEntry`, `BatchUpload`, `IntegrationAuditEvent`, `IntegrationJob`, `IntegrationIngestLedgerEntry`, `IntegrationBatchManifest` and `IntegrationTenantSettings` exist in `BoldIdp.Domain` and each carries a non-empty `TenantId`. | `ARCH/IntegrationDomainShapeTests` · Architecture (reflection) · entity set and tenant id |
| AC-103-02 | SRC-C02, DST-C02 | Name uniqueness: creating a second connection of the same direction in the same tenant whose name differs only by case fails with the repository name-conflict exception; the same name in another tenant succeeds. | `INF/Persistence/ConnectionNameTests` (PostgreSQL) · Integration · case-insensitive unique index |
| AC-103-03 | SRC-C03, DST-C03 | A new connection is `Disabled` with `RequiresTest = true`; `Enable()` throws while `RequiresTest = true`; a configuration or credential change sets `RequiresTest = true` and `State = Disabled`; a name or description change does neither. | `APP/Domain/ConnectionLifecycleTests` · Unit · contract 2.2 rules |
| AC-103-04 | CFG-07 | `Version` starts at 1 and increments on every mutation; two concurrent updates from version N yield exactly one success and one concurrency exception. | `INF/Persistence/ConcurrencyTests` · Integration · optimistic concurrency |
| AC-103-05 | TEN-02, NFR-08 | Every persisted entity that has a `TenantId` has a global query filter on tenant id (EF model metadata `GetQueryFilter() != null`). | `INF/Persistence/TenantFilterMetadataTests` · Unit · no unfiltered entity |
| AC-103-06 | TEN-02, NFR-08 | Cross-tenant: for every repository method, data written under tenant A is invisible to tenant B (list, get by id, count, update, delete) in a two-tenant fixture. | `INF/Persistence/CrossTenantTests` · Integration · zero cross-tenant access |
| AC-103-07 | TEN-02 | `IgnoreQueryFilters` appears only in the allow-listed maintenance classes (`ConnectionPurgeJob`, `UploadLinkPublicLookup`, `IntegrationJobDispatcher`). | `ARCH/IgnoreQueryFiltersAllowListTests` · Architecture (source scan) · filter bypass confined |
| AC-103-08 | REL-01 | Migrations apply to an empty PostgreSQL 16 database and create every table, unique index, partial unique index and secondary index listed in WP-012 §5.5 (verified by querying `pg_indexes`), including the unique `(tenant, destination, document, sequence_no)` delivery index and the unique `(tenant, destination, idempotency_key)` delivery index; a second `Queued` or `Running` sync run for one connection is rejected by the partial unique index. | `INF/Persistence/MigrationTests` (Testcontainers PostgreSQL) · Integration · schema and indexes as specified |
| AC-103-09 | REL-02, NFR-09 | The persistent queue adapter passes the whole `QueueContractTests` suite from T-101, and with 4 competing consumers over 10,000 jobs every job is leased exactly once while its lease is valid and none is lost after consumers are killed. | `INF/Persistence/PersistentQueueTests` · Integration · outbox dispatcher semantics |
| AC-103-10 | REL-01 | Outbox atomicity: a state change and its job enqueue commit together; when the transaction is rolled back no job exists (checked for delivery planning and sync enqueue). | `INF/Persistence/OutboxAtomicityTests` · Integration · no orphan jobs, no lost jobs |
| AC-103-11 | REL-07 | Audit writer persists every field of contract 9.1; with the **application** database role UPDATE and DELETE on the audit table are rejected; only the separate **audit-maintenance** role can delete, and only rows older than `Integrations:Retention:AuditDays` (default 730); rows cannot be altered through the repository. The test runs with the two roles created by the migration script. | `INF/Audit/AuditImmutabilityTests` (PostgreSQL, two roles) · Integration · immutability and role separation |
| AC-103-12 | CFG-07, CFG-02 | The audit change builder refuses a change whose field is a credential value: credential references record the variable name only and secret mutations record `valueChanged = true` with an empty `changes` list. | `APP/Audit/AuditChangeBuilderTests` · Unit · no secret material in audit |
| AC-103-13 | GAP-SEC-10 | `IntegrationTenantSettings` defaults are `OutboundEnabled = true` and `AllowLocalhostRedirects = false`; the egress allow-list table is empty for a new tenant. | `INF/Persistence/TenantSettingsTests` · Integration · defaults |
| AC-103-14 | SRC-C07 | The ingest ledger holds one row per `(connection, external id)` with the latest `change_key` and `content_sha256` (schema document §5.3); an upsert replaces the change key, a lookup by `(connection, external id)` returns it, and a second connection with the same external id has its own row. | `INF/Persistence/IngestLedgerTests` · Integration · idempotency record |
| AC-103-15 | REL-01 | The retention job removes batch uploads older than 30 days and revoked API clients older than 90 days, and removes nothing else (fixtures at 29, 30, 31 days and 89, 90, 91 days). | `INF/Persistence/RetentionPurgeTests` · Integration · fixed retention rules of contract 6.1 and 8.1 |
| AC-103-16 | NFR-11 | Architecture: the domain vendor ban lists `AWSSDK` in addition to the existing prefixes (`Syncfusion`, `Azure`, `Abbyy`, `Google`, `Amazon`, `BoldIdp.Infrastructure`, `BoldIdp.Application`), and a synthetic reference list containing `AWSSDK.S3` makes the rule fail; `Npgsql`, `Microsoft.EntityFrameworkCore`, `Microsoft.Graph`, `Microsoft.Identity`, `Renci`, `Microsoft.Data.SqlClient` and `Parquet` are also refused in `BoldIdp.Domain`. | `ARCH/ArchitectureRulesTests` (extended) · Architecture · REQ §10.3 ban extended before T-208 |
| AC-103-17 | GAP-SEC-21, REL-09 | Retention (contract SR-09): the purge job deletes deliveries and attempts older than `DeliveryDays` (365), frozen payloads and `request_redacted` / `bodyPreview` content older than `PayloadDays` (90), and audit rows older than `AuditDays` (730), each configurable and tested at the day before, the day of and the day after; deleting a document purges its delivery previews and payloads; audit rows are never touched by the application role. | `INF/Persistence/RetentionTests` · Integration (fake DB clock) · retention periods and document-deletion purge |
| AC-103-18 | GAP-SEC-22 | Database clock: rate-limit windows (`last_test_requested_at`), upload-link expiry and `uses` decrement, lease and `not_before` evaluation and idempotency-replay expiry all use the database `now()`; shifting the application `TimeProvider` by one hour changes none of those outcomes. | `INF/Persistence/DatabaseClockTests` · Integration · single time authority |
| AC-103-19 | GAP-SEC-18 | The `UploadLinkIdempotencyEntry` table holds `(link_id, idempotency_key, response_body, created_at)` with primary key `(link_id, idempotency_key)`, persists across a host restart and is purged after 24 h by the retention job. | `INF/Persistence/UploadIdempotencyStoreTests` · Integration · persisted replay store |

**Out of scope (TF-05):** any route; secret encryption (T-105; the tables exist here, the crypto does not); connector code; persistence of the document, review or processing repositories; broker transport.


### 6.4 T-104 Integration permissions and authorization

| Item | Value |
|---|---|
| Work item type | Backend Service / Security |
| Requirement | TEN-03, TEN-04, TEN-05, TEN-07 |
| Depends on | none |
| Risk refs | RISK-04 |

**Deliverables**

```csharp
public static class IntegrationPermissions
{
    public const string ClaimType = "<own claim type, following the SchemaPermissions pattern; verify the exact form (F-04)>";
    public const string Read = "Integration.Read";     // all GET routes under /integrations
    public const string Manage = "Integration.Manage"; // create, update, delete, enable, disable, sync, deliver, retry, links, API-client mutations, audit export
    public const string Test = "Integration.Test";     // /test routes
    public const string Secret = "Integration.Secret"; // environment-variable create, rotate, delete (also needs the tenant-administrator role)
    public static readonly IReadOnlyCollection<string> All = new[] { Read, Manage, Test, Secret };
}
public static class IntegrationAuthorizationExtensions { public static IServiceCollection AddIntegrationPolicies(this IServiceCollection services); }
```

- Four policies whose names equal the permission values; `Secret` additionally requires the tenant-administrator role (TEN-05; the role constant is verified at the Context Gate, F-14, INT-D12).
- `PlaceholderAuthenticationHandler` change: it resolves the integration claim through the same mechanism it uses for schema permissions, **stops granting `Integration.*` by default**, and produces no identity when no credentials are supplied on integration routes so that 401 is reachable (TEN-07). Review and schema behaviour is unchanged.
- An `IAuthorizationMiddlewareResultHandler` and challenge handler that write the `ApiResponse<T>` envelope with `INT-UNAUTHENTICATED` and `INT-FORBIDDEN` for `/api/v1/integrations/**`.
- The architecture test that every integration action has a policy or is on the anonymous allow-list.
- Client permission mapping (contract 1.4 table) is a client concern; the server exposes no new claim names beyond the four.

**Acceptance criteria**

| ID | Requirement | Acceptance criterion (observable) | Test (suite · type · what it proves) |
|---|---|---|---|
| AC-104-01 | TEN-03 | `IntegrationPermissions` defines `Read`, `Manage`, `Test`, `Secret` with the values `Integration.Read`, `Integration.Manage`, `Integration.Test`, `Integration.Secret`, an `All` set, and a claim type different from the claim types of `ReviewPermissions` and `SchemaPermissions`. | `APP/Authorization/IntegrationPermissionsTests` · Unit · constants and distinct claim type |
| AC-104-02 | TEN-03, TEN-04 | `AddIntegrationPolicies()` registers four policies whose names equal the permission values; each requires the integration claim with that value. | `APP/Authorization/PolicyRegistrationTests` · Unit · policy name equals permission value |
| AC-104-03 | TEN-05 | The `Integration.Secret` policy additionally requires the tenant-administrator role: claim without role gives 403, role without claim gives 403, both give 200 on the probe route. | `API/Authorization/SecretPolicyTests` · Integration · two-factor requirement |
| AC-104-04 | TEN-07 | The placeholder authentication handler no longer grants integration claims by default: a principal built with `ReviewPermissions.All` or `SchemaPermissions.All` holds no `Integration.*` claim; a principal built with only `Integration.Read` holds exactly that claim. | `API/Authorization/PlaceholderHandlerTests` · Integration · no default integration grant |
| AC-104-05 | TEN-04, TEN-07 | Probe matrix: four test-only endpoints, one per policy, return 401 for an anonymous caller, 403 for an authenticated caller without the claim, and 200 for a caller with the claim (4 endpoints x 6 principals). | `API/Authorization/ProbeMatrixTests` · Integration · 401, 403, 200 can all be produced |
| AC-104-06 | TEN-04 | 401 and 403 on `/api/v1/integrations/**` use the `ApiResponse<T>` envelope with `INT-UNAUTHENTICATED` and `INT-FORBIDDEN` and a `correlationId`; the OAuth and upload-link public routes are excluded. | `API/Authorization/ErrorEnvelopeTests` · Integration · contract 10.1 codes |
| AC-104-07 | TEN-04 | Authorization completeness: every action in an integration controller carries `[Authorize(Policy = ...)]`, the existing upload-permission policy, or is on the explicit anonymous allow-list (the two upload-link public actions and the two OAuth actions). | `ARCH/IntegrationRouteAuthorizationTests` · Architecture (reflection) · a route without permission is a defect |
| AC-104-08 | PIPE-06, NFR-12 | Existing authentication and authorization tests (review and schema claims) pass without modification. | Existing suite · Unit/Integration · no regression |

**Out of scope (TF-05):** a real identity provider or token validation (T-108 for API-client tokens); role administration; the existing upload-permission policy is reused, not redefined; any route.

### 6.5 T-105 Secret store and the environment-variable API

| Item | Value |
|---|---|
| Work item type | Backend Service / Security |
| Requirement | CFG-02, CFG-03, CFG-04, CFG-05, CFG-06, CFG-08, TEN-05, GAP-SEC-06, GAP-SEC-08 (server half), NFR-06, NFR-07, REL-08 |
| Depends on | T-103, T-104 |
| Risk refs | DEC-03 (key custody) |

**Deliverables:** the interfaces of section 5.6; `EnvelopeSecretStore` (AES-256-GCM, per-version data key, wrapped by `IKeyEncryptionKeyProvider`, rotation overlap by `overlapSeconds`, `PlatformKeyProvider` reading the key from configuration or the platform secret mechanism, never from the database); `EnvironmentVariableVersion` handling for rotation overlap; `CredentialReferenceValidator`; `SecretRedactor` (scrubs known secret values from log and preview text); the controller and routes below; `secret-scan` CI step.

| Method | Route | Permission | Request | Response | Errors |
|---|---|---|---|---|---|
| GET | `/api/v1/integrations/environment-variables` | `Integration.Read` | filters `type`, `q`; paging 1.2; default sort `name:asc` | `EnvironmentVariableDto` page (contract 6.2) including `referencedBy` | 401, 403 |
| GET | `/api/v1/integrations/environment-variables/{name}` | `Integration.Read` | none | `EnvironmentVariableDto` | 404 |
| POST | `/api/v1/integrations/environment-variables` | `Integration.Secret` + tenant admin | `{ name, type, value (1..8192 UTF-16 code units), description? (0..500) }` | `201` DTO without value | 400 `INT-VALIDATION`, 409 `INT-NAME-CONFLICT` |
| PUT | `/api/v1/integrations/environment-variables/{name}` | `Integration.Secret` + tenant admin | `{ value?, description?, overlapSeconds? }` (`value` = rotate, absent = description edit; `overlapSeconds` 0..86,400 only with `value`) | `200` DTO without value | 400, 404 |
| DELETE | `/api/v1/integrations/environment-variables/{name}` | `Integration.Secret` + tenant admin | none | `204` | 404, 409 `INT-SECRET-REFERENCED` with one `errors[]` entry per referrer |

Secret handling restated (TF-07): values are accepted once, encrypted before they touch storage, never returned, never logged, never in audit, job payloads, connection records or test fixtures; fixtures generate key material at run time.

**Acceptance criteria**

| ID | Requirement | Acceptance criterion (observable) | Test (suite · type · what it proves) |
|---|---|---|---|
| AC-105-01 | CFG-03, NFR-06, NFR-07 | At rest: after storing a sentinel value, a raw dump of every table and a scan of captured logs contain the sentinel zero times; storing the same value twice yields different ciphertext and nonce. | `INF/Secrets/EncryptionAtRestTests` (PostgreSQL) · Integration · no plaintext in storage |
| AC-105-02 | CFG-03, NFR-06 | AES-256-GCM parameters: key 32 bytes, nonce 12 bytes, tag 16 bytes; ciphertext moved to another tenant or variable name (changed AAD) or with one flipped bit fails to decrypt with `SecretUnavailableException`. | `INF/Secrets/EnvelopeCryptoTests` · Unit · algorithm and AAD binding |
| AC-105-03 | CFG-03 | The key-encryption key is obtained only from `IKeyEncryptionKeyProvider`; the database holds only the wrapped data key and `key_id`; rotating the KEK re-wraps all data keys and every secret still resolves. | `INF/Secrets/KekRotationTests` · Integration · key never stored with the secret |
| AC-105-04 | CFG-02, CFG-06 | No response of any environment-variable route (create, rotate, get, list, error bodies) contains the submitted value: the sentinel is absent from all response bodies and headers across the suite. | `API/EnvVars/NoValueReadbackTests` · Integration · write-only store |
| AC-105-05 | CFG-02 | Fingerprint: for fixed inputs the fingerprint equals `sha256:` + first 4 + `…` + last 4 hex characters of SHA-256 of HMAC(derived key, value), and the same value stored in two tenants yields different fingerprints (per-tenant key derivation, CG-15). | `APP/Secrets/FingerprintTests` · Unit · formula and cross-tenant property |
| AC-105-06 | CFG-06 | Name rules: `^[A-Z][A-Z0-9_]{2,63}$` accepted; lower-case, 2 characters, 65 characters, leading digit and any `BOLDIDP_` prefix rejected with `400 INT-VALIDATION` and `field = name`; a duplicate name in the tenant is `409 INT-NAME-CONFLICT`; the name is immutable. | `API/EnvVars/NameValidationTests` · Integration · table of boundary names |
| AC-105-07 | CFG-06 | Type and value validation: `privateKey` must parse as PEM or OpenSSH, `jsonKey` as JSON, `connectionString` as a non-empty key/value list; `keyVaultReference` is refused in Phase 1 (INT-D19); `value` length counts UTF-16 code units (0 and 8,193 rejected, 1 and 8,192 accepted, 4,097 emoji rejected); `description` above 500 characters rejected; error messages never echo the value. | `API/EnvVars/ValueValidationTests` · Integration · per-type and length boundaries |
| AC-105-08 | CFG-04 | Rotation and overlap (contract 6.2): `PUT { value, overlapSeconds }` makes the next `ISecretResolver.ResolveAsync` return the new value with no host restart or connector re-save; `ResolvedSecret.Previous` is non-null exactly while the overlap runs (`overlapSeconds` 0..86,400; 86,401 gives `400`; default 0 means no previous value) and null after it (fake database clock); `overlapSeconds` without `value` is `400`; a description-only `PUT` leaves value and fingerprint unchanged; sending `type` is rejected as an unknown member. | `INF/Secrets/RotationTests` · Integration · overlap window honoured, no re-save |
| AC-105-09 | CFG-04, CFG-06 | Delete: a variable referenced by one or more connections returns `409 INT-SECRET-REFERENCED` with one `errors[]` entry per referencing connection, each with `details = { kind, id, name }`, and a message naming them; after the references are removed delete returns 204; a reference created concurrently with a delete leaves either a 409 or a consistent delete, never a dangling reference (50 races). | `API/EnvVars/DeleteBlockedTests` · Integration · reference tracking and race safety |
| AC-105-10 | TEN-04, TEN-05 | Permissions: `GET` routes need `Integration.Read`; `POST`, `PUT`, `DELETE` need `Integration.Secret` and the tenant-administrator role; 401 anonymous, 403 for each missing element. | `API/EnvVars/AuthorizationTests` · Integration · route-by-route matrix |
| AC-105-11 | REL-07, CFG-07 | Audit: `integration.envvar.created`, `.rotated`, `.deleted` events are written with `valueChanged = true` where applicable, empty `changes`, and no value or value fingerprint. | `API/EnvVars/AuditTests` · Integration · secret mutations audited without values |
| AC-105-12 | REL-08, NFR-07 | Logging: all log output captured during the environment-variable and resolver tests (including exception paths) contains no secret value. | `INF/Secrets/LogLeakTests` · Integration (log capture) · zero secret exposure |
| AC-105-13 | GAP-SEC-06, TEN-02 | Cross-tenant: tenant B cannot read, rotate or delete tenant A's variable (404); `ISecretResolver.ResolveAsync(tenantB, nameOfA)` throws not-found; `ICredentialReferenceValidator` rejects a role referencing a name that exists only in another tenant. | `INF/Secrets/CrossTenantResolveTests` · Integration · credential scope |
| AC-105-14 | GAP-SEC-06, CFG-05 | `ResolvedSecret` zeroes its buffer on `Dispose`, renders as `[secret]` in `ToString()`, and fails JSON serialisation with an exception; the job envelope, connection record and delivery record schemas contain no secret-typed member (reflection). | `APP/Secrets/ResolvedSecretTests` + `ARCH/NoSecretInPersistedTypesTests` · Unit/Architecture · secret never copied |
| AC-105-15 | CFG-08 | Repository hygiene: the secret scanner (`gitleaks detect --no-banner`, or the repository scanner if one exists) exits 0 over the repository including test fixtures, and all key material in tests is generated at run time. | CI step `secret-scan` · Tool output · exit code 0 |
| AC-105-16 | GAP-SEC-08 | One-time values: the secret value of an environment variable appears in no response; (client secret and link token are covered in T-108 and T-109). | `API/EnvVars/NoValueReadbackTests` · Integration · server half of GAP-SEC-08 |
| AC-105-17 | CFG-06 | List and filters: `GET` filters `type` (repeatable) and `q`, sorts by `name` and `createdAtUtc` only (other sort fields `400`), default `name:asc`; `referencedBy.kind` is `source` or `destination`. | `API/EnvVars/ListTests` · Integration · contract 6.2 and 1.2 |

**Out of scope (TF-05):** Key Vault or HSM provider (interface only); connector credential handling (WP-013); the UI panels; any non-environment-variable secret type.

### 6.6 T-106 Connector contracts, catalogue, health, outbound HTTP, mapping, sync and delivery orchestration

| Item | Value |
|---|---|
| Work item type | Backend Service |
| Requirement | SRC-C01, SRC-C04, SRC-C06 to SRC-C10, DST-C01, DST-C04 to DST-C10, DST-C12, REL-03 to REL-08, REL-10, CFG-01, GAP-SEC-01, GAP-SEC-07, GAP-SEC-09 to GAP-SEC-12, GAP-SEC-14, GAP-SEC-15, GAP-SEC-20, GAP-SEC-22, NFR-01, NFR-02, NFR-04, NFR-11 |
| Depends on | T-101, T-102, T-103, T-105 (edges added by CG-03), T-110 for `DocumentLifecycleEvent` and `LifecycleSequence` |
| Risk refs | RISK-06, RISK-08, RISK-09, RISK-10 |

This task is Large; the sub-PR split of CG-02 is T-106a (contracts, catalogue, configuration validator, health, contract kit), T-106b (outbound HTTP, egress guard, redacted logging, dependency gate), T-106c (mapping service, sync executor and scheduler, delivery planner and executor, kill-switch, runtime audit and metrics). All three precede any connector.

**Deliverables**

```csharp
public enum ConnectorDirection { Source, Destination }
public sealed record ConnectorCapabilities(bool Pull, bool Push, bool Schedule, bool EventTrigger, bool DryRun);
public sealed record CredentialRole(string Name, string Label, bool Required, IReadOnlyList<string> VariableTypes);
public sealed record ConnectorDescriptor(string ConnectorId /* kebab-case, contract 2.1 */, ConnectorDirection Direction, string Category,
    string DisplayName, string Description, string SchemaVersion, string Icon, ConnectorCapabilities Capabilities,
    JsonObject ConfigurationSchema /* contract 3.1 subset */, IReadOnlyList<CredentialRole> CredentialRoles, JsonObject Defaults);

public sealed record ConnectorCheck(string Name, bool Passed, string Message /* fixed text */, string? ReasonCode /* contract 10.2 */);
public sealed record ConnectorTestResult(bool Passed, IReadOnlyList<ConnectorCheck> Checks); // stops at the first failing check

public sealed record ConnectorContext(Guid TenantId, Guid ConnectionId, string Name, JsonObject Configuration,
    IConnectorSecrets Secrets /* ISecretResolver bound to TenantId */, IOutboundHttpClientFactory Http, IEgressGuard Egress,
    TimeProvider Clock, string CorrelationId);

public interface ISourceConnector
{
    ConnectorDescriptor Descriptor { get; }
    Task<ConnectorTestResult> TestAsync(ConnectorContext ctx, CancellationToken ct);
    IAsyncEnumerable<SourceItem> PullAsync(SourcePullContext ctx, CancellationToken ct);   // called only when Capabilities.Pull
}
public sealed record SourcePullContext(ConnectorContext Connector, SourceCursor? Cursor, ISourceCursorWriter Cursors, int? MaxItems);
public sealed record SourceItem(string ExternalId, string Location, string FileName, long? SizeBytes, string? ContentType,
    DateTimeOffset? ModifiedAtUtc, string ChangeKey /* etag, version id, modified time, ... (schema document §5.3) */,
    Func<CancellationToken, ValueTask<Stream>> OpenReadAsync,
    Func<SourceItemDisposition, CancellationToken, ValueTask>? CompleteAsync /* move, delete after outcome */);

public interface IDestinationConnector
{
    ConnectorDescriptor Descriptor { get; }
    Task<ConnectorTestResult> TestAsync(ConnectorContext ctx, CancellationToken ct);
    Task<DeliveryResult> DeliverAsync(ConnectorContext ctx, DeliveryRequest request, CancellationToken ct);
}
public sealed record DeliveryRequest(Guid DeliveryId, int AttemptNumber, string EventId, string IdempotencyKey, string EventType,
    ReadOnlyMemory<byte> FrozenPayload /* contract 7.2 envelope, already mapped */, JsonObject Envelope, string CorrelationId, RetryPolicy Policy);
public enum DeliveryOutcome { Succeeded, FailedRetryable, FailedPermanent }
public sealed record DeliveryResult(DeliveryOutcome Outcome, string TransportStatus /* Http | Sql | ObjectStore | Batch */,
    int? ResponseCode, TimeSpan Latency, string? ReasonCode /* contract 10.2 */, string? RedactedDetail, TimeSpan? RetryAfter, DeliveryTrace Trace);
```

- Connectors do not throw for expected failures; an unexpected exception is mapped by the executor to `FailedRetryable` with reason `UNKNOWN` and a redacted summary. Reason codes are those of contract 10.2 and 10.3 including `EGRESS_BLOCKED`, `CREDENTIAL_INVALID` (variable missing, wrong type or unusable at use time), `DEPENDENCY_UNAVAILABLE` (internal scanner or store down) and `SCAN_UNAVAILABLE`.
- `IConnectorRegistry` and `AddIntegrationConnector<T>()`; startup validation of descriptors and the schema subset of contract 3.1 (host fails to start on violation); `ConfigurationValidator` (all violations with JSON-path `field`, unknown members rejected, `x-ui.showWhen` and `x-ui.disabledValues` evaluated, hidden fields rejected as not applicable per SR-10, `\z` pattern semantics, no query string or user-info in `url` or `endpointUrl`, rules R-1 to R-5 of schema document §3.2); every Phase 1 descriptor declares `eventTrigger = false` (contract 8.9); catalogue service for both catalogue routes.
- `IIntegrationHealthService`:

```csharp
public interface IIntegrationHealthService
{
    Task<TestOutcomeDto> RunTestAsync(Guid tenantId, Guid connectionId, CancellationToken ct);   // throws RateLimitedException(retryAfter) within 10 s of the last test
    Task RecordAttemptAsync(Guid tenantId, Guid connectionId, AttemptResult result, CancellationToken ct); // contract 2.2 transitions
    Task<HealthDto> GetAsync(Guid tenantId, Guid connectionId, CancellationToken ct);                 // persisted state, never calls the connector
}
```

  Transition rules (contract 2.2): success gives `Healthy`; one failure after a success gives `Degraded`; three consecutive failures or a failed test give `Failed`; `Disabled` exactly when `state = Disabled`; a `PartiallySucceeded` run counts as a success for health and records the item failures in `lastError` (contract SR-05); `Unknown` applies to built-in sources until first use.
- `IOutboundHttpClientFactory`, `IEgressGuard`, `RedactingLoggingHandler`, tenant allow-list service (section 5.7).
- `IIntegrationMappingService` (section 5.8), `SyncExecutor`, `SyncScheduler`, `DeliveryPlanner`, `DeliveryExecutor`, `JobGate` (section 5.9), runtime audit emission (`integration.source.tested|synced|sync-completed`, `integration.delivery.attempted|succeeded|failed|dead-lettered|retried`, `integration.destination.deliver-forced`, `integration.destination.tested`).
- Contract kits `SourceConnectorContractTests<T>`, `DestinationConnectorContractTests<T>`, `AnalyticsAdapterContractTests` skeleton, the shared fakes and test servers of WP-013 §2 (in-process Kestrel test server on loopback with a test-only egress allow-list entry).
- Test-route caps and operator gates (GAP-SEC-14): 50 connections and 30 tests per minute per tenant (cap errors per CG-37), `IntegrationsAllowPrivateSources`, `IntegrationsPlatformDenyCidrs`; submitter binding in the sync executor (GAP-SEC-11); the "connect to the validated IP literal" port wrappers (GAP-SEC-15).
- Dependency gate (GAP-SEC-09): `NuGetAudit` settings, NU1903 and NU1904 as errors, canary project, `dependency-gate` CI step.

**Acceptance criteria**

| ID | Requirement | Acceptance criterion (observable) | Test (suite · type · what it proves) |
|---|---|---|---|
| AC-106-01 | SRC-C01, DST-C01, SRC-C09, NFR-11 | Registration without core change: a test-only connector assembly registered through `AddIntegrationConnector<T>()` appears in both catalogues with its descriptor and can be created, tested, enabled, synced (source) or delivered to (destination) end to end, with no edit to any file outside the connector folder, its tests and the DI registration list. | `API/Connectors/ExtensibilityTests` + CI path check on `git diff --name-only` · Integration · adding a connector needs no core change |
| AC-106-02 | SRC-C01, DST-C01 | The catalogue entry of every registered connector has the members of contract 3 (`connectorId`, `direction`, `category`, `displayName`, `description`, `schemaVersion`, `icon`, `capabilities`, `configurationSchema`, `credentialRoles`, `defaults`), `defaults` equals the schema `default` values, the `configurationSchema` uses only the keywords of contract 3.1, and every Phase 1 descriptor has `capabilities.eventTrigger = false` (contract 8.9); a schema using `oneOf`, `$ref` or nesting deeper than one level fails host start; `POST /sources/{id}/events` is not routed (404). | `API/Connectors/CatalogueContractTests` · Integration · schema subset enforced at startup |
| AC-106-03 | CFG-01 | The configuration validator returns every violation with a JSON-path `field` (type, required, enum, min/max, length, pattern, format), rejects unknown members including members whose `x-ui.showWhen` condition is false, rejects `x-ui.disabledValues` values, rejects a `url` or `endpointUrl` containing a query string or user-info (GAP-SEC-20), and evaluates `pattern` with `\z` semantics (a value with a trailing newline fails). | `APP/Connectors/ConfigurationValidatorTests` · Unit (table of 35 cases) · all errors reported, strict patterns |
| AC-106-04 | REL-05 | Health transitions: `Unknown`/`Healthy`/`Degraded`/`Failed` x {success, failure, failed test} produce exactly the states of contract 2.2 (one failure after success gives `Degraded`; three consecutive failures or a failed test give `Failed`; next success gives `Healthy`); `Disabled` exactly when the connection is disabled; `state` never changes on `Degraded` or `Failed`. | `APP/Health/HealthTransitionTests` · Unit (exhaustive table) · contract 2.2 |
| AC-106-05 | REL-06 | Rate limit: a second `RunTestAsync` for one connection within 10 s (fake clock) throws `RateLimitedException` with the remaining seconds; after 10 s it runs; the limit holds across two service instances sharing one database. | `INF/Health/TestRateLimitTests` · Integration · 1 per 10 s per connection, multi-node safe |
| AC-106-06 | SRC-C06, SRC-C07, SRC-C08 | Sync executor: statuses and item outcomes follow contract 2.3; a run with at least one `Ingested` or skipped item and at least one `Failed` item is `PartiallySucceeded`; a connector that throws before any item makes the run `Failed`; documents registered before a failure keep their processing state. | `APP/Sync/SyncExecutorTests` · Unit (fake source) · run and item state rules |
| AC-106-07 | SRC-C07, NFR-09 | Idempotency ledger: running the same fake source twice ingests N documents once (second run all `SkippedUnchanged`); an item with a changed change key and new content creates a new document carrying the same `sourceExternalId` and a new `sourceExternalVersion`; a changed key with identical content is `SkippedDuplicate`; a ledger row whose document no longer exists is ingested again (contract SR-03). | `INF/Sync/IngestLedgerTests` · Integration · no duplicates, self-healing |
| AC-106-08 | SRC-C07 | Cursor rule (contract 4.2): the cursor commits only when the run has no `Failed` item (`Rejected` does not block it); after a run with a failed item the next run re-enumerates the same window and ingests only the previously failed item; `counts.failed` counts `Failed` and `Rejected`. | `APP/Sync/CursorCommitTests` · Unit · failed items are never skipped by the cursor |
| AC-106-09 | SRC-C04 | Disable: disabling a source cancels its schedule and `Queued` runs; a `Running` run stops after the current item with status `Cancelled`; already ingested documents remain. | `APP/Sync/DisableTests` · Unit · cancellation semantics |
| AC-106-10 | SRC-C06 | Scheduler: an `Enabled` source with `intervalMinutes = 15` gets one `source.sync` job per slot; a `Disabled` source gets none; two scheduler instances create one job per slot (dedupe key). | `INF/Sync/SchedulerTests` · Integration (fake clock) · schedule and single-fire |
| AC-106-11 | DST-C04 | Eligibility is evaluated on **every** lifecycle event for the document: over the cross product of `DocumentStatus` x `ReviewStatus` a data-bearing delivery is planned only for `Completed` + `Approved` and never for `Failed`, `ReviewRequired`, `Ready`; the event order "review approved while status is not yet `Completed`, then `Completed`" plans exactly one delivery for each subscribed event type at the second event and loses none; replaying any event plans no second delivery (unique idempotency key); the check is repeated immediately before each attempt and a delivery whose document is no longer eligible becomes `Cancelled`. | `APP/Delivery/EligibilityTests` · Unit (cross product and event orders) · DST-C04 guard, no lost approval |
| AC-106-12 | DST-C05 | Each attempt is recorded before the send with document id, connector id, payload reference, attempt number, transport status, response code, latency, timestamp and redacted error detail; an attempt row exists with `InProgress` even when the process is killed mid-send. | `INF/Delivery/AttemptRecordTests` · Integration (crash injection) · write-ahead attempt log |
| AC-106-13 | DST-C06, REL-03, REL-04 | Retry and dead letter: with a fake destination failing retryably, a delivery makes `maxAttempts` attempts spaced per contract 5.2, then becomes `DeadLettered` and counters move from `queued` to `deadLettered`; a `FailedPermanent` attempt dead-letters immediately. | `APP/Delivery/RetryDeadLetterTests` · Unit (fake clock) · schedule and terminal states |
| AC-106-14 | DST-C07 | Manual retry of a `Failed` or `DeadLettered` delivery queues attempt n+1 with a fresh budget (cap = attempt at retry + `maxAttempts`), starts a new backoff cycle (AC-101-18), audits `integration.delivery.retried`, and `DeliverySummaryDto.maxAttempts` shows the cap of the current cycle; other states are refused. | `APP/Delivery/ManualRetryTests` · Unit · budget reset |
| AC-106-15 | DST-C08, DST-C09 | Mapping golden vectors: one case per path root of contract 7.4 (`extraction.x`, `extraction.table[].col`, `document.*`, `approval.*`, `const:`), `type` coercions, `date` with and without `format`, `default`, `required`, dotted keys producing nesting, and the 200-entry limit (201 rejected); validation errors name the offending key. | `APP/Mapping/MappingServiceTests` · Unit (30 vectors) · contract 7.4 semantics |
| AC-106-16 | DST-C09 | Redaction: for 1,000 random extraction results the keys of the produced payload are a subset of the mapping keys (no unmapped field is ever sent); fields classified sensitive and not marked `mask: false` are `[masked]` in delivery-log previews; mapped values are unchanged in the sent payload. | `APP/Mapping/RedactionPropertyTests` · Unit (property-based) · only mapped data leaves |
| AC-106-17 | DST-C10, SRC-C08 | A delivery failure, dead letter or connector exception never changes the document status or review status (compared before and after); a throwing connector fails its job only and other jobs continue. | `APP/Delivery/NoDocumentMutationTests` · Unit · isolation of the pipeline |
| AC-106-18 | DST-C12 | Ordering: a second delivery for the same document and destination is not attempted while the first is `Queued`, `InProgress` or `Failed`; it is attempted once the first is `Succeeded`, `DeadLettered` or `Cancelled`; deliveries for different documents run in parallel up to the destination `maxConcurrency` (default 4, range 1..32). | `APP/Delivery/OrderingTests` · Unit · per-document sequencing and bounded parallelism |
| AC-106-19 | DST-C05, REL-01 | Idempotency identity: `idempotencyKey` equals lower-case hex SHA-256 of `tenantId`, `documentId`, `approvalVersion`, `connectorId`, `mappingVersion`, `eventType`, `forceSequence` joined with `\|` for the published vectors; for `document.failed` and `document.status-changed` the `approvalVersion` position holds `lifecycleSequence`, so two failures of one document give two keys; `forceSequence` is 0 normally and increases by 1 per forced re-delivery; `eventId` is a UUIDv5 over the key (DNS namespace `6ba7b810-9dad-11d1-80b4-00c04fd430c8`), identical across all attempts, and different for a forced re-delivery; a second approval version gives a new key. | `APP/Delivery/IdempotencyKeyTests` · Unit (published vectors) · contract 7.3 |
| AC-106-20 | DST-C05 | Payload freezing: the body sent on attempt 1 and on attempts 2..n is byte-identical (same hash), stored under `payloadReference`, and deleted at the delivery retention limit. | `INF/Delivery/FrozenPayloadTests` · Integration · retries resend the same bytes |
| AC-106-21 | GAP-SEC-01 | SSRF matrix against the outbound factory (fake DNS resolver): hosts resolving to 127.0.0.1, ::1, 10.0.0.1, 172.16.0.1, 192.168.1.1, 169.254.169.254, fd00::1, fe80::1, ff02::1, ::ffff:127.0.0.1, and decimal or octal IP literals are refused with `EGRESS_BLOCKED`; a public address is allowed; ports other than 80/443 are refused for HTTP and 1433/5432 (SQL), 445 (SMB) apply to their connectors; a host on the tenant allow-list is allowed and the use is audited; an address inside `IntegrationsPlatformDenyCidrs` is refused even when allow-listed, and a settings `PUT` naming such an address is `400` (GAP-SEC-12). | `INF/Outbound/SsrfGuardTests` · Unit/Integration · deny list, allow-list, platform deny list, ports |
| AC-106-22 | GAP-SEC-01 | Connect to the validated address: the guard returns an `IPEndPoint`; the HTTP handler and the SQL, SMB, SFTP and Graph port wrappers connect to that IP literal while keeping the original name for TLS server name and `Host`; a resolver returning a public address at validation and a private one afterwards never results in a connection to the private address; a 301/302/307/308 response is not followed and yields `REDIRECT_NOT_ALLOWED` (GAP-SEC-15). | `INF/Outbound/RebindingAndRedirectTests` · Integration (local test server) · IP-literal connect, no redirect |
| AC-106-23 | REL-08, NFR-07 | Outbound logging: a request carrying an `Authorization` header, an API key in the query string and a secret in the body writes log lines with method, host, path, status, latency and correlation id only; no header value, query string or body appears; `X-Correlation-Id` is sent on every outbound call and only values matching `^[A-Za-z0-9_.-]{1,64}$` are propagated (others are replaced by a generated id). | `INF/Outbound/RedactedLoggingTests` · Integration (log capture) · redaction and correlation header |
| AC-106-24 | GAP-SEC-10 | Kill-switch: with `OutboundEnabled = false` no delivery is attempted for **any** destination kind (a fake `Http`, a fake `Sql`, a fake `ObjectStore` and an analytics `Batch` transport are all paused; batch flush does not run); queued deliveries stay `Queued` and consume no attempt while the fake clock advances 60 s; `…/test` and `dryRun` are unaffected; when re-enabled all 100 queued deliveries are delivered in per-document order. | `APP/Delivery/KillSwitchTests` · Unit (fake clock) · pause and resume for every transport |
| AC-106-25 | GAP-SEC-07, REL-08 | Contract kit: `SourceConnectorContractTests<T>` and `DestinationConnectorContractTests<T>` exist; for a fake provider that echoes the sentinel `LEAK-<guid>` in error bodies, exception messages and stack traces, no test or delivery result, audit event or log line contains the sentinel and every failure maps to a reason code of contract 10.2. | `APP/Connectors/ContractKitSelfTests` · Unit · kit proves GAP-SEC-07 |
| AC-106-26 | GAP-SEC-09, RISK-10 | Dependency gate: the build enables NuGetAudit (`NuGetAuditMode=all`, `NuGetAuditLevel=high`) and treats NU1903 and NU1904 as errors; the canary project `tests/DependencyGateCanary` is pinned by a committed `packages.lock.json` to `Newtonsoft.Json 12.0.1` (advisory GHSA-5crp-9r3c-p9vr, High) and its build must fail with NU1903; when the advisory feed is unreachable the check is recorded `NOT RUN`, never `PASS`. | CI step `dependency-gate` + `tests/DependencyGateCanary` · Build output · gate blocks high and critical on a pinned fixture |
| AC-106-27 | REL-10 | Metrics: a sync run of 10 items (7 ingested, 2 skipped, 1 failed) and a delivery sequence (1 succeeded, 1 retried then dead-lettered) record the counters and histograms of contract 9.3 with the expected values. | `APP/Metrics/RecordedValuesTests` · Unit (`MeterListener`) · values, not only names |
| AC-106-28 | REL-07, SRC-C10, DST-C11 | Audit emission for runtime actions: tests, syncs, sync completion, delivery attempts, successes, failures, dead letters, retries and forced deliveries each write the action of contract 9.2 with actor `System` or `User`, correlation id and outcome. | `APP/Audit/RuntimeAuditTests` · Unit · catalogue coverage for T-106 actions |
| AC-106-29 | NFR-01 | [Wave 8, load test, not a per-PR gate] Throughput: 1,000 items of 256 KiB (fake source, 50 ms open latency, persistent store) ingest through `IDocumentIngestionPipeline` within 600 s wall clock, measured to the last ledger row, on the reference environment (contract SR-19). | `LOAD/SyncThroughputTests` (Testcontainers PostgreSQL) · Load · NFR-01 |
| AC-106-30 | NFR-04 | [Wave 8, load test, not a per-PR gate] 500 connector jobs run concurrently (fake handlers awaiting 2 s) on the in-memory and the persistent adapter; queue wait p95 is at most 5 s and no tenant's p95 wait exceeds 3 times the global p95. | `LOAD/ConcurrentJobsTests` · Load · NFR-04 |
| AC-106-31 | NFR-02 | [Wave 8, load test, not a per-PR gate] Framework delivery overhead: 200 deliveries to a fake destination with 200 ms latency (concurrency 4) show p95 time from `document.approved` event to completed attempt of at most 2 s (leaves 3 s for a real transport to meet the 5 s budget in T-301). | `LOAD/DeliveryOverheadTests` · Load · NFR-02 framework share |
| AC-106-32 | SRC-C10, CFG-01 | Credential reference validation: a role that is unknown for the connector, a variable that does not exist in the tenant, or a variable of a type not listed in the role's `variableTypes` fails with `field = credentials.<role>`; a role that is hidden by `showWhen` but present fails; a missing required visible role fails; at use time a deleted or unusable variable gives reason `CREDENTIAL_INVALID`. | `APP/Connectors/CredentialReferenceValidatorTests` · Unit · credential-role contract |
| AC-106-33 | DST-C06, REL-03 | Retry accounting: delivery `attempt` equals the number of attempt rows (not the job attempt, which also counts lease expiries); after a manual retry the cap is `attemptAtRetry + maxAttempts`; a delivery that exhausts the cycle becomes `DeadLettered` and can be retried again. | `APP/Delivery/AttemptAccountingTests` · Unit · attempt = count of attempt rows |
| AC-106-34 | DST-C12, NFR-09 | Races: 100 concurrent planners for one (document, destination) obtain distinct, gap-free `sequence_no` values and 20 concurrent forced deliveries obtain distinct `forceSequence` values, each loser retrying on the unique-constraint violation; replaying the same event concurrently creates one delivery. | `INF/Delivery/SequenceRaceTests` (PostgreSQL) · Integration · unique constraint with retry |
| AC-106-35 | DST-C12, DST-C04 | Lifecycle ordering: lifecycle events for one document arriving in the order `lifecycleSequence` 3, 2, 1 are applied in sequence order; non-data-bearing deliveries are planned with `sequence_no` following `lifecycleSequence`; a stale event never re-plans an already planned key. | `APP/Delivery/LifecycleOrderingTests` · Unit · observer ordering by lifecycleSequence |
| AC-106-36 | SRC-C06, SRC-C04, REL-04 | Crash recovery (sources): a `source.sync` job that is dead-lettered or cancelled marks its `IntegrationSyncRun` `Failed` (or `Cancelled`) and frees the partial unique index slot, so a new run can be created; a run left `Running` by a crashed worker is closed `Failed` when its job is redelivered and the item ledger prevents duplicate documents. | `INF/Sync/SyncCrashRecoveryTests` · Integration (crash injection) · no stuck run |
| AC-106-37 | DST-C05, NFR-09 | Crash recovery (deliveries): when a job is redelivered and the delivery has an `InProgress` attempt row, that row is closed as `FailedRetryable` with reason `UNKNOWN`, counts as an attempt, and the next attempt reuses the frozen payload and the same idempotency key. | `INF/Delivery/CrashRecoveryTests` · Integration (crash injection) · in-doubt attempt accounted |
| AC-106-38 | GAP-SEC-12, GAP-SEC-01 | Operator deny list: `IntegrationsPlatformDenyCidrs` (platform VNet ranges, `169.254.169.254`, `fd00:ec2::254`, `168.63.129.16`, loopback) cannot be allow-listed by any tenant and cannot be reached by any connector purpose. | `INF/Outbound/PlatformDenyListTests` · Unit · non-overridable list |
| AC-106-39 | GAP-SEC-14 | Test route as scanner: the 51st connection of a tenant is refused (`409 INT-STATE-INVALID`, CG-37); the 31st test within a minute for a tenant is `429 INT-RATE-LIMITED`; a source host in a private range is refused with `EGRESS_BLOCKED` unless the operator setting `IntegrationsAllowPrivateSources` is true; failure detail is limited to the §10.2 codes. | `INF/Health/TestRouteCapsTests` · Integration · caps and private-source gate |
| AC-106-40 | GAP-SEC-22 | Rate limits and expiry use the database clock (test route, token endpoint, public upload, link expiry): shifting the application clock by one hour changes none of their decisions. | `INF/Health/DatabaseClockRateLimitTests` · Integration · single time authority |
| AC-106-41 | GAP-SEC-11, SRC-C04 | Submitter binding: the sync executor ingests only for an `Enabled` connection of the tenant; a run for a `Disabled` or deleted connection ingests nothing; every ingested document carries that connection id. | `APP/Sync/SubmitterBindingTests` · Unit · only configured connections ingest |

**Out of scope (TF-05):** any concrete connector; routes (T-107); persistence of the model (T-103); delegated OAuth for connectors (contract 8.11, INT-D16); event-notification receivers (contract 8.9, INT-D18).

### 6.7 T-107 Sources and destinations API surface

| Item | Value |
|---|---|
| Work item type | API Enhancement |
| Requirement | SRC-C02 to SRC-C04, SRC-C06, SRC-C10, DST-C02, DST-C03, DST-C05, DST-C07, DST-C08, DST-C11, CFG-01, CFG-05, CFG-07, REL-05, REL-06, REL-09, GAP-SEC-01, GAP-SEC-04, GAP-SEC-10, GAP-SEC-12, GAP-SEC-21, TEN-02, TEN-04, NFR-03, NFR-10, NFR-12 |
| Depends on | T-104, T-105, T-106 |
| Risk refs | RISK-09 |

**Deliverables:** `IntegrationsController` (sources including `GET /sources/{id}/sync-runs/{syncRunId}`, destinations, catalogues, health, deliveries, deliver, `GET`/`PUT /settings`, `GET /upload-policy`, `GET /document-types`), `IntegrationAuditController` (audit, audit export, reconciliation), DTOs of contract 4 and 5 with golden files, the `route-table.json` and its test, error mapping of section 8, OpenAPI regeneration and the `openapi-diff` CI step, CRUD audit events (`integration.source.created|updated|deleted|enabled|disabled|tested`, same for destination), rate-limited test route.

Routes owned by T-107 are listed in section 7. Request and response bodies are those of contract 4 (sources), 5 (destinations, deliveries) and 8.4 (audit, reconciliation); they are not repeated here. Key rules the implementation must follow:

- Create returns `201` with `Location` and state `Disabled`; names are unique per tenant, case-insensitive; every schema violation is returned with its `field`.
- `PUT` carries `version`; mismatch is `409 INT-VERSION-CONFLICT`; `kind` is immutable.
- `POST …/test` is `200` with `outcome`, never `5xx`, never a provider body (GAP-SEC-07); `requiresTest` clears only if the version is unchanged since the test began.
- `enable` without a passed test is `409 INT-TEST-REQUIRED`; `delete` of an `Enabled` connection is `409 INT-STATE-INVALID`.
- `sync` is `202 { jobId, syncRunId, status }`; a second request while one is `Queued` or `Running` is `409 INT-SYNC-IN-PROGRESS`.
- `deliver` requires an `Enabled` destination and a `Completed` + `Approved` document in scope, else `409 INT-DOC-NOT-ELIGIBLE`; body `{ documentId, eventType?, force?, dryRun? }`, `reason` (10..500) required with `force`, `dryRun` for `sql-database` only (contract 5.2).
- Built-in `web-upload`, `batch-upload` and `mobile-upload` sources are provisioned idempotently on the first integration call, including `GET /sources` (SR-06); `isBuiltIn` and `currentSyncRunId` are in the DTOs; one `mobile-upload` source per tenant (contract 8.10).
- `DELETE` of a destination only when `Disabled` with no `InProgress` delivery; its `Queued` deliveries become `Cancelled` (contract 5.2). Enable is a conditional update on the tested row version and idempotent when already enabled.
- `GET /settings` (`Integration.Read`) and `PUT /settings` (`Integration.Manage` plus tenant administrator) per SR-01, including `authorizationCodeEnabled`; allow-list entries inside `IntegrationsPlatformDenyCidrs` are `400`.
- `GET /upload-policy` (existing upload permission) and `GET /document-types` (`Integration.Read`) serve the client from the validator policy and the schema-package read service.
- Redaction in delivery detail: credential headers `[redacted]`, query-string API keys absent, bodies at most 4 KiB, sensitive mapped values masked.

Secret handling restated (TF-07): connection records, DTOs, audit and logs carry variable names only.

**Acceptance criteria**

| ID | Requirement | Acceptance criterion (observable) | Test (suite · type · what it proves) |
|---|---|---|---|
| AC-107-01 | TEN-04, REL-01 | Route table: every route of contract §4 to §8 owned by T-107 (sources including `GET /sources/{id}/sync-runs/{syncRunId}`, destinations, deliveries, `GET /settings`, `PUT /settings`, `GET /upload-policy`, `GET /document-types`, audit, audit export, reconciliation) exists with the stated verb and policy (reflection compared with the committed `route-table.json`, which is generated from WP-012 §7); no integration route exists that is not in the table. | `ARCH/RouteTableTests` · Architecture · table and implementation agree |
| AC-107-02 | SRC-C06 | Contract shapes: JSON produced for `SourceSummaryDto` (including `isBuiltIn`, `currentSyncRunId`), `SourceDto`, `SyncRunDto`, sync item, health, `DestinationSummaryDto` (including `warnings`, `mappingVersion`), `DestinationDto` (including `retryPolicy`), `DeliverySummaryDto`, `DeliveryDto`, `ApiError` with `details`, and the test result (`reason`, `message`, checks with `reasonCode`) equals the committed golden files derived from contract 4 and 5 (camelCase, PascalCase enums, `Z` timestamps, envelope on every route except the CSV downloads on success). | `API/Contracts/GoldenShapeTests` · Integration · shapes match the contract |
| AC-107-03 | SRC-C02, DST-C02, SRC-C03, DST-C03, CFG-01 | Create: `201` with `Location`, state `Disabled`, `requiresTest = true`; duplicate name (case-insensitive) `409 INT-NAME-CONFLICT`; unknown member, schema violation (all reported with `field`) and unknown credential variable `400 INT-VALIDATION`. | `API/Sources/CreateTests`, `API/Destinations/CreateTests` · Integration · create rules |
| AC-107-04 | CFG-05, GAP-SEC-06 | The persisted connection row and every API response contain variable names only: a sentinel secret value never appears in the `integration_connections` row, the `SourceDto` or the `DestinationDto`. | `API/Sources/NoSecretInRecordTests` · Integration · name-only credential references |
| AC-107-05 | CFG-07, SRC-C10, DST-C11 | Update: stale `version` gives `409 INT-VERSION-CONFLICT`; `kind` change gives `400`; a configuration or credential change on an `Enabled` connection sets `Disabled`, `requiresTest = true` and writes audit `…disabled` with reason `ConfigurationChanged`; a name-only change does neither; `version` increments on every mutation; a mapping change increments `mappingVersion`; audit `changes` carry before and after for non-secret fields and variable names for credentials. | `API/Sources/UpdateTests`, `API/Destinations/UpdateTests` · Integration · version, state and audit rules |
| AC-107-06 | SRC-C03, DST-C03, REL-06 | Test route: returns `200` with `outcome`, `checks[]` stopping at the first failing check, and on `Failed` a top-level `reason` (contract 10.2) and the fixed `message`; a connector that throws still returns `200` with `Failed`; a pass sets `requiresTest = false` only if the version is unchanged since the test began; a second call within 10 s is `429 INT-RATE-LIMITED` with `Retry-After`; `EMPTY_FOLDER` is an informational check reason and does not fail the test. | `API/Sources/TestRouteTests` · Integration · outcome, race and rate limit |
| AC-107-07 | SRC-C03, DST-C03, SRC-C04 | Enable without a passed test is `409 INT-TEST-REQUIRED`; with one it returns `200` and state `Enabled`; the enable is a conditional update on the row version that was tested, so a configuration `PUT` racing with enable leaves exactly one outcome and never enables a stale-tested configuration (100 races); enabling an already `Enabled` connection returns `200` unchanged with no second audit event; disable returns `200`, cancels the schedule and `Queued` runs, and a `Running` run completes its current item and stops. | `API/Sources/EnableDisableTests` · Integration · enable precondition |
| AC-107-08 | SRC-C04 | Delete: an `Enabled` source gives `409 INT-STATE-INVALID`, after disable `204`; a built-in source gives `409 INT-STATE-INVALID`; documents ingested earlier remain and still return `sourceConnectorName` from the tombstone copy; a destination can be deleted only when `Disabled` with no `InProgress` delivery, its `Queued` deliveries become `Cancelled` and the cancellation is audited (contract 5.2), otherwise `409 INT-STATE-INVALID`. | `API/Sources/DeleteTests`, `API/Destinations/DeleteTests` · Integration · retention of lineage |
| AC-107-09 | SRC-C06 | Sync route: `202` with `jobId`, `syncRunId`, `Queued`; `409 INT-STATE-INVALID` for a `Disabled` source or one without `capabilities.pull`; 20 parallel requests give exactly one `202` and nineteen `409 INT-SYNC-IN-PROGRESS` whose `errors[0].details.syncRunId` is the active run (the `message` is not parsed). | `API/Sources/SyncRouteTests` · Integration (concurrency) · single active run |
| AC-107-10 | REL-05 | Health route returns the persisted record and does not invoke the connector (fake connector call count 0); sync-runs and items routes page, filter by `outcome`, and return client-safe reason codes only. | `API/Sources/HealthAndRunsTests` · Integration · read paths |
| AC-107-11 | DST-C05, DST-C07 | Deliveries: list filters (`status` repeatable, `documentId`, `fromUtc`, `toUtc`, both inclusive) and detail return `attempts[]`; detail `request` and `response` are redacted (Authorization `[redacted]`, query-string API key absent, bodies at most 4,096 bytes) and mapped `data` values are masked in `bodyPreview` by default, with `mask: false` opting out (GAP-SEC-21); `retry` works for `Failed` and `DeadLettered` only (`409 INT-STATE-INVALID` otherwise). | `API/Destinations/DeliveriesTests` · Integration · redaction and retry guard |
| AC-107-12 | DST-C04, DST-C07 | Deliver route: destination must be `Enabled` and the document `Completed` + `Approved` and in scope, else `409 INT-DOC-NOT-ELIGIBLE`; a delivery already `Succeeded` for the same key returns `200` `DeliveryDto` and sends nothing; body members are exactly `documentId`, `eventType`, `force`, `dryRun` (others `400`); `force: true` needs `reason` of 10..500 characters, creates a delivery with `forceSequence + 1` and a new `eventId`, and audits `integration.destination.deliver-forced` with the reason; `dryRun` is accepted for `sql-database` only and returns `{ statement, parameters[] }` with no delivery record. | `API/Destinations/DeliverRouteTests` · Integration · eligibility and idempotent force |
| AC-107-13 | DST-C05 | Counters: after a scripted sequence of deliveries, `counters` (`delivered`, `failed`, `deadLettered`, `queued`) equal an independent aggregate query over delivery rows, and updating counters never changes the connection `version`. | `API/Destinations/CounterInvariantTests` · Integration · cached aggregates agree with source of truth |
| AC-107-14 | REL-09, GAP-SEC-04 | Audit routes: `GET /integrations/audit` filters by `targetType`, `targetId`, `action`, `outcome`, `fromUtc`, `toUtc`, `actor`; `GET …/audit/export` returns `text/csv`, requires `Integration.Manage`, writes `integration.audit.exported`, and prefixes with `'` every cell beginning `=`, `+`, `-`, `@`, tab or CR (corpus of 12 cells). | `API/Audit/AuditRoutesTests` · Integration · export and injection guard |
| AC-107-15 | REL-09 | Reconciliation route returns `expected`, `delivered`, `failed`, `deadLettered`, `pending` and `batches[]` equal to a scripted fixture; `expected` counts only approved eligible documents in range and scope. | `API/Destinations/ReconciliationTests` · Integration · DST-A06 data source |
| AC-107-16 | TEN-02, NFR-08 | Cross-tenant: every `{id}` route (sources, destinations, deliveries, sync runs, health, audit target) returns `404 INT-NOT-FOUND` for another tenant's id, parametrised over the route table. | `API/Tenancy/CrossTenantRouteTests` · Integration · C-08 |
| AC-107-17 | TEN-04 | Authorization matrix: for every T-107 route, anonymous gives 401, an authenticated caller without the stated permission gives 403, with the permission the route is reachable (parametrised over the route table). | `API/Authorization/RouteMatrixTests` · Integration · 401 and 403 per route |
| AC-107-18 | NFR-07, CFG-02 | Secret sentinel scan: across the whole T-107 suite no response body, header, audit row or log line contains the sentinel secret. | `API/Sources/SecretSentinelTests` · Integration · zero leakage |
| AC-107-19 | SRC-C06 | Paging, sorting and filtering: `pageSize` 101 and a `sort` field outside the contract 1.2 list for that resource give `400 INT-VALIDATION`; defaults are `page=1`, `pageSize=25`, `name:asc` for connection lists; `/sources/catalog` is not captured by `{sourceId}`; `fromUtc` and `toUtc` are inclusive. | `API/Contracts/PagingTests` · Integration · contract 1.2 |
| AC-107-20 | NFR-03 | [Wave 8, load test, not a per-PR gate] Performance: with 5,000 connections and 100,000 deliveries seeded, 50 concurrent users calling the list routes for 60 s give p95 at most 500 ms on the reference environment. | `LOAD/ListEndpointTests` · Load · NFR-03 |
| AC-107-21 | NFR-12, PIPE-06 | OpenAPI: the document generated at build contains every route of the table; a diff against the previous version (oasdiff) reports zero breaking changes to existing routes. | CI step `openapi-diff` · Tool output · additive only |
| AC-107-22 | NFR-10 | Correlation id (C-10): a request `X-Correlation-Id` matching `^[A-Za-z0-9_.-]{1,64}$` is echoed in the response header and `correlationId`; one with 65 characters, spaces or other characters is replaced by a generated id; the value reaches the job, delivery, outbound call and audit row. | `API/Contracts/CorrelationIdTests` · Integration · pattern and propagation |
| AC-107-23 | NFR-12 | CORS (C-11): for the application origin the responses expose `Retry-After` and `X-Correlation-Id`; "MB" limits use 1,048,576 bytes (a 50 MB limit accepts 52,428,800 bytes and rejects 52,428,801). | `API/Contracts/CorsAndUnitsTests` · Integration · exposed headers and MB definition |
| AC-107-24 | GAP-SEC-10, GAP-SEC-01, GAP-SEC-12, TEN-04 | Settings route (contract SR-01): `GET /settings` needs `Integration.Read` and returns `outboundEnabled`, `allowLocalhostRedirects`, `egressAllowList[]`, `version`, `authorizationCodeEnabled`; `PUT` needs `Integration.Manage` plus the tenant-administrator role, uses `version` (`409 INT-VERSION-CONFLICT`), rejects an allow-list entry inside `IntegrationsPlatformDenyCidrs` with `400`, writes `integration.settings.updated` and `integration.egress-allowlist.added` / `.removed`, and setting `outboundEnabled = false` pauses every destination kind (AC-106-24). | `API/Settings/SettingsRouteTests` · Integration · kill-switch and allow-list administration |
| AC-107-25 | PIPE-05, TEN-04 | Upload policy: `GET /upload-policy` (existing upload permission; `403` with only `Integration.Read`) returns `allowedExtensions` (`.pdf .docx .png .jpg .jpeg`), `allowedContentTypes`, `maxFileSizeMb`, `maxFilesPerRequest` per kind and `archiveLimits`, generated from the same `UploadValidationPolicy` the pipeline uses: every listed extension is accepted and every other (including `.tiff`) is rejected by the pipeline. | `API/Contracts/UploadPolicyTests` · Integration · policy equals validator |
| AC-107-26 | DST-C08 | Document types: `GET /document-types` (`Integration.Read`) returns `[ { documentType, fields[ { name, type, columns? } ] } ]` from the schema-package read service (F-11); mapping validation uses the same source and reports `field = configuration.mapping["<key>"]`; keys must match `^[A-Za-z_][A-Za-z0-9_]*(\.[A-Za-z_][A-Za-z0-9_]*)*$`. | `API/Contracts/DocumentTypesTests` · Integration · autocomplete source and error paths |
| AC-107-27 | SRC-C06 | Sync-run detail: `GET /sources/{id}/sync-runs/{syncRunId}` returns the `SyncRunDto` of the list item shape (404 for another tenant or source); `currentSyncRunId` on `SourceDto` is the active run id while `Queued` or `Running` and `null` otherwise. | `API/Sources/SyncRunDetailTests` · Integration · resume polling |
| AC-107-28 | SRC-C03, SRC-C09 | Built-in sources (SR-06, §8.10): the first integration call for a tenant, including `GET /sources`, idempotently provisions `web-upload`, `batch-upload` and `mobile-upload` sources with `isBuiltIn = true`, `Enabled`, `requiresTest = false`; a second `mobile-upload` source is `409 INT-STATE-INVALID`; calling provisioning 20 times in parallel creates exactly three rows. | `API/Sources/BuiltInSourcesTests` · Integration · idempotent provisioning |
| AC-107-29 | DST-C06, DST-W04 | Destination body: `retryPolicy` is an optional top-level member replaced as a whole on `PUT` (omitted on create gives the defaults) and validated against its ranges (`maxAttempts` 21 gives `400 field = retryPolicy.maxAttempts`); selecting `document.approved` and `document.completed` on a data destination returns a warning in `data.warnings[]` and still succeeds; empty `eventTypes` is `400`. | `API/Destinations/BodyRulesTests` · Integration · contract 5.2 and 7.1 |
| AC-107-30 | SRC-C06, REL-09 | Audit export errors: `GET /audit/export` returns `text/csv` on success and the `ApiResponse` envelope on error (401, 403, 400 for bad filters). | `API/Audit/ExportErrorShapeTests` · Integration · C-03 exception |

**Out of scope (TF-05):** environment-variable routes (T-105); API-client and OAuth routes (T-108); upload-link routes (T-109); batch routes (T-202); any connector code; the reconciliation UI (CLIENTPKG-014 Hardening wave).


### 6.8 T-108 API client issuance and token endpoint

| Item | Value |
|---|---|
| Work item type | Feature / Security |
| Requirement | TEN-04, TEN-06, CFG-02, CFG-04, REL-06, REL-07, NFR-07, GAP-SEC-08 (server half), GAP-SEC-22 |
| Depends on | T-104, T-105 |
| Risk refs | RISK-04 |

**Deliverables:** `ApiClientService`; `IntegrationApiClientsController` (contract 6.1 and SR-07: POST `{ name, description?, flow, scopes[], tokenLifetimeSeconds?, redirectUris? }`, PUT the same plus `version` with `flow` immutable, `GET /api-clients/{clientId}`, `GET /api-clients/scopes`); the OAuth endpoints of contract 8.8 in an `OAuthController` outside `/integrations`; client secret generation (256-bit CSPRNG, base64url, `clientId` prefix `bidp_`), keyed-hash storage with constant-time compare and a grace slot for the previous hash; access tokens (JWT or opaque, server's choice) carrying `tenantId`, `clientId`, `scope` and **no** `Integration.*` permission; an authentication scheme that validates such tokens for the existing document routes and maps scopes to the existing upload and read permissions (F-14); revocation list refreshed at most every 30 s (revocation effective within 60 s); authorization-code flow with mandatory PKCE S256, 60 s code lifetime, single-use codes and refresh-token rotation, behind `Integrations:OAuth:AuthorizationCodeEnabled` (default `false` until a platform sign-in exists, SR-07; while off, `flow = AuthorizationCode` is `400 field = flow`); `/oauth/token` limited to 30 requests per minute per client and per IP in the database (SR-07, SR-13); documents submitted with a client token are attributed `SourceKind = ApiClient`; audit `integration.apiclient.created|updated|revoked|secret-rotated|token-issued|test`.

Routes: see section 7 (`api-clients` rows and `oauth` rows). Bodies: `ApiClientDto`, create and rotate responses with the one-time secret (contract 6.1), RFC 6749 token response (contract 8.8).

Secret handling restated (TF-07): the client secret exists in plaintext only in the create and rotate responses; it is stored as a keyed hash; no token, secret or assertion is logged or audited.

**Acceptance criteria**

| ID | Requirement | Acceptance criterion (observable) | Test (suite · type · what it proves) |
|---|---|---|---|
| AC-108-01 | TEN-04 | Create returns `201` with `clientSecret` exactly once plus `tokenUrl` (and `authorizeUrl` when enabled); the same client in list, get, update and read never returns the secret; `secretFingerprint` has the contract format; `flow`, `scopes` (at least one, unknown scope `400 field = scopes[n]`), `tokenLifetimeSeconds` (300..86,400) validated; a name used by another client of the tenant is `409 INT-NAME-CONFLICT` (case-insensitive). | `API/ApiClients/CreateTests` · Integration · one-time secret and validation |
| AC-108-02 | TEN-04 | Redirect URIs: required for `AuthorizationCode`, empty otherwise; non-HTTPS, wildcard and non-exact entries rejected; `http://localhost` accepted only with tenant setting `AllowLocalhostRedirects`. | `API/ApiClients/RedirectUriTests` · Integration · contract 6.1 rules |
| AC-108-03 | TEN-04 | Client credentials: `POST /api/v1/oauth/token` accepts form body or HTTP Basic, returns RFC 6749 JSON with `expires_in` equal to the client lifetime and the granted subset of `scope`; wrong secret `invalid_client` (401), unknown scope `invalid_scope`, unsupported grant `unsupported_grant_type`. | `API/OAuth/ClientCredentialsTests` · Integration · token endpoint behaviour |
| AC-108-04 | TEN-04 | With `Integrations:OAuth:AuthorizationCodeEnabled = true` in the test host: PKCE `plain` or a missing challenge is rejected; the correct `code_verifier` succeeds; a wrong verifier, a reused code (which also revokes tokens issued from it), an expired code (60 s, fake clock) and a mismatched `redirect_uri` give `invalid_grant`; refresh tokens rotate (30-day lifetime) and reuse of a rotated token revokes the family. | `API/OAuth/AuthorizationCodeTests` · Integration · code flow rules (CG-16) |
| AC-108-05 | TEN-06, TEN-04 | Token power: an issued access token carries `tenantId`, `clientId`, `scope`; calling `GET /api/v1/integrations/sources` or any other `Integration.*` route with it returns 403; calling the existing upload route with `documents:write` succeeds and the document has `SourceKind = ApiClient`; without the scope the upload gives 403. | `API/OAuth/TokenPowerTests` · Integration · token never grants integration permissions |
| AC-108-06 | TEN-04 | Revocation: after `DELETE`, a token issued before revocation is rejected 401 within 60 s (measured by polling with the fake clock advancing 5 s steps; implementation cache TTL at most 30 s); the client stays listed with `status = Revoked` for 90 days and cannot be reactivated (update attempts give `409 INT-STATE-INVALID`). | `API/ApiClients/RevocationTests` · Integration · effective within 60 s |
| AC-108-07 | CFG-04 | Rotation: `rotate-secret` returns the new secret once; the old secret authenticates for `graceSeconds` (0 default, maximum 86,400; 86,401 gives `400`) and not after. | `API/ApiClients/RotationTests` · Integration · grace window |
| AC-108-08 | CFG-02, NFR-07 | Secret handling: the client secret is 256 bits from a CSPRNG, stored only as a keyed hash, compared in constant time; the sentinel secret and every issued token are absent from logs, audit rows and error bodies. | `API/ApiClients/SecretHandlingTests` · Integration (log capture) · hash-only storage, no leakage |
| AC-108-09 | REL-07 | Audit: `integration.apiclient.created`, `.updated`, `.revoked`, `.secret-rotated`, `.token-issued`, `.test` are written with the client id as target and no secret material. | `API/ApiClients/AuditTests` · Integration · catalogue coverage |
| AC-108-10 | TEN-04, REL-06 | `POST /api-clients/{id}/test` returns `{ outcome, tokenIssued, expiresInSeconds }`, never a token, and works although only a secret hash is stored (CG-16). | `API/ApiClients/TestRouteTests` · Integration · contract 6.1 |
| AC-108-11 | TEN-02, NFR-08 | Cross-tenant and permission matrix over the API-client route table (including `GET /api-clients/{clientId}` and `GET /api-clients/scopes`): 404 for another tenant's client, 403 for `Integration.Read` only on mutating routes, 401 anonymous. | `API/ApiClients/AuthorizationTests` · Integration · route matrix |
| AC-108-12 | GAP-SEC-08 | The client secret appears in exactly one response (create or rotate) per issuance: a recorded run of create, list, update, rotate and read shows the secret in two responses only (create, rotate) and each once. | `API/ApiClients/OneTimeSecretTests` · Integration · server half of GAP-SEC-08 |
| AC-108-13 | TEN-04 | Authorization-code flag off (default): `POST /api-clients` with `flow = AuthorizationCode` is `400` with `field = flow`; `GET /settings` returns `authorizationCodeEnabled = false`; `GET /oauth/authorize` returns an RFC 6749 error and issues no code. | `API/ApiClients/AuthCodeFlagTests` · Integration · SR-07 default |
| AC-108-14 | TEN-04 | Update and lifecycle rules: `PUT` with a different `flow` is `400`; empty or unknown `scopes` is `400`; 11 `redirectUris` or one of 2,049 characters is `400`; `PUT`, `rotate-secret` and `test` on a `Revoked` client are `409 INT-STATE-INVALID`; a second `DELETE` is `204`. | `API/ApiClients/UpdateRulesTests` · Integration · contract 6.1 |
| AC-108-15 | TEN-04, TEN-02 | `GET /api-clients/{clientId}` (`Integration.Read`) returns the `ApiClientDto` without secret; 404 for another tenant's client; `GET /api-clients/scopes` returns the catalogue. | `API/ApiClients/GetTests` · Integration · single-client read |
| AC-108-16 | GAP-SEC-22, TEN-04 | Token endpoint rate limit: the 31st request in a minute for one client id (and separately for one IP) is `429` with `Retry-After`, counted in the database and unaffected by a one-hour application-clock shift. | `API/OAuth/RateLimitTests` · Integration · SR-07 and SR-13 |

**Out of scope (TF-05):** a platform sign-in and consent page; public (secret-less) clients; scopes beyond the catalogue; UI; token introspection or revocation endpoints other than `DELETE`.

### 6.9 T-109 Mobile upload links and the public upload route

| Item | Value |
|---|---|
| Work item type | Feature / Security |
| Requirement | SRC-M01 to SRC-M05, TEN-06, GAP-SEC-02, GAP-SEC-08 (server half), GAP-SEC-18, REL-07 |
| Depends on | T-105, T-107 |
| Risk refs | RISK-03 |

**Deliverables:** `UploadLinkService`; `IntegrationUploadLinksController` (issue, list, revoke, and the two public actions); token handling of contract 6.3 (256-bit CSPRNG, base64url, stored as SHA-256 hash, URL fragment form `https://<app>/m/upload/<linkId>#t=<token>`, header `X-BoldIdp-Upload-Token`); atomic `uses` decrement in the same transaction as document registration (`UPDATE … WHERE uses < max_uses AND revoked_at IS NULL AND expires_at > now()` and a rows-affected check); constant-time comparison and an identical `401` for an unknown link id (a dummy comparison keeps timing equal); rate limits 10 per minute per link (`GET` counts) and 60 per minute per IP held in the database so they hold across nodes (SR-13), with `X-Forwarded-For` honoured only from `Integrations:TrustedProxies`; the token is verified **before** the body is read and at most 1 MiB is read before authentication (GAP-SEC-18); minimal bodies `{ "error": "<code>" }` (`LINK_INVALID`, `LINK_EXPIRED`, `LINK_REVOKED`, `LINK_EXHAUSTED`, `FILE_TOO_LARGE`, `UNSUPPORTED_FILE_TYPE`, `FILE_REJECTED` with `reason`, `RATE_LIMITED`) with `Cache-Control: no-store` and the status mapping of contract 8.7; `Idempotency-Key` replay store persisted per link for 24 h; a duplicate-content rejection is indistinguishable from any other `FILE_REJECTED` (reason `UNKNOWN`) and never decrements `remainingUses`; the link `url` is built from `Integrations:AppBaseUrl`; issuing requires the `mobile-upload` source `Enabled` and a disabled source makes the public routes answer `410 LINK_REVOKED` (contract 8.10); CORS limited to the tenant application origin; audit of every request with link id, IP, user agent and outcome (`integration.uploadlink.issued|used|rejected|revoked`; an unknown link id has no tenant, so it is logged as a platform security event with a counter and no audit row, SR-19); the ingestion seam:

```csharp
public interface IUploadLinkIngestor   // implemented by the mobile-upload connector in T-203; a fake is used by T-109 tests
{ Task<IngestionResult> IngestAsync(UploadLinkContext link, Stream content, string fileName, string? contentType, CancellationToken ct); }
```

Attribution on accepted documents: `SourceKind = MobileUpload`, `sourceConnectorId` = the tenant's built-in `mobile-upload` source, `sourceExternalId` = `linkId` (contract 8.7).

Secret handling restated (TF-07): the token is returned once in `POST /upload-links`, appears in no later response, no query string, no path, no log and no audit row.

**Acceptance criteria**

| ID | Requirement | Acceptance criterion (observable) | Test (suite · type · what it proves) |
|---|---|---|---|
| AC-109-01 | SRC-M01, TEN-06 | Issue: `POST /upload-links` validates `name`, `expiresInMinutes` (5..10,080), `maxUses` (1..100), `maxFileSizeMb` (1..100) with the stated defaults and returns `201` with `url` and `token` once; the `url` is `Integrations:AppBaseUrl` + `/m/upload/<linkId>#t=<token>` and never uses the request Host header; issuing needs the `mobile-upload` source `Enabled` (else `409 INT-STATE-INVALID`); list items carry `supplierReference`, `createdAtUtc`, `lastUsedAtUtc`, `createdBy` and neither `url` nor `token`; the stored token is a SHA-256 hash of 256 random bits. | `API/UploadLinks/IssueTests` · Integration · contract 6.3 |
| AC-109-02 | SRC-M02, TEN-06 | Upload only: the upload token is rejected (401) on every non-upload route of a sample of 25 routes, and the `GET …/upload` response contains only `status`, `expiresAtUtc`, `remainingUses`, `maxFileSizeMb`, `allowedContentTypes`. | `API/UploadLinks/ScopeTests` · Integration · no read, review or admin access |
| AC-109-03 | SRC-M03 | Limits and bodies (contract 8.7): after `maxUses` accepted uploads the next returns `409 LINK_EXHAUSTED`; after expiry `410 LINK_EXPIRED`; revoked `410 LINK_REVOKED`; above `maxFileSizeMb` `413 FILE_TOO_LARGE`; unsupported type `415 UNSUPPORTED_FILE_TYPE`; validation rejection `422 { error: FILE_REJECTED, reason }`; `429 RATE_LIMITED` with `Retry-After`; missing or wrong token `401 LINK_INVALID`; every error body is `{ "error": "<code>" }` (plus `reason` on 422) with `Cache-Control: no-store`; `remainingUses` in the `201` is the value after the upload; while the `mobile-upload` source is `Disabled` the public routes answer `410 LINK_REVOKED` (§8.10). | `API/UploadLinks/LimitTests` · Integration · status codes and bodies |
| AC-109-04 | SRC-M04 | Revocation: `DELETE` returns `204`; an upload whose body is still streaming when the link is revoked is rejected `410` and creates no document; subsequent uploads give `410`. | `API/UploadLinks/RevocationTests` · Integration (gated stream) · in-flight rejection |
| AC-109-05 | SRC-M03, GAP-SEC-02 | Concurrency: 50 parallel uploads to a link with `maxUses = 5` accept exactly 5 and the stored `uses` is 5; the decrement and the document registration commit in one transaction (a registration failure leaves `uses` unchanged); a rejected upload (any 4xx) never changes `uses`. | `API/UploadLinks/ConcurrencyTests` · Integration · no double use |
| AC-109-06 | GAP-SEC-02 | Hardening: the token comparison is `CryptographicOperations.FixedTimeEquals` through an injected comparer; an unknown `linkId` and a known link with a wrong token both return the same `401 LINK_INVALID` and perform the same number of hash lookups and comparer calls (counted, a dummy hash is compared for unknown links; no timing measurement); rate limits of 10 per minute per link and 60 per minute per IP (`GET` counts toward the per-link limit) return `429` on the 11th and 61st request across two server instances sharing one database; CORS allows the application origin and the request headers `X-BoldIdp-Upload-Token` and `Idempotency-Key`. | `API/UploadLinks/HardeningTests` · Integration · deterministic constant-time and enumeration checks |
| AC-109-07 | SRC-M05, REL-07 | Audit: issue, use (accepted and rejected), reject and revoke each write `integration.uploadlink.issued`, `.used`, `.rejected`, `.revoked` with link id, IP, user agent and outcome; no token in any audit row or log. | `API/UploadLinks/AuditTests` · Integration · every request audited |
| AC-109-08 | TEN-06, NFR-08 | Tenant binding: a link issued by tenant A creates documents only in tenant A; tenant B cannot list or revoke it (`404`). | `API/UploadLinks/TenantTests` · Integration · tenant-bound |
| AC-109-09 | GAP-SEC-08 | One-time token: `url` and `token` appear in the `POST` response only; list and any later read omit them. | `API/UploadLinks/OneTimeTokenTests` · Integration · server half of GAP-SEC-08 |
| AC-109-10 | TEN-04 | Authenticated routes: `POST` and `DELETE` need `Integration.Manage`, `GET` list needs `Integration.Read` (401 and 403 matrix); the two public routes are the only anonymous actions in the controller. | `API/UploadLinks/AuthorizationTests` · Integration · route matrix |
| AC-109-11 | GAP-SEC-18, GAP-SEC-02 | Token before body: with a missing or wrong token (known or unknown link) the request body stream is never read beyond 1 MiB (a counting stream proves the bytes read, at most 1,048,576) and the response is `401`; with a valid token the body is read. | `API/UploadLinks/PreAuthBodyTests` · Integration · verify token before reading, 1 MiB pre-auth cap |
| AC-109-12 | GAP-SEC-18 | Trusted proxies: `X-Forwarded-For` is honoured for the per-IP limit only when the connection comes from an address in the configured trusted-proxy list; otherwise the remote address is used (a spoofed header cannot evade the 60 per minute limit). | `API/UploadLinks/TrustedProxyTests` · Integration · per-IP limit not spoofable |
| AC-109-13 | GAP-SEC-18 | Idempotency replay: a repeat upload with the same `Idempotency-Key` for the same link within 24 h (database clock) returns the original `201` body, does not decrement `remainingUses` and creates no second document, also after a host restart; the same key on another link is independent; after 24 h the key is processed anew. | `API/UploadLinks/IdempotencyReplayTests` · Integration · persisted replay store |
| AC-109-14 | GAP-SEC-18 | No hash oracle: an upload of content that already exists in the tenant returns `422 { error: FILE_REJECTED, reason: "UNKNOWN" }`, byte-identical to another `FILE_REJECTED` of the same reason, and does not decrement `remainingUses`. | `API/UploadLinks/NoHashOracleTests` · Integration · duplicate rejection indistinguishable |

**Out of scope (TF-05):** the mobile page (CLIENTPKG-016); the `mobile-upload` connector registration and the ingestor implementation (T-203); camera content-type handling beyond the shared validator.

### 6.10 T-110 Source metadata on document aggregates

| Item | Value |
|---|---|
| Work item type | API Enhancement / Backend Service |
| Requirement | SRC-C05, PIPE-02, PIPE-03, PIPE-05, PIPE-06, DST-C04, DST-C10, DST-C12, GAP-SEC-11, NFR-12 |
| Depends on | T-103 |
| Risk refs | RISK-01 |

**Deliverables**

- Fields on `BoldIdp.Domain.Documents.Document`: `SourceKind` (enum of contract 2.1 plus `Unknown` default and `ApiClient`), `SourceConnectorId`, `SourceConnectorNameSnapshot` (set at ingestion, served only when the connection no longer exists), `SourceExternalId`, `SourceExternalVersion` (the change key), `SourceLocation`, `SourceRetrievedAtUtc`, `SourceTrust` (`Trusted` for a document bound to a connection or API client, `Unrecognised` otherwise: routed to human review, never Straight Through Processing, GAP-SEC-11), `ContentSha256`, `ApprovalVersion`, `LifecycleSequence` (per-document counter incremented on every status or review change). `DocumentContext` mirrors the source members and keeps `SourceSystem` as a compatibility projection (PIPE-03): reads return the connector display name or the legacy string for `Unknown`; legacy writers map known strings to `SourceKind` and otherwise store `Unknown` with the legacy text.
- Read model on `GET /api/v1/documents` and `GET /api/v1/documents/{id}`: `sourceKind`, `sourceConnectorId`, `sourceConnectorName`, `sourceExternalId`, `sourceExternalVersion`, `sourceLocation`, `sourceRetrievedAtUtc`, `sourceTrust`, `approvalVersion`; filters `sourceKind` (repeatable) and `sourceConnectorId` (contract 8.2). The existing `source` string stays.
- `IDocumentFingerprintIndex` backed by `ContentSha256` (replaces the in-memory index of T-102).
- `IDocumentLifecycleEventSink` and an additive observer at the status write path that emits `DocumentLifecycleEvent` (carrying `LifecycleSequence`) after commit; sink failures never fail the transition (contract SR-18). `ApprovalVersion` increments each time an approved result changes.

**Acceptance criteria**

| ID | Requirement | Acceptance criterion (observable) | Test (suite · type · what it proves) |
|---|---|---|---|
| AC-110-01 | SRC-C05, PIPE-03 | `BoldIdp.Domain.Documents.Document` gains `SourceKind` (default `Unknown`), `SourceConnectorId`, `SourceConnectorNameSnapshot`, `SourceExternalId`, `SourceExternalVersion` (the change key), `SourceLocation`, `SourceRetrievedAtUtc`, `SourceTrust`, `ContentSha256`, `ApprovalVersion`, `LifecycleSequence`; `DocumentContext` mirrors the source members; all set on registration through the shared registration service. | `APP/Documents/SourceMetadataTests` · Unit · fields and defaults |
| AC-110-02 | PIPE-03 | Compatibility projection: a document created through the legacy path with free-text source "Manual upload" reads back `source = "Manual upload"` and `sourceKind = Unknown`; a connector document reads back `source` equal to the connector display name; the legacy `SourceSystem` accessors still return values for every existing fixture. | `API/Documents/SourceProjectionTests` · Integration · legacy reads keep working |
| AC-110-03 | SRC-C05, PIPE-03 | `GET /documents` and `GET /documents/{id}` expose `sourceKind`, `sourceConnectorId`, `sourceConnectorName`, `sourceExternalId`, `sourceExternalVersion`, `sourceLocation`, `sourceRetrievedAtUtc`, `sourceTrust`, `approvalVersion`; filters `sourceKind` (repeatable) and `sourceConnectorId` work; after the connection is deleted `sourceConnectorName` is served from the snapshot; two documents ingested from one external id with different change keys are distinguishable by `sourceExternalVersion`. | `API/Documents/SourceReadModelTests` · Integration · contract 8.2 |
| AC-110-04 | PIPE-02, NFR-12, PIPE-06 | Additive only: the lifecycle enums are unchanged (reflection snapshot) and the OpenAPI diff of the documents routes reports additions only; the existing documents suite passes unmodified. | `ARCH/LifecycleUnchangedTests` + CI `openapi-diff` · Architecture/Tool · no breaking change |
| AC-110-05 | PIPE-05 | `IDocumentFingerprintIndex` is backed by the repository `ContentSha256` (tenant-scoped) and the lookup is served by an index (query plan shows an index scan or a hash lookup, not a full scan, over 100,000 stored hashes). | `INF/Documents/FingerprintIndexTests` · Integration · duplicate detection data source uses an index |
| AC-110-06 | DST-C04, DST-C10 | Lifecycle event seam: every status or review-status change emits `DocumentLifecycleEvent` (document id, tenant, previous status, status, review status, approval version, occurred at) to `IDocumentLifecycleEventSink` after commit; a sink that throws never fails the status change and increments an error counter; existing pipeline tests pass unmodified. | `APP/Documents/LifecycleEventSeamTests` · Unit · observer, no mutation of the pipeline |
| AC-110-07 | DST-C04 | `ApprovalVersion` is `null` before first approval, `1` at first approval and increases by exactly 1 each time an approved result changes (reopen then re-approve), and is returned on the read model. | `APP/Documents/ApprovalVersionTests` · Unit · contract 7.3 |
| AC-110-08 | GAP-SEC-11 | Submitter binding: a document registered through a connection (or an API-client token) has `sourceTrust = Trusted`; a registration that names no connection and no API client has `sourceTrust = Unrecognised`, is routed to human review by the existing review-routing rule and is never eligible for Straight Through Processing; the read model exposes `sourceTrust`. | `APP/Documents/SourceTrustTests` · Unit · only bound submitters are trusted |
| AC-110-09 | DST-C12, DST-C04 | `LifecycleSequence` increments by exactly 1 on every status or review change of a document; 100 concurrent changes to one document produce 100 distinct, gap-free values in commit order, and each emitted `DocumentLifecycleEvent` carries its sequence. | `INF/Documents/LifecycleSequenceRaceTests` · Integration · per-document counter |

**Out of scope (TF-05):** any change to the lifecycle enums or state machine (PIPE-02); persistence of the document repository; the delivery planner that consumes the events (T-106); UI filters (CLIENTPKG-012 and the repository screens).

### 6.11 Test plan and verification (all WP-012 tasks)

**Test infrastructure required.** Docker (Testcontainers) for PostgreSQL 16; two database roles created by the migration script (application role and audit-maintenance role, AC-103-11); a loopback test server with a test-only egress allow-list entry; fake clock (`TimeProvider`) and a fake database clock hook; no real timers or wall-clock thresholds in per-PR tests. A suite that cannot execute (no Docker, missing tool, unreachable advisory feed) is recorded `NOT RUN` with the reason, never `PASS` (TF-04).

| Suite | Type | Coverage |
|---|---|---|
| `APP/**` | Unit | Envelope, queue contract, retry, state machines, mapping, eligibility, idempotency, kill-switch, health, ordering |
| `INF/**` | Integration (PostgreSQL) | Persistence, tenant filters, outbox, audit roles, retention, secrets crypto, outbound guard, sync and delivery crash recovery, races |
| `API/**` | Integration (`WebApplicationFactory`) | Every route of section 7, 401/403/404 matrices, golden shapes, redaction, one-time secrets, public upload hardening, OAuth |
| `ARCH/**` | Architecture | Domain vendor ban (with `AWSSDK`), authorization completeness, route table, filter-bypass allow-list, unchanged legacy contracts |
| `LOAD/**` | Load (Wave 8 only) | NFR-01 to NFR-04, soak for NFR-05 |
| CI steps | Tool output | `dependency-gate`, `openapi-diff`, `secret-scan` |

**Verification (named human review steps, TF-03).** These are not acceptance criteria because no tool can judge them:

1. Architecture review of the `IKeyEncryptionKeyProvider` implementation and key custody against DEC-03.
2. Security review of the egress guard and public upload route threat model before Wave 3 closes.
3. Product sign-off of the `LegacyUploadEnforcement` switch to `Enforce` (INT-D17).
4. Confirmation of the pull-request template location (INT-D13, TF-Q6) before the first pull request.
5. Confirmation that the Context Gate facts F-01 to F-14 were verified and recorded in each task card.

## 7. Route table

All integration routes are under `/api/v1/integrations` with `[ApiVersion("1.0")]` and return the `ApiResponse<T>` envelope (contract C-03) unless marked. A route with no permission is a defect; the only anonymous routes are marked **public**. Bodies are by reference to the contract section.

### 7.1 Routes

| Task | Method | Route | Permission | Request | Success | Errors (contract 10.1) |
|---|---|---|---|---|---|---|
| T-107 | GET | `/sources` | Read | filters 4.2 | 200 page of `SourceSummaryDto` | 401, 403 |
| T-107 | GET | `/sources/catalog` | Read | none | 200 `CatalogEntry[]` | 401, 403 |
| T-107 | GET | `/sources/{sourceId:guid}` | Read | none | 200 `SourceDto` | 404 |
| T-107 | POST | `/sources` | Manage | 4.2 | 201 `SourceDto` | 400, 409 name |
| T-107 | PUT | `/sources/{sourceId}` | Manage | 4.2 + `version` | 200 `SourceDto` | 400, 404, 409 version |
| T-107 | DELETE | `/sources/{sourceId}` | Manage | none | 204 | 404, 409 state |
| T-107 | POST | `/sources/{sourceId}/test` | Test | empty | 200 test result 4.2 | 404, 429 |
| T-107 | POST | `/sources/{sourceId}/enable` | Manage | none | 200 `SourceDto` | 404, 409 test-required |
| T-107 | POST | `/sources/{sourceId}/disable` | Manage | none | 200 `SourceDto` | 404 |
| T-107 | POST | `/sources/{sourceId}/sync` | Manage | none | 202 `{ jobId, syncRunId, status }` | 404, 409 state, 409 sync-in-progress |
| T-107 | GET | `/sources/{sourceId}/sync-runs` | Read | paging | 200 page of `SyncRunDto` | 404 |
| T-107 | GET | `/sources/{sourceId}/sync-runs/{syncRunId}` | Read | none | 200 `SyncRunDto` | 404 |
| T-107 | GET | `/sources/{sourceId}/sync-runs/{syncRunId}/items` | Read | `outcome` filter | 200 page of items | 404 |
| T-107 | GET | `/sources/{sourceId}/health` | Read | none | 200 health | 404 |
| T-107 | GET | `/destinations` | Read | filters 4.2 | 200 page | 401, 403 |
| T-107 | GET | `/destinations/catalog` | Read | none | 200 `CatalogEntry[]` | 401, 403 |
| T-107 | GET | `/destinations/{destinationId:guid}` | Read | none | 200 `DestinationDto` | 404 |
| T-107 | POST | `/destinations` | Manage | 4.2, 5.2 | 201 `DestinationDto` | 400, 409 name |
| T-107 | PUT | `/destinations/{destinationId}` | Manage | 5.2 + `version` | 200 | 400, 404, 409 version |
| T-107 | DELETE | `/destinations/{destinationId}` | Manage | none | 204 (`Queued` deliveries become `Cancelled`) | 404, 409 state |
| T-107 | POST | `/destinations/{destinationId}/test` | Test | empty | 200 test result | 404, 429 |
| T-107 | POST | `/destinations/{destinationId}/enable` | Manage | none | 200 | 404, 409 test-required |
| T-107 | POST | `/destinations/{destinationId}/disable` | Manage | none | 200 | 404 |
| T-107 | POST | `/destinations/{destinationId}/deliver` | Manage | 5.2 `{ documentId, eventType?, force?, dryRun? }` | 202 `{ deliveryId, status }`, 200 `DeliveryDto` (existing) or 200 dry-run body | 400, 404, 409 not-eligible, 409 state |
| T-107 | GET | `/destinations/{destinationId}/deliveries` | Read | filters 5.3 | 200 page of `DeliverySummaryDto` | 404 |
| T-107 | GET | `/destinations/{destinationId}/deliveries/{deliveryId}` | Read | none | 200 `DeliveryDto` | 404 |
| T-107 | POST | `/destinations/{destinationId}/deliveries/{deliveryId}/retry` | Manage | none | 200 `{ deliveryId, attempt, status }` | 404, 409 state |
| T-107 | GET | `/destinations/{destinationId}/health` | Read | none | 200 health | 404 |
| T-107 | GET | `/destinations/{destinationId}/reconciliation` | Read | `fromUtc`, `toUtc` | 200 8.4 body | 404 |
| T-107 | GET | `/settings` | Read | none | 200 settings (SR-01) | 401, 403 |
| T-107 | PUT | `/settings` | Manage + tenant admin | settings body + `version` | 200 settings | 400, 403, 409 version |
| T-107 | GET | `/upload-policy` | existing upload permission | none | 200 policy (8.1) | 401, 403 |
| T-107 | GET | `/document-types` | Read | none | 200 document types (7.4) | 401, 403 |
| T-107 | GET | `/audit` | Read | filters 8.4 | 200 page | 401, 403 |
| T-107 | GET | `/audit/export` | Manage | filters 8.4 | 200 `text/csv` (not enveloped) | 401, 403 |
| T-108 | GET | `/api-clients` | Read | filters 6.1 | 200 page of `ApiClientDto` | 401, 403 |
| T-108 | GET | `/api-clients/scopes` | Read | none | 200 scope list | 401, 403 |
| T-108 | GET | `/api-clients/{clientId}` | Read | none | 200 `ApiClientDto` | 404 |
| T-108 | POST | `/api-clients` | Manage | SR-07 | 201 DTO + `clientSecret`, `tokenUrl` once | 400, 409 name |
| T-108 | PUT | `/api-clients/{clientId}` | Manage | SR-07 + `version` | 200 DTO | 400, 404, 409 |
| T-108 | DELETE | `/api-clients/{clientId}` | Manage | none | 204 | 404 |
| T-108 | POST | `/api-clients/{clientId}/rotate-secret` | Manage | `{ graceSeconds? }` | 200 `{ clientId, clientSecret, secretFingerprint, version }` | 400, 404, 409 |
| T-108 | POST | `/api-clients/{clientId}/test` | Test | empty | 200 `{ outcome, tokenIssued, expiresInSeconds? }` | 404 |
| T-105 | GET, GET, POST, PUT, DELETE | `/environment-variables`, `/{name}` | Read / Secret | section 6.5 | section 6.5 | section 6.5 |
| T-109 | POST | `/upload-links` | Manage | 6.3 | 201 with `url`, `token` once | 400 |
| T-109 | GET | `/upload-links` | Read | paging, `status` | 200 page | 401, 403 |
| T-109 | DELETE | `/upload-links/{linkId}` | Manage | none | 204 | 404 |
| T-109 | POST | `/upload-links/{linkId}/upload` | **public** (token header) | multipart `file` | 201 `{ accepted, remainingUses, referenceId }` (not enveloped) | 401, 409, 410, 413, 415, 422, 429 as `{ error }` |
| T-109 | GET | `/upload-links/{linkId}/upload` | **public** (token header) | none | 200 link status (not enveloped) | 401, 410 as `{ error }` |
| T-202 (WP-013) | POST | `/batch-uploads` | existing upload permission | multipart 8.1 | 202 batch body | 400, 401, 403 |
| T-202 (WP-013) | GET | `/batch-uploads/{batchId}` | existing upload permission | paging | 200 batch body | 404 |
| T-202 (WP-013) | GET | `/batch-uploads/{batchId}/report` | existing upload permission | none | 200 `text/csv` | 404 |
| (deferred, INT-D18) | POST | `/sources/{sourceId}/events` (contract 8.9) | public (event secret) | not built in Phase 1 | not routed (404); `eventTrigger = false` on every descriptor | n/a |
| T-108 | POST | `/api/v1/oauth/token` (outside `/integrations`) | **public** (client authentication) | form 8.8 | 200 RFC 6749 body (not enveloped) | RFC 6749 errors |
| T-108 | GET | `/api/v1/oauth/authorize` (outside `/integrations`) | **public** (platform sign-in) | query 8.8 | redirect | RFC 6749 errors |
| T-201 | POST | `/api/v1/documents/upload` (existing) | existing | adds optional `sourceConnectorId` | unchanged bare `UploadDocumentResponse` | unchanged |
| T-110 | GET | `/api/v1/documents`, `/api/v1/documents/{id}` (existing) | existing | adds filters `sourceKind`, `sourceConnectorId` | additive members 8.2 | unchanged |

Permission names: Read = `Integration.Read`, Manage = `Integration.Manage`, Test = `Integration.Test`, Secret = `Integration.Secret` (plus tenant-administrator role).

### 7.2 Controllers

| Controller | Owner | Routes |
|---|---|---|
| `IntegrationsController` | T-107 | sources, destinations, catalogues, health, deliveries (REQ §10.1) |
| `IntegrationApiClientsController` | T-108 | `/api-clients/**` (REQ §10.1) |
| `IntegrationEnvironmentVariablesController` | T-105 | `/environment-variables/**` (REQ §10.1) |
| `IntegrationUploadLinksController` | T-109 | `/upload-links/**` (REQ §10.1) |
| `IntegrationAuditController` | T-107 | `/audit`, `/audit/export`, `/destinations/{id}/reconciliation` (not in REQ §10.1; added with contract 8.4) |
| `IntegrationBatchUploadsController` | T-202 | `/batch-uploads/**` (not in REQ §10.1; added with contract 8.1) |
| `OAuthController` | T-108 | `/api/v1/oauth/**` (not in REQ §10.1; contract 8.8) |

Every controller carries `[ApiVersion("1.0")]` and the route template `api/v{version:apiVersion}/integrations` (OAuth: `api/v{version:apiVersion}/oauth`), matching `DocumentsController` (F-06).

## 8. Error behaviour

- Error codes, statuses and bodies are those of contract 10.1; envelope and `ApiError` shape of contract C-03 and C-04 (`ApiError.details` carries machine-readable context such as `{ syncRunId }` on `INT-SYNC-IN-PROGRESS` and `{ kind, id, name }` on `INT-SECRET-REFERENCED`; the client never parses `message`); the CSV downloads return `text/csv` on success and the envelope on error; `404` instead of `403` for another tenant's resource (C-08); unknown request members `400 INT-VALIDATION` (C-09); a route never returns `500` for an expected condition (C-07).
- `ExceptionMapper` maps domain exceptions: name conflict to `INT-NAME-CONFLICT`, concurrency to `INT-VERSION-CONFLICT`, `RequiresTest` to `INT-TEST-REQUIRED`, state guard to `INT-STATE-INVALID`, active run to `INT-SYNC-IN-PROGRESS`, referenced variable to `INT-SECRET-REFERENCED`, ineligible document to `INT-DOC-NOT-ELIGIBLE`, rate limit to `INT-RATE-LIMITED` plus `Retry-After`.
- Test results and delivery failures use only the reason codes of contract 10.2 and 10.3 with fixed messages (GAP-SEC-07). Provider error bodies, stack traces, tokens and external file names are never returned.
- Public upload-link routes and OAuth routes use their own bodies (contract 8.7, 8.8) and are excluded from the envelope.
- Correlation id: `X-Correlation-Id` echoed or generated, propagated to jobs, deliveries, outbound calls and audit (C-10, NFR-10).

## 9. Architecture-test changes, OpenAPI and CI

| Change | Task | Detail |
|---|---|---|
| Extend the domain vendor ban with `AWSSDK` | T-103 (before T-208) | Add to the existing prefix list, keeping `Syncfusion`, `Azure`, `Abbyy`, `Google`, `Amazon`, `BoldIdp.Infrastructure`, `BoldIdp.Application`; additionally refuse `Npgsql`, `Microsoft.EntityFrameworkCore`, `Microsoft.Graph`, `Microsoft.Identity`, `Renci`, `Microsoft.Data.SqlClient`, `Parquet` in `BoldIdp.Domain` (AC-103-16). Each connector task adds its own SDK prefix to the ban list in its pull request |
| Authorization completeness | T-104 | AC-104-07 |
| `IgnoreQueryFilters` allow-list | T-103 | AC-103-07 |
| No secret-typed members in persisted types | T-105 | AC-105-14 |
| Existing queue and lifecycle contracts unchanged | T-101, T-110 | AC-101-15, AC-110-04 |
| Route table equals implementation | T-107 | AC-107-01 (`route-table.json` generated from section 7) |
| OpenAPI regeneration | every task with a route | The OpenAPI document regenerates at build and contains every new route; `openapi-diff` reports zero breaking change (AC-107-21, AC-110-04) |
| Dependency gate | T-106 | AC-106-26, then K2 per connector |

## 10. Performance acceptance (measured)

| Target | Measured by | Pass condition | Task |
|---|---|---|---|
| NFR-01 sync of 1,000 items | AC-106-29 (Wave 8) | at most 10 minutes (600 s) end to end | T-106 |
| NFR-02 single delivery p95 | AC-106-31 (framework share) and AC-301-11 (REST), both Wave 8; not applicable to `analytics-platform` (contract 12) | at most 5 s p95 | T-106, T-301 |
| NFR-03 list endpoints p95 | AC-107-20 (Wave 8) | at most 500 ms p95 | T-107 |
| NFR-04 concurrent jobs | AC-106-30 (Wave 8); fairness by lease order in AC-101-11 is a per-PR gate | 500 concurrent jobs, no starvation | T-101, T-106 |
| NFR-05 availability | AC-H-01 | at least 99.5 % in the staging soak | Wave 8 |

Load tests (the criteria marked Wave 8) are not per-PR gates; they run in the hardening wave. Reference environment for all of them (contract SR-19): application node 4 vCPU and 8 GB, PostgreSQL 16 with 4 vCPU and 16 GB, fake connectors with the stated latencies, results recorded in the Evidence table with the commit hash.

## 11. Sequencing (task-format §7, with the CG-02 and CG-03 adjustments)

| Wave | Tasks | Notes |
|---|---|---|
| 1 | T-101, T-102 (a: storage stream overload, b: validation pipeline), T-104 | Independent foundations |
| 2 | T-103 (a: domain and persistence, b: job store, audit, settings), T-105, T-110, T-106a | T-105 precedes T-106 (CG-03); T-106a needs T-103 |
| 3 | T-106b, T-106c, T-107, T-108, T-109 | T-106c needs T-110 for the lifecycle seam; T-107 to T-109 are the API the UI consumes |
| 4 to 8 | WP-013 waves and WP-014 | As in task-format §7; Wave 8 is hardening (AC-H-01, AC-H-02, load, soak, dependency gate, security review) |


## Requirement-to-task traceability

Covers every requirement ID of REQ-INTEGRATIONS-001 §5 (sources), §6 (destinations), §7 (cross-cutting), the twenty-two `GAP-SEC` controls of the contract (section 11) and the NFR targets of §11. 182 requirement IDs in total: 71 SRC, 46 DST, 8 CFG, 7 TEN, 10 REL, 6 PIPE, 22 GAP-SEC, 12 NFR. Task ids T-101 to T-110 belong to WP-012; T-201 to T-211 and T-301 to T-305 to WP-013; `WP-013 all connectors` means the shared criteria K1 to K10 of WP-013 §6 that every connector task must also pass; `H` is the Wave 8 hardening group. Criterion ids point to the acceptance tables in the task sections of WP-012 (AC-1xx) and WP-013 (AC-2xx, AC-3xx, K1 to K10, AC-H). Criteria marked Wave 8 are load, soak or review evidence, not per-PR gates.

**Uncovered requirement IDs: none.** Four Should-priority requirements are covered by a criterion that verifies the **deferral**, not the feature, because the contract defers them: `SRC-SP06` (INT-D18, contract 8.9), the event halves of `SRC-AB03` and `SRC-S303` (INT-D18) and `SRC-AB05` (INT-D19, contract 2.4). The delegated OAuth halves of `SRC-SP01`, `SRC-OD01`/`SRC-OD02` (personal drives) and `SRC-GD01` are satisfied through the "or" of the requirement text by the application-only and service-account modes; the delegated modes are deferred by contract 8.11 (INT-D16).

| Requirement | Pri | Task(s) | Acceptance criteria | Note |
|---|---|---|---|---|
| SRC-C01 | Must | T-106, T-201, T-202, T-203, T-204, T-205, T-206, T-207, T-208, T-209, T-210, T-211, WP-013 all connectors | AC-106-01, AC-106-02, AC-201-05, AC-202-08, AC-203-06, AC-204-06, AC-205-06, AC-206-06, AC-207-06, AC-208-06, AC-209-07, AC-210-06, AC-211-06, K1 |  |
| SRC-C02 | Must | T-103, T-107 | AC-103-02, AC-107-03 |  |
| SRC-C03 | Must | T-103, T-107 | AC-103-03, AC-107-03, AC-107-06, AC-107-07, AC-107-28 |  |
| SRC-C04 | Must | T-106, T-107 | AC-106-09, AC-106-36, AC-106-41, AC-107-07, AC-107-08 |  |
| SRC-C05 | Must | T-110 | AC-110-01, AC-110-03 |  |
| SRC-C06 | Must | T-106, T-107 | AC-106-06, AC-106-10, AC-106-36, AC-107-02, AC-107-09, AC-107-19, AC-107-27, AC-107-30 |  |
| SRC-C07 | Must | T-103, T-106, WP-013 all connectors | AC-103-14, AC-106-06, AC-106-07, AC-106-08, K8 |  |
| SRC-C08 | Must | T-106, WP-013 all connectors | AC-106-06, AC-106-17, K6 |  |
| SRC-C09 | Must | T-106, T-107, WP-013 all connectors | AC-106-01, AC-107-28, K1 |  |
| SRC-C10 | Must | T-106, T-107, WP-013 all connectors | AC-106-28, AC-106-32, AC-107-05, K4 |  |
| SRC-W01 | Must | T-201 | AC-201-01 |  |
| SRC-W02 | Must | T-201 | AC-201-02 |  |
| SRC-W03 | Must | T-202 | AC-202-02 |  |
| SRC-W04 | Must | T-201 | AC-201-03 |  |
| SRC-W05 | Must | T-202 | AC-202-03 |  |
| SRC-W06 | Must | T-201 | AC-201-04 |  |
| SRC-B01 | Must | T-202 | AC-202-01, AC-202-07 |  |
| SRC-B02 | Must | T-202 | AC-202-02 |  |
| SRC-B03 | Should | T-202 | AC-202-04 |  |
| SRC-B04 | Must | T-202 | AC-202-05 |  |
| SRC-B05 | Must | T-202 | AC-202-01 |  |
| SRC-B06 | Should | T-202 | AC-202-06 |  |
| SRC-M01 | Must | T-109, T-203 | AC-109-01, AC-203-01, AC-203-07 |  |
| SRC-M02 | Must | T-109, T-203 | AC-109-02, AC-203-02 |  |
| SRC-M03 | Must | T-109, T-203 | AC-109-03, AC-109-05, AC-203-03 |  |
| SRC-M04 | Must | T-109, T-203 | AC-109-04, AC-203-04, AC-203-07 |  |
| SRC-M05 | Must | T-109, T-203 | AC-109-07, AC-203-01 |  |
| SRC-M06 | Should | T-203 | AC-203-05 |  |
| SRC-SP01 | Must | T-209 | AC-209-01, AC-209-05 |  |
| SRC-SP02 | Must | T-209 | AC-209-02 |  |
| SRC-SP03 | Must | T-209 | AC-209-02, AC-209-06 |  |
| SRC-SP04 | Must | T-209 | AC-209-03 |  |
| SRC-SP05 | Must | T-209 | AC-209-03 |  |
| SRC-SP06 | Should | T-209 | AC-209-04 | Deferred (INT-D18, contract 8.9) |
| SRC-SP07 | Must | T-209 | AC-209-01 |  |
| SRC-OD01 | Must | T-210 | AC-210-01 |  |
| SRC-OD02 | Must | T-210 | AC-210-02 |  |
| SRC-OD03 | Must | T-210 | AC-210-03 |  |
| SRC-OD04 | Must | T-210 | AC-210-04 |  |
| SRC-OD05 | Should | T-210 | AC-210-05 |  |
| SRC-GD01 | Must | T-211 | AC-211-01, AC-211-05 |  |
| SRC-GD02 | Must | T-211 | AC-211-02 |  |
| SRC-GD03 | Must | T-211 | AC-211-02 |  |
| SRC-GD04 | Must | T-211 | AC-211-03 |  |
| SRC-GD05 | Must | T-211 | AC-211-04 |  |
| SRC-GD06 | Must | T-211 | AC-211-01 |  |
| SRC-SF01 | Must | T-204 | AC-204-01, AC-204-07 |  |
| SRC-SF02 | Must | T-204 | AC-204-02, AC-204-07 |  |
| SRC-SF03 | Must | T-204 | AC-204-03 |  |
| SRC-SF04 | Must | T-204 | AC-204-04 |  |
| SRC-SF05 | Must | T-204 | AC-204-05 |  |
| SRC-ND01 | Must | T-205 | AC-205-01, AC-205-08 |  |
| SRC-ND02 | Must | T-205 | AC-205-02, AC-205-07 |  |
| SRC-ND03 | Must | T-205 | AC-205-03 |  |
| SRC-ND04 | Must | T-205 | AC-205-04 |  |
| SRC-ND05 | Must | T-205 | AC-205-05 |  |
| SRC-FT01 | Must | T-206 | AC-206-01 |  |
| SRC-FT02 | Must | T-206 | AC-206-02 |  |
| SRC-FT03 | Should | T-206 | AC-206-04 |  |
| SRC-FT04 | Must | T-206 | AC-206-03 |  |
| SRC-FT05 | Must | T-206 | AC-206-05 |  |
| SRC-AB01 | Must | T-207 | AC-207-01 |  |
| SRC-AB02 | Must | T-207 | AC-207-02 |  |
| SRC-AB03 | Should | T-207 | AC-207-03 | Event half deferred (INT-D18, contract 8.9) |
| SRC-AB04 | Must | T-207 | AC-207-04 |  |
| SRC-AB05 | Should | T-207 | AC-207-05 | Deferred (INT-D19, contract 2.4) |
| SRC-S301 | Must | T-208 | AC-208-01 |  |
| SRC-S302 | Must | T-208 | AC-208-02 |  |
| SRC-S303 | Should | T-208 | AC-208-03 | Event half deferred (INT-D18, contract 8.9) |
| SRC-S304 | Must | T-208 | AC-208-04 |  |
| SRC-S305 | Must | T-208 | AC-208-05 |  |
| DST-C01 | Must | T-106, T-301, T-302, T-303, T-304, T-305, WP-013 all connectors | AC-106-01, AC-106-02, AC-301-10, AC-302-07, AC-303-09, AC-304-08, AC-305-08, K1 |  |
| DST-C02 | Must | T-103, T-107 | AC-103-02, AC-107-03 |  |
| DST-C03 | Must | T-103, T-107 | AC-103-03, AC-107-03, AC-107-06, AC-107-07 |  |
| DST-C04 | Must | T-106, T-107, T-110 | AC-106-11, AC-106-35, AC-107-12, AC-110-06, AC-110-07, AC-110-09 |  |
| DST-C05 | Must | T-106, T-107, T-301, T-302, T-303, T-305 | AC-106-12, AC-106-19, AC-106-20, AC-106-37, AC-107-11, AC-107-13, AC-301-08, AC-302-07, AC-303-09, AC-305-08 |  |
| DST-C06 | Must | T-106, T-107 | AC-106-13, AC-106-33, AC-107-29 |  |
| DST-C07 | Must | T-106, T-107 | AC-106-14, AC-107-11, AC-107-12 |  |
| DST-C08 | Must | T-106, T-107 | AC-106-15, AC-107-26 |  |
| DST-C09 | Must | T-106 | AC-106-15, AC-106-16 |  |
| DST-C10 | Must | T-106, T-110, WP-013 all connectors | AC-106-17, AC-110-06, K6 |  |
| DST-C11 | Must | T-106, T-107, WP-013 all connectors | AC-106-28, AC-107-05, K4 |  |
| DST-C12 | Must | T-101, T-106, T-110 | AC-101-10, AC-106-18, AC-106-34, AC-106-35, AC-110-09 |  |
| DST-R01 | Must | T-301 | AC-301-01 |  |
| DST-R02 | Must | T-301 | AC-301-02 |  |
| DST-R03 | Must | T-301 | AC-301-03 |  |
| DST-R04 | Must | T-301 | AC-301-04 |  |
| DST-R05 | Must | T-301 | AC-301-05 |  |
| DST-R06 | Should | T-301 | AC-301-06 |  |
| DST-R07 | Must | T-301 | AC-301-07 |  |
| DST-W01 | Must | T-302 | AC-302-01 |  |
| DST-W02 | Must | T-302 | AC-302-02 |  |
| DST-W03 | Must | T-302 | AC-302-03 |  |
| DST-W04 | Must | T-107, T-302 | AC-107-29, AC-302-04 |  |
| DST-W05 | Should | T-302 | AC-302-05 |  |
| DST-W06 | Must | T-302 | AC-302-06 |  |
| DST-W07 | Must | T-302 | AC-302-01 |  |
| DST-D01 | Must | T-303 | AC-303-01 |  |
| DST-D02 | Must | T-303 | AC-303-02 |  |
| DST-D03 | Must | T-303 | AC-303-03 |  |
| DST-D04 | Must | T-303 | AC-303-04 |  |
| DST-D05 | Must | T-303 | AC-303-05 |  |
| DST-D06 | Must | T-303 | AC-303-06 |  |
| DST-D07 | Must | T-303 | AC-303-07, AC-303-10 |  |
| DST-D08 | Should | T-303 | AC-303-08 |  |
| DST-L01 | Must | T-304 | AC-304-01, AC-304-07 |  |
| DST-L02 | Must | T-304 | AC-304-02 |  |
| DST-L03 | Must | T-304 | AC-304-03 |  |
| DST-L04 | Must | T-304 | AC-304-04 |  |
| DST-L05 | Must | T-304 | AC-304-05 |  |
| DST-L06 | Should | T-304 | AC-304-06 |  |
| DST-A01 | Must | T-305 | AC-305-01, AC-305-02 |  |
| DST-A02 | Must | T-305 | AC-305-01 |  |
| DST-A03 | Must | T-305 | AC-305-03 |  |
| DST-A04 | Must | T-305 | AC-305-04 |  |
| DST-A05 | Must | T-305 | AC-305-05 |  |
| DST-A06 | Should | T-305 | AC-305-06 |  |
| CFG-01 | Must | T-106, T-107 | AC-106-03, AC-106-32, AC-107-03 |  |
| CFG-02 | Must | T-103, T-105, T-107, T-108 | AC-103-12, AC-105-04, AC-105-05, AC-107-18, AC-108-08 |  |
| CFG-03 | Must | T-105 | AC-105-01, AC-105-02, AC-105-03 |  |
| CFG-04 | Must | T-105, T-108, WP-013 all connectors | AC-105-08, AC-105-09, AC-108-07, K5 |  |
| CFG-05 | Must | T-105, T-107, WP-013 all connectors | AC-105-14, AC-107-04, K5 |  |
| CFG-06 | Must | T-105 | AC-105-04, AC-105-06, AC-105-07, AC-105-09, AC-105-17 |  |
| CFG-07 | Must | T-103, T-105, T-107 | AC-103-04, AC-103-12, AC-105-11, AC-107-05 |  |
| CFG-08 | Must | T-105 | AC-105-15 |  |
| TEN-01 | Must | T-101, T-103 | AC-101-16, AC-103-01 |  |
| TEN-02 | Must | T-103, T-105, T-107, T-108, T-202, WP-013 all connectors | AC-103-05, AC-103-06, AC-103-07, AC-105-13, AC-107-16, AC-108-11, AC-108-15, AC-202-09, K7 |  |
| TEN-03 | Must | T-104 | AC-104-01, AC-104-02 |  |
| TEN-04 | Must | T-104, T-105, T-107, T-108, T-109 | AC-104-02, AC-104-05, AC-104-06, AC-104-07, AC-105-10, AC-107-01, AC-107-17, AC-107-24, AC-107-25, AC-108-01, AC-108-02, AC-108-03, AC-108-04, AC-108-05, AC-108-06, AC-108-10, AC-108-13, AC-108-14, AC-108-15, AC-108-16, AC-109-10 |  |
| TEN-05 | Must | T-104, T-105 | AC-104-03, AC-105-10 |  |
| TEN-06 | Must | T-108, T-109 | AC-108-05, AC-109-01, AC-109-02, AC-109-08 |  |
| TEN-07 | Must | T-104 | AC-104-04, AC-104-05 |  |
| REL-01 | Must | T-101, T-103, T-106, T-107 | AC-101-05, AC-101-09, AC-101-17, AC-103-08, AC-103-10, AC-103-15, AC-106-19, AC-107-01 |  |
| REL-02 | Must | T-101, T-103 | AC-101-01, AC-101-02, AC-101-03, AC-101-04, AC-101-12, AC-103-09 |  |
| REL-03 | Must | T-101, T-106 | AC-101-06, AC-101-07, AC-101-18, AC-106-13, AC-106-33 |  |
| REL-04 | Must | T-101, T-106 | AC-101-08, AC-106-13, AC-106-36 |  |
| REL-05 | Must | T-106, T-107, WP-013 all connectors | AC-106-04, AC-107-10, K6 |  |
| REL-06 | Must | T-106, T-107, T-108 | AC-106-05, AC-107-06, AC-108-10 |  |
| REL-07 | Must | T-103, T-105, T-106, T-108, T-109, WP-013 all connectors | AC-103-11, AC-105-11, AC-106-28, AC-108-09, AC-109-07, K4 |  |
| REL-08 | Must | T-105, T-106, WP-013 all connectors | AC-105-12, AC-106-23, AC-106-25, K3 |  |
| REL-09 | Must | T-103, T-107 | AC-103-17, AC-107-14, AC-107-15, AC-107-30 |  |
| REL-10 | Must | T-101, T-106 | AC-101-13, AC-106-27 |  |
| PIPE-01 | Must | T-102, T-202, WP-013 all connectors | AC-102-05, AC-102-11, AC-202-07, K9 |  |
| PIPE-02 | Must | T-110 | AC-110-04 |  |
| PIPE-03 | Must | T-110 | AC-110-01, AC-110-02, AC-110-03 |  |
| PIPE-04 | Must | T-102 | AC-102-01, AC-102-02, AC-102-03 |  |
| PIPE-05 | Must | T-102, T-107, T-110 | AC-102-04, AC-102-05, AC-102-06, AC-102-07, AC-102-08, AC-102-10, AC-102-12, AC-107-25, AC-110-05 |  |
| PIPE-06 | Must | T-101, T-102, T-104, T-107, T-110, T-201 | AC-101-15, AC-102-09, AC-102-10, AC-104-08, AC-107-21, AC-110-04, AC-201-01 |  |
| GAP-SEC-01 | Must | T-106, T-107, T-205, T-206, T-207, T-208, T-209, T-301, T-304, WP-013 all connectors | AC-106-21, AC-106-22, AC-106-38, AC-107-24, AC-205-06, AC-206-03, AC-206-06, AC-207-06, AC-208-06, AC-209-06, AC-301-09, AC-304-08, K10 |  |
| GAP-SEC-02 | Must | T-109 | AC-109-05, AC-109-06, AC-109-11 |  |
| GAP-SEC-03 | Must | T-202 | AC-202-04 |  |
| GAP-SEC-04 | Must | T-107, T-202 | AC-107-14, AC-202-05 |  |
| GAP-SEC-05 | Must | T-102 | AC-102-03, AC-102-04, AC-102-08 |  |
| GAP-SEC-06 | Must | T-105, T-107, WP-013 all connectors | AC-105-13, AC-105-14, AC-107-04, K5 |  |
| GAP-SEC-07 | Must | T-106, WP-013 all connectors | AC-106-25, K3 |  |
| GAP-SEC-08 | Must | T-105, T-108, T-109 | AC-105-16, AC-108-12, AC-109-09 |  |
| GAP-SEC-09 | Must | T-106, WP-013 all connectors | AC-106-26, K2 |  |
| GAP-SEC-10 | Should | T-103, T-106, T-107 | AC-103-13, AC-106-24, AC-107-24 |  |
| GAP-SEC-11 | Must | T-106, T-110 | AC-106-41, AC-110-08 |  |
| GAP-SEC-12 | Must | T-106, T-107, WP-013 all connectors | AC-106-38, AC-107-24, K10 |  |
| GAP-SEC-13 | Must | T-204, T-205 | AC-204-07, AC-205-07 |  |
| GAP-SEC-14 | Must | T-106, H | AC-106-39, AC-H-02 |  |
| GAP-SEC-15 | Must | T-205, T-209, WP-013 all connectors | AC-205-08, AC-209-06, K10 |  |
| GAP-SEC-16 | Must | T-303 | AC-303-10 |  |
| GAP-SEC-17 | Must | T-304 | AC-304-09 |  |
| GAP-SEC-18 | Must | T-103, T-109 | AC-103-19, AC-109-11, AC-109-12, AC-109-13, AC-109-14 |  |
| GAP-SEC-19 | Must | T-202 | AC-202-04 |  |
| GAP-SEC-20 | Must | T-304 | AC-304-09 |  |
| GAP-SEC-21 | Must | T-103 | AC-103-17 |  |
| GAP-SEC-22 | Must | T-101, T-102, T-103, T-106, T-108 | AC-101-19, AC-102-13, AC-103-18, AC-106-40, AC-108-16 |  |
| NFR-01 | Target | T-106 | AC-106-29 |  |
| NFR-02 | Target | T-106, T-301, T-305 | AC-106-31, AC-301-08, AC-301-11, AC-305-07 |  |
| NFR-03 | Target | T-107 | AC-107-20 |  |
| NFR-04 | Target | T-101, T-106 | AC-101-11, AC-106-30 |  |
| NFR-05 | Target | H | AC-H-01 |  |
| NFR-06 | Target | T-105 | AC-105-01, AC-105-02 |  |
| NFR-07 | Target | T-105, T-106, T-107, T-108, H, WP-013 all connectors | AC-105-01, AC-105-12, AC-106-23, AC-107-18, AC-108-08, AC-H-02, K3 |  |
| NFR-08 | Target | T-103, T-107, T-108, T-109, H, WP-013 all connectors | AC-103-05, AC-103-06, AC-107-16, AC-108-11, AC-109-08, AC-H-02, K7 |  |
| NFR-09 | Target | T-101, T-103, T-106, T-304, WP-013 all connectors | AC-101-04, AC-101-05, AC-103-09, AC-106-07, AC-106-34, AC-106-37, AC-304-07, K8 |  |
| NFR-10 | Target | T-101, T-107 | AC-101-14, AC-107-22 |  |
| NFR-11 | Target | T-103, T-106, WP-013 all connectors | AC-103-16, AC-106-01, K1 |  |
| NFR-12 | Target | T-101, T-102, T-104, T-107, T-110, T-201 | AC-101-15, AC-102-09, AC-104-08, AC-107-21, AC-107-23, AC-110-04, AC-201-01 |  |

## Definition of Done

Every task closes against `REQ-INTEGRATIONS-001-TF` **section 8** (Definition of Done for every task), which is incorporated here by reference and not restated, plus these package-specific checks:

- [ ] Each acceptance criterion of the task is evidenced by a named passing test or a measured command output (TF-02); criteria that only a human can judge are listed as named review steps (TF-03).
- [ ] The Evidence table holds real output; suites that could not run are recorded `NOT RUN`, never `PASS` (TF-04, TF-08).
- [ ] `tests/BoldIdp.ArchitectureTests` passes, including the extended vendor ban.
- [ ] The OpenAPI document regenerated and `openapi-diff` reports no breaking change.
- [ ] The dependency gate (GAP-SEC-09) passed for every package added.
- [ ] The secret-sentinel tests of the task passed and the secret scan exits 0.
- [ ] Criteria marked Wave 8 (load, soak, review evidence) are not per-PR gates; they are closed in the hardening wave and recorded in the Evidence table of that wave.
- [ ] Tests that need Docker, two database roles or an emulator are run in the CI environment described in the package test plan; where they cannot run they are `NOT RUN`.
- [ ] Branch `IDP-<ID>`, commit `<ID>: <summary>`, pull request title per the Naming & PR Standard; the pull request body follows the template location confirmed for TF-Q6.

## Risks (REQ §13 mapped to tasks)

| ID | Risk | Impact | Mitigation in this package | Tasks and criteria |
|---|---|---|---|---|
| RISK-01 | No durable persistence, all repositories in memory | Job state and delivery history lost on restart | Integration state persisted (EF Core / PostgreSQL default); documents stay in memory so the ledger self-heals (contract SR-03) | T-103 (AC-103-08, AC-103-09), T-106 (AC-106-07), T-110 |
| RISK-02 | `IBackgroundJobQueue` carries only a Guid | No routing by type, tenant or payload | Typed envelope first, existing queue untouched | T-101 (AC-101-01, AC-101-15) |
| RISK-03 | Hard-coded default tenant until SDK-015 | Cross-tenant leakage once real tenants exist | Tenant filters, two-tenant tests everywhere; production enablement blocked until SDK-015 ships (release gate recorded in the Wave 8 review) | T-103 (AC-103-05, AC-103-06), K7, AC-H-02 |
| RISK-04 | Authentication is a placeholder header handler | API clients cannot be validated | Real client-credentials issuance and token validation; placeholder handler made able to return 401 and 403 | T-104, T-108 |
| RISK-05 | `IDocumentStorageService` is `IFormFile`-coupled | Non-HTTP ingestion blocked | Stream overload first | T-102 (AC-102-01, AC-102-02) |
| RISK-06 | No outbound HTTP infrastructure | REST and webhook have no transport | Outbound factory with SSRF guard and redacted logging as a foundation task | T-106b (AC-106-21 to AC-106-23) |
| RISK-07 | SMB and SFTP need host-level connectivity | Deployment complexity | Connectivity validated in the target environment before T-204 to T-206 start (Context Gate step); container-based tests as proxy | T-204, T-205, T-206 |
| RISK-08 | Data-lake and analytics need platform adapters | Scope growth | Generic adapter contract first (DEC-05), vendor adapters later | T-304, T-305 (AC-305-01) |
| RISK-09 | 11 sources by 5 destinations is a large surface | Delivery risk | Framework first; vertical slices with independent gates; sub-PR splits (CG-02, open) | T-106, T-107, all WP-013 tasks |
| RISK-10 | Connector SDKs introduce vulnerable dependencies | Security posture | NuGetAudit gate and `dependency-gate` per task | AC-106-26, K2 |

## Contract gaps found

The first version of this package proposed resolutions for 33 gaps (CG-01 to CG-33). The contract (section 13, SR-01 to SR-19, and the amended sections named below) has since adopted them, so those rows are **superseded**: the contract wins and this package implements it. Gaps found while re-reading the amended contract are CG-34 to CG-39. Only the rows in the second table are still open.

### Superseded by the contract

| ID | Original topic | Resolved by |
|---|---|---|
| CG-01 | Persistence and queue transport | INT-D06 (EF Core with PostgreSQL, durable queue behind the typed envelope); register §3 |
| CG-04 | Settings, egress allow-list, kill-switch, audited overrides | SR-01; contract 9.2 (`integration.settings.updated`, `integration.egress-allowlist.*`); GAP-SEC-10, GAP-SEC-12 |
| CG-05 | `approvalVersion` and lifecycle events | SR-18; contract 7.3 (`lifecycleSequence`) |
| CG-06 | PIPE-05 versus PIPE-06 | SR-02; INT-D17 |
| CG-07 | Duplicate semantics | SR-03 |
| CG-08 | Extra routes and controllers | Contract 8.1, 8.4, 8.8; controllers assigned in WP-012 §7.2 |
| CG-09 | Role and permission constants | Contract 1.4 and INT-D12; verified at the Context Gate (F-14) |
| CG-10 | `deliver` body, dry run | Contract 5.2 |
| CG-11 | Attempt and `maxAttempts` after manual retry | SR-04; contract 5.2 (backoff index within a cycle) |
| CG-12 | Jitter versus cap; source retry | SR-04 |
| CG-13 | Health with partial success; rate limit scope | SR-05 |
| CG-14 | Built-in sources | SR-06; contract 4.2 (`isBuiltIn`), 8.10 |
| CG-15 | Fingerprint across tenants | Contract 6.2 (`HKDF` tenant key, ellipsis format) |
| CG-16 | API client bodies, test route, refresh tokens, authorization-code flag | SR-07; contract 6.1 |
| CG-17 | Event-triggered sources | Contract 8.9; INT-D18 (deferred, `eventTrigger = false`) |
| CG-18 | Delegated OAuth, personal drives | Contract 8.11; INT-D16 (deferred) |
| CG-19 | Key Vault references (SRC-AB05) | Contract 2.4; INT-D19 (deferred) |
| CG-20 | Ordering, disabled destinations, `Cancelled` | SR-08; contract 5.2 |
| CG-21 | UUIDv5 namespace, retention, frozen payload | SR-09 |
| CG-22 | Mapping details | SR-10; contract 7.4 |
| CG-23 | Data-lake key | SR-11 |
| CG-24 | Analytics latency, reference adapter, SQL tiebreaker | SR-11; contract 12 (NFR-02 not applicable to `analytics-platform`) |
| CG-25 | SQL and data-lake hosts, HTTPS, TLS | SR-11; GAP-SEC-01 (extended), GAP-SEC-16 |
| CG-26 | Missing reason codes, `EMPTY_FOLDER` | SR-12; contract 10.2, 10.3 |
| CG-27 | Rate-limit state across nodes | SR-13 |
| CG-28 | Ownership overlaps (T-201, T-202, T-109, T-203) | SR-14; the SRC-W03 and SRC-W05 allocation (verified in T-202) is a work-package decision recorded in WP-013 §7.1 |
| CG-29 | Ledger versus in-memory documents | SR-03 |
| CG-30 | Citation and example conflicts | SR-17 |
| CG-31 | NFR conditions, unknown link ids | SR-19 |
| CG-32 | Name uniqueness | SR-15; SR-07 (API client names) |
| CG-33 | Unsupported content | SR-16 |

### Still open

| ID | Gap or conflict | Proposed resolution | Affects |
|---|---|---|---|
| CG-02 | Task sizing against TF-01: T-102, T-103 and T-106 are each more than one reviewable pull request. | Keep the task ids and split into letter-suffixed pull requests T-102a/b, T-103a/b, T-106a/b/c (WP-012 §11); each keeps the parent dependencies; criteria stay attached to the parent task. Needs the task-format owner's agreement (TF-01). | T-102, T-103, T-106 |
| CG-03 | The task-format dependency graph omits edges the design needs: connectors resolve credentials (T-105) but depend only on T-101 and T-106; source ingestion needs T-102 and T-110; T-107 needs T-105. | Add T-105 to T-106 and T-107; add T-102 and T-110 to T-106; connector tasks inherit through T-106. Needs the task-format owner's agreement. | T-105, T-106, T-107, all connectors |
| CG-34 | Contract 4.2 says naming a `Disabled` source in `POST /documents/upload` is `409 INT-STATE-INVALID`, but that route returns a bare record and must keep its error shapes (PIPE-06, contract 8.1). | The legacy route returns status `409` with its existing non-envelope error body; `POST /batch-uploads` returns the `409 INT-STATE-INVALID` envelope; other refusals on the legacy route (unknown, other tenant, wrong kind) keep its existing 400 shape. | T-201, T-202 |
| CG-35 | GAP-SEC-11 defines `Unrecognised` for unbound submitters but not the value for documents that already exist (kind `Unknown`) or the review-routing seam. | Existing documents and browser uploads (bound to the built-in `web-upload` source) are `Trusted`; only a registration naming no connection and no API client is `Unrecognised`; the routing seam is verified at the Context Gate (F-13) and escalated if absent. | T-110 |
| CG-36 | `deliver` with `dryRun: true` does not say whether the destination must be `Enabled` or the document eligible. | Same preconditions as a normal `deliver` (Enabled destination, eligible document), no delivery record. | T-107, T-303 |
| CG-37 | Operator-gate refusals have no stated error shape: the 50-connection cap, private source hosts, managed-identity account, forbidden AWS account, `Integrated` host and mount root (GAP-SEC-13, GAP-SEC-14, GAP-SEC-17). | Refusals on a member are `400 INT-VALIDATION` with the member as `field`; the 50-connection cap is `409 INT-STATE-INVALID`; the 31st test per minute is `429 INT-RATE-LIMITED`. | T-106, T-107, T-205, T-207, T-208 |
| CG-38 | Contract 8.7 puts a `reason` code on `422`, while GAP-SEC-18 forbids a hash oracle for duplicate content. | A duplicate on the public route answers `422 { error: FILE_REJECTED, reason: "UNKNOWN" }`, identical to other generic rejections, and never decrements `remainingUses`. | T-109 |
| CG-39 | The schema document (§5.4) counts `PartiallySucceeded` as `Degraded` without counting toward three failures, while contract SR-05 counts it as success for health; its §5.3 ledger is per external id with the latest change key, which this package adopts. | Contract SR-05 wins; the schema document is being corrected in parallel; the ledger follows schema document §5.3 (latest change key per connection and external id). | T-106, all sources |
