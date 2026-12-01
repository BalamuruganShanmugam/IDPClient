# WP-013 Integration Connectors

> **Authoring and mirroring note.** This document is authored in the client repository (`bold-idp`) to be mirrored **unchanged** into `bold-idp-server` as `docs/work-packages/WP-013-integration-connectors.md`. It is the server work package that REQ-INTEGRATIONS-001 and its task-format document (`REQ-INTEGRATIONS-001-TF`) refer to. WP-014 (the UI) is not part of it; it is delivered in the client repository as CLIENTPKG-012 to CLIENTPKG-016.
>
> **Statements about server code are not verified here.** Every statement about what exists in `bold-idp-server` comes from REQ-INTEGRATIONS-001 §2, §10 and §13 and from the normative contract (`Integrations-API-Contract.md`). The author could not open the server repository. Each such statement is to be **verified against the server at task start (Context Gate), not assumed**; where verification changes a deliverable the task card records the difference and escalates it (TF-06). **The contract wins:** `Integrations-API-Contract.md` section 13 (SR-01 to SR-19) and the security controls GAP-SEC-01 to GAP-SEC-22 are implemented here, and the schema document is the single definition of connector fields (it is being corrected in parallel to use the contract's names). Connector configuration fields, defaults, validation and credential roles are **not** repeated here: they are defined once in `Integrations-Connector-Config-Schemas.md`, referenced below as "schema doc §`<connectorId>`" (the section for that connector id; section numbers are confirmed when that document is final).

## 1. Work Package Metadata, Objective and Scope

| Item | Value |
|---|---|
| Work package ID | WP-013 |
| Name | Integration Connectors |
| Repository | `bold-idp-server` (ASP.NET Core, .NET 10) |
| Phase | Phase 1 |
| Module | Integrations (SCR-013 backend) |
| Priority | P0 |
| Status | Proposed |
| Type | Integration |
| Delivery target | Server |
| Estimated complexity | Epic (sixteen tasks, T-201 to T-211 and T-301 to T-305) |
| Depends on | WP-012, specifically T-101, T-102, T-105, T-106 (all sub-PRs), T-107, T-110 and, per connector, the extra dependency listed in its section |
| Normative sources | `Integrations-API-Contract.md` (wins on conflict), `REQ-INTEGRATIONS-001-Requirements.md`, `REQ-INTEGRATIONS-001-TF-Task-Format.md`, `Integrations-Connector-Config-Schemas.md` |
| Reviewers | Product, Architecture, Security, QA |

**Objective.** Implement the eleven input methods (three user channels, eight storage platforms) and five output methods as connectors on the WP-012 framework, each proven by an end-to-end test that ingests or delivers at least one document through the normal pipeline (REQ §12.2, §12.3), without any change to core pipeline code, framework code or the UI shell (SRC-C09, NFR-11).

**In scope.** The sixteen connector adapters, their configuration schemas as published in the catalogue (copied from the schema document, not redesigned), their transports, idempotency and cursor rules, health and error mapping, audit, test doubles, and their tests. The batch-upload routes of contract 8.1 (T-202 is the one connector task that adds routes; `GET /upload-policy` and the settings routes belong to WP-012 T-107).

**Out of scope (package level).** Any framework change (escalated, TF-06); the UI; delegated OAuth modes (contract 8.11, INT-D16); event-notification receivers (contract 8.9, INT-D18); Key Vault references (contract 2.4, INT-D19); vendor adapters for analytics platforms beyond the reference adapter (DEC-05); choice of malware-scanning provider (DEC-07); production queue transport (DEC-02).

Suite aliases are those of WP-012 §1 (`APP`, `INF`, `API`, `ARCH`, `LOAD`, `CONN`); `CONN/<Name>` is the connector's folder.

## 2. Shared test-double strategy

Rule: every connector hides its SDK behind a **narrow port** owned by the connector (for example `ISftpSession`, `IGraphDriveClient`, `IBlobContainerPort`), so unit and contract tests use an **in-process fake**, and one **integration test per connector** uses a Testcontainers service or emulator where one exists. A suite that cannot run (no Docker, unsupported CPU architecture, emulator limitation) is recorded `NOT RUN` with the reason, never `PASS` (TF-04).

| Connector | In-process fake (default CI) | Real service or emulator (integration) | Known limitation to record |
|---|---|---|---|
| shared-folder | Temporary directory tree on the real file system; fake `ISmbFileSystem` | Samba container (Testcontainers) for the SMB client adapter | UNC semantics on Linux need a mount mapping; symlink and junction cases need the host OS that supports them |
| network-drive | Fake `ISmbFileSystem` with scripted dialects, latency and failures | Samba container | SMB1 refusal testable only if the library exposes dialect control |
| sftp | Fake `ISftpSession` | `atmoz/sftp` container (OpenSSH) | Algorithm-restriction tests depend on the library |
| azure-blob | Fake `IBlobContainerPort`, fake token credential | Azurite container (`--oauth basic --loose`) | Azurite does not emulate Microsoft Entra token validation or Event Grid; Archive tier not emulated |
| amazon-s3 | Fake `IObjectStorePort` | MinIO container (versioned bucket, SSE-S3); LocalStack for SSE-KMS and STS | LocalStack KMS and STS are emulations, not AWS |
| sharepoint, onedrive | In-process fake Graph server (Kestrel on loopback): drives, children paging, delta, content with redirect, 429 and 403 injection; fake token endpoint; endpoints are injected through the Graph port, not configuration | none (real tenant smoke in staging, `NOT RUN` in CI) | Real consent, throttling and delta expiry behaviour only in staging |
| google-drive | In-process fake Drive v3 and token endpoint (JWT bearer grant) | none (staging smoke) | Domain-wide delegation only in staging |
| rest-api, webhook | In-process Kestrel test server with programmable status sequences, delays, `Retry-After`, redirects, echo of auth headers, self-signed TLS | none | The test server listens on loopback; tests add a **test-only egress allow-list entry**, and one test per connector proves the production policy refuses loopback |
| sql-database | Fake `ISqlTargetPort` for unit tests | PostgreSQL 16 and SQL Server 2022 containers (Testcontainers) | SQL Server images are amd64 only; on arm64 hosts the SQL Server suite is `NOT RUN` locally and runs in Linux amd64 CI |
| data-lake | Fake `IDataLakeObjectStore` (S3 and ADLS flavours) | MinIO (S3), Azurite blob path | Azurite does not implement ADLS Gen2 rename, so atomic promote on ADLS is verified only through the fake and a staging smoke |
| analytics-platform | Fake `IAnalyticsTargetAdapter` | PostgreSQL container behind the reference adapter | Vendor warehouses (Snowflake, BigQuery) are not tested here (DEC-05) |
| web-upload, batch-upload, mobile-upload | `WebApplicationFactory` host, in-memory storage | none | none |

**Test infrastructure.** CI needs Docker for Testcontainers (PostgreSQL, SQL Server, Samba, `atmoz/sftp`, Azurite, MinIO, LocalStack) and two database roles for the framework suites; test doubles for S3, Azure Blob and Graph endpoints are injected through the connector ports, never through configuration members (the schema document defines no endpoint override for those sources). Everything else runs in-process.

Shared fixtures delivered with T-106 and reused here: `LoopbackTestServer`, `TestEgressPolicy`, `FakeClock`, `SentinelProvider` (returns `LEAK-<guid>` in every error body, header and exception message), `TwoTenantFixture`, `LogCapture`, `ConnectorContractTests` bases, file fixture set (valid PDF, DOCX, PNG, JPEG (the platform whitelist `.pdf .docx .png .jpg .jpeg`; a `.tiff` file is a rejection fixture); empty file; PDF-named PNG; EICAR with a fake scanner verdict; zip bomb and zip-slip archives generated at run time).

## 3. Shared connector implementation recipe (every connector task)

Every connector task follows the same ordered steps. A step that cannot be completed without changing WP-012 stops the task and is escalated (TF-06).

1. **Context Gate.** Run the harness Context Gate; verify the facts F-01 to F-12 of WP-012 §4 that the task relies on; read the connector's section of the schema doc.
2. **Dependency decision record.** In the task card state the SDK or library options considered, the choice, the criteria used and the outcome of the vulnerability gate (section 5). Where a DEC item or option remains open, the task does not guess: it records the open item and stops at the smallest implementation that does not depend on it.
3. **Register the adapter.** One class implementing `ISourceConnector` or `IDestinationConnector`, one `ConnectorDescriptor`, registered with `AddIntegrationConnector<T>()` in the connector's own registration class (SRC-C01, DST-C01, SRC-C09).
4. **Configuration schema.** The descriptor's `configurationSchema`, `credentialRoles` and `defaults` equal the schema doc section for the connector id; a catalogue test compares them; only keywords of contract 3.1 are used.
5. **Transport.** The adapter talks to the target through the narrow port; HTTP goes through `IOutboundHttpClientFactory`; non-HTTP hosts and custom endpoints go through `IEgressGuard` (GAP-SEC-01) and the network layer connects to the **validated IP literal** while keeping the original name for TLS and SNI (GAP-SEC-15, shared criterion K10); credentials are resolved at use time through the context secret accessor and disposed after use (GAP-SEC-06).
6. **Idempotency and cursor.** Sources return a `ChangeKey` per item and let the framework ledger decide; destinations derive every target-side key from the framework idempotency key (section 4).
7. **Health and error mapping.** Map target errors to the reason codes of contract 10.2 (test and delivery) or 10.3 (items) with fixed messages; never echo a provider body, stack trace, token or external file name (GAP-SEC-07). The mapping table of the connector is part of its tests.
8. **Audit.** No connector writes audit records itself; the framework writes them from the results. The connector's tests assert the resulting events (K4).
9. **Tests.** Contract kit, shared criteria K1 to K10 (section 6), the connector's own criteria, negative tests, one end-to-end integration test.
10. **Architecture and dependency gate.** Add the connector SDK assembly prefix to the architecture-test ban list for `BoldIdp.Domain`; run the dependency gate; attach the output to Evidence.

### 3.1 Source ingestion recipe

What the framework `SyncExecutor` does with a connector, and what the connector must guarantee:

| Step | Rule |
|---|---|
| Enumerate | `PullAsync` yields `SourceItem` lazily (streamed, bounded memory); a connector never loads a whole listing into memory |
| Filter | The connector skips items that are not files, hidden or system items, and items above its configured size limit with outcome `SkippedUnsupported` or `Rejected` (`FILE_TOO_LARGE`); the framework applies the shared pipeline limits again |
| Skip unchanged | The executor consults the ledger (one row per `(connectionId, externalId)` holding the latest change key and content hash, schema document §5.3); an equal change key gives `SkippedUnchanged` without download; a ledger hit is honoured only while the referenced document still exists (contract SR-03) |
| Open | `OpenReadAsync` returns a forward-only stream; the executor passes it to `IDocumentIngestionPipeline` with `SourceAttribution` (kind, connection id, external id, location, retrieved-at) |
| Outcome | `Ingested`, `SkippedDuplicate` (same SHA-256), `SkippedUnsupported`, `Rejected` (reason of contract 10.3), `Failed` (`DOWNLOAD_FAILED` or `PERMISSION_DENIED`) |
| Complete | `CompleteAsync` (move or delete after ingestion) runs only after the document is registered; its failure never causes re-ingestion because the ledger row already exists |
| Cursor | The cursor is an optimisation: the executor commits it only when the run had zero `Failed` items, so a failed item is never skipped; correctness comes from the ledger |
| Change key | Fixed per connector (sections 7.x, schema document): it must change whenever the external content may have changed; it is stored as `sourceExternalVersion` on the document and in the ledger; times in change keys are whole seconds, not ticks |
| Partial-write guard | File-server sources skip items whose modified time is younger than the `minFileAgeSeconds` configuration field (default 30, 0..3600) and do not ledger them |
| Limits | Per-item size and type limits come from the shared pipeline (contract 8.1 defaults, 50 MB) |

### 3.2 Error mapping (all connectors)

| Condition | Test and delivery reason code | Item reason (sources) | Delivery outcome |
|---|---|---|---|
| Credentials rejected | `AUTH_FAILED` | `PERMISSION_DENIED` | `FailedPermanent` (HTTP 401 after one token refresh) |
| Authorised but forbidden | `PERMISSION_DENIED` | `PERMISSION_DENIED` | `FailedPermanent` |
| Resource missing | `NOT_FOUND` | `DOWNLOAD_FAILED` | `FailedPermanent` |
| Host unreachable, connection refused or reset | `HOST_UNREACHABLE` | `DOWNLOAD_FAILED` | `FailedRetryable` |
| Name not resolved | `DNS_FAILED` | n/a | `FailedRetryable` |
| TLS validation failure | `TLS_FAILED` | n/a | `FailedRetryable` |
| SSH host key differs | `HOST_KEY_MISMATCH` | n/a | n/a |
| Timeout | `TIMEOUT` | `DOWNLOAD_FAILED` | `FailedRetryable` |
| Target throttling | `RATE_LIMITED_BY_TARGET` | `DOWNLOAD_FAILED` | `FailedRetryable` (honours `Retry-After`) |
| Target refuses the payload | `TARGET_REJECTED` | n/a | `FailedPermanent` |
| Redirect on delivery | `REDIRECT_NOT_ALLOWED` | n/a | `FailedPermanent` |
| Mapping failures | `MAPPING_REQUIRED_MISSING`, `MAPPING_COERCION_FAILED` | n/a | `FailedPermanent` |
| Schema or table mismatch at target | `SCHEMA_MISMATCH` | n/a | `FailedPermanent` |
| Reachable, no supported items | `EMPTY_FOLDER` (informational check reason; the test still passes, contract SR-12) | n/a | n/a |
| Egress policy refusal | `EGRESS_BLOCKED` ("Host is not permitted by the egress policy.") | `EGRESS_BLOCKED` | `FailedPermanent` at save, `FailedRetryable` if resolution changed later |
| Referenced variable missing, wrong type or unusable at use time | `CREDENTIAL_INVALID` | `PERMISSION_DENIED` | `FailedPermanent` |
| Internal scanner or store unavailable | `DEPENDENCY_UNAVAILABLE` (`SCAN_UNAVAILABLE` for the malware scanner at ingestion) | `SCAN_UNAVAILABLE` | `FailedRetryable` |
| Anything else | `UNKNOWN` | `UNKNOWN` | `FailedRetryable` |

## 4. Shared destination delivery recipe

Implemented once in the framework (`DeliveryPlanner`, `DeliveryExecutor`, WP-012 §5.9); a destination connector only performs the transport step. Every destination task proves the recipe through its own end-to-end test.

| Concern | Rule (requirement) |
|---|---|
| Eligibility | Data-bearing events (`document.approved`, `document.completed`) are planned and re-verified immediately before every attempt only for `DocumentStatus = Completed` and `ReviewStatus = Approved`; never for `Failed`, `ReviewRequired`, `Ready` (DST-C04). Non-data-bearing events (`document.failed`, `document.status-changed`) go to `webhook` only and carry no extraction values (contract 7.1) |
| Scope | A document whose type is not in `configuration.documentTypes` (when set) is skipped without a delivery record (contract 7.4) |
| Ordering | Per document and destination strictly in order by `sequence_no`; a later delivery waits until the earlier is `Succeeded`, `DeadLettered` or `Cancelled` (contract SR-08); different documents run in parallel up to `maxConcurrency` (default 4, 1 to 32) (DST-C12) |
| Idempotency key | Lower-case hex SHA-256 of `tenantId \| documentId \| approvalVersion \| connectorId \| mappingVersion \| eventType \| forceSequence` (contract 7.3); for `document.failed` and `document.status-changed` the `approvalVersion` position holds `lifecycleSequence`; `forceSequence` is 0 normally and +1 per forced re-delivery. Sent as `Idempotency-Key` (rest-api), natural-key tiebreaker (sql-database), object key suffix (data-lake, contract SR-11), row key (analytics-platform) |
| Event identity | `eventId` is UUIDv5 over the key, stable across attempts; attempt number in `X-BoldIdp-Attempt`; forced re-delivery gets a new `eventId` (DST-W03) |
| Payload envelope | Contract 7.2 (`eventId`, `eventType`, `schemaVersion`, `occurredAtUtc`, `tenantId`, `correlationId`, `document`, `approval`, `data`); `data` produced only by the mapping; `approvedBy` is a stable user id, never a name or email |
| Redaction | Only mapped fields leave the platform (DST-C09); delivery-log previews mask sensitive mapped values unless `mask: false`; known secret values are scrubbed from previews and logs; bodies truncated to 4 KiB |
| Freezing | The payload is built once at the first attempt and stored encrypted under `payloadReference`; retries send identical bytes |
| Attempt log | Attempt row written `InProgress` before the send; result fields per DST-C05 |
| Retry | Retryable results follow the contract 5.2 schedule; `Retry-After` overrides when larger; permanent results dead-letter at once; budget `maxAttempts` (default 8) (DST-C06) |
| Isolation | Delivery never changes document processing or review state (DST-C10); a disabled destination or the tenant kill-switch leaves deliveries `Queued` |
| Result contract | Connectors return `DeliveryResult` (outcome, transport status, response code, latency, reason code, redacted detail, retry-after) and never throw for expected failures |

## 5. SDK selection criteria and the dependency-vulnerability gate

**Criteria applied to every library choice** (recorded in the task card): maintenance (release within 12 months), licence acceptable to the organisation, no native binaries unless unavoidable (container portability), async streaming API, support for the security options the requirement needs (algorithm allow-listing and host-key callback for SSH, minimum dialect control for SMB, TLS, SSE), ability to connect to a caller-supplied IP literal while keeping the host name for TLS and SNI (GAP-SEC-15), compatibility with `IOutboundHttpClientFactory` or a documented way to apply `IEgressGuard`, trimming and transitive dependency weight, advisory history.

**Gate (GAP-SEC-09, RISK-10), per task.** `dotnet build` with `NuGetAuditMode=all`, `NuGetAuditLevel=high` and NU1903 and NU1904 as errors; `dotnet list package --vulnerable --include-transitive` output attached to Evidence; a High or Critical advisory blocks the merge until the package is upgraded, replaced or the advisory is formally waived by Security with the waiver recorded in the task card. User-channel connectors add no packages and record the gate as `N/A: no package added` (not `PASS`).

**Where options are open, the task does not pretend a single answer.** The options below are the candidates; the DEC items that bound the choice are named.

## 6. Shared acceptance criteria K1 to K10

Apply to every connector task (T-201 to T-305) unless the task marks a criterion `N/A` with a reason (for example K2 for user-channel connectors that add no package, K5 where the connector has no credential role, K10 for user-channel connectors). Each is evidenced in the task's own suite folder `CONN/<Name>/`.

| ID | Requirement | Shared acceptance criterion | Test (suite · type · what it proves) |
|---|---|---|---|
| K1 | SRC-C01, DST-C01, SRC-C09, NFR-11 | The connector passes the contract kit (`SourceConnectorContractTests<T>` or `DestinationConnectorContractTests<T>`), appears in the catalogue, and its pull request touches no file outside the connector folder, its tests, the DI registration list, the package list and the architecture-test ban list (CI path check). | CI path check + `CONN/<Name>/ContractKitTests` · Integration · extension without core change |
| K2 | GAP-SEC-09, RISK-10 | The dependency gate passes: `dotnet build` shows no NU1903 or NU1904, and `dotnet list package --vulnerable --include-transitive` lists no High or Critical advisory for the packages added by the task (output attached to Evidence). | CI step `dependency-gate` · Tool output · no high or critical advisory |
| K3 | GAP-SEC-07, REL-08, NFR-07 | Sentinel test: with the fake provider echoing `LEAK-<guid>` in error bodies, exception messages and stack traces, the test result, delivery result, audit rows, health `lastError` and all captured logs contain no sentinel, no secret, no token, no file name from the external system, and every failure maps to a reason code of contract 10.2 or 10.3 (including `EGRESS_BLOCKED`, `CREDENTIAL_INVALID`, `DEPENDENCY_UNAVAILABLE`, `SCAN_UNAVAILABLE` where applicable). | `CONN/<Name>/RedactionTests` · Integration (log capture) · fixed messages only |
| K4 | REL-07, SRC-C10, DST-C11 | Audit: a test, a sync or delivery, and a failure each produce the contract 9.2 events with correlation id and outcome. | `CONN/<Name>/AuditTests` · Integration · audit coverage |
| K5 | CFG-04, CFG-05, GAP-SEC-06 | Credentials: only the credential roles of the schema document are accepted, resolved at use time from the connection's own tenant, never copied into the job payload, connection record, delivery record or log; rotating the variable takes effect on the next call without re-saving the connection; a variable that was deleted or has the wrong type at use time fails with `CREDENTIAL_INVALID`. | `CONN/<Name>/CredentialTests` · Integration · role contract and rotation |
| K6 | REL-05, SRC-C08, DST-C10 | Health: three consecutive failures move health to `Failed`, the next success to `Healthy`, `state` never changes, and no document status or review status changes because of a connector failure. | `CONN/<Name>/HealthTests` · Integration · transitions and isolation |
| K7 | TEN-02, NFR-08 | Tenancy: with two tenants each holding a connection of this kind and overlapping external ids, items, ledger rows, deliveries and health of one tenant are never visible to or influenced by the other. | `CONN/<Name>/TenantIsolationTests` · Integration · no cross-tenant effect |
| K8 | SRC-C07, NFR-09 | Idempotency: running the sync twice creates no duplicate document (source, change-key and content-hash rules of schema document §5.3), delivering the same event twice or after a simulated crash leaves exactly one record at the target (destination). | `CONN/<Name>/IdempotencyTests` · Integration · at-least-once with dedupe |
| K9 | PIPE-01 | End to end: at least one document is ingested through the normal pipeline (source: `Registered` then `Queued`, visible in `GET /documents` with correct source metadata) or one approved document is delivered through the normal delivery path (destination), using the test double named in the task. | `CONN/<Name>/EndToEndTests` · Integration · acceptance criterion REQ §12.2 / §12.3 |
| K10 | GAP-SEC-15, GAP-SEC-01, GAP-SEC-12 | Validated-address connect: the connector's network layer connects to the IP literal returned by `IEgressGuard` while keeping the original host name for TLS server name and SNI (SQL, SMB, SFTP, Graph, HTTP); a resolver that flips from public to private after validation never causes a connection to the private address; the `IntegrationsPlatformDenyCidrs` list is refused even if allow-listed. `N/A` for user-channel connectors. A provider that cannot connect to a literal is not accepted by the library selection criteria of WP-013 §5; if one is accepted by an explicit Architecture waiver the residual risk is recorded in the task card and in AC-H-02. | `CONN/<Name>/ValidatedAddressTests` · Integration · rebinding cannot redirect the connection |

## 7. Source connectors


Each connector section has the same shape: an information table, then the acceptance table (one criterion per requirement group of REQ §5 or §6, then the shared criteria K1 to K10 apply), then the connector-specific negative tests and out-of-scope list (TF-05). Secret handling is restated in every task that touches credentials (TF-07): secrets are referenced by environment-variable name, resolved at use time, never copied into configuration, job payloads, delivery records, logs, audit or fixtures.

### 7.1 T-201 Web upload (`web-upload`)

| Item | Value |
|---|---|
| Work item type | Feature |
| Requirement | SRC-W01, SRC-W02, SRC-W04, SRC-W06 (SRC-W03 and SRC-W05 are verified in T-202 against a `web-upload` source, because the multi-file route is T-202's) |
| Depends on | WP-012 T-102, T-106, T-110; framework only, no extra connector task |
| SDK or library | None added (ASP.NET Core `IFormFile` is converted to a stream for the shared pipeline) |
| Configuration and credentials | Schema doc §`web-upload`; no credential roles. Limits: `maxFilesPerRequest` default 20, `maxFileSizeMb` default 50 (contract 8.1, 12) |
| Cursor and idempotency | Not applicable (push channel); duplicates by SHA-256 through the shared pipeline |
| Health and error mapping | Test validates the stored limits only; item reasons per contract 10.3 from the shared pipeline |
| Limits | 50 MB per file; count limit enforced by T-202 route |
| Extra dependency | none |

**Acceptance criteria**

| ID | Requirement | Acceptance criterion (observable) | Test (suite · type · what it proves) |
|---|---|---|---|
| AC-201-01 | SRC-W01, PIPE-06, NFR-12 | The existing `POST /api/v1/documents/upload` with field `Document` and no other change returns the bare `UploadDocumentResponse` and the same status codes as before (golden JSON and existing tests unchanged). | `API/WebUpload/LegacyContractTests` · Integration · contract preserved |
| AC-201-02 | SRC-W02 | With form field `sourceConnectorId` of an `Enabled` `web-upload` source of the tenant the document has `SourceKind = WebUpload` and that `SourceConnectorId`; without it the document is attributed to the tenant's built-in `web-upload` source; an id of another tenant, an unknown id or a source of a different kind is refused with the route's **existing 400 body shape**; a `Disabled` source is refused with status `409` and the same existing (non-envelope) body shape (CG-34). The contrasting `POST /batch-uploads` behaviour (404, 400, `409 INT-STATE-INVALID` in the envelope) is tested in T-202. | `API/WebUpload/AttributionTests` · Integration · attribution and refusal cases on the legacy route |
| AC-201-03 | SRC-W04 | The route invokes the shared pipeline of T-102: the reason matrix of AC-102-04 gives the same decision through this route (extension, content sniffing, empty, size, duplicate, scanner). | `API/WebUpload/SharedValidationTests` · Integration · no web-specific validation |
| AC-201-04 | SRC-W06 | Captured metadata: upload date (`receivedAt`), upload source, file name, file size, uploader id and tenant id are stored on the document and the first four plus uploader are returned by `GET /documents/{id}`. | `API/WebUpload/MetadataTests` · Integration · SRC-W06 set |
| AC-201-05 | SRC-C01 | The `web-upload` descriptor is registered, has `capabilities.pull = false`, `defaults.maxFilesPerRequest = 20`, `maxFileSizeMb = 50`, and its schema equals the `web-upload` section of the schema document. | `API/WebUpload/CatalogueTests` · Integration · descriptor equals schema document |

**Negative tests (connector-specific):** `sourceConnectorId` of another tenant, of a `Disabled` source or of a different kind is refused; the legacy request without the new field behaves exactly as before; a `Document` part that is not a file gives the existing validation shape.

**Out of scope (TF-05):** the multi-file route and CSV report (T-202); changes to the `UploadDocumentResponse` record; the UI.

### 7.2 T-202 Batch upload (`batch-upload`)

| Item | Value |
|---|---|
| Work item type | Feature (the one connector task that adds routes, contract 8.1) |
| Requirement | SRC-B01 to SRC-B06, SRC-W03, SRC-W05, GAP-SEC-03, GAP-SEC-04 |
| Depends on | T-201 |
| SDK or library | `System.IO.Compression` (in-box) for ZIP, streaming entry reads; hand-written CSV writer. No package added |
| Configuration and credentials | Schema doc §`batch-upload`; no credential roles. `maxFilesPerRequest` default 100, `maxFileSizeMb` 50 |
| Routes | `POST /integrations/batch-uploads`, `GET /integrations/batch-uploads/{batchId}`, `GET …/report` (WP-012 §7); bodies contract 8.1; permission: the existing upload permission |
| Cursor and idempotency | Duplicate hash per file; archive entries are independent files; batch records retained 30 days |
| Health and error mapping | Per-file reasons `UNSUPPORTED_FILE_TYPE`, `FILE_TOO_LARGE`, `EMPTY_FILE`, `CORRUPT_FILE`, `MALWARE_DETECTED`, `DUPLICATE`, `NESTED_ARCHIVE`, `ARCHIVE_LIMIT_EXCEEDED`, `PATH_TRAVERSAL` |
| Limits | Archives: at most 500 entries, 200 MB expanded and ratio 100:1 measured on actual decompressed bytes with abort, depth 1, `.zip` only, no encrypted, symlink or duplicate-name entries; request streamed and capped by `maxRequestMb` (default 500); per-file limits `maxFileSizeMb` 50 |
| Extra dependency | T-201 |

**Acceptance criteria**

| ID | Requirement | Acceptance criterion (observable) | Test (suite · type · what it proves) |
|---|---|---|---|
| AC-202-01 | SRC-B01, SRC-B05 | A 3-file request (valid, `.exe`, valid) returns `202` with one row per file (`Accepted`, `Rejected` with `UNSUPPORTED_FILE_TYPE`, `Accepted`), two independent documents are registered, and the batch ends `CompletedWithErrors`. | `API/Batch/PartialFailureTests` · Integration · per-file outcome, no batch failure |
| AC-202-02 | SRC-B02, SRC-W03 | Limits: `batch-upload` accepts 100 files and refuses 101 with `400 INT-VALIDATION` (`field = files`); `web-upload` accepts 20 and refuses 21; a file above `maxFileSizeMb` is a per-file `Rejected` `FILE_TOO_LARGE`; a source configured with `maxFilesPerRequest = 5` refuses 6; the request is streamed and refused above `maxRequestMb` (default 500) without buffering the body; `sourceConnectorId` of another tenant or unknown is `404`, of the wrong kind `400`, naming a `Disabled` source `409 INT-STATE-INVALID` (envelope); absent means the built-in `batch-upload` source. | `API/Batch/LimitTests` · Integration · count and size limits |
| AC-202-03 | SRC-W05 | A multi-file submission against a `web-upload` source returns one result row per submitted file with `Accepted` or `Rejected` plus reason. | `API/Batch/WebUploadRowsTests` · Integration · SRC-W05 |
| AC-202-04 | SRC-B03, GAP-SEC-03, GAP-SEC-19 | Archives: 500 entries accepted and 501 refused `ARCHIVE_LIMIT_EXCEEDED`; the 200 MB and 100:1 limits are enforced on **actual decompressed bytes** with abort (an archive declaring 1 KB but expanding past 200 MB is aborted, a zip bomb is refused before extraction completes); nested archive `NESTED_ARCHIVE`; entries named with `..`, an absolute path, a drive letter or NUL `PATH_TRAVERSAL`; encrypted entries, symlink entries and duplicate entry names are rejected; entry rows are named `archive.zip/entry.pdf`; peak memory stays under 64 MiB for a 200 MB expansion; the tenant temp directory is empty after success and after failure. | `API/Batch/ArchiveSafetyTests` · Integration (zip-bomb, zip-slip, encrypted, symlink corpus) · limits on actual bytes, traversal, streaming, cleanup |
| AC-202-05 | SRC-B04, GAP-SEC-04 | `GET /batch-uploads/{id}` returns the response body with paged items; `GET …/report` returns `text/csv; charset=utf-8` named `batch-<id>.csv` with columns `index,fileName,sizeBytes,outcome,reason,documentId`, and cells beginning `=`, `+`, `-`, `@`, tab or CR are prefixed with `'`. | `API/Batch/ReportTests` · Integration · report and injection guard |
| AC-202-06 | SRC-B06 | `dryRun = true` returns `DryRunValid` or `Rejected` per file and creates no document, no stored file and no ledger row, but stores the batch record (outcomes only) so `GET /batch-uploads/{id}` and `…/report` work; `total` counts submitted files or, with `expandArchives`, archive entries. | `API/Batch/DryRunTests` · Integration · validation only |
| AC-202-07 | SRC-B01, PIPE-01 | End to end: a batch of 3 valid files yields 3 documents visible in `GET /documents` with `sourceKind = BatchUpload`, status `Registered` then `Queued`, and the batch ends `Completed`. | `API/Batch/EndToEndTests` · Integration · normal pipeline |
| AC-202-08 | SRC-C01 | The `batch-upload` descriptor is registered with `defaults.maxFilesPerRequest = 100` and `maxFileSizeMb = 50`; the three new routes require the existing upload permission (403 with only `Integration.Manage`). | `API/Batch/AuthorizationTests` · Integration · permission and descriptor |
| AC-202-09 | TEN-02 | A batch id of another tenant gives `404`; batch records are purged at 30 days (see AC-103-15). | `API/Batch/TenantTests` · Integration · isolation |

**Negative tests:** zero files; non-multipart body; a batch id of another tenant; the same file twice in one batch (second is `Duplicate`); an archive whose entry exceeds the per-file limit; a `.rar` or `.7z` with `expandArchives` (treated as a plain unsupported file, not expanded); a file name beginning `=cmd` in the CSV report.

**Out of scope (TF-05):** non-ZIP archive formats; folder upload from the browser (the client sends files); changes to the single-file upload route; UI.

### 7.3 T-203 Mobile upload (`mobile-upload`)

| Item | Value |
|---|---|
| Work item type | Feature |
| Requirement | SRC-M01 to SRC-M06 (link mechanics are tested in T-109; this task wires the connector, the built-in source and the ingestor) |
| Depends on | T-109 |
| SDK or library | None added |
| Configuration and credentials | Schema doc §`mobile-upload`; no environment-variable roles; the credential is the upload token of WP-012 §6.9 |
| Cursor and idempotency | Duplicate hash through the shared pipeline; `sourceExternalId` = link id |
| Health and error mapping | Public route bodies `{ "error": "<code>" }` (contract 8.7); item reasons from contract 10.3 |
| Limits | Link defaults 60 min, 1 use, 25 MB; `maxFileSizeMb` 1 to 100 |
| Extra dependency | T-109 |

**Acceptance criteria**

| ID | Requirement | Acceptance criterion (observable) | Test (suite · type · what it proves) |
|---|---|---|---|
| AC-203-01 | SRC-M01, SRC-M05 | End to end: a link issued with a `supplierReference` accepts one upload through the public route; the document has `SourceKind = MobileUpload`, `SourceConnectorId` = the built-in `mobile-upload` source, `SourceExternalId` = link id, `SourceLocation` = the supplier reference (CG-28); `uploadlink.used` is audited with the issuing user. | `CONN/MobileUpload/EndToEndTests` · Integration · attribution and audit |
| AC-203-02 | SRC-M02 | Upload only: the token is accepted by no route other than the two public ones and the response of the public `GET` contains no tenant, supplier or document data. | `CONN/MobileUpload/ScopeTests` · Integration · no read or admin capability |
| AC-203-03 | SRC-M03 | Expired, exhausted and over-size cases through the real ingestion path return 410, 409 and 413 respectively and create no document. | `CONN/MobileUpload/LimitTests` · Integration · enforcement |
| AC-203-04 | SRC-M04 | A revocation issued while an upload body is in flight causes the upload to be rejected and no document to exist afterwards. | `CONN/MobileUpload/RevocationTests` · Integration (gated stream) · in-flight rejection |
| AC-203-05 | SRC-M06 | Every image content type accepted by the shared validator (including a camera-style JPEG with EXIF) is accepted through a link; an image type not on the whitelist gets 415. | `CONN/MobileUpload/CameraTypesTests` · Integration · image capture types |
| AC-203-06 | SRC-C01 | The `mobile-upload` descriptor is registered with `capabilities.pull = false`; the built-in source is provisioned by WP-012 SR-06; a second `mobile-upload` source is `409 INT-STATE-INVALID` (§8.10). | `CONN/MobileUpload/CatalogueTests` · Integration · descriptor and built-in source |
| AC-203-07 | SRC-M01, SRC-M04 | Disabled source: issuing a link while the `mobile-upload` source is `Disabled` is `409 INT-STATE-INVALID`; while it is `Disabled` both public routes answer `410` with `{ "error": "LINK_REVOKED" }` and no document is created. | `CONN/MobileUpload/DisabledSourceTests` · Integration · §8.10 |

**Negative tests:** token in the query string or path is refused; a token of link A on link B; a second use after exhaustion under concurrency; an upload after expiry by one second; a link of tenant A producing a document in tenant B (never).

**Out of scope (TF-05):** the mobile page and camera capture UI (CLIENTPKG-016); link issuance rules (T-109).

### 7.4 T-204 Shared folder (`shared-folder`)

| Item | Value |
|---|---|
| Work item type | Feature |
| Requirement | SRC-SF01 to SRC-SF05 |
| Depends on | T-106 |
| SDK or library | **Options (DEC-06: two connector ids over one SMB implementation).** (a) OS-mounted share read with `System.IO` (works on Windows UNC and on Linux with a CIFS mount); (b) a managed SMB2/3 client library, for example SMBLibrary (LGPL-3.0, licence review required), or a maintained alternative found by the criteria of section 5. Shared folder uses (a) as the requirement says the path is mounted into the service host; the `ISmbFileSystem` port lets T-205 add (b) without rework |
| Configuration and credentials | Schema doc §`shared-folder`; no environment-variable credential unless the schema doc lists one; identity is the service identity of the host (SRC-SF05) |
| Cursor and idempotency | Change key per the schema document (relative path, size and modified time in whole seconds); additionally the shared pipeline hash check, so a touched but identical file is `SkippedDuplicate` (SRC-SF04) |
| Health and error mapping | `HOST_UNREACHABLE`, `PERMISSION_DENIED`, `NOT_FOUND`, `TIMEOUT`, `EMPTY_FOLDER` (informational) |
| Limits | 50 MB per file; recursion per schema doc; files younger than `minFileAgeSeconds` (default 30) skipped; the configured root must resolve under the operator setting `IntegrationsMountRoots[tenant]` (GAP-SEC-13) |
| Extra dependency | none (T-205 depends on this task) |

**Acceptance criteria**

| ID | Requirement | Acceptance criterion (observable) | Test (suite · type · what it proves) |
|---|---|---|---|
| AC-204-01 | SRC-SF01 | Reads a UNC (`\\server\share\folder`) or mounted path: a tree with 5 supported and 2 unsupported files ingests 5 and reports 2 `SkippedUnsupported`; UNC strings parse to share and path; on Linux a configured mount mapping resolves the same path. | `CONN/SharedFolder/EnumerationTests` · Integration (temp directory, fake SMB port) · path forms and enumeration |
| AC-204-02 | SRC-SF02 | Path guard: 12 escape cases (`..` segments, encoded `%2e%2e`, absolute path, other share, symlink or junction pointing outside the root, 8.3 short names, trailing dots and spaces, NUL, alternate data stream syntax, UNC to a different host, drive-relative path, mixed separators) are all refused (`400 INT-VALIDATION` at save when literal, `PATH_TRAVERSAL` at run time). | `CONN/SharedFolder/PathGuardTests` · Unit/Integration · corpus of 12 |
| AC-204-03 | SRC-SF03 | Move policy: a successfully ingested file is moved to the configured processed sub-folder (created if missing), a failed file to the error sub-folder when configured; name collisions get a numeric suffix; a failed move does not cause re-ingestion (ledger). | `CONN/SharedFolder/MovePolicyTests` · Integration · move, collision, failure |
| AC-204-04 | SRC-SF04 | Detection: a second run ingests nothing; touching a file (new mtime, same content) is `SkippedDuplicate` by hash; changing content creates a new document; a file whose mtime is younger than `minFileAgeSeconds` (configuration field, default 30, fake clock) is left for a later run and not recorded. | `CONN/SharedFolder/ChangeDetectionTests` · Integration · hash plus path+mtime cursor |
| AC-204-05 | SRC-SF05 | Least privilege: with a read-only fake file system the test passes when the move policy is off and fails `PERMISSION_DENIED` on the write check when it is on; the connector never requests rights beyond the configured path. | `CONN/SharedFolder/PermissionTests` · Integration · read and optional write |
| AC-204-06 | SRC-C01 | The `shared-folder` descriptor equals the schema document section; an empty reachable folder reports `EMPTY_FOLDER` informationally and the test passes (CG-26). | `CONN/SharedFolder/CatalogueTests` · Integration · descriptor and empty folder |
| AC-204-07 | SRC-SF01, SRC-SF02, GAP-SEC-13 | Mount roots: the configured root resolves only under `IntegrationsMountRoots[tenant]` (operator setting); a root outside it, another tenant's root or a platform share is refused at save (`400`) and at run time; the check is applied after canonicalisation (symlink and `..` resolved). | `CONN/SharedFolder/MountRootTests` · Integration · tenant cannot read other storage |

**Negative tests:** file locked or still being written; a file whose name contains characters illegal on the host; a share that disappears mid-run (run `Failed`, health `Degraded`, already ingested documents kept); a 100,000-file folder lists with bounded memory.

**Out of scope (TF-05):** a managed SMB client (T-205); writing anywhere except the configured processed and error sub-folders; recursive traversal beyond the schema doc rule.

### 7.5 T-205 Network drive (`network-drive`)

| Item | Value |
|---|---|
| Work item type | Feature |
| Requirement | SRC-ND01 to SRC-ND05 |
| Depends on | T-204 |
| SDK or library | Options as T-204: a managed SMB2/3 client (needed for explicit domain credentials without a per-tenant OS mount) behind `ISmbFileSystem`, or mounted paths for integrated mode. Selection criteria: SMB2/3 with signing, NTLMv2 or Kerberos, **mandatory dialect control (minimum SMB 2.1)**, ability to connect to a supplied IP literal on port 445, maintenance, licence. Open until the Context Gate (RISK-07, DEC-06) |
| Configuration and credentials | Schema doc §`network-drive`; credential role for the password per the schema doc (variable types `password` or `secret`); modes integrated (only for operator allow-listed hosts, GAP-SEC-13) or explicit domain user |
| Cursor and idempotency | As T-204 |
| Health and error mapping | `HOST_UNREACHABLE`, `DNS_FAILED`, `TIMEOUT`, `AUTH_FAILED`, `PERMISSION_DENIED`, `EMPTY_FOLDER` (SRC-ND05 distinction) |
| Limits | Recursion depth per schema doc (default and maximum there) |
| Extra dependency | T-204 |

**Acceptance criteria**

| ID | Requirement | Acceptance criterion (observable) | Test (suite · type · what it proves) |
|---|---|---|---|
| AC-205-01 | SRC-ND01 | Configured host, share and path ingest through the SMB client adapter against the Samba container and the in-process fake; the adapter sets a minimum dialect of SMB 2.1 and a fake server offering only SMB1 fails `TARGET_REJECTED`. Dialect control is a mandatory library selection criterion (WP-013 §5), so this criterion is unconditional. | `CONN/NetworkDrive/SmbSessionTests` (Samba) · Integration · SMB2/3 only |
| AC-205-02 | SRC-ND02 | Credential modes: integrated (service identity, no password variable) and explicit domain user + password variable both work; a wrong password gives `AUTH_FAILED`; the password variable accepts only type `password` or `secret`. | `CONN/NetworkDrive/CredentialModeTests` · Integration · mode matrix |
| AC-205-03 | SRC-ND03 | Recursion: a tree 6 levels deep with depth limit 3 ingests only files at depth 0..3; a symlink loop terminates; the configured limit is capped at the schema maximum. | `CONN/NetworkDrive/DepthTests` · Integration · depth limit and loop safety |
| AC-205-04 | SRC-ND04 | The shared SMB conformance suite (path guard, type whitelist, size limit, move policy) passes for both `shared-folder` and `network-drive` (one suite, two connectors). | `CONN/Smb/SmbConformanceTests` · Integration · one implementation, two ids (DEC-06) |
| AC-205-05 | SRC-ND05 | Distinct failures: an unreachable host gives `HOST_UNREACHABLE` (and health `Failed` after three runs), an unresolvable name `DNS_FAILED`, a hang `TIMEOUT`, an empty reachable folder `EMPTY_FOLDER` with a passing test and health `Healthy`. | `CONN/NetworkDrive/FailureModeTests` · Integration · network failure versus empty folder |
| AC-205-06 | SRC-C01, GAP-SEC-01 | The `network-drive` descriptor equals the schema document; hosts resolving to loopback or the metadata range are refused unless on the egress allow-list, private ranges are permitted (internal source purpose). | `CONN/NetworkDrive/EgressTests` · Integration · source host policy |
| AC-205-07 | SRC-ND02, GAP-SEC-13 | Integrated identity: `Integrated` credential mode is accepted only for hosts on the operator allow-list and refused (`400`, `field = configuration.credentialMode`) for any other host; explicit credentials work for any permitted host. | `CONN/NetworkDrive/IntegratedIdentityTests` · Integration · service identity confined |
| AC-205-08 | SRC-ND01, GAP-SEC-15 | The SMB session connects to the validated IP literal on port 445 only; a host resolving to loopback, link-local or multicast is refused unless allow-listed, and a private address needs `IntegrationsAllowPrivateSources`. | `CONN/NetworkDrive/ValidatedAddressTests` · Integration · SMB guard (K10 instance) |

**Negative tests:** wrong domain; expired password; share exists but folder missing (`NOT_FOUND`); credential variable of the wrong type refused at save; path traversal corpus of T-204 through the SMB adapter.

**Out of scope (TF-05):** DFS namespaces and Kerberos delegation unless the schema doc includes them; mapping drives by drive letter.

### 7.6 T-206 SFTP (`sftp`)

| Item | Value |
|---|---|
| Work item type | Feature |
| Requirement | SRC-FT01 to SRC-FT05 |
| Depends on | T-106 |
| SDK or library | **Options:** SSH.NET (`Renci.SshNet`, MIT, widely used; require a version with the Terrapin mitigation) or `Tmds.Ssh` (newer, async-first, check feature coverage). Criteria: OpenSSH and PEM key formats with passphrase, host-key fingerprint callback, **mandatory** algorithm allow-listing (no SHA-1 host keys, no group1 key exchange) and host-key callback, ability to connect to a supplied IP literal, async streaming reads, advisory history. Add `Renci` or `Tmds` to the architecture ban list |
| Configuration and credentials | Schema doc §`sftp`; roles for the private key (`privateKey`), its passphrase (`secret` or `password`) and the password (`password`) per the schema doc; known-hosts fingerprint is configuration, not a secret |
| Cursor and idempotency | Change key per the schema document (name, size and modified time in whole seconds) (SRC-FT05) |
| Health and error mapping | `AUTH_FAILED`, `HOST_KEY_MISMATCH`, `HOST_UNREACHABLE`, `DNS_FAILED`, `TIMEOUT`, `PERMISSION_DENIED`, `NOT_FOUND` |
| Limits | Streamed directory listing; 50 MB per file |
| Extra dependency | none |

**Acceptance criteria**

| ID | Requirement | Acceptance criterion (observable) | Test (suite · type · what it proves) |
|---|---|---|---|
| AC-206-01 | SRC-FT01 | Connects with host, port, username and either a private key or a password (variable) and ingests the supported files of the configured directory from an SFTP container; wrong credentials give `AUTH_FAILED`. | `CONN/Sftp/AuthTests` (atmoz/sftp) · Integration · key and password |
| AC-206-02 | SRC-FT02 | Key passphrase comes from a variable; a configured fingerprint (`SHA256:` form) that matches connects; a mismatch gives `HOST_KEY_MISMATCH` and downloads nothing; unsupported key formats are rejected at save with the field name. | `CONN/Sftp/HostKeyTests` · Integration · fingerprint verification |
| AC-206-03 | SRC-FT04, GAP-SEC-01 | Host-key verification is on by default (`verifyHostKey = true`); setting `verifyHostKey = false` needs a tenant administrator plus `hostKeyOverrideReason` of 10..500 characters (contract SR-01), writes `integration.override.host-key-check-disabled`, and the test message states that verification is off; a caller without the role gets 403; a missing reason is `400 field = configuration.hostKeyOverrideReason`. | `API/Sftp/HostKeyOverrideTests` · Integration · audited override |
| AC-206-04 | SRC-FT03 | Post-ingestion `move` and `delete` modes act only after the document is registered; a failed delete leaves the ledger so the file is not ingested again. | `CONN/Sftp/PostIngestTests` · Integration · optional move or delete |
| AC-206-05 | SRC-FT05 | Cursor of name + size + mtime: unchanged files are skipped, a change of any of the three makes the item a new version; a directory of 100,000 entries lists with bounded memory (streamed listing). | `CONN/Sftp/CursorTests` · Integration · incremental polling |
| AC-206-06 | SRC-C01, GAP-SEC-01 | The `sftp` descriptor equals the schema document; any port is accepted for SFTP; a host that is or resolves to 127.0.0.1 or 169.254.169.254 is refused unless allow-listed (never inside the platform deny list); weak algorithms (SHA-1 host keys, group1 key exchange) are not negotiated. Algorithm allow-listing and host-key callback support are mandatory library selection criteria (WP-013 §5), so this criterion is unconditional. | `CONN/Sftp/EgressAndAlgorithmTests` · Integration · deny-by-default and algorithms |

**Negative tests:** key with the wrong passphrase gives `AUTH_FAILED` and the passphrase appears in no log; server presenting a different key type than pinned; a symlink on the server pointing outside the configured directory; an interrupted download (no document registered, item `Failed`); a hostile server returning an oversize listing entry.

**Out of scope (TF-05):** FTP and FTPS; certificate-based SSH authentication; upload to the server except the optional move.

### 7.7 T-207 Azure Blob Storage (`azure-blob`)

| Item | Value |
|---|---|
| Work item type | Feature |
| Requirement | SRC-AB01 to SRC-AB05 |
| Depends on | T-106 |
| SDK or library | `Azure.Storage.Blobs` and `Azure.Identity` (official). No Key Vault package (INT-D19) and no Event Grid or Event Hubs package (INT-D18) in Phase 1. `Azure` is already on the Domain ban list. Options: raw REST through the outbound factory (rejected unless the SDK fails the gate) |
| Configuration and credentials | Schema doc §`azure-blob`; auth modes managed identity (no credential role; allowed only for storage accounts on the operator list `IntegrationsManagedIdentityAccounts`, GAP-SEC-17) or service principal (secret role per the schema doc); no custom endpoint member |
| Cursor and idempotency | Change key `<blobName>\|<ETag>`; list by prefix with a last-modified watermark as optimisation (SRC-AB04) |
| Health and error mapping | `AUTH_FAILED`, `PERMISSION_DENIED`, `NOT_FOUND`, `HOST_UNREACHABLE`, `TIMEOUT`, `RATE_LIMITED_BY_TARGET` (HTTP 503 server busy) |
| Limits | Streamed download; Archive-tier blobs not downloaded; 50 MB per file |
| Extra dependency | none |

**Acceptance criteria**

| ID | Requirement | Acceptance criterion (observable) | Test (suite · type · what it proves) |
|---|---|---|---|
| AC-207-01 | SRC-AB01 | Managed identity and service-principal (tenant id, client id, secret variable) both authenticate through an injected token credential (fake); `ManagedIdentity` is refused at save (`400 INT-VALIDATION`, `field = configuration.accountName`) for a storage account that is not on the operator allow-list `IntegrationsManagedIdentityAccounts` and accepted for one that is (GAP-SEC-17); no credential is built from configuration text. | `CONN/AzureBlob/AuthTests` · Integration · two auth modes |
| AC-207-02 | SRC-AB02 | Account, container and prefix: only blobs under the prefix are listed; `scheduleMinutes` outside 5..1440 is rejected at save; the polling interval of the schedule is honoured. | `CONN/AzureBlob/ListingTests` (Azurite) · Integration · prefix and interval |
| AC-207-03 | SRC-AB03 | Polling discovers new blobs created between runs. Event Grid and Event Hubs triggers are **deferred** (contract 8.9, INT-D18): the descriptor has `eventTrigger = false` and no notification route exists. | `CONN/AzureBlob/PollingTests` (Azurite) · Integration · polling only in Phase 1 |
| AC-207-04 | SRC-AB04 | The change key contains the ETag (`<blobName>\|<ETag>`): an overwritten blob (new ETag) is re-evaluated, new content creates a new document with a new `sourceExternalVersion`, identical content is `SkippedDuplicate`; an unchanged ETag is `SkippedUnchanged`. | `CONN/AzureBlob/EtagTests` (Azurite) · Integration · ETag in idempotency key |
| AC-207-05 | SRC-AB05 | **Deferred** (INT-D19, contract 2.4): Key Vault references are not used by any Phase 1 schema; a `keyVaultReference` variable is not accepted by the credential role of this connector (`400 field = credentials.<role>`). No Key Vault resolver is built in this task. | `CONN/AzureBlob/KeyVaultDeferredTests` · Integration · deferral enforced |
| AC-207-06 | SRC-C01, GAP-SEC-01 | The `azure-blob` descriptor equals the schema document; Archive-tier blobs are not downloaded and are reported `DOWNLOAD_FAILED` with the run `PartiallySucceeded`; the connector offers no custom endpoint member and the test double is injected through the blob port, not through configuration. | `CONN/AzureBlob/TierAndDescriptorTests` · Integration · archive tier and descriptor |

**Negative tests:** container missing; SAS or key credentials accepted by no mode; blob deleted between list and read (item `Failed`, run continues); soft-deleted blob ignored; `ManagedIdentity` for an account not on the operator list refused.

**Out of scope (TF-05):** Event Grid and Event Hubs triggers (deferred, INT-D18); Key Vault references (deferred, INT-D19); page and append blobs; writing back to the account.

### 7.8 T-208 Amazon S3 (`amazon-s3`)

| Item | Value |
|---|---|
| Work item type | Feature |
| Requirement | SRC-S301 to SRC-S305 |
| Depends on | T-106; **T-103 architecture rule with `AWSSDK` must be merged first** |
| SDK or library | `AWSSDK.S3` and, for assume-role, `AWSSDK.SecurityToken` (official, modular). Alternatives considered: the MinIO .NET client (not suitable for AWS IAM roles). Add `AWSSDK` to the ban list (done in T-103) |
| Configuration and credentials | Schema doc §`amazon-s3`; auth modes IAM role (assume-role with an external id held in its own secret variable, at least 32 characters, platform-generated preferred; `roleArn` must not belong to `IntegrationsForbiddenAwsAccounts`, GAP-SEC-17) or access key and secret key (two roles per the schema doc, types `secret` or `password`); no service-URL or path-style member |
| Cursor and idempotency | Change key `<key>\|<ETag>` before download and `<key>\|<ETag>\|<versionId or ->` after (SRC-S304, schema document §7.11) |
| Health and error mapping | `AUTH_FAILED`, `PERMISSION_DENIED` (including KMS denied), `NOT_FOUND`, `HOST_UNREACHABLE`, `TIMEOUT`, `RATE_LIMITED_BY_TARGET` (SlowDown) |
| Limits | Streamed `GetObject`; 50 MB per file |
| Extra dependency | none |

**Acceptance criteria**

| ID | Requirement | Acceptance criterion (observable) | Test (suite · type · what it proves) |
|---|---|---|---|
| AC-208-01 | SRC-S301 | IAM role (assume-role through a fake STS) and access key + secret key (two variables) both authenticate; in role mode the external id comes from its secret variable and must be at least 32 characters (shorter is `400 field = credentials.externalIdVariableName` at save or `CREDENTIAL_INVALID` at use); a `roleArn` whose account is in `IntegrationsForbiddenAwsAccounts` is refused at save (GAP-SEC-17); no access key is read from configuration text. | `CONN/AmazonS3/AuthTests` (MinIO, fake STS) · Integration · two auth modes |
| AC-208-02 | SRC-S302 | Bucket, prefix, region and object filters: only matching keys are listed; keys with Unicode, spaces and `+` are handled; `..` in the prefix is refused at save. | `CONN/AmazonS3/ListingTests` (MinIO) · Integration · filters and key handling |
| AC-208-03 | SRC-S303 | Polling discovers new objects between runs. EventBridge triggers are **deferred** (contract 8.9, INT-D18): the descriptor has `eventTrigger = false` and no notification route exists. | `CONN/AmazonS3/PollingTests` (MinIO) · Integration · polling only in Phase 1 |
| AC-208-04 | SRC-S304 | The change key holds ETag and version id: in a versioned bucket a new version of the same key is a new version; multipart ETags (`-N` suffix) are accepted; an unchanged ETag and version id is `SkippedUnchanged`. | `CONN/AmazonS3/VersionTests` (MinIO versioned bucket) · Integration · ETag + version id |
| AC-208-05 | SRC-S305 | Server-side encrypted objects (SSE-S3 on MinIO, SSE-KMS on LocalStack) download as the original plaintext; a KMS access-denied maps to `PERMISSION_DENIED`. | `CONN/AmazonS3/SseTests` (MinIO, LocalStack) · Integration · transparent decryption |
| AC-208-06 | SRC-C01, GAP-SEC-01 | The `amazon-s3` descriptor equals the schema document; the `AWSSDK` architecture rule of AC-103-16 is green before this task merges; the connector exposes no service-URL or path-style member (test doubles are injected through the object-store port, not configuration). | `ARCH/ArchitectureRulesTests` + `CONN/AmazonS3/DescriptorTests` · Architecture/Integration · ban and descriptor |

**Negative tests:** bucket in another region (redirect handled or `NOT_FOUND`, never a crash); keys ending in `/` (folder markers) ignored; delete markers in a versioned bucket ignored; access key present in configuration text refused; an external id shorter than 32 characters refused.

**Out of scope (TF-05):** S3 event notifications (deferred, INT-D18); S3 Glacier retrieval; bucket creation or modification.


### 7.9 T-209 SharePoint (`sharepoint`)

| Item | Value |
|---|---|
| Work item type | Feature |
| Requirement | SRC-SP01 to SRC-SP07 |
| Depends on | T-106 |
| SDK or library | **Options:** (a) `Microsoft.Graph` v5 SDK with `Azure.Identity` credentials; (b) raw Graph REST over `IOutboundHttpClientFactory` with `Microsoft.Identity.Client` (MSAL) for tokens. Criteria: delta and paging support, large-file streaming, 429 `Retry-After` handling, ability to inject the factory handler, package weight and advisory history. The decision record states the choice; `Microsoft.Graph` and `Microsoft.Identity` go on the Domain ban list. The identity foundation (token provider and Graph client factory) is built here as shared types for T-210 |
| Configuration and credentials | Schema doc §`sharepoint`; application-only client credentials (secret role per the schema doc). Delegated and authorization-code modes are disabled in the schema (`x-ui.disabledValues`) and rejected `400` (contract 8.11, INT-D16), which satisfies "or" in SRC-SP01 and makes SRC-SP07 hold by construction |
| Cursor and idempotency | Item id is `SourceExternalId`; per-item change key `<itemId>\|<lastModifiedDateTime>` (schema document); cursor is the maximum `lastModifiedDateTime` with a 1 s overlap (SRC-SP04); ledger prevents duplicates |
| Health and error mapping | 401 `AUTH_FAILED`, 403 `PERMISSION_DENIED`, 404 `NOT_FOUND`, 429 and 503 `RATE_LIMITED_BY_TARGET` with `Retry-After`, network `HOST_UNREACHABLE` |
| Limits | Streamed content; 5 throttle retries per run; 50 MB per file shared limit |
| Extra dependency | none |

Download rule: Graph `/content` answers with a redirect to a pre-authenticated URL. The connector follows **exactly one** hop manually, validates the target host through `IEgressGuard`, and does not forward the `Authorization` header. This is permitted because the no-redirect rule of GAP-SEC-01 governs rest-api, webhook, analytics-platform and token URLs, not Graph content downloads.

**Acceptance criteria**

| ID | Requirement | Acceptance criterion (observable) | Test (suite · type · what it proves) |
|---|---|---|---|
| AC-209-01 | SRC-SP01, SRC-SP07 | Application-only client credentials against the Graph fake obtain a token with `.default` scope and no delegated scope; delegated and authorization-code `authMode` values are listed in `x-ui.disabledValues` and rejected `400 INT-VALIDATION` with `field = configuration.authMode` (contract 8.11); the token is cached until 60 s before expiry and keyed by connection and secret fingerprint. | `CONN/SharePoint/AuthTests` (fake Graph, fake token endpoint) · Integration · app-only default |
| AC-209-02 | SRC-SP02, SRC-SP03 | Site/drive and folder path: children of the folder are enumerated over 3 pages (`@odata.nextLink`), supported types ingested, other types `SkippedUnsupported`, subfolders only when `includeSubfolders` is true; a missing folder gives `NOT_FOUND`. | `CONN/SharePoint/EnumerationTests` · Integration · paging and recursion |
| AC-209-03 | SRC-SP04, SRC-SP05 | Incremental sync: the per-item change key is `<itemId>\|<lastModifiedDateTime>`; an item whose key equals the stored one is `SkippedUnchanged` without download; the item id is stored as `SourceExternalId` and the key as `sourceExternalVersion`; a modified item (new `lastModifiedDateTime`) with new content becomes a new document. | `CONN/SharePoint/IncrementalTests` · Integration · cursor and external id |
| AC-209-04 | SRC-SP06 | **Deferred** (INT-D18, contract 8.9): change notifications are not built in Phase 1; the descriptor has `eventTrigger = false`; `SRC-SP06` stays open until the notification route is accepted. | `CONN/SharePoint/EventTriggerDeferredTests` · Integration · deferral enforced |
| AC-209-05 | SRC-SP01 | Throttling: a 429 with `Retry-After` is honoured (delay at least the header) up to 5 times within a run; persistent throttling ends the run `Failed` with `RATE_LIMITED_BY_TARGET`; a 403 maps to `PERMISSION_DENIED`, a 401 to `AUTH_FAILED`. | `CONN/SharePoint/ThrottlingTests` · Integration · target throttling |
| AC-209-06 | SRC-SP03, GAP-SEC-01, GAP-SEC-15 | Download: at the connector-port level (no shared-pipeline file-size limit in the path) a 250 MB content stream is read to a discarding sink with peak heap growth under 32 MiB; the pre-authenticated download redirect is followed manually for one hop only, the target host is validated by the egress guard and the `Authorization` header is not forwarded; a redirect to a private address is refused. | `CONN/SharePoint/DownloadTests` · Integration · streaming and one-hop redirect rule |
| AC-209-07 | SRC-C01 | The `sharepoint` descriptor equals the schema document section; an invalid `siteId` format is rejected at save with the field name. | `CONN/SharePoint/CatalogueTests` · Integration · descriptor and validation |

**Negative tests:** token request with a wrong secret; site id of another tenant's site (`PERMISSION_DENIED`); a folder path with `..`; a deleted item between list and download; a download URL on a private address refused; the client secret and access token absent from logs.

**Out of scope (TF-05):** delegated authorisation (contract 8.11, INT-D16); change-notification subscriptions (contract 8.9, INT-D18); permissions administration in Microsoft Entra; page and list items that are not files.

### 7.10 T-210 OneDrive (`onedrive`)

| Item | Value |
|---|---|
| Work item type | Feature |
| Requirement | SRC-OD01 to SRC-OD05 |
| Depends on | T-209 |
| SDK or library | As T-209, reusing its identity foundation; no new package expected |
| Configuration and credentials | Schema doc §`onedrive`; application-only business drives in this release; personal drives need delegated tokens and are refused at save (contract 8.11) |
| Cursor and idempotency | Item id is `SourceExternalId`; change key per the schema document (`<itemId>\|<lastModifiedDateTime>`); cursor is the Graph delta token; `410 resyncRequired` triggers full enumeration (SRC-OD03) |
| Health and error mapping | As T-209; delta expiry is not an error |
| Limits | As T-209 |
| Extra dependency | T-209 |

**Acceptance criteria**

| ID | Requirement | Acceptance criterion (observable) | Test (suite · type · what it proves) |
|---|---|---|---|
| AC-210-01 | SRC-OD01 | One identity foundation: `onedrive` and `sharepoint` resolve the same `IMicrosoftGraphTokenProvider` and `IGraphClientFactory` types (reflection over registrations) and share the token cache. | `CONN/OneDrive/SharedFoundationTests` · Unit · no duplicate identity code |
| AC-210-02 | SRC-OD02 | A business `driveId` and folder path ingest; a personal-account drive is refused at save with an explicit field message (contract 8.11). | `CONN/OneDrive/DriveConfigTests` · Integration · drive and folder |
| AC-210-03 | SRC-OD03 | Delta: the first run enumerates all and stores the delta token; the second run reads only changes (1 changed, 1 deleted: the changed item is ingested, the deleted one is ignored); an expired token (410 `resyncRequired`) triggers a full re-enumeration with the ledger preventing duplicates. | `CONN/OneDrive/DeltaTests` · Integration · delta cursor |
| AC-210-04 | SRC-OD04 | The Graph item id is stored as `SourceExternalId`. | `CONN/OneDrive/ExternalIdTests` · Integration · lineage |
| AC-210-05 | SRC-OD05 | B2B supplier folder (Should): a drive owned by another tenant addressed by `driveId` ingests when the fake grants access and fails `PERMISSION_DENIED` when it does not. | `CONN/OneDrive/B2BTests` · Integration · external drive |
| AC-210-06 | SRC-C01 | The `onedrive` descriptor equals the schema document section. | `CONN/OneDrive/CatalogueTests` · Integration · descriptor |

**Negative tests:** delta response containing a folder and a deleted facet; the same file appearing in two delta pages; a drive id that does not exist (`NOT_FOUND`); a personal-account drive id refused at save.

**Out of scope (TF-05):** personal Microsoft accounts (contract 8.11); shared-with-me discovery; webhooks (contract 8.9, INT-D18).

### 7.11 T-211 Google Drive (`google-drive`)

| Item | Value |
|---|---|
| Work item type | Feature |
| Requirement | SRC-GD01 to SRC-GD06 |
| Depends on | T-106 |
| SDK or library | **Options:** `Google.Apis.Drive.v3` with `Google.Apis.Auth` (official); or REST over the outbound factory with a hand-built JWT bearer grant. `Google` is already on the Domain ban list. Criteria as section 5; note that the official client manages its own HTTP stack, so the endpoint hosts are fixed and the egress guard is applied at construction |
| Configuration and credentials | Schema doc §`google-drive`; service account with a `jsonKey` variable and optional domain-wide delegation subject. Authorization-code mode is disabled and rejected `400` (contract 8.11); the key must have `type = service_account` and `token_uri = https://oauth2.googleapis.com/token` |
| Cursor and idempotency | File id is `SourceExternalId`; change key per the schema document (`<fileId>\|<md5Checksum or version>`); cursor is the `startPageToken` of the change list, filtered to the target folder (SRC-GD04) |
| Health and error mapping | 401 `AUTH_FAILED`, 403 `PERMISSION_DENIED` (and `RATE_LIMITED_BY_TARGET` for `rateLimitExceeded`), 404 `NOT_FOUND`, 429 `RATE_LIMITED_BY_TARGET` |
| Limits | Streamed `alt=media`; Google-native files, shortcuts and trashed files skipped (contract SR-16); 50 MB per file |
| Extra dependency | none |

**Acceptance criteria**

| ID | Requirement | Acceptance criterion (observable) | Test (suite · type · what it proves) |
|---|---|---|---|
| AC-211-01 | SRC-GD01, SRC-GD06 | Service account: a `jsonKey` variable authenticates against the fake token endpoint (JWT bearer grant); the key is refused unless `type = service_account` and `token_uri = https://oauth2.googleapis.com/token` (`AUTH_FAILED` at test, `CREDENTIAL_INVALID` at use); domain-wide delegation impersonates the configured user; an invalid key JSON is rejected at save; the key and the signed assertion appear in no log; authorization-code `authMode` is rejected `400 field = configuration.authMode` (contract 8.11). | `CONN/GoogleDrive/AuthTests` (fake Google) · Integration · service-account flow |
| AC-211-02 | SRC-GD02, SRC-GD03 | Shared drive id and folder id: children enumerated over 3 `nextPageToken` pages with `supportsAllDrives`; supported types ingested; Google-native files (`application/vnd.google-apps.*`), shortcuts and trashed files are skipped (CG-33). | `CONN/GoogleDrive/EnumerationTests` · Integration · paging and filters |
| AC-211-03 | SRC-GD04 | Changes: the first run stores `startPageToken`; later runs read `changes.list`, ingest only files under the target folder (ancestor check), and an invalid token triggers a full re-enumeration with the ledger preventing duplicates. | `CONN/GoogleDrive/ChangesTests` · Integration · change-list cursor |
| AC-211-04 | SRC-GD05 | The Drive file id is stored as `SourceExternalId`; the change key is the `md5Checksum` or `version` and is stored as `sourceExternalVersion`. | `CONN/GoogleDrive/ExternalIdTests` · Integration · lineage |
| AC-211-05 | SRC-GD01 | Quota and rate errors (`403 rateLimitExceeded`, `429`) back off and map to `RATE_LIMITED_BY_TARGET`; `401` maps to `AUTH_FAILED`, `404` to `NOT_FOUND`. | `CONN/GoogleDrive/ErrorMappingTests` · Integration · error mapping |
| AC-211-06 | SRC-C01 | The `google-drive` descriptor equals the schema document section. | `CONN/GoogleDrive/CatalogueTests` · Integration · descriptor |

**Negative tests:** key JSON for a different project; subject that is not delegated; folder id of a file; a shared drive the account is not a member of; the private key absent from logs and exceptions.

**Out of scope (TF-05):** export of Google-native documents; OAuth authorization-code mode (contract 8.11); Drive push notifications (contract 8.9, INT-D18).

## 8. Destination connectors

The shared delivery recipe (section 4) applies to every destination. Each task proves the recipe through its own end-to-end test.

### 8.1 T-301 REST API (`rest-api`)

| Item | Value |
|---|---|
| Work item type | Feature |
| Requirement | DST-R01 to DST-R07 |
| Depends on | T-106 |
| SDK or library | `System.Net.Http` through `IOutboundHttpClientFactory`; `OAuthClientCredentials` token provider written in-house (cached until 60 s before expiry, keyed by connection and secret fingerprint, refreshed once on 401). No package added |
| Configuration and credentials | Schema doc §`rest-api`; `authType` `None`, `Bearer` (static token variable), `OAuthClientCredentials` (`tokenUrl`, `clientId`, `scope` and a secret variable), `Basic`, `ApiKey` (header or query) |
| Idempotency | `Idempotency-Key` header = contract 7.3 key; `X-Correlation-Id` header; same key on every attempt |
| Health and error mapping | Contract 7.6: 2xx success; 408, 425, 429, 5xx `FailedRetryable`; other 4xx `FailedPermanent`; 3xx `FailedPermanent` `REDIRECT_NOT_ALLOWED`; network, DNS, TLS, timeout `FailedRetryable` with `HOST_UNREACHABLE`, `DNS_FAILED`, `TLS_FAILED`, `TIMEOUT`; egress refusal `EGRESS_BLOCKED` |
| Limits | Timeout default 30 s, range 1 to 120; response body read to at most 1 MiB, preview 4 KiB; ports 80 and 443 only unless allow-listed |
| Extra dependency | none |

**Acceptance criteria**

| ID | Requirement | Acceptance criterion (observable) | Test (suite · type · what it proves) |
|---|---|---|---|
| AC-301-01 | DST-R01 | Configuration: URL, method (default `POST`), `authType`, custom headers and timeout validate per the schema document; the custom-header deny-list is exactly `Transfer-Encoding`, `Connection`, `Upgrade`, `Proxy-*`, `Expect`, `Content-Encoding`, `Host`, `Content-Length`, and platform headers (`Idempotency-Key`, `X-Correlation-Id`) are written last so a custom header can never override them; a `url` with user-info or a query string is refused (GAP-SEC-20); the timeout is enforced through the injected `TimeProvider` (fake clock advanced past `timeoutSeconds` gives `FailedRetryable` `TIMEOUT`). | `CONN/RestApi/ConfigAndTimeoutTests` (local test server, fake clock) · Integration · config rules and deterministic timeout |
| AC-301-02 | DST-R02 | Authentication (`authType` `None`, `Bearer`, `OAuthClientCredentials`, `Basic`, `ApiKey`): static bearer, OAuth client credentials (token fetched via `tokenUrl` through the guard, cached until 60 s before expiry, refreshed once on 401), Basic, API key in header and in query each deliver the expected header or query value to the test server; a query API key is redacted in logs and delivery detail and is allowed only for the `ApiKey` query type. | `CONN/RestApi/AuthMatrixTests` · Integration · five auth types |
| AC-301-03 | DST-R03 | `Idempotency-Key` equals the contract 7.3 formula, is identical on every attempt of a delivery, and differs after `mappingVersion` changes. | `CONN/RestApi/IdempotencyHeaderTests` · Integration · header value |
| AC-301-04 | DST-R04 | `X-Correlation-Id` received by the target equals the correlation id of the delivery. | `CONN/RestApi/CorrelationTests` · Integration · traceability |
| AC-301-05 | DST-R05 | Status handling: 200/201/204 succeed; 408, 425, 429, 500, 502, 503 are `FailedRetryable`; 400, 401 (after one token refresh), 403, 404, 422 are `FailedPermanent`; 301/302/307/308 are `FailedPermanent` `REDIRECT_NOT_ALLOWED` and the redirect is not followed; DNS, TLS, connection and timeout failures are `FailedRetryable` with `DNS_FAILED`, `TLS_FAILED`, `HOST_UNREACHABLE`, `TIMEOUT`. | `CONN/RestApi/StatusMappingTests` · Integration · contract 7.6 |
| AC-301-06 | DST-R06 | Retry-After (Should): `Retry-After: 120` (seconds) and an HTTP-date on a 429 delay the next attempt by at least the header when it exceeds the computed backoff, capped at `maxDelaySeconds`. | `CONN/RestApi/RetryAfterTests` · Integration · header honoured |
| AC-301-07 | DST-R07 | The delivery detail shows last response status and a body truncated to 4,096 bytes with every known secret value of the connection scrubbed (target echoing the bearer token shows `[redacted]`). | `CONN/RestApi/ResponseCaptureTests` · Integration · truncation and scrubbing |
| AC-301-08 | DST-C05, NFR-02 | End to end: an approved document is delivered to the test server with the contract 7.2 envelope and mapped `data`; the attempt record holds every DST-C05 field. | `CONN/RestApi/EndToEndTests` · Integration · acceptance REQ §12.3 |
| AC-301-09 | GAP-SEC-01 | A URL whose host resolves to a private, loopback or metadata address fails creation with `400 INT-VALIDATION` (`field = configuration.url`) when literal and the test or delivery reports `EGRESS_BLOCKED` ("Host is not permitted by the egress policy.") at run time; port 8443 is refused unless allow-listed; plain `http://` is refused unless `allowInsecureHttp = true` with `insecureHttpReason` (10..500 characters) from a tenant administrator, which writes `integration.override.insecure-http` (contract SR-01, SR-11). | `CONN/RestApi/EgressTests` · Integration · SSRF through the first destination |
| AC-301-10 | DST-C01 | The `rest-api` descriptor equals the schema document section. | `CONN/RestApi/CatalogueTests` · Integration · descriptor |
| AC-301-11 | NFR-02 | [Wave 8, load test, not a per-PR gate] With 100 documents and 200 ms endpoint latency p95 time from approval event to success is at most 5 s on the reference environment. | `LOAD/RestDeliveryLatencyTests` · Load · NFR-02 |

**Negative tests:** endpoint echoing the bearer token and API key in its body (scrubbed); response header injection (CR/LF) in a custom header refused at save; each of `Transfer-Encoding`, `Connection`, `Upgrade`, `Proxy-Authorization`, `Expect`, `Content-Encoding`, `Host`, `Content-Length` refused; endpoint returning an enormous body (read stops at the cap); token endpoint failing (`AUTH_FAILED`, no raw body); URL with a fragment, query string or user-info refused; plain `http://` without the audited override `allowInsecureHttp` + `insecureHttpReason` refused (contract SR-11); redirect to an internal address never followed.

**Out of scope (TF-05):** mutual TLS client certificates; request signing schemes other than those listed; response body parsing; the framework retry logic (T-106).

### 8.2 T-302 Webhook (`webhook`)

| Item | Value |
|---|---|
| Work item type | Feature |
| Requirement | DST-W01 to DST-W07 |
| Depends on | T-301 (reuses the HTTP transport, status mapping and SSRF guard) |
| SDK or library | BCL `HMACSHA256` and `CryptographicOperations`; no package added |
| Configuration and credentials | Schema doc §`webhook`; signing secret role (`secret`); event types per the schema doc; rotation overlap comes from the environment variable (`overlapSeconds`, contract 6.2 and 7.5), not from webhook configuration; no other auth type |
| Idempotency | `eventId` stable across attempts in the body and `X-BoldIdp-Delivery-Id`; signature `v1=` + hex HMAC-SHA256(secret, `timestamp` + `.` + raw body) (contract 7.5); during rotation overlap `v1=<new>,v1=<old>` |
| Health and error mapping | As T-301 |
| Limits | Timeout default 30 s, 1 to 120; non-data-bearing events carry no extraction values |
| Extra dependency | T-301 |

**Acceptance criteria**

| ID | Requirement | Acceptance criterion (observable) | Test (suite · type · what it proves) |
|---|---|---|---|
| AC-302-01 | DST-W01, DST-W07 | HTTPS URL and a signing-secret variable are required; a plain `http://` URL is refused with `400 INT-VALIDATION` unless `allowInsecureHttp = true` with `insecureHttpReason` (10..500 characters) is supplied by a tenant administrator (contract SR-01), in which case `integration.override.insecure-http` is audited and delivery to a local HTTP server works; a non-administrator gets 403. | `CONN/Webhook/UrlAndOverrideTests` · Integration · HTTPS default and audited override |
| AC-302-02 | DST-W02 | Signature: the received `X-BoldIdp-Signature` equals `v1=` + hex HMAC-SHA256(secret, `timestamp` + `.` + raw body bytes) recomputed by the test consumer from the exact received bytes; `X-BoldIdp-Timestamp` is Unix seconds within 5 s of now; `X-BoldIdp-Event` is `<eventType>.v1`; `X-BoldIdp-Delivery-Id`, `X-BoldIdp-Attempt`, `X-Correlation-Id`, `Content-Type: application/json`, `User-Agent: BoldIDP-Webhook/1` are present; a wrong secret fails verification. | `CONN/Webhook/SignatureTests` · Integration · contract 7.5 vectors |
| AC-302-03 | DST-W03 | Across 3 attempts of one delivery the `eventId` in the body is identical and `X-BoldIdp-Attempt` is 1, 2, 3; a forced re-delivery has a new `eventId`. | `CONN/Webhook/EventIdTests` · Integration · stable event id |
| AC-302-04 | DST-W04 | Event filtering: a destination subscribed to `document.failed` receives a metadata-only body (no `data`, no `approval`, with `previousStatus` and `status`) and nothing for approvals; `document.status-changed` behaves alike; empty `eventTypes` is refused; `document.failed` on a non-webhook destination is refused. | `CONN/Webhook/EventFilterTests` · Integration · contract 7.1 |
| AC-302-05 | DST-W05 | Rotation overlap (Should): after `PUT /environment-variables/{name}` with `value` and `overlapSeconds = N` the header is `v1=<new>,v1=<old>` and either secret verifies until N seconds have passed on the database clock, after which only the new one (one mechanism: the environment-variable overlap of contract 6.2, no second variable and no webhook-level window). | `CONN/Webhook/RotationOverlapTests` · Integration · dual signature |
| AC-302-06 | DST-W06 | Timeout and asynchrony: the default timeout is 30 s and bounded 1..120; `POST …/deliver` returns `202` while the fake endpoint's response gate is still closed (the request never awaits the endpoint); the request thread performs no outbound call. | `CONN/Webhook/TimeoutAndAsyncTests` · Integration · no synchronous wait, no real timer |
| AC-302-07 | DST-C01, DST-C05 | End to end: one approved document is delivered with a verifiable signature and stable event id; the descriptor equals the schema document section; reuse of the T-301 transport (status mapping, SSRF guard, redirect rule) is verified by running the shared HTTP conformance suite. | `CONN/Webhook/EndToEndTests` + `CONN/Http/HttpConformanceTests` · Integration · acceptance REQ §12.3 |

**Negative tests:** body re-serialised between signing and sending (signature test fails by design); clock skew of the consumer; secret absent at send time (`AUTH_FAILED` permanent, delivery dead-lettered with a fixed message); secret rotated between attempts (overlap rules); endpoint returning 410 (permanent, no retry).

**Out of scope (TF-05):** consumer-side verification libraries; endpoint verification handshakes; batching of events.

### 8.3 T-303 Database (`sql-database`)

| Item | Value |
|---|---|
| Work item type | Feature |
| Requirement | DST-D01 to DST-D08 |
| Depends on | T-106 |
| SDK or library | **Options:** `Npgsql` (PostgreSQL) and `Microsoft.Data.SqlClient` (SQL Server) used directly with `DbCommand` and parameters; Dapper only as a convenience if it passes the gate (not required). Both go on the Domain ban list. Upsert at `READ COMMITTED`: PostgreSQL `INSERT … ON CONFLICT DO UPDATE`; SQL Server `MERGE … WITH (HOLDLOCK)`, chosen for atomicity of the single statement; both with the tiebreaker predicate on the approval version |
| Configuration and credentials | Schema doc §`sql-database`; role for the connection string (`connectionString` type); provider, table, column mapping, natural key columns, tenant column, version column per the schema doc |
| Idempotency | Natural-key upsert; the idempotency key stored in its column; stale redelivery does not overwrite newer rows (contract SR-11) |
| Health and error mapping | SQL Server 18456 and 4060 and PostgreSQL 28P01 `AUTH_FAILED` permanent; SQL Server 207 and 208 and PostgreSQL class 42 (42P01, 42703; 42501 is `PERMISSION_DENIED`) `SCHEMA_MISMATCH` permanent; unique or check violation `TARGET_REJECTED` permanent; timeout, deadlock, serialization failure `FailedRetryable`; TLS required (contract SR-11) |
| Limits | Command timeout per schema doc; identifiers validated against `^[A-Za-z_][A-Za-z0-9_]{0,62}$` (no `$`) and quoted with the provider API; connection-string keyword allow-list (GAP-SEC-16); arrays only into JSON columns (contract SR-10); dry run renders the statement and opens no write transaction |
| Extra dependency | none |

**Acceptance criteria**

| ID | Requirement | Acceptance criterion (observable) | Test (suite · type · what it proves) |
|---|---|---|---|
| AC-303-01 | DST-D01 | PostgreSQL and SQL Server targets both receive a delivered row through their ADO.NET providers, selected by the `provider` configuration value. | `CONN/SqlDatabase/ProviderTests` (Testcontainers PostgreSQL, SQL Server) · Integration · two providers |
| AC-303-02 | DST-D02 | Explicit table and column mapping: a missing table or a mapped column absent from the table fails the test with `SCHEMA_MISMATCH` naming the configured column; unmapped mandatory columns without default fail the test. | `CONN/SqlDatabase/SchemaCheckTests` · Integration · test checks catalog |
| AC-303-03 | DST-D03 | Tenant filtering: the tenant id column is mandatory, filled by the connector, cannot be mapped (400 at save), and a property test over 500 deliveries from two tenants never writes another tenant's id. | `CONN/SqlDatabase/TenantColumnTests` · Integration · mandatory and auto-populated |
| AC-303-04 | DST-D04 | Parameterised SQL: an injection corpus (`'; DROP TABLE x;--`, quotes, NUL, Unicode) is stored verbatim; a command interceptor shows no payload value inside any `CommandText`; table and column identifiers must match `^[A-Za-z_][A-Za-z0-9_]{0,62}$` (no `$`), are quoted with the provider quoting API and are verified against the catalog. | `CONN/SqlDatabase/InjectionTests` · Integration · values only as parameters |
| AC-303-05 | DST-D05 | Upsert: PostgreSQL uses `INSERT … ON CONFLICT DO UPDATE` and SQL Server uses `MERGE … WITH (HOLDLOCK)`, both at `READ COMMITTED`; delivering the same event twice leaves one row; a retry after a crash between statement and commit leaves one row; 20 concurrent deliveries of one key leave one row; a stale redelivery (lower approval version) does not overwrite a newer row (contract SR-11 tiebreaker). | `CONN/SqlDatabase/UpsertTests` · Integration · idempotent on retry |
| AC-303-06 | DST-D06 | Transaction: with a failure injected after the first statement of a multi-statement delivery, no rows persist; a retry then succeeds. | `CONN/SqlDatabase/TransactionTests` · Integration · rollback |
| AC-303-07 | DST-D07 | The connection string comes only from a `connectionString` variable; the connection record contains no host, user or password (sentinel test); encryption is required (`Encrypt=true` / `sslmode=require` minimum) and a string disabling it gives `TLS_FAILED` unless the audited override applies (CG-25). | `CONN/SqlDatabase/ConnectionStringTests` · Integration · secret handling and TLS |
| AC-303-08 | DST-D08 | Dry run (Should): `POST …/deliver` with `dryRun: true` returns `{ statement, parameters[] }` with `masked` flags (sensitive values masked), starts no write transaction and executes no DML (interceptor sees no command); no delivery record is created. | `CONN/SqlDatabase/DryRunTests` · Integration · render only |
| AC-303-09 | DST-C01, DST-C05 | Error mapping: SQL Server 18456 and 4060 and PostgreSQL 28P01 give `AUTH_FAILED` (`FailedPermanent`); SQL Server 207 and 208 and PostgreSQL SQLSTATE 42P01 and 42703 (class 42 except 42501, which is `PERMISSION_DENIED`) give `SCHEMA_MISMATCH`; a unique or check violation `TARGET_REJECTED` permanent; a timeout, deadlock or serialization failure `FailedRetryable`; the descriptor equals the schema document. | `CONN/SqlDatabase/ErrorMappingTests` · Integration · retry classification |
| AC-303-10 | DST-D07, GAP-SEC-16 | Connection-string allow-list: only provider keywords on the allow-list are accepted; `Authentication=Active Directory Managed Identity`, `Authentication=Active Directory Default`, unix-socket hosts, `Passfile`, `SslCertificate`, `SslKey`, `RootCertificate`, `Failover Partner`, multiple hosts and `Data Source=np:` are each refused at save and at use (`CREDENTIAL_INVALID`), table of 15 strings. | `CONN/SqlDatabase/ConnectionStringAllowListTests` · Unit · GAP-SEC-16 |

**Negative tests:** table name with injection text; column mapped to the tenant column; value of 10 MB into a short column (`TARGET_REJECTED`); connection string with `Integrated Security` or a host on the metadata address (refused); `Encrypt=false` refused (contract SR-11); each keyword refused by GAP-SEC-16 (Managed Identity authentication, `Passfile`, `Failover Partner`, multiple hosts); two concurrent deliveries of the same key (one row).

**Out of scope (TF-05):** DDL or table creation; stored-procedure targets; other database engines; child-table expansion of array fields (contract SR-10).

### 8.4 T-304 Data lake (`data-lake`)

| Item | Value |
|---|---|
| Work item type | Feature |
| Requirement | DST-L01 to DST-L06 |
| Depends on | T-208, T-207 (shared SDK usage and test doubles) |
| SDK or library | **Options:** object store through `AWSSDK.S3` (S3 and compatible) and `Azure.Storage.Files.DataLake` (ADLS) or `Azure.Storage.Blobs` for flat namespaces; Parquet through `Parquet.Net` (managed) or `ParquetSharp` (native binaries, rejected unless required), JSON lines as the second format. Criteria: decimal and date type support, streaming writes, no native dependencies |
| Configuration and credentials | Schema doc §`data-lake`; cloud identity or access-key roles per the schema doc; path template, format, partition columns, encryption, retention class per the schema doc |
| Idempotency | Final key = rendered template with the idempotency-key suffix (contract SR-11); metadata `x-idempotency-key`; existing object with the same metadata is a no-op success |
| Health and error mapping | `NOT_FOUND` (bucket or container), `PERMISSION_DENIED`, `AUTH_FAILED`, `TIMEOUT`, `RATE_LIMITED_BY_TARGET`, `TARGET_REJECTED` (key collision without metadata) |
| Limits | Write to `_tmp/<guid>` then promote (S3 copy then delete; ADLS server-side rename); temp keys cleaned by retry and by lifecycle rule; custom `endpointUrl` host policy (GAP-SEC-01, GAP-SEC-20), AWS external id and forbidden-account rules (GAP-SEC-17) |
| Extra dependency | T-208, T-207 |

**Acceptance criteria**

| ID | Requirement | Acceptance criterion (observable) | Test (suite · type · what it proves) |
|---|---|---|---|
| AC-304-01 | DST-L01 | Parquet and JSON: an approved result is written as Parquet and as JSON to S3 (MinIO) and to the ADLS port (fake) and Azurite blob path; the Parquet file read back by an independent reader equals the mapped data including decimals and dates. | `CONN/DataLake/FormatTests` · Integration · both formats, both stores |
| AC-304-02 | DST-L02 | Path template: placeholders from the schema document render (`{tenantId}`, `{documentType}`, `{yyyy}`, `{mm}`, `{documentId}`); an unknown placeholder is refused at save; a document type containing `/` or `..` cannot change the path depth (segments sanitised). | `CONN/DataLake/PathTemplateTests` · Unit/Integration · rendering and escape safety |
| AC-304-03 | DST-L03 | Atomic write: the fake object store exposes a gate between "temp object complete" and "promote"; while the gate is closed a lister sees no final key; after promote the final object has the expected size at first listing; a crash between temp write and promote leaves no final key; a retry completes and the temp key is removed. The same ordering is asserted on MinIO with a concurrent lister that records every listing and checks no partial final object is ever seen. | `CONN/DataLake/AtomicWriteTests` (fake gate, MinIO) · Integration · temp key then promote, deterministic |
| AC-304-04 | DST-L04 | Partitioning: tenant, document type, classification and business date partition columns produce `column=value` path segments; a missing business date fails `MAPPING_REQUIRED_MISSING` unless a default is mapped. | `CONN/DataLake/PartitionTests` · Integration · partition columns |
| AC-304-05 | DST-L05 | Encryption: objects on MinIO report `AES256` (HEAD); with a configured customer-managed key id the request uses `aws:kms` and that key id (LocalStack); an unencrypted write is not possible by configuration. | `CONN/DataLake/EncryptionTests` (MinIO, LocalStack) · Integration · SSE-S3 and SSE-KMS |
| AC-304-06 | DST-L06 | Lifecycle (Should): retention class and lifecycle tags from configuration are present as object tags and storage class after the write. | `CONN/DataLake/LifecycleTagTests` · Integration · tags |
| AC-304-07 | DST-L01, NFR-09 | Idempotency: delivering the same event twice (or after a crash after promote) leaves one final object (count 1) carrying the idempotency key; an existing object without that key metadata at the target key fails `FailedPermanent` `TARGET_REJECTED` (CG-23). | `CONN/DataLake/IdempotencyKeyTests` · Integration · object key rule |
| AC-304-08 | DST-C01, GAP-SEC-01 | The `data-lake` descriptor equals the schema document section; custom endpoint hosts follow the policy of CG-25. | `CONN/DataLake/CatalogueAndEndpointTests` · Integration · descriptor and endpoint |
| AC-304-09 | GAP-SEC-17, GAP-SEC-20 | Cloud account rules: IAM-role mode requires an external id of at least 32 characters and a `roleArn` outside `IntegrationsForbiddenAwsAccounts`; an `endpointUrl` with a query string or user-info is refused; the endpoint host follows GAP-SEC-01. | `CONN/DataLake/AccountRulesTests` · Integration · confused-deputy and URL rules |

**Negative tests:** document type or classification value containing `/`, `..` or control characters; bucket policy denying unencrypted writes; a crash between temp write and promote; destination prefix equal to another tenant's prefix (refused: the template must contain `{tenantId}` or the prefix must be tenant-scoped by the schema doc rule); Parquet schema evolution when the mapping changes (new `mappingVersion` writes new files, never rewrites old ones).

**Out of scope (TF-05):** compaction, table formats such as Delta or Iceberg, catalog registration, reading back for consumers.

### 8.5 T-305 Analytics platform (`analytics-platform`)

| Item | Value |
|---|---|
| Work item type | Feature |
| Requirement | DST-A01 to DST-A06 |
| Depends on | T-303; DEC-05 and TF-Q5 (generic adapter first) |
| SDK or library | **Options for the reference adapter:** (a) SQL-warehouse adapter reusing the T-303 transport with a staging table and set-based upsert; (b) generic HTTPS bulk adapter (NDJSON) through the outbound factory. Vendor adapters (Snowflake `Snowflake.Data`, BigQuery `Google.Cloud.BigQuery.V2`) are not part of this task. The choice is recorded at the Context Gate and bounded by DEC-05 |
| Configuration and credentials | Schema doc §`analytics-platform`; adapter name and version, credential role per the schema doc, column mapping, reject policy, `maxBatchSize`, `flushIntervalSeconds` |
| Idempotency | Row key = idempotency key; batch id recorded in the manifest; retries re-submit idempotently |
| Health and error mapping | As T-303 for SQL adapters, as T-301 for HTTP adapters; `Batch` transport status |
| Limits | Flush on size or interval, whichever first; deliveries succeed only after batch commit; NFR-02 does not apply (contract section 12): latency is `flushIntervalSeconds` plus transport |
| Extra dependency | T-303 |

Adapter contract (documented in the server repository as `docs/integrations/analytics-adapter-contract-v1.md`):

```csharp
public sealed record AnalyticsBatch(Guid BatchId, string SchemaVersion, IReadOnlyList<AnalyticsRow> Rows /* RowKey = idempotency key */, string Checksum);
public sealed record AnalyticsAdapterDescriptor(string Name, string Version /* "v1" */, bool SupportsBatch, bool SupportsStream);
public interface IAnalyticsTargetAdapter
{
    AnalyticsAdapterDescriptor Descriptor { get; }
    Task<ConnectorTestResult> TestAsync(ConnectorContext ctx, CancellationToken ct);
    Task<AnalyticsBatchResult> SubmitAsync(ConnectorContext ctx, AnalyticsBatch batch, CancellationToken ct);   // idempotent by RowKey
}
```

**Acceptance criteria**

| ID | Requirement | Acceptance criterion (observable) | Test (suite · type · what it proves) |
|---|---|---|---|
| AC-305-01 | DST-A01, DST-A02 | Adapter contract: `IAnalyticsTargetAdapter` (version `v1`) is documented in the server repository (`docs/integrations/analytics-adapter-contract-v1.md`), `AnalyticsAdapterContractTests` exist, and the reference adapter and the in-process fake both pass them; the destination configuration names the adapter and its version. | `CONN/Analytics/AdapterContractTests` · Integration · documented, versioned, testable contract |
| AC-305-02 | DST-A01 | Batch and stream capabilities: a target declaring `Batch` receives grouped rows, one declaring `Stream` receives rows as they arrive; capability is read from the adapter descriptor. | `CONN/Analytics/CapabilityTests` · Unit · both modes |
| AC-305-03 | DST-A03 | Column mapping with coercion (string, number, date, boolean): a coercion failure or an unmapped mandatory field fails the delivery `FailedPermanent` (`MAPPING_COERCION_FAILED` or `MAPPING_REQUIRED_MISSING`) according to the reject policy; no partial row is written. | `CONN/Analytics/CoercionTests` · Integration · reject policy |
| AC-305-04 | DST-A04 | Manifest: every flushed batch writes `integration_batch_manifests` with batch id, document count, schema version and checksum (SHA-256 over the canonical row serialisation in delivery order); an independent recomputation from the rows found in the target equals the stored checksum. | `CONN/Analytics/ManifestTests` (PostgreSQL reference adapter) · Integration · reconciliation data |
| AC-305-05 | DST-A05 | Flush boundaries: with `maxBatchSize = 50` and `flushIntervalSeconds = 30` (fake clock), 50 documents flush at once, 7 documents flush at 30 s; each delivery becomes `Succeeded` only after its batch commits; a failed batch fails all its deliveries `FailedRetryable` together and the retry is idempotent by row key. | `CONN/Analytics/FlushTests` · Integration (fake clock) · size and time boundaries |
| AC-305-06 | DST-A06 | Reconciliation view (Should): the T-107 reconciliation route returns `batches[]` from the manifests and `expected` equals `delivered + failed + deadLettered + pending` for a scripted fixture. | `API/Destinations/AnalyticsReconciliationTests` · Integration · documents delivered versus expected |
| AC-305-07 | NFR-02 | [Wave 8, load test, not a per-PR gate] NFR-02 does not apply to this connector (contract section 12): p95 time from approval to batch commit is at most `flushIntervalSeconds` plus 5 s on the reference environment. | `LOAD/AnalyticsFlushLatencyTests` · Load · flush latency |
| AC-305-08 | DST-C01, DST-C05 | End to end: an approved document reaches the reference adapter target through the batch path with a manifest; the descriptor equals the schema document section. | `CONN/Analytics/EndToEndTests` · Integration · acceptance REQ §12.3 |

**Negative tests:** batch containing one row that fails coercion (reject policy applies, others unaffected per policy); flush while the target is down (all member deliveries retry, manifest marked `Failed`); restart between flush and commit (idempotent re-submit); two destinations sharing one target table (separate manifests).

**Out of scope (TF-05):** vendor-specific adapters (DEC-05); streaming ingestion services; dashboards (CLIENTPKG-014 Hardening wave).

## 9. Sequencing and hardening

| Wave | Tasks | Notes |
|---|---|---|
| 4 | T-201, T-202, T-203, T-301 | First vertical slice (task-format §7); T-203 needs T-109; T-202 sanctioned to add routes (contract 8.1) |
| 6 | T-204 then T-205; T-206; T-207; T-208 (after the `AWSSDK` architecture rule of T-103); T-209 then T-210; T-211 | Independent of each other except the named pairs; Context Gate connectivity check for SMB and SFTP first (RISK-07) |
| 7 | T-302 (after T-301), T-303, T-304 (after T-207 and T-208), T-305 (after T-303) | Remaining destinations |
| 8 | Hardening | Load tests (NFR-01 to NFR-04: AC-106-29 to AC-106-31, AC-107-20, AC-301-11, AC-305-07), 7-day soak (AC-H-01), dependency gate over the whole solution, security review (AC-H-02), connector health dashboard and reconciliation reporting (CLIENTPKG-014 Hardening); these are Wave 8 evidence, not per-PR gates |

Hardening criteria:

| ID | Requirement | Acceptance criterion (observable) | Test (suite · type · what it proves) |
|---|---|---|---|
| AC-H-01 | NFR-05 | [Wave 8, soak, not a per-PR gate] Availability SLI: a 7-day staging soak with 1 % injected connector faults shows the success ratio (non-5xx over total) of `/api/v1/integrations/**` at or above 99.5 %, read from the HTTP server metrics; the dashboard query is committed. | `LOAD/Soak` + committed dashboard query · Load/Measured output · NFR-05 |
| AC-H-02 | NFR-07, NFR-08, GAP-SEC-14 | [Wave 8, review evidence] The security review records a tenant-isolation fuzz run (1,000 random cross-tenant requests, zero hits), a repository-wide secret-sentinel scan of logs, audit rows and responses (zero hits), and the residual-risk list of K10 (providers that cannot connect to a validated IP literal). | Wave 8 security review · Measured output · zero cross-tenant access, zero secret exposure |


## 10. Test plan and verification

**Test infrastructure.** As WP-012 §6.11 plus the containers and emulators of section 2 (Docker for Testcontainers: PostgreSQL 16, SQL Server 2022 on amd64, Samba, `atmoz/sftp`, Azurite, MinIO, LocalStack); per-PR tests use the fake clock and in-process fakes, never real timers or wall-clock thresholds; load criteria are Wave 8 only. A suite that cannot run is recorded `NOT RUN` with the reason (TF-04).

| Suite | Type | Coverage |
|---|---|---|
| `CONN/<Name>/**` | Unit and integration | Contract kit, K1 to K10, the connector's own criteria and negative tests, one end-to-end test through the normal pipeline or delivery path |
| `CONN/Smb/SmbConformanceTests`, `CONN/Http/HttpConformanceTests` | Integration | One conformance suite shared by `shared-folder` and `network-drive`, and by `rest-api` and `webhook` |
| `ARCH/ArchitectureRulesTests` | Architecture | Each connector adds its SDK prefix to the domain ban list |
| `LOAD/**` | Load (Wave 8) | NFR-01 to NFR-04 for connectors (AC-301-11, AC-305-07) |

**Verification (named human review steps, TF-03).**

1. The SDK decision record of each task (options, criteria, vulnerability-gate output) is reviewed by Architecture and Security before merge.
2. Real-service smoke runs that emulators cannot cover (SharePoint and OneDrive consent and throttling, Google domain-wide delegation, real KMS, ADLS rename) are executed in staging and their results attached to the Wave 8 review; they are `NOT RUN` in CI.
3. Connectivity validation in the target environment for SMB and SFTP before T-204 to T-206 start (RISK-07).
4. Security review of each connector's residual risks from K10 (providers that cannot connect to a validated IP literal) before Wave 8 closes.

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
