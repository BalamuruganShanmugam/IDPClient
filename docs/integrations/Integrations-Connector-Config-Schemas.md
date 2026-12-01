# Bold IDP — Integrations Connector Configuration Schemas

- **Document ID:** REQ-INTEGRATIONS-001-SCHEMAS
- **Version:** 1.0
- **Status:** Draft Baseline
- **Parent:** [Integrations-API-Contract.md](Integrations-API-Contract.md) (normative; section 3.2 points here), [REQ-INTEGRATIONS-001-Requirements.md](REQ-INTEGRATIONS-001-Requirements.md) (sections 5, 6, 7, 17), [REQ-INTEGRATIONS-001-TF-Task-Format.md](REQ-INTEGRATIONS-001-TF-Task-Format.md) (section 5)
- **Audience:** the coding assistant or engineer implementing a server connector adapter **and** the schema-driven client form (`bold-idp-server`, `bold-idp`)
- **Precedence:** this document defines the fields, defaults, validation and credential roles of all 16 connectors. The API Contract wins in every case of conflict. The gaps first found while writing this document (section 10) have been adopted in the contract and are kept as an audit trail; every choice where the requirement left room is in section 9 (*Choices made here*); the changes made after the contract amendment are in section 11 (*Review round 2*).

## 1. How to use this document

1. Implement the server adapter for a connector from its section (7.x sources, 8.x destinations). The **fields table is authoritative**; the `configurationSchema` JSON in the same section is generated from it and must match it exactly (a catalogue contract test compares them).
2. The client renders the form from `configurationSchema` and `credentialRoles` only (contract 3.1). No connector-specific client code is permitted.
3. Each section lists, in this order: requirement IDs and task, credential roles, configuration fields, `detail` rule, test checks, idempotency and cursor, security, schema and example, integration-test failure modes. Destinations add payload and behaviour subsections between the fields and the `detail` rule.
4. Section 4 defines fields that recur once; connector sections list them in full (the table is what the schema contains) but do not redefine their meaning.

Terms: **required** (Req `Yes`) means the client must supply the field; a field with a default is optional in the request and the server stores the default. **`Yes*`** means required only while the field (or role) is visible (contract 3.1, rules R-1 to R-5 below).

## 2. Overview

`Pull / Push` is from the platform's point of view: *Push* sources receive documents sent to the platform, *Pull* sources are read by a sync run, destinations are *Push* (delivery). `Schedule` = interval polling (`scheduleMinutes`); `Event` = optional notification trigger; `Dry run` = `capabilities.dryRun`. `Roles` = number of `credentialRoles` the catalogue entry declares (the number needed at one time depends on the authentication mode). `Test task` is the task that implements the connector's `…/test` checks (contract 4.2).

| Connector | `connectorId` | Direction | Pull / Push | Schedule | Event | Dry run | Authentication modes | Roles | Fields | Test task | Section |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Web upload | `web-upload` | Source | Push | No | No | Yes | Session / API client | 0 | 3 | T-201 | 7.1 |
| Batch upload | `batch-upload` | Source | Push | No | No | Yes | Session / API client | 0 | 7 | T-202 | 7.2 |
| Mobile upload | `mobile-upload` | Source | Push | No | No | No | Scoped upload token | 0 | 8 | T-203 | 7.3 |
| SharePoint | `sharepoint` | Source | Pull | Yes | No | No | Application (Delegated: deferred) | 1 | 14 | T-209 | 7.4 |
| OneDrive | `onedrive` | Source | Pull | Yes | No | No | Application (Delegated, Personal: deferred) | 1 | 16 | T-210 | 7.5 |
| Google Drive | `google-drive` | Source | Pull | Yes | No | No | Service account (OAuth authorization code: deferred) | 1 | 12 | T-211 | 7.6 |
| Shared folder | `shared-folder` | Source | Pull | Yes | No | No | Service identity | 0 | 13 | T-204 | 7.7 |
| Network drive | `network-drive` | Source | Pull | Yes | No | No | Integrated (default) / Explicit credentials | 1 | 18 | T-205 | 7.8 |
| SFTP | `sftp` | Source | Pull | Yes | No | No | Private key (default) / Password | 3 | 20 | T-206 | 7.9 |
| Azure Blob Storage | `azure-blob` | Source | Pull | Yes | No | No | Managed identity (default) / Service principal | 1 | 13 | T-207 | 7.10 |
| Amazon S3 | `amazon-s3` | Source | Pull | Yes | No | No | IAM role (default) / Access key | 2 | 13 | T-208 | 7.11 |
| REST API | `rest-api` | Destination | Push | No | No | No | None / Bearer / OAuthClientCredentials / Basic / ApiKey | 4 | 17 | T-301 | 8.1 |
| Webhook | `webhook` | Destination | Push | No | No | No | HMAC signing secret | 2 | 10 | T-302 | 8.2 |
| SQL database | `sql-database` | Destination | Push | No | No | Yes | Connection string | 1 | 14 | T-303 | 8.3 |
| Data lake | `data-lake` | Destination | Push | No | No | No | IAM role / Access key / Managed identity / Service principal | 3 | 25 | T-304 | 8.4 |
| Analytics platform | `analytics-platform` | Destination | Push | No | No | No | Bearer token / API key (adapter credential) | 1 | 15 | T-305 | 8.5 |

## 3. Conventions used by every connector section

### 3.1 Field table columns

`Field` is the camelCase JSON name. `Type` is the JSON Schema type (`array` items are always strings). `Req`: `Yes`, `Yes*` (required when visible) or `No`. `Default` is the value the server stores when the field is absent (`none` = no default). `Validation` lists the schema keywords (`min..max`, `length`, `enum`, `pattern`, `format`, items rules) and, after the schema keywords, the **server-side rules** that JSON Schema cannot express (cross-field rules, allow-lists). `Widget` is `x-ui.widget`, `Group` is `x-ui.group`, `Visibility` is `x-ui.showWhen` and `x-ui.advanced`. `Help text` is the final `x-ui.helpText`. `x-ui.label` and `x-ui.order` are in the JSON (order = table row order).

### 3.2 Schema keywords and renderer rules

Schemas use only the keywords of contract 3.1: `type`, `properties`, `required`, `additionalProperties`, `enum`, `default`, `minimum`, `maximum`, `minLength`, `maxLength`, `pattern`, `format`, array `items` / `minItems` / `maxItems`, and the `x-ui` hints `label`, `helpText`, `placeholder`, `group`, `order`, `widget`, `showWhen`, `advanced` and `disabledValues`. `x-ui.enumLabels` is allowed by the contract and not used. `x-ui.disabledValues` lists enum values that are shown disabled with the hint "Not available yet" and rejected by the server with `400 INT-VALIDATION`; it is used for the deferred modes (contract 8.11). Rules R-1 to R-5 are normative for the contract (contract 3.1); R-6 to R-8 are renderer rules:

| # | Rule |
|---|---|
| R-1 | Before validation the server fills every **visible** field that is absent and has a `default` with that default. |
| R-2 | A field is visible when it has no `showWhen`, or its controlling field (after R-1) equals `equals`. A hidden field is neither validated nor accepted: supplying it is `400 INT-VALIDATION` with `field = configuration.<name>`. |
| R-3 | A name listed in `required` that has a `showWhen` is required only while visible. |
| R-4 | `additionalProperties: false` at the top level: an unknown member is `400 INT-VALIDATION` (C-09). |
| R-5 | The server validates the whole body and returns every violation (contract 3.1). Cross-field and allow-list rules (the text after the schema keywords in the `Validation` column) are server-only and are reported with the `field` of the member that must change; the client does not mirror them. |
| R-6 | `array` widgets: `multiselect` when `items.enum` exists (choose from the list); otherwise `textarea` with one value per line (Choice C-02). `object` is used only for `mapping`, rendered by the `mapping` widget; its content is validated by the mapping service (contract 7.4), not by JSON Schema. `folderPath` is a single-line path input. |
| R-7 | `defaults` in the catalogue entry = `{ <field>: <default> }` for every property that has a `default`; the schema `default` is authoritative and the two MUST be equal (contract 3.1). It is not repeated per connector. |
| R-8 | **Patterns are ECMAScript-style** `^…$` (GAP-SEC-22): no `\z`, no inline flags, so the client and the server evaluate the same expression. All patterned fields are single-line: the server rejects any value containing a line break before matching (a trailing newline cannot pass `$`) and evaluates patterns with a 100 ms match timeout (or a non-backtracking engine). File-name globs (`fileNameFilter`) are matched by a linear-time matcher, never by a backtracking regular expression. |

### 3.3 Credential roles

A catalogue `credentialRoles[]` entry is `{ name, label, required, variableTypes[], showWhen? }`. `showWhen` is `{ "field": "<configuration field>", "equals": <value> }` and `required` then means required while visible (Gap G-01). The request carries `credentials: { "<role>": "<environment variable name>" }` for **visible roles only**; a role that is not visible must be absent (`400 INT-VALIDATION`, `field = credentials.<role>`); a referenced variable must exist in the tenant (GAP-SEC-06) and have one of `variableTypes` (contract 2.4) else `400` with `field = credentials.<role>`.

Naming rule: `secretVariableName` is used when the connector's modes share one primary secret, or only one mode needs a secret (`sharepoint`, `onedrive`, `azure-blob`, `network-drive`, `webhook`, `sql-database`, `analytics-platform`). A connector whose modes need different secrets uses `<thing>VariableName` roles, one per mode (Choice C-26). Credentials are variable **names**; values never appear in this document, in requests other than the variable create call, or in any response.

### 3.4 Test checks (contract 4.2)

- Checks run in the listed order; the first failing check ends the test (`outcome = Failed`, no later checks). A check passes with a fixed message; a failure message is a fixed sentence per reason code. No provider error body, stack trace, token or external file name is ever returned (GAP-SEC-07, REL-08).
- Each check has a 15 s limit and the whole test 60 s (`TIMEOUT` on breach). Source tests list at most 200 entries and never download file content. Destination tests never send business data (Choice C-21). The test route is a scanner risk and is capped per tenant (30 tests per minute, 50 connections, GAP-SEC-14); failure detail is limited to the contract 10.2 codes. Test doubles are injected through each connector's transport port, never through configuration.
- The response shape is contract 4.2: each check is `{ name, passed, reasonCode, message }` (`reasonCode` on the failing check and on an informational check such as `EMPTY_FOLDER`); on `outcome = Failed` the top-level `reason` is the failing check's code and `message` the fixed sentence for it. The reason code of a failed check is the value from contract 10.2 named in the *Failure -> reason code* column. Egress refusals are `EGRESS_BLOCKED`, a missing or unusable credential variable is `CREDENTIAL_INVALID`, an unavailable internal store or validator is `DEPENDENCY_UNAVAILABLE`, an unavailable malware scanner is `SCAN_UNAVAILABLE`.
- `EMPTY_FOLDER` is informational: the check **passes** and carries `reasonCode = EMPTY_FOLDER` (contract SR-12); it never fails a test and is never reported as `HOST_UNREACHABLE` (SRC-ND05).
- A test counts as a failed or successful health attempt per contract 2.2.

### 3.4a `detail` composition (contract 4.1)

`detail` is composed by the server from non-secret configuration with the format string in each section. Hierarchy uses ` › ` (U+203A with spaces), lists use ` · `. Never included: credentials, user-info, query strings, tokens. Maximum 120 characters; when longer, characters are removed from the **left of the path part** and replaced by a single `…`. It is recomputed on every save (Choice C-25).

### 3.5 Shared validation patterns

| Name | Pattern | Used for |
|---|---|---|
| host | `^[A-Za-z0-9](?:[A-Za-z0-9.\-]{0,251}[A-Za-z0-9])?$` | host name or IPv4 address (`sftp.host`, `network-drive.host`) |
| GUID | `^[0-9a-fA-F]{8}(?:-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}$` | client and tenant ids |
| SQL identifier | `^[A-Za-z_][A-Za-z0-9_]{0,62}$` | schema, table and column names |
| relative folder | `^(?!.*\.\.)(?!\.$)[A-Za-z0-9 _.\-]+(?:[/\\][A-Za-z0-9 _.\-]+)*$` | `processedFolder`, `errorFolder` |
| file-type whitelist | `pdf`, `docx`, `png`, `jpg`, `jpeg` (contract 12; TIFF, XLSX, MSG, EML are future formats) | `fileTypes` items; `fileTypes` can only narrow the platform whitelist published by `GET /integrations/upload-policy`; values are lower-case extensions without a leading dot everywhere, including `upload-policy` (contract 12) |

### 3.6 Requests and responses

Create and update bodies are contract 4.2 / 5.2 (destinations may also carry `retryPolicy`): `{ "name", "description"?, "kind": "<connectorId>", "configuration": { … }, "credentials": { … } }` (`PUT` adds `version`). Each connector's example below is a complete `POST` body. Responses, status codes and the status pill are the contract's and are not repeated.

## 4. Shared fields

Each field below is defined once here; the connector sections reproduce it in their tables (the schema is self-contained, there is no `$ref`). A connector may narrow a default or range; where it does, the connector table says so and wins.

| Field | Type | Req | Default | Validation | Widget | Group | Visibility | Help text (UI copy) |
|---|---|---|---|---|---|---|---|---|
| `scheduleEnabled` | boolean | No | `true` | - | toggle | Schedule | always | Check for new documents automatically; turn off to sync only with Sync now. |
| `scheduleMinutes` | integer | No | `15` | 5..1440 | number | Schedule | showWhen `scheduleEnabled` = `true` | How often the source is checked for new or changed documents. |
| `includeSubfolders` | boolean | No | `false` | - | toggle | Location | always | Also read documents in folders below the one selected. |
| `maxDepth` | integer | No | `5` | 1..20 | number | Location | showWhen `includeSubfolders` = `true` | How many folder levels below the selected folder are read. |
| `fileTypes` | array | No | `["pdf","docx","png","jpg","jpeg"]` | items string; 1..5 items; item enum: pdf, docx, png, jpg, jpeg | multiselect | Files | always | Only files with these extensions are ingested; other files are skipped. |
| `fileNameFilter` | string | No | `"*"` | length 1..200; pattern `^[A-Za-z0-9 _.\-*?()]{1,200}$`; matched by a linear-time glob matcher (GAP-SEC-22) | text | Files | advanced | Only file names matching this pattern are ingested; * matches any characters and ? matches one. |
| `maxFileSizeMb` | integer | No | `50` | 1..100 | number | Files | always | Larger files are rejected with FILE_TOO_LARGE. |
| `minFileAgeSeconds` | integer | No | `30` | 0..3600 | number | Files | advanced | Files changed more recently than this are left for the next run so half-written files are not read. |
| `maxItemsPerRun` | integer | No | `1000` | 1..10000 | number | Advanced | advanced | A run stops after this many new or changed files; the next run continues with the rest. |
| `afterIngest` | string | No | `"None"` | enum: None, Move, Delete | select | After ingest | always | Leave files untouched, move them to the processed folder, or delete them. Moving or deleting needs write access. |
| `processedFolder` | string | No | `"processed"` | length 1..200; pattern `^(?!.*\.\.)(?!\.$)[A-Za-z0-9 _.\-]+(?:[/\\][A-Za-z0-9 _.\-]+)*$`; relative path; no `..`, drive letter or leading separator | folderPath | After ingest | showWhen `afterIngest` = `"Move"` | Subfolder that receives files after they are ingested; it is never read as a source. |
| `errorFolder` | string | No | `""` | length 0..200; pattern `^$\|^(?!.*\.\.)(?!\.$)[A-Za-z0-9 _.\-]+(?:[/\\][A-Za-z0-9 _.\-]+)*$`; empty = leave rejected files in place; must differ from `processedFolder` | folderPath | After ingest | showWhen `afterIngest` = `"Move"` | Optional subfolder that receives files rejected as unusable, such as empty, corrupt or infected files. |
| `eventTypes` | array | No | `["document.approved"]` | items string; 1..2 items; item enum: document.approved, document.completed; `document.approved` + `document.completed` together can deliver twice (returned in `data.warnings[]`, contract 7.1) | multiselect | Events | always | Events that trigger a delivery; only approved and completed documents carry extracted data. |
| `documentTypes` | array | No | `[]` | items string; 0..50 items; item length 1..100; each name must be an existing document type of the tenant | textarea | Events | always | Only documents of these types are delivered; leave empty for all types. One type name per line. |
| `mapping` | object | No | `{}` | see 4.1 | mapping | Mapping | always | Choose which extracted fields are sent and the name each one has at the target; unmapped fields are never sent. |
| `timeoutSeconds` | integer | No | `30` | 1..120 | number | Delivery | always | How long one delivery attempt may take before it is retried. |
| `maxConcurrency` | integer | No | `4` | 1..32 | number | Advanced | advanced | How many different documents are delivered at the same time; one document is always delivered in order. |


**Used by.** `scheduleEnabled`, `scheduleMinutes`, `fileTypes`, `fileNameFilter`, `maxFileSizeMb`, `maxItemsPerRun`: every pull source (8 storage sources). There is no event-trigger field: notification triggers (SRC-SP06, SRC-AB03, SRC-S303) are specified in contract 8.9 and deferred, so every connector declares `capabilities.eventTrigger = false`. `includeSubfolders`/`maxDepth`: `sharepoint`, `onedrive`, `google-drive`, `shared-folder`, `network-drive`, `sftp` (default `false`); `azure-blob`/`amazon-s3` have `includeSubfolders` with default `true` and no depth. `minFileAgeSeconds`, `afterIngest`, `processedFolder`, `errorFolder`: the file-server family (`shared-folder`, `network-drive`, `sftp`; `sftp` also allows `Delete`). Cloud sources are read-only and have no after-ingest policy. `maxFilesPerRequest` and `maxFileSizeMb` also apply to `web-upload`, `batch-upload` (ranges in their sections; `mobile-upload` has `maxFileSizeMb` default 25). Destinations: `eventTypes`, `documentTypes`, `mapping`, `timeoutSeconds` and `maxConcurrency` appear in all five; ranges that differ are in each section.

### 4.1 Mapping, event types and document types (destinations)

- **`mapping`** is contract 7.4 verbatim: keys are destination field names, values are a path string or a field rule `{ path, type?, format?, required?, default?, mask? }`, at most 200 entries, saved only after validation that names the offending key. Class rules: `rest-api` and `webhook` accept both forms and produce `data`; `sql-database`, `data-lake` and `analytics-platform` are column-oriented and require **a field rule with `type` for every entry** (Choice C-17); `mapping` errors are reported as `configuration.mapping["<key>"]` (contract 7.4) and conflicting dotted keys name both (SR-10). Saving a `PUT` that changes `mapping` increments `mappingVersion` (contract 5.2). The mapping must be non-empty whenever a data-bearing event (`document.approved`, `document.completed`) is selected.
- **`eventTypes`**: allowed values per connector are contract 7.1 (`webhook`: four values; the other four destinations: `document.approved`, `document.completed`). Default `["document.approved"]`, at least one value. Selecting both `document.approved` and `document.completed` on a non-webhook destination is allowed and produces two deliveries per approval; the response carries a warning in `data.warnings[]` as `{ code, message }` (contract 7.1).
- **`documentTypes`**: array of document-type names, empty = all types (contract 7.4). A document whose type is not listed is skipped with no delivery record. Names are validated against the tenant's document types on save.
- **`timeoutSeconds`**: per-attempt limit; defaults and ranges: `rest-api` 30 (1..120), `webhook` 30 (1..120), `sql-database` 30 (1..300), `data-lake` 60 (5..600), `analytics-platform` 60 (5..600) (contract section 12 fixes only the first two; Choice C-22). A timeout is `FailedRetryable`.
- **`maxConcurrency`**: contract 7.7, default 4, 1..32, advanced. Deliveries for one document and one destination are always sequential (DST-C12).
- **`retryPolicy`** is not a configuration field. It is the optional top-level member of the destination `POST`/`PUT` body described in contract 5.2 (defaults 8 attempts, 30 s, x2, 1 h cap, 20 % jitter), rendered by a fixed client component.

## 5. Shared behaviour of pull sources

Applies to the eight storage sources (`sharepoint`, `onedrive`, `google-drive`, `shared-folder`, `network-drive`, `sftp`, `azure-blob`, `amazon-s3`). The three user-channel sources have no sync runs.

### 5.1 Run lifecycle

A run is created `Queued` by the scheduler (`trigger = Schedule`, every `scheduleMinutes` from the previous run's *start*, only when `scheduleEnabled`) or by `POST /sources/{id}/sync` (`Manual`); `trigger = Event` exists in the contract but has no producer in Phase 1 (contract 8.9). At most one run is `Queued` or `Running` per source (contract 4.2); a scheduled trigger arriving meanwhile is dropped silently (coalesced), only the manual route answers `409 INT-SYNC-IN-PROGRESS` with `errors[0].details = { "syncRunId" }`. `nextRunAtUtc` = last start + interval. A source with `scheduleEnabled = false` reports `schedule.mode = "Manual"` with `intervalMinutes = null` and `nextRunAtUtc = null` (contract 4.1, Choice C-03). A failed run is not retried automatically: the next schedule tick or a manual sync retries (SR-04). Disabling a source cancels the schedule and any `Queued` run; a `Running` run finishes its current item and ends `Cancelled` (contract 4.2).

### 5.2 Per-item pipeline

1. **Enumerate** (connector specific, at most `maxItemsPerRun` new or changed items per run, oldest change first).
2. **Filter**: extension not in `fileTypes`, or name not matching `fileNameFilter` -> `SkippedUnsupported` (no reason row for names merely not matching `fileNameFilter`: such files are not counted as discovered). Size above `maxFileSizeMb` (known from the listing) -> `Rejected` `FILE_TOO_LARGE`.
3. **Change key** (section 5.3): equal to the stored key -> `SkippedUnchanged`, no download.
4. **Fetch** to a tenant-scoped temp stream (no full in-memory copy); compute SHA-256 `contentHash` during the read. Up to 3 attempts with 2 s and 4 s waits for transient errors; still failing -> `Failed` `DOWNLOAD_FAILED` (not recorded in the cursor, so the next run retries; at-least-once, NFR-09).
5. **Validate** with the shared upload validator (PIPE-05, GAP-SEC-05): content sniffing against `fileTypes`, empty, corrupt, malware verdict, `contentHash` already known in the tenant (`SkippedDuplicate`). Failures are `Rejected` with `UNSUPPORTED_FILE_TYPE`, `EMPTY_FILE`, `CORRUPT_FILE` or `MALWARE_DETECTED`.
6. **Register** through the stream-based storage save (T-102) and the normal pipeline entry (`Registered` -> `Queued`, PIPE-01); the document gets `SourceKind`, `sourceConnectorId`, `sourceExternalId`, `sourceLocation`, `sourceRetrievedAtUtc` (SRC-C05). Outcome `Ingested`.
7. **Record** `{ sourceId, externalId, changeKey, contentHash, outcome, documentId, lastSeenUtc }` for every outcome except `Failed`. A permanently `Rejected` item is therefore not re-evaluated until its change key changes. A **run-level cursor** (delta link, change-list token, watermark) is committed only when no item of the run is `Failed` (contract 4.2).
8. **After-ingest action** (file-server family only; see the connectors).

A failure of one item never fails the run or any registered document (SRC-C08). Item `reason` values are the contract 10.3 codes.

### 5.3 Idempotency model

| Term | Definition |
|---|---|
| `sourceExternalId` | Stable identity of the item inside the source (connector section). |
| change key | Value that changes when the item changes (connector section). Compared before download; stored per item. |
| `sourceExternalVersion` | The change key, or its version part as stated in each connector section (SharePoint `<id>\|<lastModifiedDateTime>`; OneDrive `cTag` (else `eTag`); Google Drive `headRevisionId` (else `md5Checksum`); shared folder and network drive `<contentSha256>\|<mtimeSeconds>`; SFTP `<path>\|<size>\|<mtimeSeconds>`; Azure Blob `ETag`; S3 `<ETag>\|<versionId>`; user channels `contentSha256`). Exposed on the document read model (contract 2.1) so a re-ingested modified item is distinguishable. Time unit is whole seconds, not ticks. |
| `contentHash` | SHA-256 of the file bytes. Duplicate = same tenant and same SHA-256 as an existing non-failed document (SR-03); detection is independent of the source. A ledger hit is honoured only while the referenced document still exists. |
| `SkippedUnchanged` | Change key equal to the stored one. No download (cursor/version-token skip). |
| `SkippedDuplicate` | Downloaded, but `contentHash` already belongs to a document of the tenant (hash skip). |
| changed item | Different change key and a new `contentHash`: **ingested as a new document**, never an overwrite (SR-03), carrying the same `sourceExternalId` and the new `sourceExternalVersion`; the earlier document is not touched. |

Changing a source's location fields clears its cursor; because duplicate detection is by `contentHash`, a cleared cursor cannot create duplicates (SRC-C07).

### 5.4 Run result and health

- `counts.discovered` = items that reached the change-key step; `ingested` = `Ingested`; `skipped` = `SkippedDuplicate` + `SkippedUnchanged` + `SkippedUnsupported`; `failed` = `Failed` + `Rejected`.
- Run status (contract 4.2): `counts.failed` = items `Failed` or `Rejected`; **the cursor commits when no item is `Failed`**; a run with any `Failed` item is `PartiallySucceeded`, or `Failed` when nothing was ingested; a run that fails before any item (authentication, enumeration) is `Failed`; no `Failed` item -> `Succeeded` (`Rejected` items alone do not change the status); `Cancelled` as above.
- Health (contract 2.2, SR-05): `Succeeded` and `PartiallySucceeded` count as success (`Healthy`; the failures are recorded in `health.lastError`); `Failed` is one failed attempt (`Degraded`, three in a row `Failed`). An empty folder is a `Succeeded` run with `discovered = 0` and leaves health `Healthy`.
- `health.lastError.code` is a contract 10.2 code; `summary` is the fixed single sentence for that code.

### 5.5 Timeouts, limits and event triggers

- Connect timeout 30 s, per-operation timeout 60 s, run time limit 60 minutes (platform constants, not configuration; Choice C-22). The settle time before a file is read is the field `minFileAgeSeconds` (default 30), not a constant.
- **Notification triggers are deferred.** The inbound route (`POST /sources/{sourceId}/events`) and the event halves of SRC-SP06, SRC-AB03 and SRC-S303 are specified in contract 8.9 and deferred in Phase 1: every connector declares `capabilities.eventTrigger = false`, polls only, and has no event field or event-secret role in its schema.
- File-server family: the connector never writes unless `afterIngest` is `Move` or `Delete`.
- Sources do not retry a failed run by themselves; transient item failures are retried up to 3 times inside the run (SR-04).

## 6. Shared behaviour of destinations

Contract sections 5, 7 and 11 apply unchanged; this section only fixes what the five connectors have in common.

| Topic | Rule |
|---|---|
| Eligibility | Data-bearing events only for `Completed` + `Approved` documents (DST-C04, 7.1); delivery never changes document state (DST-C10); order per document and destination is sequential (DST-C12). |
| Idempotency key | Contract 7.3: lower-case hex of `SHA-256(tenantId \| documentId \| approvalVersion \| connectorId \| mappingVersion \| eventType \| forceSequence)`; for non-data-bearing events (`webhook` only) `lifecycleSequence` replaces `approvalVersion`; `forceSequence` is `0` for a normal delivery and `+1` per forced re-delivery. `eventId` is the UUIDv5 of the key (SR-09). How each connector applies it: `rest-api` header `Idempotency-Key`; `webhook` stable `eventId`; `sql-database` natural-key tiebreaker column; `data-lake` object-key suffix; `analytics-platform` `_rowKey`. |
| Attempt outcome | `Succeeded`, `FailedRetryable`, `FailedPermanent` (contract 2.3). Retryable failures follow `retryPolicy`; a `FailedPermanent` attempt moves the delivery straight to `DeadLettered` (contract 2.3, SR-04), visible and manually retryable (DST-C07). |
| Transport status | `transportStatus`: `Http` (`rest-api`, `webhook`), `Sql` (`sql-database`), `ObjectStore` (`data-lake`), `Batch` (`analytics-platform`). |
| Redaction | Delivery detail keeps credential headers as `[redacted]`, bodies to 4 KiB, and masks values of mapped fields classified sensitive unless the rule has `mask: false` (contract 5.3, DST-C09). |
| Enable | Created `Disabled`; `Enabled` only after a passed test of the current `version` (DST-C03, contract 2.2); a change to `configuration` or `credentials` disables and re-requires the test. |
| Tenant kill-switch | With `IntegrationsOutboundEnabled = false` deliveries stay `Queued` (GAP-SEC-10). |
| Outbound guard | GAP-SEC-01 (with GAP-SEC-12, -15, -20) for `rest-api`, `webhook`, `analytics-platform`, every OAuth `tokenUrl`, `sql-database` hosts and the `data-lake` `endpointUrl`. Refusals are `EGRESS_BLOCKED`. URLs carry no query string or user-info. |
| Test | Never writes or sends business data (Choice C-21). |
| Overrides | `allowInsecureHttp` + `insecureHttpReason` (`rest-api`, `webhook`), `allowUnencryptedConnection` + `unencryptedConnectionReason` (`sql-database`, Gap G-21) and `verifyHostKey = false` + `hostKeyOverrideReason` (`sftp`): tenant administrator only, reason 10 to 500 characters, audited (contract SR-01, 9.2). |

## 7. Source connectors

### 7.1 Web upload (`web-upload`)

**Purpose.** Browser upload attributed to a named source record; `POST /documents/upload` stays the single-file front door and multi-file requests use `POST /integrations/batch-uploads` (contract 8.1).

**Requirements and task.** SRC-W01..W06, SRC-C01..C10, PIPE-04..06. Implementation and test task **T-201**. Direction: Source, category UserChannel. Capabilities: `{"pull":false,"push":true,"schedule":false,"eventTrigger":false,"dryRun":true}`.

#### 7.1.a Credential roles

_No credential roles._ This connector stores no secret reference (`credentialRoles: []`, request `credentials: {}`).

```json
[]
```

#### 7.1.b Configuration fields

| Field | Type | Req | Default | Validation | Widget | Group | Visibility | Help text (UI copy) |
|---|---|---|---|---|---|---|---|---|
| `maxFilesPerRequest` | integer | No | `20` | 1..50 | number | Limits | always | Most files accepted in one upload request. |
| `maxFileSizeMb` | integer | No | `50` | 1..100 | number | Limits | always | Larger files are rejected with FILE_TOO_LARGE. |
| `fileTypes` | array | No | `["pdf","docx","png","jpg","jpeg"]` | items string; 1..5 items; item enum: pdf, docx, png, jpg, jpeg | multiselect | Files | always | Only files with these extensions are accepted. |

#### 7.1.c `detail` composition

Format: `Up to {maxFilesPerRequest} files · {maxFileSizeMb} MB each`

Example: `Up to 20 files · 50 MB each`

#### 7.1.d Test checks (`checks[]`, in order)

| # | Check name | Passes when | Failure -> reason code (contract 10.2) |
|---|---|---|---|
| 1 | `Validate configuration` | Every value is inside its range and the platform whitelist covers `fileTypes`. | SCHEMA_MISMATCH: a value is outside the platform limits. |
| 2 | `Check document storage` | A zero-byte probe object is written to and removed from the tenant document store. | PERMISSION_DENIED: store not writable; DEPENDENCY_UNAVAILABLE: store unavailable. |
| 3 | `Check upload validation` | The shared validator (whitelist, content sniffing, malware scan) answers a self-test file. | SCAN_UNAVAILABLE: malware scanner unavailable; DEPENDENCY_UNAVAILABLE: validator unavailable. |

#### 7.1.e Idempotency and cursor

- `sourceExternalId` = the stored document's own id (`documentId`); `sourceExternalVersion` = the file's SHA-256 `contentSha256`; `sourceLocation` = `web-upload` (no external system).
- Duplicate key = tenant-scoped SHA-256 of the file content (contract 8.1 duplicate hash). A repeat is reported `Duplicate` and registers no document.
- No cursor: the source is push-only (`capabilities.pull = false`); `POST /sources/{id}/sync` returns `409 INT-STATE-INVALID`.

#### 7.1.f Security

- No credential roles: the caller is authenticated by the existing session or API-client token; `sourceConnectorId` is accepted only for a source of this tenant (`404` otherwise, C-08).
- Validation is identical to every other source (GAP-SEC-05): extension whitelist AND content sniffing AND content-type whitelist, non-empty, size limit, malware verdict, duplicate hash.
- A source record that is `Disabled` rejects uploads that name it with `409 INT-STATE-INVALID` (contract 4.2). The built-in `web-upload` source is provisioned on the tenant's first integration call, `Enabled`, `requiresTest = false`, and cannot be deleted (SR-06).
- Per-file reasons use the client-safe codes of contract 10.3 only; file contents are never logged (REL-08).

#### 7.1.g `configurationSchema`

Generated from the table in 7.1.b; `defaults` for the catalogue entry are the `default` values below (R-7).

```json
{
  "type": "object",
  "additionalProperties": false,
  "required": [],
  "properties": {
    "maxFilesPerRequest": {
      "type": "integer",
      "default": 20,
      "minimum": 1,
      "maximum": 50,
      "x-ui": {
        "label": "Files per upload",
        "helpText": "Most files accepted in one upload request.",
        "group": "Limits",
        "order": 1,
        "widget": "number"
      }
    },
    "maxFileSizeMb": {
      "type": "integer",
      "default": 50,
      "minimum": 1,
      "maximum": 100,
      "x-ui": {
        "label": "Maximum file size (MB)",
        "helpText": "Larger files are rejected with FILE_TOO_LARGE.",
        "group": "Limits",
        "order": 2,
        "widget": "number"
      }
    },
    "fileTypes": {
      "type": "array",
      "default": [
        "pdf",
        "docx",
        "png",
        "jpg",
        "jpeg"
      ],
      "items": {
        "type": "string",
        "enum": [
          "pdf",
          "docx",
          "png",
          "jpg",
          "jpeg"
        ]
      },
      "minItems": 1,
      "maxItems": 5,
      "x-ui": {
        "label": "File types",
        "helpText": "Only files with these extensions are accepted.",
        "group": "Files",
        "order": 3,
        "widget": "multiselect"
      }
    }
  }
}
```

#### 7.1.h Example `POST /api/v1/integrations/sources`

```json
{
  "name": "Finance web upload",
  "kind": "web-upload",
  "configuration": {
    "maxFilesPerRequest": 20,
    "maxFileSizeMb": 50,
    "fileTypes": [
      "pdf",
      "png",
      "jpg",
      "jpeg"
    ]
  },
  "credentials": {}
}
```

#### 7.1.i Failure modes the integration test must cover

- 21 files sent to a source with `maxFilesPerRequest = 20` -> whole request `400 INT-VALIDATION`, `field = files`, no document created.
- A 51 MB file in a batch of 3 -> that file `Rejected` `FILE_TOO_LARGE`, the other two `Accepted`.
- A `.exe` renamed to `.pdf` -> `Rejected` `UNSUPPORTED_FILE_TYPE` (content sniffing).
- The same PDF uploaded twice -> the second item is `Duplicate` and no second document exists (duplicate = same tenant and SHA-256 as an existing non-failed document, SR-03).
- `dryRun = true` with 2 valid files -> `DryRunValid` x2, repository document count unchanged.

### 7.2 Batch upload (`batch-upload`)

**Purpose.** Multi-file and zip upload through `POST /integrations/batch-uploads` with a per-file outcome report (contract 8.1).

**Requirements and task.** SRC-B01..B06, SRC-C01..C10, PIPE-05. Implementation and test task **T-202**. Direction: Source, category UserChannel. Capabilities: `{"pull":false,"push":true,"schedule":false,"eventTrigger":false,"dryRun":true}`.

#### 7.2.a Credential roles

_No credential roles._ This connector stores no secret reference (`credentialRoles: []`, request `credentials: {}`).

```json
[]
```

#### 7.2.b Configuration fields

| Field | Type | Req | Default | Validation | Widget | Group | Visibility | Help text (UI copy) |
|---|---|---|---|---|---|---|---|---|
| `maxFilesPerRequest` | integer | No | `100` | 1..500 | number | Limits | always | Most files accepted in one batch request. |
| `maxFileSizeMb` | integer | No | `50` | 1..100 | number | Limits | always | Larger files, and larger entries inside a zip, are rejected with FILE_TOO_LARGE. |
| `fileTypes` | array | No | `["pdf","docx","png","jpg","jpeg"]` | items string; 1..5 items; item enum: pdf, docx, png, jpg, jpeg | multiselect | Files | always | Only files and zip entries with these extensions are accepted. |
| `allowArchiveExpansion` | boolean | No | `false` | - | toggle | Files | always | Let a batch request expand .zip files into their entries. |
| `archiveMaxEntries` | integer | No | `500` | 1..500 | number | Files | showWhen `allowArchiveExpansion` = `true`; advanced | A zip with more entries is rejected with ARCHIVE_LIMIT_EXCEEDED. |
| `archiveMaxExpandedMb` | integer | No | `200` | 1..200 | number | Files | showWhen `allowArchiveExpansion` = `true`; advanced | A zip that expands beyond this total is rejected with ARCHIVE_LIMIT_EXCEEDED. |
| `archiveMaxRatio` | integer | No | `100` | 1..100 | number | Files | showWhen `allowArchiveExpansion` = `true`; advanced | A zip entry that expands more than this many times its size is rejected with ARCHIVE_LIMIT_EXCEEDED. |

#### 7.2.c `detail` composition

Format: `Up to {maxFilesPerRequest} files · {maxFileSizeMb} MB each`

Example: `Up to 100 files · 50 MB each`

#### 7.2.d Test checks (`checks[]`, in order)

| # | Check name | Passes when | Failure -> reason code (contract 10.2) |
|---|---|---|---|
| 1 | `Validate configuration` | Every value is inside its range and the platform whitelist covers `fileTypes`. | SCHEMA_MISMATCH: a value is outside the platform limits. |
| 2 | `Check document storage` | A zero-byte probe object is written to and removed from the tenant document store. | PERMISSION_DENIED: store not writable; DEPENDENCY_UNAVAILABLE: store unavailable. |
| 3 | `Check upload validation` | The shared validator and the archive extractor answer a self-test file. | SCAN_UNAVAILABLE: malware scanner unavailable; DEPENDENCY_UNAVAILABLE: validator or temp directory unavailable. |

#### 7.2.e Idempotency and cursor

- `sourceExternalId` = `<batchId>/<index>` (`index` is the 0-based position in the request; archive entries use the same index space in entry order); `sourceExternalVersion` = the file's SHA-256 `contentSha256`; `sourceLocation` = the item `fileName` (`archive.zip/entry.pdf` for entries).
- Duplicate key = tenant-scoped SHA-256 of the file content. A repeat inside the same batch or an earlier one is `Duplicate`.
- No cursor: push-only. `dryRun = true` stores nothing and writes no duplicate-hash record.

#### 7.2.f Security

- Archive limits (contract 8.1, GAP-SEC-03, GAP-SEC-19) are hard caps; the per-source `archive*` fields can only lower them. Limits apply to actual decompressed bytes with abort (not declared sizes); encrypted, symlink and duplicate-name entries are rejected; the request is streamed, never buffered, and capped by `maxRequestMb` (default 500).
- Entry names containing `..`, an absolute path, a drive letter, a NUL or a backslash escape are `Rejected` `PATH_TRAVERSAL`; nested archives are `Rejected` `NESTED_ARCHIVE`; temp files live in a tenant-scoped directory removed on completion or failure.
- The CSV report neutralises cells beginning `=`, `+`, `-`, `@`, tab or carriage return (GAP-SEC-04).
- `expandArchives = true` on a source with `allowArchiveExpansion = false` is `400 INT-VALIDATION`, `field = expandArchives`.

#### 7.2.g `configurationSchema`

Generated from the table in 7.2.b; `defaults` for the catalogue entry are the `default` values below (R-7).

```json
{
  "type": "object",
  "additionalProperties": false,
  "required": [],
  "properties": {
    "maxFilesPerRequest": {
      "type": "integer",
      "default": 100,
      "minimum": 1,
      "maximum": 500,
      "x-ui": {
        "label": "Files per batch",
        "helpText": "Most files accepted in one batch request.",
        "group": "Limits",
        "order": 1,
        "widget": "number"
      }
    },
    "maxFileSizeMb": {
      "type": "integer",
      "default": 50,
      "minimum": 1,
      "maximum": 100,
      "x-ui": {
        "label": "Maximum file size (MB)",
        "helpText": "Larger files, and larger entries inside a zip, are rejected with FILE_TOO_LARGE.",
        "group": "Limits",
        "order": 2,
        "widget": "number"
      }
    },
    "fileTypes": {
      "type": "array",
      "default": [
        "pdf",
        "docx",
        "png",
        "jpg",
        "jpeg"
      ],
      "items": {
        "type": "string",
        "enum": [
          "pdf",
          "docx",
          "png",
          "jpg",
          "jpeg"
        ]
      },
      "minItems": 1,
      "maxItems": 5,
      "x-ui": {
        "label": "File types",
        "helpText": "Only files and zip entries with these extensions are accepted.",
        "group": "Files",
        "order": 3,
        "widget": "multiselect"
      }
    },
    "allowArchiveExpansion": {
      "type": "boolean",
      "default": false,
      "x-ui": {
        "label": "Allow zip files",
        "helpText": "Let a batch request expand .zip files into their entries.",
        "group": "Files",
        "order": 4,
        "widget": "toggle"
      }
    },
    "archiveMaxEntries": {
      "type": "integer",
      "default": 500,
      "minimum": 1,
      "maximum": 500,
      "x-ui": {
        "label": "Zip: most entries",
        "helpText": "A zip with more entries is rejected with ARCHIVE_LIMIT_EXCEEDED.",
        "group": "Files",
        "order": 5,
        "widget": "number",
        "showWhen": {
          "field": "allowArchiveExpansion",
          "equals": true
        },
        "advanced": true
      }
    },
    "archiveMaxExpandedMb": {
      "type": "integer",
      "default": 200,
      "minimum": 1,
      "maximum": 200,
      "x-ui": {
        "label": "Zip: most expanded size (MB)",
        "helpText": "A zip that expands beyond this total is rejected with ARCHIVE_LIMIT_EXCEEDED.",
        "group": "Files",
        "order": 6,
        "widget": "number",
        "showWhen": {
          "field": "allowArchiveExpansion",
          "equals": true
        },
        "advanced": true
      }
    },
    "archiveMaxRatio": {
      "type": "integer",
      "default": 100,
      "minimum": 1,
      "maximum": 100,
      "x-ui": {
        "label": "Zip: highest compression ratio",
        "helpText": "A zip entry that expands more than this many times its size is rejected with ARCHIVE_LIMIT_EXCEEDED.",
        "group": "Files",
        "order": 7,
        "widget": "number",
        "showWhen": {
          "field": "allowArchiveExpansion",
          "equals": true
        },
        "advanced": true
      }
    }
  }
}
```

#### 7.2.h Example `POST /api/v1/integrations/sources`

```json
{
  "name": "Month-end invoice batch",
  "kind": "batch-upload",
  "configuration": {
    "maxFilesPerRequest": 100,
    "maxFileSizeMb": 50,
    "fileTypes": [
      "pdf",
      "docx",
      "png",
      "jpg",
      "jpeg"
    ],
    "allowArchiveExpansion": true,
    "archiveMaxEntries": 500,
    "archiveMaxExpandedMb": 200,
    "archiveMaxRatio": 100
  },
  "credentials": {}
}
```

#### 7.2.i Failure modes the integration test must cover

- 101 files to a source with `maxFilesPerRequest = 100` -> `400 INT-VALIDATION`, `field = files`.
- A zip with entry `../../etc/passwd.pdf` -> that entry `Rejected` `PATH_TRAVERSAL`; sibling entries `Accepted`.
- A zip containing a zip -> inner archive `Rejected` `NESTED_ARCHIVE`.
- A 100:1+ ratio zip bomb -> `Rejected` `ARCHIVE_LIMIT_EXCEEDED` before the expanded size passes `archiveMaxExpandedMb`.
- Batch of 3 with one empty file -> batch `CompletedWithErrors`, report CSV lists `EMPTY_FILE` for index 1, a cell beginning `=` is written as `'=...`.

### 7.3 Mobile upload (`mobile-upload`)

**Purpose.** Policy and defaults for issued, time-limited upload links (contract 6.3, 8.7). Links are issued under this source; a tenant has at most one `mobile-upload` source.

**Requirements and task.** SRC-M01..M06, SRC-C01..C10, TEN-06. Implementation and test task **T-203**. Direction: Source, category UserChannel. Capabilities: `{"pull":false,"push":true,"schedule":false,"eventTrigger":false,"dryRun":false}`.

#### 7.3.a Credential roles

_No credential roles._ This connector stores no secret reference (`credentialRoles: []`, request `credentials: {}`).

```json
[]
```

#### 7.3.b Configuration fields

| Field | Type | Req | Default | Validation | Widget | Group | Visibility | Help text (UI copy) |
|---|---|---|---|---|---|---|---|---|
| `defaultExpiryMinutes` | integer | No | `60` | 5..10080 | number | Links | always | Lifetime pre-filled when a link is issued. |
| `maxExpiryMinutes` | integer | No | `10080` | 5..10080; `>= defaultExpiryMinutes` | number | Links | always | No link can be issued for longer than this. |
| `defaultMaxUses` | integer | No | `1` | 1..100 | number | Links | always | Number of uploads pre-filled when a link is issued. |
| `maxUsesCap` | integer | No | `100` | 1..100; `>= defaultMaxUses` | number | Links | always | No link can be issued for more uploads than this. |
| `maxFileSizeMb` | integer | No | `25` | 1..100 | number | Limits | always | Default and ceiling for the size of one uploaded file. |
| `fileTypes` | array | No | `["pdf","png","jpg","jpeg"]` | items string; 1..4 items; item enum: pdf, png, jpg, jpeg | multiselect | Files | always | File types a link accepts; phone photos are JPEG or PNG. |
| `allowCameraCapture` | boolean | No | `true` | - | toggle | Files | always | Show a take-photo button on the upload page. |
| `requireSupplierReference` | boolean | No | `false` | - | toggle | Links | always | A link cannot be issued without a supplier reference. |

#### 7.3.c `detail` composition

Format: `Links: {defaultExpiryMinutes} min · {defaultMaxUses} use(s) · {maxFileSizeMb} MB each`

Example: `Links: 60 min · 1 use · 25 MB each`

#### 7.3.d Test checks (`checks[]`, in order)

| # | Check name | Passes when | Failure -> reason code (contract 10.2) |
|---|---|---|---|
| 1 | `Validate configuration` | Defaults do not exceed their caps and `fileTypes` is inside the mobile whitelist. | SCHEMA_MISMATCH: `defaultExpiryMinutes > maxExpiryMinutes` or `defaultMaxUses > maxUsesCap`. |
| 2 | `Check document storage` | A zero-byte probe object is written to and removed from the tenant document store. | PERMISSION_DENIED: store not writable; DEPENDENCY_UNAVAILABLE: store unavailable. |
| 3 | `Check public route` | The public upload route answers a token-less `GET` with `401 { "error": "LINK_INVALID" }` (route reachable, no data returned). | DEPENDENCY_UNAVAILABLE: route not reachable from the platform. |

#### 7.3.e Idempotency and cursor

- `sourceExternalId` = `linkId` (contract 8.7); `sourceLocation` = the link's `supplierReference` (null when none; SR-14); `sourceExternalVersion` = the file's SHA-256 `contentSha256`.
- Duplicate key = tenant-scoped SHA-256 of the file content (SR-03). A duplicate is answered `422 { "error": "FILE_REJECTED", "reason": null }` (no hash oracle, GAP-SEC-18, contract 8.7), creates no document and does **not** decrement `remainingUses`.
- Replay: an optional `Idempotency-Key` header (client GUID per file attempt) makes a repeat for the same link within 24 h return the original `201` body without a second document or a second decrement (contract 8.7; replay store persisted per link, GAP-SEC-18).
- No cursor: push-only.

#### 7.3.f Security

- Token, fragment transport, hashing, constant-time compare, rate limits, CORS and audit are exactly contract 6.3, 8.7 and GAP-SEC-02/18 (token verified before the body is read, 1 MiB pre-authentication cap, link `url` built from `Integrations:AppBaseUrl`); this source adds only the defaults and ceilings above.
- The link grants upload only (SRC-M02, TEN-06): no route under `/integrations` or `/documents` accepts the upload token.
- A link request above `maxExpiryMinutes`, `maxUsesCap` or `maxFileSizeMb` is `400 INT-VALIDATION` (`field = expiresInMinutes | maxUses | maxFileSizeMb`).
- At most one `mobile-upload` source per tenant (a second create is `409 INT-STATE-INVALID`, contract 8.10). While it is `Disabled` every public route answers `410 { "error": "LINK_REVOKED" }` and issuing a link is `409 INT-STATE-INVALID`; links keep their status and work again when it is re-enabled.
- Uploaded content passes the same validator as every source, including content sniffing: a file whose sniffed type is outside `fileTypes` (the mobile whitelist is `pdf, png, jpg, jpeg`) is `415 UNSUPPORTED_FILE_TYPE`.

#### 7.3.g `configurationSchema`

Generated from the table in 7.3.b; `defaults` for the catalogue entry are the `default` values below (R-7).

```json
{
  "type": "object",
  "additionalProperties": false,
  "required": [],
  "properties": {
    "defaultExpiryMinutes": {
      "type": "integer",
      "default": 60,
      "minimum": 5,
      "maximum": 10080,
      "x-ui": {
        "label": "Default link lifetime (minutes)",
        "helpText": "Lifetime pre-filled when a link is issued.",
        "group": "Links",
        "order": 1,
        "widget": "number"
      }
    },
    "maxExpiryMinutes": {
      "type": "integer",
      "default": 10080,
      "minimum": 5,
      "maximum": 10080,
      "x-ui": {
        "label": "Longest link lifetime (minutes)",
        "helpText": "No link can be issued for longer than this.",
        "group": "Links",
        "order": 2,
        "widget": "number"
      }
    },
    "defaultMaxUses": {
      "type": "integer",
      "default": 1,
      "minimum": 1,
      "maximum": 100,
      "x-ui": {
        "label": "Default uses per link",
        "helpText": "Number of uploads pre-filled when a link is issued.",
        "group": "Links",
        "order": 3,
        "widget": "number"
      }
    },
    "maxUsesCap": {
      "type": "integer",
      "default": 100,
      "minimum": 1,
      "maximum": 100,
      "x-ui": {
        "label": "Most uses per link",
        "helpText": "No link can be issued for more uploads than this.",
        "group": "Links",
        "order": 4,
        "widget": "number"
      }
    },
    "maxFileSizeMb": {
      "type": "integer",
      "default": 25,
      "minimum": 1,
      "maximum": 100,
      "x-ui": {
        "label": "Maximum file size (MB)",
        "helpText": "Default and ceiling for the size of one uploaded file.",
        "group": "Limits",
        "order": 5,
        "widget": "number"
      }
    },
    "fileTypes": {
      "type": "array",
      "default": [
        "pdf",
        "png",
        "jpg",
        "jpeg"
      ],
      "items": {
        "type": "string",
        "enum": [
          "pdf",
          "png",
          "jpg",
          "jpeg"
        ]
      },
      "minItems": 1,
      "maxItems": 4,
      "x-ui": {
        "label": "File types",
        "helpText": "File types a link accepts; phone photos are JPEG or PNG.",
        "group": "Files",
        "order": 6,
        "widget": "multiselect"
      }
    },
    "allowCameraCapture": {
      "type": "boolean",
      "default": true,
      "x-ui": {
        "label": "Offer camera capture",
        "helpText": "Show a take-photo button on the upload page.",
        "group": "Files",
        "order": 7,
        "widget": "toggle"
      }
    },
    "requireSupplierReference": {
      "type": "boolean",
      "default": false,
      "x-ui": {
        "label": "Require a supplier reference",
        "helpText": "A link cannot be issued without a supplier reference.",
        "group": "Links",
        "order": 8,
        "widget": "toggle"
      }
    }
  }
}
```

#### 7.3.h Example `POST /api/v1/integrations/sources`

```json
{
  "name": "Supplier mobile uploads",
  "kind": "mobile-upload",
  "configuration": {
    "defaultExpiryMinutes": 60,
    "maxExpiryMinutes": 1440,
    "defaultMaxUses": 1,
    "maxUsesCap": 10,
    "maxFileSizeMb": 25,
    "fileTypes": [
      "pdf",
      "png",
      "jpg",
      "jpeg"
    ],
    "allowCameraCapture": true,
    "requireSupplierReference": true
  },
  "credentials": {}
}
```

#### 7.3.i Failure modes the integration test must cover

- Issue a link with `expiresInMinutes = 10080` when `maxExpiryMinutes = 1440` -> `400 INT-VALIDATION`.
- Upload with an expired link -> `410`, `{ "error": "LINK_EXPIRED" }`, nothing registered; with a revoked link -> `410 LINK_REVOKED`; a used-up link -> `409 LINK_EXHAUSTED`; a wrong token -> `401 LINK_INVALID`; over the rate limit -> `429 RATE_LIMITED` with `Retry-After`.
- Two concurrent uploads on a `maxUses = 1` link -> exactly one `201`, the other `409`.
- A 26 MB file on a 25 MB link -> `413 FILE_TOO_LARGE`, `remainingUses` unchanged; a `.docx` -> `415 UNSUPPORTED_FILE_TYPE`; the same file uploaded twice -> second is `422 FILE_REJECTED`, `remainingUses` unchanged and no second document.
- Retry with the same `Idempotency-Key` after a lost response -> the original `201` body, one document, one decrement.
- Every rejected request writes an `integration.uploadlink.rejected` audit event with link id, IP and user agent; no response body contains tenant data.

### 7.4 SharePoint (`sharepoint`)

**Purpose.** Pull documents from a SharePoint document-library folder through Microsoft Graph with application-only permissions.

**Requirements and task.** SRC-SP01..SP07, SRC-C01..C10 (SRC-SP06 event trigger: specified in contract 8.9, deferred). Implementation and test task **T-209**. Direction: Source, category Storage. Capabilities: `{"pull":true,"push":false,"schedule":true,"eventTrigger":false,"dryRun":false}`.

#### 7.4.a Credential roles

| Role | Label | Req | Allowed variable types | Needed when |
|---|---|---|---|---|
| `secretVariableName` | Client secret | Yes | `secret` | always |

```json
[
  {
    "name": "secretVariableName",
    "label": "Client secret",
    "required": true,
    "variableTypes": [
      "secret"
    ]
  }
]
```

#### 7.4.b Configuration fields

| Field | Type | Req | Default | Validation | Widget | Group | Visibility | Help text (UI copy) |
|---|---|---|---|---|---|---|---|---|
| `authMode` | string | No | `"Application"` | enum: Application, Delegated; `Delegated` is not available in Phase 1 (contract 8.11): it is rendered disabled ("Not available yet") and the server rejects it with `400 INT-VALIDATION`, `field = configuration.authMode`. | select | Authentication | disabled values: `Delegated` | Application uses app-only permissions. Delegated (signed-in user) is not available yet. |
| `directoryTenantId` | string | Yes | none | length 0..253; pattern `^(?:[0-9a-fA-F]{8}(?:-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}\|[A-Za-z0-9][A-Za-z0-9.\-]{1,250}\.[A-Za-z]{2,})$` | text | Authentication | always | Directory (tenant) id or primary domain of the Microsoft 365 tenant. |
| `clientId` | string | Yes | none | pattern `^[0-9a-fA-F]{8}(?:-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}$` | text | Authentication | always | Client id of the app registration used to read SharePoint. |
| `siteId` | string | Yes | none | length 0..300; pattern `^[A-Za-z0-9][A-Za-z0-9\-]*\.sharepoint\.com,[0-9a-fA-F]{8}(?:-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12},[0-9a-fA-F]{8}(?:-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}$` | text | Location | always | Graph site id in the form hostname,site-collection-guid,web-guid. |
| `driveId` | string | No | `""` | length 0..210; pattern `^$\|^b![A-Za-z0-9_\-]{10,200}$` | text | Location | always | Graph drive id of the library; leave empty for the site's default library. |
| `folderPath` | string | Yes | none | length 0..400; pattern `^/(?!.*\.\.)[^\\:*?"<>\|]{0,399}$` | folderPath | Location | always | Folder to read, starting with /; the first segment may be the library name, for example /Shared Documents/Invoices. |
| `includeSubfolders` | boolean | No | `false` | - | toggle | Location | always | Also read documents in folders below the one selected. |
| `maxDepth` | integer | No | `5` | 1..20 | number | Location | showWhen `includeSubfolders` = `true` | How many folder levels below the selected folder are read. |
| `fileTypes` | array | No | `["pdf","docx","png","jpg","jpeg"]` | items string; 1..5 items; item enum: pdf, docx, png, jpg, jpeg | multiselect | Files | always | Only files with these extensions are ingested; other files are skipped. |
| `fileNameFilter` | string | No | `"*"` | length 1..200; pattern `^[A-Za-z0-9 _.\-*?()]{1,200}$`; matched by a linear-time glob matcher (GAP-SEC-22) | text | Files | advanced | Only file names matching this pattern are ingested; * matches any characters and ? matches one. |
| `maxFileSizeMb` | integer | No | `50` | 1..100 | number | Files | always | Larger files are rejected with FILE_TOO_LARGE. |
| `scheduleEnabled` | boolean | No | `true` | - | toggle | Schedule | always | Check for new documents automatically; turn off to sync only with Sync now. |
| `scheduleMinutes` | integer | No | `15` | 5..1440 | number | Schedule | showWhen `scheduleEnabled` = `true` | How often the source is checked for new or changed documents. |
| `maxItemsPerRun` | integer | No | `1000` | 1..10000 | number | Advanced | advanced | A run stops after this many new or changed files; the next run continues with the rest. |

#### 7.4.c `detail` composition

Format: `{siteHost} › {folderPath}`

Example: `contoso.sharepoint.com › /Shared Documents/Invoices`

#### 7.4.d Test checks (`checks[]`, in order)

| # | Check name | Passes when | Failure -> reason code (contract 10.2) |
|---|---|---|---|
| 1 | `Authenticate` | A Graph access token is acquired with client credentials. | AUTH_FAILED: bad secret, tenant or client id; CREDENTIAL_INVALID: the secret variable is missing or unusable; HOST_UNREACHABLE / DNS_FAILED / TLS_FAILED / TIMEOUT: `login.microsoftonline.com` not reachable. |
| 2 | `Resolve site` | `GET /sites/{siteId}` returns the site. | NOT_FOUND: no such site; PERMISSION_DENIED: the app has no grant on the site. |
| 3 | `Resolve folder` | The library (default or `driveId`) and `folderPath` resolve to a folder item. | NOT_FOUND: library or folder missing; PERMISSION_DENIED: read denied. |
| 4 | `List items` | Children of the folder are listed; the message states `N supported items found` (first 200 inspected). | PERMISSION_DENIED; RATE_LIMITED_BY_TARGET: 429/503; TIMEOUT. Zero supported items passes with `reasonCode = EMPTY_FOLDER` (SR-12). |

#### 7.4.e Idempotency and cursor

- `sourceExternalId` = the Graph `driveItem.id` (SRC-SP05). `sourceLocation` = the item `webUrl` (deep link).
- `sourceExternalVersion` = change key = `<driveItem.id>|<lastModifiedDateTime>` (SRC-SP04), stored per item. Equal to the stored key -> `SkippedUnchanged` with no download. A newer `lastModifiedDateTime` -> download, hash, and either `SkippedDuplicate` (hash known, SR-03) or `Ingested` as a **new document** with the same `sourceExternalId` and the new `sourceExternalVersion`.
- Enumeration = Graph `children` of the resolved folder (`$top=200`, `@odata.nextLink` followed), recursive to `maxDepth` when `includeSubfolders`. Oldest `lastModifiedDateTime` first, at most `maxItemsPerRun` new or changed items per run. The run-level watermark (greatest `lastModifiedDateTime` seen) is committed only when no item of the run is `Failed` (contract 4.2).
- Changing `siteId`, `driveId` or `folderPath` clears the per-item cursor; content-hash duplicate detection prevents duplicate documents after a clear.
- Event notifications (SRC-SP06) are specified in contract 8.9 and deferred: `eventTrigger = false`, polling only.

#### 7.4.f Security

- Application-only permissions (SRC-SP07). The connector requests the `.default` scope and uses read permissions only (`Sites.Selected` with a per-site read grant is recommended; `Files.Read.All` accepted); it never writes to SharePoint.
- `authMode = Delegated` is deferred (contract 8.11): it stays in the enum, is listed in `x-ui.disabledValues`, and the server rejects it with `400 INT-VALIDATION`, `field = configuration.authMode`. No refresh-token role, consent flag or consent flow exists in Phase 1.
- Fixed hosts only: `login.microsoftonline.com` and `graph.microsoft.com`; no tenant-supplied host is ever contacted, so the egress guard has nothing to decide (GAP-SEC-15: the HTTP client may still pin connections to the resolved IP through a connect callback, with TLS and SNI on the original name). `@odata.nextLink` must be an `https` URL on `graph.microsoft.com` and download URLs an `https` URL on `*.sharepoint.com`, otherwise the item fails `DOWNLOAD_FAILED`; redirects are not followed to other hosts.
- `siteId` must start with a `*.sharepoint.com` host (commercial cloud only in Phase 1, Choice C-07). Test doubles are injected through the connector's transport port, never through a configuration field such as an endpoint URL.
- The client secret is resolved at use time (GAP-SEC-06), held in memory for the token's lifetime only and never logged. `fileNameFilter` is matched by a linear-time glob matcher (GAP-SEC-22).

#### 7.4.g `configurationSchema`

Generated from the table in 7.4.b; `defaults` for the catalogue entry are the `default` values below (R-7).

```json
{
  "type": "object",
  "additionalProperties": false,
  "required": [
    "directoryTenantId",
    "clientId",
    "siteId",
    "folderPath"
  ],
  "properties": {
    "authMode": {
      "type": "string",
      "enum": [
        "Application",
        "Delegated"
      ],
      "default": "Application",
      "x-ui": {
        "label": "Access type",
        "helpText": "Application uses app-only permissions. Delegated (signed-in user) is not available yet.",
        "group": "Authentication",
        "order": 1,
        "widget": "select",
        "disabledValues": [
          "Delegated"
        ]
      }
    },
    "directoryTenantId": {
      "type": "string",
      "maxLength": 253,
      "pattern": "^(?:[0-9a-fA-F]{8}(?:-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}|[A-Za-z0-9][A-Za-z0-9.\\-]{1,250}\\.[A-Za-z]{2,})$",
      "x-ui": {
        "label": "Microsoft Entra tenant",
        "helpText": "Directory (tenant) id or primary domain of the Microsoft 365 tenant.",
        "placeholder": "contoso.onmicrosoft.com",
        "group": "Authentication",
        "order": 2,
        "widget": "text"
      }
    },
    "clientId": {
      "type": "string",
      "pattern": "^[0-9a-fA-F]{8}(?:-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}$",
      "x-ui": {
        "label": "Application (client) id",
        "helpText": "Client id of the app registration used to read SharePoint.",
        "group": "Authentication",
        "order": 3,
        "widget": "text"
      }
    },
    "siteId": {
      "type": "string",
      "maxLength": 300,
      "pattern": "^[A-Za-z0-9][A-Za-z0-9\\-]*\\.sharepoint\\.com,[0-9a-fA-F]{8}(?:-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12},[0-9a-fA-F]{8}(?:-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}$",
      "x-ui": {
        "label": "Site id",
        "helpText": "Graph site id in the form hostname,site-collection-guid,web-guid.",
        "placeholder": "contoso.sharepoint.com,5f2a9c1e-…,a1b2c3d4-…",
        "group": "Location",
        "order": 4,
        "widget": "text"
      }
    },
    "driveId": {
      "type": "string",
      "default": "",
      "maxLength": 210,
      "pattern": "^$|^b![A-Za-z0-9_\\-]{10,200}$",
      "x-ui": {
        "label": "Document library id",
        "helpText": "Graph drive id of the library; leave empty for the site's default library.",
        "group": "Location",
        "order": 5,
        "widget": "text"
      }
    },
    "folderPath": {
      "type": "string",
      "maxLength": 400,
      "pattern": "^/(?!.*\\.\\.)[^\\\\:*?\"<>|]{0,399}$",
      "x-ui": {
        "label": "Folder",
        "helpText": "Folder to read, starting with /; the first segment may be the library name, for example /Shared Documents/Invoices.",
        "placeholder": "/Shared Documents/Invoices",
        "group": "Location",
        "order": 6,
        "widget": "folderPath"
      }
    },
    "includeSubfolders": {
      "type": "boolean",
      "default": false,
      "x-ui": {
        "label": "Include subfolders",
        "helpText": "Also read documents in folders below the one selected.",
        "group": "Location",
        "order": 7,
        "widget": "toggle"
      }
    },
    "maxDepth": {
      "type": "integer",
      "default": 5,
      "minimum": 1,
      "maximum": 20,
      "x-ui": {
        "label": "Subfolder depth limit",
        "helpText": "How many folder levels below the selected folder are read.",
        "group": "Location",
        "order": 8,
        "widget": "number",
        "showWhen": {
          "field": "includeSubfolders",
          "equals": true
        }
      }
    },
    "fileTypes": {
      "type": "array",
      "default": [
        "pdf",
        "docx",
        "png",
        "jpg",
        "jpeg"
      ],
      "items": {
        "type": "string",
        "enum": [
          "pdf",
          "docx",
          "png",
          "jpg",
          "jpeg"
        ]
      },
      "minItems": 1,
      "maxItems": 5,
      "x-ui": {
        "label": "File types",
        "helpText": "Only files with these extensions are ingested; other files are skipped.",
        "group": "Files",
        "order": 9,
        "widget": "multiselect"
      }
    },
    "fileNameFilter": {
      "type": "string",
      "default": "*",
      "minLength": 1,
      "maxLength": 200,
      "pattern": "^[A-Za-z0-9 _.\\-*?()]{1,200}$",
      "x-ui": {
        "label": "File name filter",
        "helpText": "Only file names matching this pattern are ingested; * matches any characters and ? matches one.",
        "group": "Files",
        "order": 10,
        "widget": "text",
        "advanced": true
      }
    },
    "maxFileSizeMb": {
      "type": "integer",
      "default": 50,
      "minimum": 1,
      "maximum": 100,
      "x-ui": {
        "label": "Maximum file size (MB)",
        "helpText": "Larger files are rejected with FILE_TOO_LARGE.",
        "group": "Files",
        "order": 11,
        "widget": "number"
      }
    },
    "scheduleEnabled": {
      "type": "boolean",
      "default": true,
      "x-ui": {
        "label": "Run on a schedule",
        "helpText": "Check for new documents automatically; turn off to sync only with Sync now.",
        "group": "Schedule",
        "order": 12,
        "widget": "toggle"
      }
    },
    "scheduleMinutes": {
      "type": "integer",
      "default": 15,
      "minimum": 5,
      "maximum": 1440,
      "x-ui": {
        "label": "Check every (minutes)",
        "helpText": "How often the source is checked for new or changed documents.",
        "group": "Schedule",
        "order": 13,
        "widget": "number",
        "showWhen": {
          "field": "scheduleEnabled",
          "equals": true
        }
      }
    },
    "maxItemsPerRun": {
      "type": "integer",
      "default": 1000,
      "minimum": 1,
      "maximum": 10000,
      "x-ui": {
        "label": "Maximum items per run",
        "helpText": "A run stops after this many new or changed files; the next run continues with the rest.",
        "group": "Advanced",
        "order": 14,
        "widget": "number",
        "advanced": true
      }
    }
  }
}
```

#### 7.4.h Example `POST /api/v1/integrations/sources`

```json
{
  "name": "Finance SharePoint",
  "kind": "sharepoint",
  "configuration": {
    "authMode": "Application",
    "directoryTenantId": "contoso.onmicrosoft.com",
    "clientId": "0b9f6a6e-3c2d-4e8b-9a41-7d5c2e1f8a90",
    "siteId": "contoso.sharepoint.com,5f2a9c1e-7b34-4d6a-9a52-0c8e1f3b7d44,a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d",
    "driveId": "",
    "folderPath": "/Shared Documents/Invoices",
    "includeSubfolders": true,
    "maxDepth": 5,
    "fileTypes": [
      "pdf",
      "docx",
      "png",
      "jpg",
      "jpeg"
    ],
    "fileNameFilter": "*",
    "maxFileSizeMb": 50,
    "scheduleEnabled": true,
    "scheduleMinutes": 15,
    "maxItemsPerRun": 1000
  },
  "credentials": {
    "secretVariableName": "SHAREPOINT_CLIENT_SECRET"
  }
}
```

#### 7.4.i Failure modes the integration test must cover

- Wrong client secret -> test `Failed` at `Authenticate`, `reasonCode = AUTH_FAILED`, top-level `reason = AUTH_FAILED`, message is the fixed sentence (no Microsoft error body).
- Second sync with no change -> run `Succeeded`, `ingested = 0`, every item `SkippedUnchanged`, no download requested (assert via test-double call count; the double is injected through the connector's transport port, never through configuration).
- A file saved again with different content -> change key changes, item `Ingested` as a new document with a new `sourceExternalVersion`; a file touched with identical content -> `SkippedDuplicate`.
- Graph answers `429` with `Retry-After: 5` -> the run waits at least 5 s and finishes `Succeeded`; the response body never appears in `health.lastError`.
- A `.docx` in the folder is `Ingested` (whitelisted); a `.xlsx` -> `SkippedUnsupported`; a 0-byte `.pdf` -> `Rejected` `EMPTY_FILE`.
- One item `Failed` (`DOWNLOAD_FAILED`) and others ingested -> run `PartiallySucceeded`, counts `failed = 1`, the run-level cursor does **not** advance, health `Healthy` with `lastError` set (SR-05).
- `authMode = Delegated` -> `400 INT-VALIDATION`, `field = configuration.authMode`; the catalogue schema lists it in `x-ui.disabledValues`.
- Secret variable deleted after the connection was saved -> test `Failed` at `Authenticate`, `CREDENTIAL_INVALID`.

### 7.5 OneDrive (`onedrive`)

**Purpose.** Pull documents from a OneDrive for Business folder through Microsoft Graph with delta-token incremental sync.

**Requirements and task.** SRC-OD01..OD05, SRC-C01..C10. Implementation and test task **T-210**. Direction: Source, category Storage. Capabilities: `{"pull":true,"push":false,"schedule":true,"eventTrigger":false,"dryRun":false}`.

#### 7.5.a Credential roles

| Role | Label | Req | Allowed variable types | Needed when |
|---|---|---|---|---|
| `secretVariableName` | Client secret | Yes | `secret` | always |

```json
[
  {
    "name": "secretVariableName",
    "label": "Client secret",
    "required": true,
    "variableTypes": [
      "secret"
    ]
  }
]
```

#### 7.5.b Configuration fields

| Field | Type | Req | Default | Validation | Widget | Group | Visibility | Help text (UI copy) |
|---|---|---|---|---|---|---|---|---|
| `accountType` | string | No | `"Business"` | enum: Business, Personal; `Personal` is not available in Phase 1 (contract 8.11): it is rendered disabled ("Not available yet") and the server rejects it with `400 INT-VALIDATION`, `field = configuration.accountType`. | select | Authentication | disabled values: `Personal` | Business is the Microsoft 365 work or school OneDrive. Personal (consumer) drives are not available yet. |
| `authMode` | string | No | `"Application"` | enum: Application, Delegated; `Delegated` is not available in Phase 1 (contract 8.11): it is rendered disabled ("Not available yet") and the server rejects it with `400 INT-VALIDATION`, `field = configuration.authMode`. | select | Authentication | disabled values: `Delegated` | Application uses app-only permissions. Delegated (signed-in user) is not available yet. |
| `directoryTenantId` | string | Yes | none | length 0..253; pattern `^(?:[0-9a-fA-F]{8}(?:-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}\|[A-Za-z0-9][A-Za-z0-9.\-]{1,250}\.[A-Za-z]{2,})$` | text | Authentication | always | Directory (tenant) id or primary domain of the Microsoft 365 tenant. |
| `clientId` | string | Yes | none | pattern `^[0-9a-fA-F]{8}(?:-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}$` | text | Authentication | always | Client id of the app registration used to read OneDrive. |
| `driveId` | string | Yes | none | length 0..200; pattern `^[A-Za-z0-9!_\-]{8,200}$` | text | Location | always | Graph drive id of the OneDrive to read. |
| `externalShare` | boolean | No | `false` | - | toggle | Location | always | Turn on for a supplier folder shared with you from another tenant (B2B sharing). |
| `folderPath` | string | Yes* | none | length 0..400; pattern `^/(?!.*\.\.)[^\\:*?"<>\|]{0,399}$` | folderPath | Location | showWhen `externalShare` = `false` | Folder to read, starting with /. |
| `folderItemId` | string | Yes* | none | length 0..200; pattern `^[A-Za-z0-9!_\-]{8,200}$` | text | Location | showWhen `externalShare` = `true` | Item id of the shared folder, from the sharing invitation. |
| `includeSubfolders` | boolean | No | `false` | - | toggle | Location | always | Also read documents in folders below the one selected. |
| `maxDepth` | integer | No | `5` | 1..20 | number | Location | showWhen `includeSubfolders` = `true` | How many folder levels below the selected folder are read. |
| `fileTypes` | array | No | `["pdf","docx","png","jpg","jpeg"]` | items string; 1..5 items; item enum: pdf, docx, png, jpg, jpeg | multiselect | Files | always | Only files with these extensions are ingested; other files are skipped. |
| `fileNameFilter` | string | No | `"*"` | length 1..200; pattern `^[A-Za-z0-9 _.\-*?()]{1,200}$`; matched by a linear-time glob matcher (GAP-SEC-22) | text | Files | advanced | Only file names matching this pattern are ingested; * matches any characters and ? matches one. |
| `maxFileSizeMb` | integer | No | `50` | 1..100 | number | Files | always | Larger files are rejected with FILE_TOO_LARGE. |
| `scheduleEnabled` | boolean | No | `true` | - | toggle | Schedule | always | Check for new documents automatically; turn off to sync only with Sync now. |
| `scheduleMinutes` | integer | No | `15` | 5..1440 | number | Schedule | showWhen `scheduleEnabled` = `true` | How often the source is checked for new or changed documents. |
| `maxItemsPerRun` | integer | No | `1000` | 1..10000 | number | Advanced | advanced | A run stops after this many new or changed files; the next run continues with the rest. |

#### 7.5.c `detail` composition

Format: `OneDrive › {folderPath}  |  OneDrive › external share when `externalShare = true``

Example: `OneDrive › /Invoices`

#### 7.5.d Test checks (`checks[]`, in order)

| # | Check name | Passes when | Failure -> reason code (contract 10.2) |
|---|---|---|---|
| 1 | `Authenticate` | A Graph access token is acquired with client credentials. | AUTH_FAILED: bad secret, tenant or client id; CREDENTIAL_INVALID: the secret variable is missing or unusable; HOST_UNREACHABLE / DNS_FAILED / TLS_FAILED / TIMEOUT. |
| 2 | `Resolve drive` | `GET /drives/{driveId}` returns the drive. | NOT_FOUND: no such drive; PERMISSION_DENIED: no access. |
| 3 | `Resolve folder` | `folderPath` (or `folderItemId` for an external share) resolves to a folder item. | NOT_FOUND; PERMISSION_DENIED. |
| 4 | `List items` | Children are listed; message states `N supported items found` (first 200 inspected). | PERMISSION_DENIED; RATE_LIMITED_BY_TARGET; TIMEOUT. Zero supported items passes with `reasonCode = EMPTY_FOLDER`. |
| 5 | `Acquire delta token` | Not run when `externalShare = true`. `delta?token=latest` returns a delta link that is stored as the starting cursor. | PERMISSION_DENIED; TARGET_REJECTED: delta unsupported for this drive. |

#### 7.5.e Idempotency and cursor

- `sourceExternalId` = Graph `driveItem.id` (SRC-OD04); `sourceLocation` = item `webUrl`.
- `sourceExternalVersion` = change key = `<driveItem.id>|<cTag>`, using `eTag` when Graph returns no `cTag` (`cTag` changes with content, `eTag` also with metadata); only the `cTag`/`eTag` part is the version stored on the document. Equal key -> `SkippedUnchanged`; a changed key follows the SharePoint rule (`SkippedDuplicate` or a new document).
- First run: enumerate the folder tree (bounded by `maxDepth`), after first storing `delta?token=latest` so nothing changed during enumeration is missed. Later runs: follow the stored delta link; the delta result is filtered to the configured folder subtree by `parentReference.path`; deleted items are ignored (nothing is removed from Bold IDP). The new delta link is committed only when no item of the run is `Failed` (contract 4.2) and every page of the delta set was processed; otherwise the old link is kept and the next run repeats the delta.
- `externalShare = true` never uses delta (Choice C-05): it uses children enumeration with the same per-item change key; the run-level cursor is the per-item table.
- A `410 resyncRequired` from Graph discards the delta link and repeats the first-run enumeration; no duplicates arise because of the change-key and hash checks. Changing `driveId`, `folderPath`, `folderItemId` or `externalShare` clears the cursor and delta link.

#### 7.5.f Security

- Same Microsoft identity foundation as SharePoint (SRC-OD01): fixed hosts, application permissions with read access only (`Files.Read.All`), host-allow-listed `nextLink` and download URLs, secret resolved at use time and held in memory only.
- `authMode = Delegated` and `accountType = Personal` are deferred (contract 8.11, SR-16): both stay in their enums and are listed in `x-ui.disabledValues`; the server rejects them with `400 INT-VALIDATION`, `field = configuration.authMode` or `configuration.accountType`. No refresh-token role or consent flag exists in Phase 1.
- For an external share the connector reads only the shared folder item and its descendants; any item outside that subtree returned by Graph is ignored.
- Fixed hosts (`login.microsoftonline.com`, `graph.microsoft.com`); connection pinning to the resolved IP as for SharePoint (GAP-SEC-15). Test doubles are injected through the transport port, never through configuration.

#### 7.5.g `configurationSchema`

Generated from the table in 7.5.b; `defaults` for the catalogue entry are the `default` values below (R-7).

```json
{
  "type": "object",
  "additionalProperties": false,
  "required": [
    "directoryTenantId",
    "clientId",
    "driveId",
    "folderPath",
    "folderItemId"
  ],
  "properties": {
    "accountType": {
      "type": "string",
      "enum": [
        "Business",
        "Personal"
      ],
      "default": "Business",
      "x-ui": {
        "label": "Account type",
        "helpText": "Business is the Microsoft 365 work or school OneDrive. Personal (consumer) drives are not available yet.",
        "group": "Authentication",
        "order": 1,
        "widget": "select",
        "disabledValues": [
          "Personal"
        ]
      }
    },
    "authMode": {
      "type": "string",
      "enum": [
        "Application",
        "Delegated"
      ],
      "default": "Application",
      "x-ui": {
        "label": "Access type",
        "helpText": "Application uses app-only permissions. Delegated (signed-in user) is not available yet.",
        "group": "Authentication",
        "order": 2,
        "widget": "select",
        "disabledValues": [
          "Delegated"
        ]
      }
    },
    "directoryTenantId": {
      "type": "string",
      "maxLength": 253,
      "pattern": "^(?:[0-9a-fA-F]{8}(?:-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}|[A-Za-z0-9][A-Za-z0-9.\\-]{1,250}\\.[A-Za-z]{2,})$",
      "x-ui": {
        "label": "Microsoft Entra tenant",
        "helpText": "Directory (tenant) id or primary domain of the Microsoft 365 tenant.",
        "placeholder": "contoso.onmicrosoft.com",
        "group": "Authentication",
        "order": 3,
        "widget": "text"
      }
    },
    "clientId": {
      "type": "string",
      "pattern": "^[0-9a-fA-F]{8}(?:-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}$",
      "x-ui": {
        "label": "Application (client) id",
        "helpText": "Client id of the app registration used to read OneDrive.",
        "group": "Authentication",
        "order": 4,
        "widget": "text"
      }
    },
    "driveId": {
      "type": "string",
      "maxLength": 200,
      "pattern": "^[A-Za-z0-9!_\\-]{8,200}$",
      "x-ui": {
        "label": "Drive id",
        "helpText": "Graph drive id of the OneDrive to read.",
        "group": "Location",
        "order": 5,
        "widget": "text"
      }
    },
    "externalShare": {
      "type": "boolean",
      "default": false,
      "x-ui": {
        "label": "Folder shared by another organisation",
        "helpText": "Turn on for a supplier folder shared with you from another tenant (B2B sharing).",
        "group": "Location",
        "order": 6,
        "widget": "toggle"
      }
    },
    "folderPath": {
      "type": "string",
      "maxLength": 400,
      "pattern": "^/(?!.*\\.\\.)[^\\\\:*?\"<>|]{0,399}$",
      "x-ui": {
        "label": "Folder",
        "helpText": "Folder to read, starting with /.",
        "placeholder": "/Invoices",
        "group": "Location",
        "order": 7,
        "widget": "folderPath",
        "showWhen": {
          "field": "externalShare",
          "equals": false
        }
      }
    },
    "folderItemId": {
      "type": "string",
      "maxLength": 200,
      "pattern": "^[A-Za-z0-9!_\\-]{8,200}$",
      "x-ui": {
        "label": "Shared folder item id",
        "helpText": "Item id of the shared folder, from the sharing invitation.",
        "group": "Location",
        "order": 8,
        "widget": "text",
        "showWhen": {
          "field": "externalShare",
          "equals": true
        }
      }
    },
    "includeSubfolders": {
      "type": "boolean",
      "default": false,
      "x-ui": {
        "label": "Include subfolders",
        "helpText": "Also read documents in folders below the one selected.",
        "group": "Location",
        "order": 9,
        "widget": "toggle"
      }
    },
    "maxDepth": {
      "type": "integer",
      "default": 5,
      "minimum": 1,
      "maximum": 20,
      "x-ui": {
        "label": "Subfolder depth limit",
        "helpText": "How many folder levels below the selected folder are read.",
        "group": "Location",
        "order": 10,
        "widget": "number",
        "showWhen": {
          "field": "includeSubfolders",
          "equals": true
        }
      }
    },
    "fileTypes": {
      "type": "array",
      "default": [
        "pdf",
        "docx",
        "png",
        "jpg",
        "jpeg"
      ],
      "items": {
        "type": "string",
        "enum": [
          "pdf",
          "docx",
          "png",
          "jpg",
          "jpeg"
        ]
      },
      "minItems": 1,
      "maxItems": 5,
      "x-ui": {
        "label": "File types",
        "helpText": "Only files with these extensions are ingested; other files are skipped.",
        "group": "Files",
        "order": 11,
        "widget": "multiselect"
      }
    },
    "fileNameFilter": {
      "type": "string",
      "default": "*",
      "minLength": 1,
      "maxLength": 200,
      "pattern": "^[A-Za-z0-9 _.\\-*?()]{1,200}$",
      "x-ui": {
        "label": "File name filter",
        "helpText": "Only file names matching this pattern are ingested; * matches any characters and ? matches one.",
        "group": "Files",
        "order": 12,
        "widget": "text",
        "advanced": true
      }
    },
    "maxFileSizeMb": {
      "type": "integer",
      "default": 50,
      "minimum": 1,
      "maximum": 100,
      "x-ui": {
        "label": "Maximum file size (MB)",
        "helpText": "Larger files are rejected with FILE_TOO_LARGE.",
        "group": "Files",
        "order": 13,
        "widget": "number"
      }
    },
    "scheduleEnabled": {
      "type": "boolean",
      "default": true,
      "x-ui": {
        "label": "Run on a schedule",
        "helpText": "Check for new documents automatically; turn off to sync only with Sync now.",
        "group": "Schedule",
        "order": 14,
        "widget": "toggle"
      }
    },
    "scheduleMinutes": {
      "type": "integer",
      "default": 15,
      "minimum": 5,
      "maximum": 1440,
      "x-ui": {
        "label": "Check every (minutes)",
        "helpText": "How often the source is checked for new or changed documents.",
        "group": "Schedule",
        "order": 15,
        "widget": "number",
        "showWhen": {
          "field": "scheduleEnabled",
          "equals": true
        }
      }
    },
    "maxItemsPerRun": {
      "type": "integer",
      "default": 1000,
      "minimum": 1,
      "maximum": 10000,
      "x-ui": {
        "label": "Maximum items per run",
        "helpText": "A run stops after this many new or changed files; the next run continues with the rest.",
        "group": "Advanced",
        "order": 16,
        "widget": "number",
        "advanced": true
      }
    }
  }
}
```

#### 7.5.h Example `POST /api/v1/integrations/sources`

```json
{
  "name": "Supplier OneDrive",
  "kind": "onedrive",
  "configuration": {
    "accountType": "Business",
    "authMode": "Application",
    "directoryTenantId": "contoso.onmicrosoft.com",
    "clientId": "0b9f6a6e-3c2d-4e8b-9a41-7d5c2e1f8a90",
    "driveId": "b!4f7Hq2xK0kOa9mZ3c1lV8wYtR5nPqE6uJdS2gBvXaCoLhT1iUeWz",
    "externalShare": false,
    "folderPath": "/Invoices",
    "includeSubfolders": false,
    "fileTypes": [
      "pdf",
      "png",
      "jpg",
      "jpeg"
    ],
    "fileNameFilter": "*",
    "maxFileSizeMb": 50,
    "scheduleEnabled": true,
    "scheduleMinutes": 30,
    "maxItemsPerRun": 1000
  },
  "credentials": {
    "secretVariableName": "ONEDRIVE_CLIENT_SECRET"
  }
}
```

#### 7.5.i Failure modes the integration test must cover

- Wrong client secret -> test `Failed` at `Authenticate`, `reasonCode = AUTH_FAILED`, top-level `reason = AUTH_FAILED`, message is the fixed sentence (no Microsoft error body).
- Second sync with no change -> run `Succeeded`, `ingested = 0`, every item `SkippedUnchanged`, no download requested (assert via test-double call count; the double is injected through the connector's transport port, never through configuration).
- A file saved again with different content -> change key changes, item `Ingested` as a new document with a new `sourceExternalVersion`; a file touched with identical content -> `SkippedDuplicate`.
- Graph answers `429` with `Retry-After: 5` -> the run waits at least 5 s and finishes `Succeeded`; the response body never appears in `health.lastError`.
- A `.docx` in the folder is `Ingested` (whitelisted); a `.xlsx` -> `SkippedUnsupported`; a 0-byte `.pdf` -> `Rejected` `EMPTY_FILE`.
- One item `Failed` (`DOWNLOAD_FAILED`) and others ingested -> run `PartiallySucceeded`, counts `failed = 1`, the run-level cursor does **not** advance, health `Healthy` with `lastError` set (SR-05).
- `accountType = Personal` -> `400 INT-VALIDATION`, `field = configuration.accountType`; `authMode = Delegated` -> `400`, `field = configuration.authMode`.
- Stored delta link rejected with `410` -> run re-enumerates, finishes `Succeeded`, creates no duplicate documents.
- A file deleted in OneDrive between runs -> no change in Bold IDP; the earlier document is untouched.

### 7.6 Google Drive (`google-drive`)

**Purpose.** Pull documents from a Google shared-drive folder using the Drive v3 API and the changes cursor.

**Requirements and task.** SRC-GD01..GD06, SRC-C01..C10. Implementation and test task **T-211**. Direction: Source, category Storage. Capabilities: `{"pull":true,"push":false,"schedule":true,"eventTrigger":false,"dryRun":false}`.

#### 7.6.a Credential roles

| Role | Label | Req | Allowed variable types | Needed when |
|---|---|---|---|---|
| `secretVariableName` | Service account JSON key | Yes* | `jsonKey` | `authMode` = `"ServiceAccount"` |

```json
[
  {
    "name": "secretVariableName",
    "label": "Service account JSON key",
    "required": true,
    "variableTypes": [
      "jsonKey"
    ],
    "showWhen": {
      "field": "authMode",
      "equals": "ServiceAccount"
    }
  }
]
```

#### 7.6.b Configuration fields

| Field | Type | Req | Default | Validation | Widget | Group | Visibility | Help text (UI copy) |
|---|---|---|---|---|---|---|---|---|
| `authMode` | string | No | `"ServiceAccount"` | enum: ServiceAccount, OAuthAuthorizationCode; `OAuthAuthorizationCode` is not available in Phase 1 (contract 8.11): it is rendered disabled ("Not available yet") and the server rejects it with `400 INT-VALIDATION`, `field = configuration.authMode`. | select | Authentication | disabled values: `OAuthAuthorizationCode` | Service account reads with a Google service account. OAuth sign-in is not available yet. |
| `impersonateUser` | string | No | none | length 0..254; format email | text | Authentication | showWhen `authMode` = `"ServiceAccount"` | Optional Workspace user the service account acts as; leave empty if the service account is a member of the shared drive. |
| `sharedDriveId` | string | Yes | none | length 0..100; pattern `^[A-Za-z0-9_\-]{10,100}$` | text | Location | always | Id of the Google shared drive that holds the folder. |
| `folderId` | string | Yes | none | length 0..100; pattern `^[A-Za-z0-9_\-]{10,100}$` | text | Location | always | Id of the folder to read; use the shared drive id itself to read the drive root. |
| `includeSubfolders` | boolean | No | `false` | - | toggle | Location | always | Also read documents in folders below the one selected. |
| `maxDepth` | integer | No | `5` | 1..20 | number | Location | showWhen `includeSubfolders` = `true` | How many folder levels below the selected folder are read. |
| `fileTypes` | array | No | `["pdf","docx","png","jpg","jpeg"]` | items string; 1..5 items; item enum: pdf, docx, png, jpg, jpeg | multiselect | Files | always | Only files with these extensions are ingested; other files are skipped. |
| `fileNameFilter` | string | No | `"*"` | length 1..200; pattern `^[A-Za-z0-9 _.\-*?()]{1,200}$`; matched by a linear-time glob matcher (GAP-SEC-22) | text | Files | advanced | Only file names matching this pattern are ingested; * matches any characters and ? matches one. |
| `maxFileSizeMb` | integer | No | `50` | 1..100 | number | Files | always | Larger files are rejected with FILE_TOO_LARGE. |
| `scheduleEnabled` | boolean | No | `true` | - | toggle | Schedule | always | Check for new documents automatically; turn off to sync only with Sync now. |
| `scheduleMinutes` | integer | No | `15` | 5..1440 | number | Schedule | showWhen `scheduleEnabled` = `true` | How often the source is checked for new or changed documents. |
| `maxItemsPerRun` | integer | No | `1000` | 1..10000 | number | Advanced | advanced | A run stops after this many new or changed files; the next run continues with the rest. |

#### 7.6.c `detail` composition

Format: `Shared drive {sharedDriveId} › folder {folderId}`

Example: `Shared drive 0AExampleDriveId1 › folder 1ExampleFolderId2`

#### 7.6.d Test checks (`checks[]`, in order)

| # | Check name | Passes when | Failure -> reason code (contract 10.2) |
|---|---|---|---|
| 1 | `Authenticate` | An access token is acquired (JWT bearer grant for the service account). | AUTH_FAILED: key rejected, delegation not authorised or token refused; CREDENTIAL_INVALID: the variable is missing, not valid JSON, not of type `service_account`, or its `token_uri` is not `https://oauth2.googleapis.com/token`; HOST_UNREACHABLE / TLS_FAILED / TIMEOUT. |
| 2 | `Resolve shared drive` | `drives.get` returns the drive. | NOT_FOUND; PERMISSION_DENIED: account is not a member. |
| 3 | `Resolve folder` | `files.get` returns a folder that lives in the shared drive. | NOT_FOUND; TARGET_REJECTED: id is a file, shortcut or outside the drive. |
| 4 | `List items` | `files.list` over the folder succeeds; message states `N supported items found` (first 200 inspected). | PERMISSION_DENIED; RATE_LIMITED_BY_TARGET; TIMEOUT. Zero supported items passes with `reasonCode = EMPTY_FOLDER`. |
| 5 | `Acquire change token` | `changes.getStartPageToken` (`driveId`, `supportsAllDrives=true`) returns a token that is stored as the starting cursor. | PERMISSION_DENIED; UNKNOWN. |

#### 7.6.e Idempotency and cursor

- `sourceExternalId` = Drive `file.id` (SRC-GD05); `sourceLocation` = `webViewLink`.
- `sourceExternalVersion` = `<headRevisionId>` when Drive returns it, else `<md5Checksum>`; change key = `<file.id>|<sourceExternalVersion>|<modifiedTime>`. Equal key -> `SkippedUnchanged`; a changed key follows the SharePoint rule.
- First run: obtain `startPageToken`, then enumerate the folder tree with `files.list` (bounded by `maxDepth`). Later runs: `changes.list` from the stored token; a changed file is processed only if its ancestry (cached, `maxDepth` levels) reaches `folderId`; `removed` and trashed files are ignored. The new token is committed only when the whole change list was processed and no item of the run is `Failed` (contract 4.2).
- Google-native files (`application/vnd.google-apps.*`: Docs, Sheets, Slides, folders, shortcuts) are `SkippedUnsupported` (SR-16); they are not exported (Choice C-06).
- An invalid page token (`410`/`404`) repeats the first-run enumeration. Changing `sharedDriveId`, `folderId` or `authMode` clears the cursor.

#### 7.6.f Security

- The service-account JSON key is only ever an environment variable of type `jsonKey` referenced by `secretVariableName` (SRC-GD06); it is never inline, returned or logged. `client_email` is shown masked in test messages.
- The key is rejected as `CREDENTIAL_INVALID` unless `type = service_account` and `token_uri = https://oauth2.googleapis.com/token` (prevents steering the token request to another host).
- `authMode = OAuthAuthorizationCode` is deferred (contract 8.11): enum value kept, listed in `x-ui.disabledValues`, rejected by the server with `400 INT-VALIDATION`, `field = configuration.authMode`. No OAuth client id, client secret or refresh-token role exists in Phase 1.
- Only the `https://www.googleapis.com/auth/drive.readonly` scope is requested. Fixed hosts: `oauth2.googleapis.com` and `www.googleapis.com`; download URLs are never taken from the response, content is fetched with `files.get?alt=media`. Test doubles are injected through the transport port, never through configuration.

#### 7.6.g `configurationSchema`

Generated from the table in 7.6.b; `defaults` for the catalogue entry are the `default` values below (R-7).

```json
{
  "type": "object",
  "additionalProperties": false,
  "required": [
    "sharedDriveId",
    "folderId"
  ],
  "properties": {
    "authMode": {
      "type": "string",
      "enum": [
        "ServiceAccount",
        "OAuthAuthorizationCode"
      ],
      "default": "ServiceAccount",
      "x-ui": {
        "label": "Access type",
        "helpText": "Service account reads with a Google service account. OAuth sign-in is not available yet.",
        "group": "Authentication",
        "order": 1,
        "widget": "select",
        "disabledValues": [
          "OAuthAuthorizationCode"
        ]
      }
    },
    "impersonateUser": {
      "type": "string",
      "maxLength": 254,
      "format": "email",
      "x-ui": {
        "label": "Act as user (domain-wide delegation)",
        "helpText": "Optional Workspace user the service account acts as; leave empty if the service account is a member of the shared drive.",
        "group": "Authentication",
        "order": 2,
        "widget": "text",
        "showWhen": {
          "field": "authMode",
          "equals": "ServiceAccount"
        }
      }
    },
    "sharedDriveId": {
      "type": "string",
      "maxLength": 100,
      "pattern": "^[A-Za-z0-9_\\-]{10,100}$",
      "x-ui": {
        "label": "Shared drive id",
        "helpText": "Id of the Google shared drive that holds the folder.",
        "group": "Location",
        "order": 3,
        "widget": "text"
      }
    },
    "folderId": {
      "type": "string",
      "maxLength": 100,
      "pattern": "^[A-Za-z0-9_\\-]{10,100}$",
      "x-ui": {
        "label": "Folder id",
        "helpText": "Id of the folder to read; use the shared drive id itself to read the drive root.",
        "group": "Location",
        "order": 4,
        "widget": "text"
      }
    },
    "includeSubfolders": {
      "type": "boolean",
      "default": false,
      "x-ui": {
        "label": "Include subfolders",
        "helpText": "Also read documents in folders below the one selected.",
        "group": "Location",
        "order": 5,
        "widget": "toggle"
      }
    },
    "maxDepth": {
      "type": "integer",
      "default": 5,
      "minimum": 1,
      "maximum": 20,
      "x-ui": {
        "label": "Subfolder depth limit",
        "helpText": "How many folder levels below the selected folder are read.",
        "group": "Location",
        "order": 6,
        "widget": "number",
        "showWhen": {
          "field": "includeSubfolders",
          "equals": true
        }
      }
    },
    "fileTypes": {
      "type": "array",
      "default": [
        "pdf",
        "docx",
        "png",
        "jpg",
        "jpeg"
      ],
      "items": {
        "type": "string",
        "enum": [
          "pdf",
          "docx",
          "png",
          "jpg",
          "jpeg"
        ]
      },
      "minItems": 1,
      "maxItems": 5,
      "x-ui": {
        "label": "File types",
        "helpText": "Only files with these extensions are ingested; other files are skipped.",
        "group": "Files",
        "order": 7,
        "widget": "multiselect"
      }
    },
    "fileNameFilter": {
      "type": "string",
      "default": "*",
      "minLength": 1,
      "maxLength": 200,
      "pattern": "^[A-Za-z0-9 _.\\-*?()]{1,200}$",
      "x-ui": {
        "label": "File name filter",
        "helpText": "Only file names matching this pattern are ingested; * matches any characters and ? matches one.",
        "group": "Files",
        "order": 8,
        "widget": "text",
        "advanced": true
      }
    },
    "maxFileSizeMb": {
      "type": "integer",
      "default": 50,
      "minimum": 1,
      "maximum": 100,
      "x-ui": {
        "label": "Maximum file size (MB)",
        "helpText": "Larger files are rejected with FILE_TOO_LARGE.",
        "group": "Files",
        "order": 9,
        "widget": "number"
      }
    },
    "scheduleEnabled": {
      "type": "boolean",
      "default": true,
      "x-ui": {
        "label": "Run on a schedule",
        "helpText": "Check for new documents automatically; turn off to sync only with Sync now.",
        "group": "Schedule",
        "order": 10,
        "widget": "toggle"
      }
    },
    "scheduleMinutes": {
      "type": "integer",
      "default": 15,
      "minimum": 5,
      "maximum": 1440,
      "x-ui": {
        "label": "Check every (minutes)",
        "helpText": "How often the source is checked for new or changed documents.",
        "group": "Schedule",
        "order": 11,
        "widget": "number",
        "showWhen": {
          "field": "scheduleEnabled",
          "equals": true
        }
      }
    },
    "maxItemsPerRun": {
      "type": "integer",
      "default": 1000,
      "minimum": 1,
      "maximum": 10000,
      "x-ui": {
        "label": "Maximum items per run",
        "helpText": "A run stops after this many new or changed files; the next run continues with the rest.",
        "group": "Advanced",
        "order": 12,
        "widget": "number",
        "advanced": true
      }
    }
  }
}
```

#### 7.6.h Example `POST /api/v1/integrations/sources`

```json
{
  "name": "Procurement Drive",
  "kind": "google-drive",
  "configuration": {
    "authMode": "ServiceAccount",
    "impersonateUser": "docs-bot@contoso.com",
    "sharedDriveId": "0AExampleDriveId1",
    "folderId": "1ExampleFolderId2",
    "includeSubfolders": true,
    "maxDepth": 3,
    "fileTypes": [
      "pdf",
      "png",
      "jpg",
      "jpeg"
    ],
    "fileNameFilter": "*",
    "maxFileSizeMb": 50,
    "scheduleEnabled": true,
    "scheduleMinutes": 15,
    "maxItemsPerRun": 1000
  },
  "credentials": {
    "secretVariableName": "GDRIVE_SERVICE_ACCOUNT_KEY"
  }
}
```

#### 7.6.i Failure modes the integration test must cover

- JSON key with `"type": "authorized_user"` -> test `Failed` at `Authenticate`, `CREDENTIAL_INVALID`; a key whose `token_uri` is `https://evil.example/token` -> `CREDENTIAL_INVALID`, no request to that host.
- `authMode = OAuthAuthorizationCode` -> `400 INT-VALIDATION`, `field = configuration.authMode`.
- `folderId` that belongs to another drive -> `Failed` at `Resolve folder`, `TARGET_REJECTED`.
- A Google Doc in the folder -> `SkippedUnsupported`; a PDF -> `Ingested`; second run -> `SkippedUnchanged`.
- A file moved out of the folder between runs -> the change list reports it, ancestry check fails, it is ignored.
- Expired change token -> run re-enumerates and finishes `Succeeded` with no duplicate documents.

### 7.7 Shared folder (`shared-folder`)

**Purpose.** Pull documents from a UNC path (or an equivalent mounted path) that the service host can read.

**Requirements and task.** SRC-SF01..SF05, SRC-C01..C10. Implementation and test task **T-204**. Direction: Source, category Storage. Capabilities: `{"pull":true,"push":false,"schedule":true,"eventTrigger":false,"dryRun":false}`.

#### 7.7.a Credential roles

_No credential roles._ This connector stores no secret reference (`credentialRoles: []`, request `credentials: {}`).

```json
[]
```

#### 7.7.b Configuration fields

| Field | Type | Req | Default | Validation | Widget | Group | Visibility | Help text (UI copy) |
|---|---|---|---|---|---|---|---|---|
| `rootPath` | string | Yes | none | length 0..1024; pattern `^(?!.*\.\.)(?:\\\\[A-Za-z0-9][A-Za-z0-9.\-]{0,251}\\[A-Za-z0-9 _.\-]{1,80}(?:\\[^\\/:*?"<>\|\x00]{1,255}){0,30}\|/[^\\\x00]{1,1023})$`; no `..`; no `\\?\` or `\\.\` device paths; share name has no `$`; must equal or lie under an entry of the operator setting `IntegrationsMountRoots[tenant]` (GAP-SEC-13), else `400`, `field = configuration.rootPath` | folderPath | Location | always | UNC path such as \\server\share\folder, or an absolute path of a share mounted on the host. |
| `includeSubfolders` | boolean | No | `false` | - | toggle | Location | always | Also read documents in folders below the one selected. |
| `maxDepth` | integer | No | `5` | 1..20 | number | Location | showWhen `includeSubfolders` = `true` | How many folder levels below the selected folder are read. |
| `fileTypes` | array | No | `["pdf","docx","png","jpg","jpeg"]` | items string; 1..5 items; item enum: pdf, docx, png, jpg, jpeg | multiselect | Files | always | Only files with these extensions are ingested; other files are skipped. |
| `fileNameFilter` | string | No | `"*"` | length 1..200; pattern `^[A-Za-z0-9 _.\-*?()]{1,200}$`; matched by a linear-time glob matcher (GAP-SEC-22) | text | Files | advanced | Only file names matching this pattern are ingested; * matches any characters and ? matches one. |
| `maxFileSizeMb` | integer | No | `50` | 1..100 | number | Files | always | Larger files are rejected with FILE_TOO_LARGE. |
| `minFileAgeSeconds` | integer | No | `30` | 0..3600 | number | Files | advanced | Files changed more recently than this are left for the next run so half-written files are not read. |
| `afterIngest` | string | No | `"None"` | enum: None, Move | select | After ingest | always | Leave files untouched, move them to the processed folder. Moving or deleting needs write access. |
| `processedFolder` | string | No | `"processed"` | length 1..200; pattern `^(?!.*\.\.)(?!\.$)[A-Za-z0-9 _.\-]+(?:[/\\][A-Za-z0-9 _.\-]+)*$`; relative path; no `..`, drive letter or leading separator | folderPath | After ingest | showWhen `afterIngest` = `"Move"` | Subfolder that receives files after they are ingested; it is never read as a source. |
| `errorFolder` | string | No | `""` | length 0..200; pattern `^$\|^(?!.*\.\.)(?!\.$)[A-Za-z0-9 _.\-]+(?:[/\\][A-Za-z0-9 _.\-]+)*$`; empty = leave rejected files in place; must differ from `processedFolder` | folderPath | After ingest | showWhen `afterIngest` = `"Move"` | Optional subfolder that receives files rejected as unusable, such as empty, corrupt or infected files. |
| `scheduleEnabled` | boolean | No | `true` | - | toggle | Schedule | always | Check for new documents automatically; turn off to sync only with Sync now. |
| `scheduleMinutes` | integer | No | `15` | 5..1440 | number | Schedule | showWhen `scheduleEnabled` = `true` | How often the source is checked for new or changed documents. |
| `maxItemsPerRun` | integer | No | `1000` | 1..10000 | number | Advanced | advanced | A run stops after this many new or changed files; the next run continues with the rest. |

#### 7.7.c `detail` composition

Format: `{rootPath}`

Example: `\\fileserver01\finance\invoices`

#### 7.7.d Test checks (`checks[]`, in order)

| # | Check name | Passes when | Failure -> reason code (contract 10.2) |
|---|---|---|---|
| 1 | `Validate path` | `rootPath` normalises, lies under the tenant's `IntegrationsMountRoots` and its host (if UNC) passes the egress guard. | SCHEMA_MISMATCH: malformed or traversing path; TARGET_REJECTED: root not under the tenant's mount roots; EGRESS_BLOCKED: host denied (loopback, link-local, multicast, platform deny list, or a private host without `IntegrationsAllowPrivateSources`). |
| 2 | `Reach share` | The share opens under the service identity. | DNS_FAILED; HOST_UNREACHABLE; TIMEOUT; AUTH_FAILED: the service identity is refused at connect. |
| 3 | `Check read access` | The root folder exists and can be listed. | NOT_FOUND; PERMISSION_DENIED. |
| 4 | `List files` | Files are listed; message states `N supported items found` (first 200 inspected). | PERMISSION_DENIED; TIMEOUT. Zero supported items passes with `reasonCode = EMPTY_FOLDER`. |
| 5 | `Check write access` | Only when `afterIngest = Move`: a probe file is created in and deleted from `processedFolder` (and `errorFolder` when set). | PERMISSION_DENIED. |

#### 7.7.e Idempotency and cursor

- `sourceExternalId` = the path relative to the configured root, `/` separators, Unicode NFC, original case (for example `2026/INV-1001.pdf`).
- Change key (cursor, SRC-SF04) = `<relativePath>|<sizeBytes>|<mtimeSeconds>` stored per file; `mtimeSeconds` is the modification time as whole Unix seconds UTC (unit: seconds, not ticks). Equal key -> `SkippedUnchanged` (file not read). Different key -> file is read once, its SHA-256 `contentHash` computed in the same pass, and a hash already known in the tenant gives `SkippedDuplicate` (SR-03); otherwise `Ingested`.
- `sourceExternalVersion` (the version stored on the document): shared folder and network drive = `<contentSha256>|<mtimeSeconds>`; SFTP = `<relativePath>|<sizeBytes>|<mtimeSeconds>` (SRC-FT05 name + size + mtime).
- Files whose mtime is younger than `minFileAgeSeconds` are left alone and not recorded (they are picked up by a later run).
- Processed and error folders are never enumerated. Items are processed oldest mtime first, at most `maxItemsPerRun` per run.
- Move/Delete runs only after the document is durably registered; if the move or delete fails the item stays `Ingested`, the next run sees an equal change key (`SkippedUnchanged`, no duplicate) and `health.lastError` records `PERMISSION_DENIED`.
- Changing the location fields (root, host, share, path, remote path) clears the cursor; hash duplicate detection prevents duplicate documents afterwards. The run-level cursor is the per-file table; files that are `Failed` are not recorded, so the next run retries them.
- After-ingest outcomes: `Ingested` and `SkippedDuplicate` files go to `processedFolder`; files `Rejected` for `EMPTY_FILE`, `CORRUPT_FILE`, `MALWARE_DETECTED` or `FILE_TOO_LARGE` go to `errorFolder` when it is set (else stay in place and are not re-evaluated until they change); `SkippedUnsupported` and transiently `Failed` files are never moved. A name clash at the target gets the suffix `-<first 8 hex of contentHash>` before the extension.
- `sourceLocation` = the normalised full path of the file as read (UNC form when `rootPath` is UNC).

#### 7.7.f Security

- **Path-traversal guard (SRC-SF02).** Every enumerated entry is resolved to its canonical path and must lie under the canonical root (comparison on a separator boundary, case-insensitive for UNC). Entries that resolve outside the root, including through symbolic links, junctions or reparse points, are `Rejected` `PATH_TRAVERSAL` and never read. The same check guards the move target.
- UNC rules: `\\?\` and `\\.\` device paths are refused; administrative shares (share name ending `$`) are refused; names containing `:` (NTFS alternate data streams), reserved device names (`CON`, `NUL`, `COM1`...) or a trailing dot or space are skipped `SkippedUnsupported`.
- Host rule (GAP-SEC-01, GAP-SEC-12, GAP-SEC-14): loopback, link-local (including `169.254.169.254`) and multicast hosts are always denied (never overridable) and never allowed inside the operator `IntegrationsPlatformDenyCidrs`; private (RFC 1918) hosts are permitted only when the host is on the tenant egress allow-list **and** the operator setting `IntegrationsAllowPrivateSources` is on. **Mount roots (GAP-SEC-13):** `rootPath` resolves only under the operator-defined `IntegrationsMountRoots[tenant]`, so a tenant cannot read another tenant's storage or the platform's own shares; the check is made on the canonical path at save and again at every run. SMB is spoken by an in-process client that can connect to the validated IP literal (GAP-SEC-15); for a mounted POSIX path there is no network connect by this connector.
- Runs under the service identity only (SRC-SF05): no credential role, no password field. The identity needs read on the path and write only when `afterIngest = Move`; the connector never writes anywhere else and never deletes.
- Content is read in streaming mode into a tenant-scoped temp file; the original file name is sanitised and never used as a local path.

#### 7.7.g `configurationSchema`

Generated from the table in 7.7.b; `defaults` for the catalogue entry are the `default` values below (R-7).

```json
{
  "type": "object",
  "additionalProperties": false,
  "required": [
    "rootPath"
  ],
  "properties": {
    "rootPath": {
      "type": "string",
      "maxLength": 1024,
      "pattern": "^(?!.*\\.\\.)(?:\\\\\\\\[A-Za-z0-9][A-Za-z0-9.\\-]{0,251}\\\\[A-Za-z0-9 _.\\-]{1,80}(?:\\\\[^\\\\/:*?\"<>|\\x00]{1,255}){0,30}|/[^\\\\\\x00]{1,1023})$",
      "x-ui": {
        "label": "Folder path",
        "helpText": "UNC path such as \\\\server\\share\\folder, or an absolute path of a share mounted on the host.",
        "placeholder": "\\\\fileserver01\\finance\\invoices",
        "group": "Location",
        "order": 1,
        "widget": "folderPath"
      }
    },
    "includeSubfolders": {
      "type": "boolean",
      "default": false,
      "x-ui": {
        "label": "Include subfolders",
        "helpText": "Also read documents in folders below the one selected.",
        "group": "Location",
        "order": 2,
        "widget": "toggle"
      }
    },
    "maxDepth": {
      "type": "integer",
      "default": 5,
      "minimum": 1,
      "maximum": 20,
      "x-ui": {
        "label": "Subfolder depth limit",
        "helpText": "How many folder levels below the selected folder are read.",
        "group": "Location",
        "order": 3,
        "widget": "number",
        "showWhen": {
          "field": "includeSubfolders",
          "equals": true
        }
      }
    },
    "fileTypes": {
      "type": "array",
      "default": [
        "pdf",
        "docx",
        "png",
        "jpg",
        "jpeg"
      ],
      "items": {
        "type": "string",
        "enum": [
          "pdf",
          "docx",
          "png",
          "jpg",
          "jpeg"
        ]
      },
      "minItems": 1,
      "maxItems": 5,
      "x-ui": {
        "label": "File types",
        "helpText": "Only files with these extensions are ingested; other files are skipped.",
        "group": "Files",
        "order": 4,
        "widget": "multiselect"
      }
    },
    "fileNameFilter": {
      "type": "string",
      "default": "*",
      "minLength": 1,
      "maxLength": 200,
      "pattern": "^[A-Za-z0-9 _.\\-*?()]{1,200}$",
      "x-ui": {
        "label": "File name filter",
        "helpText": "Only file names matching this pattern are ingested; * matches any characters and ? matches one.",
        "group": "Files",
        "order": 5,
        "widget": "text",
        "advanced": true
      }
    },
    "maxFileSizeMb": {
      "type": "integer",
      "default": 50,
      "minimum": 1,
      "maximum": 100,
      "x-ui": {
        "label": "Maximum file size (MB)",
        "helpText": "Larger files are rejected with FILE_TOO_LARGE.",
        "group": "Files",
        "order": 6,
        "widget": "number"
      }
    },
    "minFileAgeSeconds": {
      "type": "integer",
      "default": 30,
      "minimum": 0,
      "maximum": 3600,
      "x-ui": {
        "label": "Wait for files to settle (seconds)",
        "helpText": "Files changed more recently than this are left for the next run so half-written files are not read.",
        "group": "Files",
        "order": 7,
        "widget": "number",
        "advanced": true
      }
    },
    "afterIngest": {
      "type": "string",
      "enum": [
        "None",
        "Move"
      ],
      "default": "None",
      "x-ui": {
        "label": "After a file is ingested",
        "helpText": "Leave files untouched, move them to the processed folder. Moving or deleting needs write access.",
        "group": "After ingest",
        "order": 8,
        "widget": "select"
      }
    },
    "processedFolder": {
      "type": "string",
      "default": "processed",
      "minLength": 1,
      "maxLength": 200,
      "pattern": "^(?!.*\\.\\.)(?!\\.$)[A-Za-z0-9 _.\\-]+(?:[/\\\\][A-Za-z0-9 _.\\-]+)*$",
      "x-ui": {
        "label": "Processed folder",
        "helpText": "Subfolder that receives files after they are ingested; it is never read as a source.",
        "group": "After ingest",
        "order": 9,
        "widget": "folderPath",
        "showWhen": {
          "field": "afterIngest",
          "equals": "Move"
        }
      }
    },
    "errorFolder": {
      "type": "string",
      "default": "",
      "maxLength": 200,
      "pattern": "^$|^(?!.*\\.\\.)(?!\\.$)[A-Za-z0-9 _.\\-]+(?:[/\\\\][A-Za-z0-9 _.\\-]+)*$",
      "x-ui": {
        "label": "Error folder",
        "helpText": "Optional subfolder that receives files rejected as unusable, such as empty, corrupt or infected files.",
        "group": "After ingest",
        "order": 10,
        "widget": "folderPath",
        "showWhen": {
          "field": "afterIngest",
          "equals": "Move"
        }
      }
    },
    "scheduleEnabled": {
      "type": "boolean",
      "default": true,
      "x-ui": {
        "label": "Run on a schedule",
        "helpText": "Check for new documents automatically; turn off to sync only with Sync now.",
        "group": "Schedule",
        "order": 11,
        "widget": "toggle"
      }
    },
    "scheduleMinutes": {
      "type": "integer",
      "default": 15,
      "minimum": 5,
      "maximum": 1440,
      "x-ui": {
        "label": "Check every (minutes)",
        "helpText": "How often the source is checked for new or changed documents.",
        "group": "Schedule",
        "order": 12,
        "widget": "number",
        "showWhen": {
          "field": "scheduleEnabled",
          "equals": true
        }
      }
    },
    "maxItemsPerRun": {
      "type": "integer",
      "default": 1000,
      "minimum": 1,
      "maximum": 10000,
      "x-ui": {
        "label": "Maximum items per run",
        "helpText": "A run stops after this many new or changed files; the next run continues with the rest.",
        "group": "Advanced",
        "order": 13,
        "widget": "number",
        "advanced": true
      }
    }
  }
}
```

#### 7.7.h Example `POST /api/v1/integrations/sources`

```json
{
  "name": "Finance inbox share",
  "kind": "shared-folder",
  "configuration": {
    "rootPath": "\\\\fileserver01\\finance\\invoices",
    "includeSubfolders": true,
    "maxDepth": 3,
    "fileTypes": [
      "pdf"
    ],
    "fileNameFilter": "*",
    "maxFileSizeMb": 50,
    "minFileAgeSeconds": 30,
    "afterIngest": "Move",
    "processedFolder": "processed",
    "errorFolder": "errors",
    "scheduleEnabled": true,
    "scheduleMinutes": 15,
    "maxItemsPerRun": 1000
  },
  "credentials": {}
}
```

#### 7.7.i Failure modes the integration test must cover

- `rootPath` = `\\fileserver01\finance\..\hr` -> `400 INT-VALIDATION`, `field = configuration.rootPath`.
- A junction inside the root that points to `\\fileserver01\hr` -> that entry `Rejected` `PATH_TRAVERSAL`, the other files ingest.
- Share unreachable -> test `Failed` at `Reach share` with `HOST_UNREACHABLE`; share reachable but empty -> test `Passed` with `reasonCode = EMPTY_FOLDER` (never `HOST_UNREACHABLE`).
- `afterIngest = Move`: after a run the file is in `processed`, a second run lists nothing new; the same bytes dropped again under another name -> `SkippedDuplicate` and moved.
- `rootPath` outside `IntegrationsMountRoots[tenant]` (for example another tenant's root) -> `400 INT-VALIDATION`, `field = configuration.rootPath`; a host on the platform deny list -> test `Failed`, `EGRESS_BLOCKED`.
- A file still being written (mtime 5 s ago, `minFileAgeSeconds = 30`) -> not read, no item row; read on a later run.
- Write access denied with `afterIngest = Move` -> test `Failed` at `Check write access`, `PERMISSION_DENIED`.

### 7.8 Network drive (`network-drive`)

**Purpose.** Pull documents from an SMB/CIFS share with configurable host, share and path; same engine and rules as Shared folder (DEC-06).

**Requirements and task.** SRC-ND01..ND05, SRC-C01..C10. Implementation and test task **T-205**. Direction: Source, category Storage. Capabilities: `{"pull":true,"push":false,"schedule":true,"eventTrigger":false,"dryRun":false}`.

#### 7.8.a Credential roles

| Role | Label | Req | Allowed variable types | Needed when |
|---|---|---|---|---|
| `secretVariableName` | Password | Yes* | `password`, `secret` | `authMode` = `"Explicit"` |

```json
[
  {
    "name": "secretVariableName",
    "label": "Password",
    "required": true,
    "variableTypes": [
      "password",
      "secret"
    ],
    "showWhen": {
      "field": "authMode",
      "equals": "Explicit"
    }
  }
]
```

#### 7.8.b Configuration fields

| Field | Type | Req | Default | Validation | Widget | Group | Visibility | Help text (UI copy) |
|---|---|---|---|---|---|---|---|---|
| `host` | string | Yes | none | length 0..253; pattern `^[A-Za-z0-9](?:[A-Za-z0-9.\-]{0,251}[A-Za-z0-9])?$` | text | Location | always | Host name or IPv4 address of the file server. |
| `share` | string | Yes | none | length 0..80; pattern `^[A-Za-z0-9 _.\-]{1,80}$` | text | Location | always | Name of the SMB share; administrative shares ending in $ are not allowed. |
| `path` | string | No | `"/"` | length 0..400; pattern `^/(?!.*\.\.)[^\\:*?"<>\|\x00]{0,399}$` | folderPath | Location | always | Folder inside the share to read, starting with /; use / for the share root. |
| `authMode` | string | No | `"Integrated"` | enum: Integrated, Explicit; `Integrated` only for hosts on the operator allow-list (GAP-SEC-13), else `400`, `field = configuration.authMode` | select | Authentication | always | Integrated uses the service identity of the Bold IDP host; Explicit uses the domain user below. |
| `domain` | string | No | none | length 0..63; pattern `^[A-Za-z0-9][A-Za-z0-9._\-]{0,62}$` | text | Authentication | showWhen `authMode` = `"Explicit"` | Optional Windows domain of the user. |
| `username` | string | Yes* | none | length 0..104; pattern `^[^\\/:*?"<>\|\x00]{1,104}$` | text | Authentication | showWhen `authMode` = `"Explicit"` | Account that reads the share. |
| `includeSubfolders` | boolean | No | `false` | - | toggle | Location | always | Also read documents in folders below the one selected. |
| `maxDepth` | integer | No | `5` | 1..20 | number | Location | showWhen `includeSubfolders` = `true` | How many folder levels below the selected folder are read. |
| `fileTypes` | array | No | `["pdf","docx","png","jpg","jpeg"]` | items string; 1..5 items; item enum: pdf, docx, png, jpg, jpeg | multiselect | Files | always | Only files with these extensions are ingested; other files are skipped. |
| `fileNameFilter` | string | No | `"*"` | length 1..200; pattern `^[A-Za-z0-9 _.\-*?()]{1,200}$`; matched by a linear-time glob matcher (GAP-SEC-22) | text | Files | advanced | Only file names matching this pattern are ingested; * matches any characters and ? matches one. |
| `maxFileSizeMb` | integer | No | `50` | 1..100 | number | Files | always | Larger files are rejected with FILE_TOO_LARGE. |
| `minFileAgeSeconds` | integer | No | `30` | 0..3600 | number | Files | advanced | Files changed more recently than this are left for the next run so half-written files are not read. |
| `afterIngest` | string | No | `"None"` | enum: None, Move | select | After ingest | always | Leave files untouched, move them to the processed folder. Moving or deleting needs write access. |
| `processedFolder` | string | No | `"processed"` | length 1..200; pattern `^(?!.*\.\.)(?!\.$)[A-Za-z0-9 _.\-]+(?:[/\\][A-Za-z0-9 _.\-]+)*$`; relative path; no `..`, drive letter or leading separator | folderPath | After ingest | showWhen `afterIngest` = `"Move"` | Subfolder that receives files after they are ingested; it is never read as a source. |
| `errorFolder` | string | No | `""` | length 0..200; pattern `^$\|^(?!.*\.\.)(?!\.$)[A-Za-z0-9 _.\-]+(?:[/\\][A-Za-z0-9 _.\-]+)*$`; empty = leave rejected files in place; must differ from `processedFolder` | folderPath | After ingest | showWhen `afterIngest` = `"Move"` | Optional subfolder that receives files rejected as unusable, such as empty, corrupt or infected files. |
| `scheduleEnabled` | boolean | No | `true` | - | toggle | Schedule | always | Check for new documents automatically; turn off to sync only with Sync now. |
| `scheduleMinutes` | integer | No | `15` | 5..1440 | number | Schedule | showWhen `scheduleEnabled` = `true` | How often the source is checked for new or changed documents. |
| `maxItemsPerRun` | integer | No | `1000` | 1..10000 | number | Advanced | advanced | A run stops after this many new or changed files; the next run continues with the rest. |

#### 7.8.c `detail` composition

Format: `\\{host}\{share}{path with / replaced by \, omitted when path is /}`

Example: `\\fileserver01\finance\inbox`

#### 7.8.d Test checks (`checks[]`, in order)

| # | Check name | Passes when | Failure -> reason code (contract 10.2) |
|---|---|---|---|
| 1 | `Resolve host` | `host` resolves and passes the egress guard. | DNS_FAILED; EGRESS_BLOCKED: host denied (loopback, link-local, multicast, platform deny list, or a private host without `IntegrationsAllowPrivateSources`). |
| 2 | `Connect` | TCP 445 is reachable and SMB 2.1 or later is negotiated. | HOST_UNREACHABLE; TIMEOUT; TLS_FAILED: signing or encryption required but not negotiable. |
| 3 | `Authenticate` | The service identity (Integrated) or the explicit user is accepted. | AUTH_FAILED. |
| 4 | `Open share` | `share` can be opened. | NOT_FOUND: no such share; PERMISSION_DENIED. |
| 5 | `Resolve folder` | `path` exists inside the share and is listable. | NOT_FOUND; PERMISSION_DENIED. |
| 6 | `List files` | Files are listed (recursively to `maxDepth` when enabled); message states `N supported items found`. | TIMEOUT. Zero supported items passes with `reasonCode = EMPTY_FOLDER` (SRC-ND05): unreachable host and empty folder are always distinct reason codes. |
| 7 | `Check write access` | Only when `afterIngest = Move`: probe file created in and deleted from `processedFolder`. | PERMISSION_DENIED. |

#### 7.8.e Idempotency and cursor

- `sourceExternalId` = the path relative to the configured root, `/` separators, Unicode NFC, original case (for example `2026/INV-1001.pdf`).
- Change key (cursor, SRC-SF04) = `<relativePath>|<sizeBytes>|<mtimeSeconds>` stored per file; `mtimeSeconds` is the modification time as whole Unix seconds UTC (unit: seconds, not ticks). Equal key -> `SkippedUnchanged` (file not read). Different key -> file is read once, its SHA-256 `contentHash` computed in the same pass, and a hash already known in the tenant gives `SkippedDuplicate` (SR-03); otherwise `Ingested`.
- `sourceExternalVersion` (the version stored on the document): shared folder and network drive = `<contentSha256>|<mtimeSeconds>`; SFTP = `<relativePath>|<sizeBytes>|<mtimeSeconds>` (SRC-FT05 name + size + mtime).
- Files whose mtime is younger than `minFileAgeSeconds` are left alone and not recorded (they are picked up by a later run).
- Processed and error folders are never enumerated. Items are processed oldest mtime first, at most `maxItemsPerRun` per run.
- Move/Delete runs only after the document is durably registered; if the move or delete fails the item stays `Ingested`, the next run sees an equal change key (`SkippedUnchanged`, no duplicate) and `health.lastError` records `PERMISSION_DENIED`.
- Changing the location fields (root, host, share, path, remote path) clears the cursor; hash duplicate detection prevents duplicate documents afterwards. The run-level cursor is the per-file table; files that are `Failed` are not recorded, so the next run retries them.
- After-ingest outcomes: `Ingested` and `SkippedDuplicate` files go to `processedFolder`; files `Rejected` for `EMPTY_FILE`, `CORRUPT_FILE`, `MALWARE_DETECTED` or `FILE_TOO_LARGE` go to `errorFolder` when it is set (else stay in place and are not re-evaluated until they change); `SkippedUnsupported` and transiently `Failed` files are never moved. A name clash at the target gets the suffix `-<first 8 hex of contentHash>` before the extension.
- Relative paths are relative to `\\host\share` + `path`. `sourceLocation` = `\\<host>\<share>\<path>\<relativePath>`.
- Recursive traversal (`includeSubfolders`, SRC-ND03) stops at `maxDepth` levels below `path`; deeper folders are not listed and not reported.

#### 7.8.f Security

- Same path-traversal, file-type, size and UNC rules as Shared folder (SRC-ND04): canonical-path containment, symbolic links and reparse points that leave the share are `PATH_TRAVERSAL`, `$` shares refused, no alternate data streams.
- SMB 1 is never negotiated; SMB signing is required whenever `authMode = Explicit`.
- Explicit mode: the password is resolved from the `secretVariableName` variable at connect time, sent only in the SMB authentication exchange (never in a path, URL or command line) and never logged; `domain` and `username` are ordinary configuration and are shown in audit `changes`.
- Host rule as Shared folder (GAP-SEC-01, GAP-SEC-12, GAP-SEC-14): loopback, link-local and multicast always denied; private ranges only for a tenant-allow-listed host with `IntegrationsAllowPrivateSources` on; the port is fixed at 445.
- **Integrated mode (GAP-SEC-13)** uses the identity of the host process and is accepted only for hosts on the operator allow-list; otherwise the service identity could read the platform's own shares. No credential is stored for it. The share must not resolve under the platform's own mount points (platform deny list).
- The SMB client connects to the IP literal validated by the egress guard (GAP-SEC-15); where Kerberos needs the host name for the SPN, the residual rebinding risk is recorded in the T-205 task card and mitigated by the platform deny list (confirmed at the task's Context Gate).

#### 7.8.g `configurationSchema`

Generated from the table in 7.8.b; `defaults` for the catalogue entry are the `default` values below (R-7).

```json
{
  "type": "object",
  "additionalProperties": false,
  "required": [
    "host",
    "share",
    "username"
  ],
  "properties": {
    "host": {
      "type": "string",
      "maxLength": 253,
      "pattern": "^[A-Za-z0-9](?:[A-Za-z0-9.\\-]{0,251}[A-Za-z0-9])?$",
      "x-ui": {
        "label": "Server",
        "helpText": "Host name or IPv4 address of the file server.",
        "placeholder": "fileserver01.contoso.local",
        "group": "Location",
        "order": 1,
        "widget": "text"
      }
    },
    "share": {
      "type": "string",
      "maxLength": 80,
      "pattern": "^[A-Za-z0-9 _.\\-]{1,80}$",
      "x-ui": {
        "label": "Share name",
        "helpText": "Name of the SMB share; administrative shares ending in $ are not allowed.",
        "group": "Location",
        "order": 2,
        "widget": "text"
      }
    },
    "path": {
      "type": "string",
      "default": "/",
      "maxLength": 400,
      "pattern": "^/(?!.*\\.\\.)[^\\\\:*?\"<>|\\x00]{0,399}$",
      "x-ui": {
        "label": "Folder in share",
        "helpText": "Folder inside the share to read, starting with /; use / for the share root.",
        "group": "Location",
        "order": 3,
        "widget": "folderPath"
      }
    },
    "authMode": {
      "type": "string",
      "enum": [
        "Integrated",
        "Explicit"
      ],
      "default": "Integrated",
      "x-ui": {
        "label": "Sign in as",
        "helpText": "Integrated uses the service identity of the Bold IDP host; Explicit uses the domain user below.",
        "group": "Authentication",
        "order": 4,
        "widget": "select"
      }
    },
    "domain": {
      "type": "string",
      "maxLength": 63,
      "pattern": "^[A-Za-z0-9][A-Za-z0-9._\\-]{0,62}$",
      "x-ui": {
        "label": "Domain",
        "helpText": "Optional Windows domain of the user.",
        "group": "Authentication",
        "order": 5,
        "widget": "text",
        "showWhen": {
          "field": "authMode",
          "equals": "Explicit"
        }
      }
    },
    "username": {
      "type": "string",
      "maxLength": 104,
      "pattern": "^[^\\\\/:*?\"<>|\\x00]{1,104}$",
      "x-ui": {
        "label": "User name",
        "helpText": "Account that reads the share.",
        "group": "Authentication",
        "order": 6,
        "widget": "text",
        "showWhen": {
          "field": "authMode",
          "equals": "Explicit"
        }
      }
    },
    "includeSubfolders": {
      "type": "boolean",
      "default": false,
      "x-ui": {
        "label": "Include subfolders",
        "helpText": "Also read documents in folders below the one selected.",
        "group": "Location",
        "order": 7,
        "widget": "toggle"
      }
    },
    "maxDepth": {
      "type": "integer",
      "default": 5,
      "minimum": 1,
      "maximum": 20,
      "x-ui": {
        "label": "Subfolder depth limit",
        "helpText": "How many folder levels below the selected folder are read.",
        "group": "Location",
        "order": 8,
        "widget": "number",
        "showWhen": {
          "field": "includeSubfolders",
          "equals": true
        }
      }
    },
    "fileTypes": {
      "type": "array",
      "default": [
        "pdf",
        "docx",
        "png",
        "jpg",
        "jpeg"
      ],
      "items": {
        "type": "string",
        "enum": [
          "pdf",
          "docx",
          "png",
          "jpg",
          "jpeg"
        ]
      },
      "minItems": 1,
      "maxItems": 5,
      "x-ui": {
        "label": "File types",
        "helpText": "Only files with these extensions are ingested; other files are skipped.",
        "group": "Files",
        "order": 9,
        "widget": "multiselect"
      }
    },
    "fileNameFilter": {
      "type": "string",
      "default": "*",
      "minLength": 1,
      "maxLength": 200,
      "pattern": "^[A-Za-z0-9 _.\\-*?()]{1,200}$",
      "x-ui": {
        "label": "File name filter",
        "helpText": "Only file names matching this pattern are ingested; * matches any characters and ? matches one.",
        "group": "Files",
        "order": 10,
        "widget": "text",
        "advanced": true
      }
    },
    "maxFileSizeMb": {
      "type": "integer",
      "default": 50,
      "minimum": 1,
      "maximum": 100,
      "x-ui": {
        "label": "Maximum file size (MB)",
        "helpText": "Larger files are rejected with FILE_TOO_LARGE.",
        "group": "Files",
        "order": 11,
        "widget": "number"
      }
    },
    "minFileAgeSeconds": {
      "type": "integer",
      "default": 30,
      "minimum": 0,
      "maximum": 3600,
      "x-ui": {
        "label": "Wait for files to settle (seconds)",
        "helpText": "Files changed more recently than this are left for the next run so half-written files are not read.",
        "group": "Files",
        "order": 12,
        "widget": "number",
        "advanced": true
      }
    },
    "afterIngest": {
      "type": "string",
      "enum": [
        "None",
        "Move"
      ],
      "default": "None",
      "x-ui": {
        "label": "After a file is ingested",
        "helpText": "Leave files untouched, move them to the processed folder. Moving or deleting needs write access.",
        "group": "After ingest",
        "order": 13,
        "widget": "select"
      }
    },
    "processedFolder": {
      "type": "string",
      "default": "processed",
      "minLength": 1,
      "maxLength": 200,
      "pattern": "^(?!.*\\.\\.)(?!\\.$)[A-Za-z0-9 _.\\-]+(?:[/\\\\][A-Za-z0-9 _.\\-]+)*$",
      "x-ui": {
        "label": "Processed folder",
        "helpText": "Subfolder that receives files after they are ingested; it is never read as a source.",
        "group": "After ingest",
        "order": 14,
        "widget": "folderPath",
        "showWhen": {
          "field": "afterIngest",
          "equals": "Move"
        }
      }
    },
    "errorFolder": {
      "type": "string",
      "default": "",
      "maxLength": 200,
      "pattern": "^$|^(?!.*\\.\\.)(?!\\.$)[A-Za-z0-9 _.\\-]+(?:[/\\\\][A-Za-z0-9 _.\\-]+)*$",
      "x-ui": {
        "label": "Error folder",
        "helpText": "Optional subfolder that receives files rejected as unusable, such as empty, corrupt or infected files.",
        "group": "After ingest",
        "order": 15,
        "widget": "folderPath",
        "showWhen": {
          "field": "afterIngest",
          "equals": "Move"
        }
      }
    },
    "scheduleEnabled": {
      "type": "boolean",
      "default": true,
      "x-ui": {
        "label": "Run on a schedule",
        "helpText": "Check for new documents automatically; turn off to sync only with Sync now.",
        "group": "Schedule",
        "order": 16,
        "widget": "toggle"
      }
    },
    "scheduleMinutes": {
      "type": "integer",
      "default": 15,
      "minimum": 5,
      "maximum": 1440,
      "x-ui": {
        "label": "Check every (minutes)",
        "helpText": "How often the source is checked for new or changed documents.",
        "group": "Schedule",
        "order": 17,
        "widget": "number",
        "showWhen": {
          "field": "scheduleEnabled",
          "equals": true
        }
      }
    },
    "maxItemsPerRun": {
      "type": "integer",
      "default": 1000,
      "minimum": 1,
      "maximum": 10000,
      "x-ui": {
        "label": "Maximum items per run",
        "helpText": "A run stops after this many new or changed files; the next run continues with the rest.",
        "group": "Advanced",
        "order": 18,
        "widget": "number",
        "advanced": true
      }
    }
  }
}
```

#### 7.8.h Example `POST /api/v1/integrations/sources`

```json
{
  "name": "Branch scanner share",
  "kind": "network-drive",
  "configuration": {
    "host": "fileserver01.contoso.local",
    "share": "scans",
    "path": "/inbox",
    "authMode": "Explicit",
    "domain": "CONTOSO",
    "username": "svc-idp-read",
    "includeSubfolders": true,
    "maxDepth": 2,
    "fileTypes": [
      "pdf"
    ],
    "fileNameFilter": "*",
    "maxFileSizeMb": 50,
    "minFileAgeSeconds": 30,
    "afterIngest": "None",
    "scheduleEnabled": true,
    "scheduleMinutes": 10,
    "maxItemsPerRun": 1000
  },
  "credentials": {
    "secretVariableName": "SCANSHARE_PASSWORD"
  }
}
```

#### 7.8.i Failure modes the integration test must cover

- Wrong password in Explicit mode -> test `Failed` at `Authenticate`, `AUTH_FAILED`.
- Server powered off -> `Failed` at `Connect`, `HOST_UNREACHABLE`; the source health becomes `Failed` after three failed runs, never `Healthy` with `EMPTY_FOLDER`.
- `authMode = Integrated` for a host not on the operator allow-list -> `400 INT-VALIDATION`, `field = configuration.authMode`; a loopback host -> test `Failed` at `Resolve host`, `EGRESS_BLOCKED`.
- Share exists, folder empty -> test `Passed` with `EMPTY_FOLDER`; run `Succeeded` with `discovered = 0`.
- `share = C$` -> `400 INT-VALIDATION`, `field = configuration.share`.
- Depth: with `maxDepth = 2`, a PDF three levels down is not listed; one two levels down is `Ingested`.
- Explicit mode without `secretVariableName` -> `400 INT-VALIDATION`, `field = credentials.secretVariableName`.

### 7.9 SFTP (`sftp`)

**Purpose.** Pull documents from an SFTP/SSH server with host-key verification on by default.

**Requirements and task.** SRC-FT01..FT05, SRC-C01..C10. Implementation and test task **T-206**. Direction: Source, category Storage. Capabilities: `{"pull":true,"push":false,"schedule":true,"eventTrigger":false,"dryRun":false}`.

#### 7.9.a Credential roles

| Role | Label | Req | Allowed variable types | Needed when |
|---|---|---|---|---|
| `privateKeyVariableName` | Private key | Yes* | `privateKey` | `authType` = `"PrivateKey"` |
| `passphraseVariableName` | Key passphrase | No | `password`, `secret` | `authType` = `"PrivateKey"` |
| `passwordVariableName` | Password | Yes* | `password` | `authType` = `"Password"` |

```json
[
  {
    "name": "privateKeyVariableName",
    "label": "Private key",
    "required": true,
    "variableTypes": [
      "privateKey"
    ],
    "showWhen": {
      "field": "authType",
      "equals": "PrivateKey"
    }
  },
  {
    "name": "passphraseVariableName",
    "label": "Key passphrase",
    "required": false,
    "variableTypes": [
      "password",
      "secret"
    ],
    "showWhen": {
      "field": "authType",
      "equals": "PrivateKey"
    }
  },
  {
    "name": "passwordVariableName",
    "label": "Password",
    "required": true,
    "variableTypes": [
      "password"
    ],
    "showWhen": {
      "field": "authType",
      "equals": "Password"
    }
  }
]
```

#### 7.9.b Configuration fields

| Field | Type | Req | Default | Validation | Widget | Group | Visibility | Help text (UI copy) |
|---|---|---|---|---|---|---|---|---|
| `host` | string | Yes | none | length 0..253; pattern `^[A-Za-z0-9](?:[A-Za-z0-9.\-]{0,251}[A-Za-z0-9])?$` | text | Connection | always | Host name or IPv4 address of the SFTP server. |
| `port` | integer | No | `22` | 1..65535 | number | Connection | always | TCP port of the SSH service. |
| `username` | string | Yes | none | length 0..64; pattern `^[A-Za-z0-9_.@\-]{1,64}$` | text | Authentication | always | Account used to sign in. |
| `authType` | string | No | `"PrivateKey"` | enum: PrivateKey, Password | select | Authentication | always | Private key is recommended; password sign-in is supported for servers that need it. |
| `verifyHostKey` | boolean | No | `true` | - | toggle | Security | always | Refuse to connect unless the server's host key matches a fingerprint below. Turning this off is a security override. |
| `hostKeyFingerprints` | array | Yes* | none | items string; 1..5 items; item pattern `^SHA256:[A-Za-z0-9+/]{43}$` | textarea | Security | showWhen `verifyHostKey` = `true` | One or more SHA256 fingerprints of the server's host keys, as printed by ssh-keygen -lf, for example SHA256:AbC… |
| `hostKeyOverrideReason` | string | Yes* | none | length 10..500; setting `verifyHostKey = false` needs the tenant-administrator role (contract SR-01) | text | Security | showWhen `verifyHostKey` = `false` | Why verification is turned off; recorded in the audit trail. |
| `remotePath` | string | No | `"/"` | length 0..1024; pattern `^/(?!.*\.\.)[^\\\x00]{0,1023}$` | folderPath | Location | always | Absolute folder on the server to read, for example /outbound/invoices. |
| `includeSubfolders` | boolean | No | `false` | - | toggle | Location | always | Also read documents in folders below the one selected. |
| `maxDepth` | integer | No | `5` | 1..20 | number | Location | showWhen `includeSubfolders` = `true` | How many folder levels below the selected folder are read. |
| `fileTypes` | array | No | `["pdf","docx","png","jpg","jpeg"]` | items string; 1..5 items; item enum: pdf, docx, png, jpg, jpeg | multiselect | Files | always | Only files with these extensions are ingested; other files are skipped. |
| `fileNameFilter` | string | No | `"*"` | length 1..200; pattern `^[A-Za-z0-9 _.\-*?()]{1,200}$`; matched by a linear-time glob matcher (GAP-SEC-22) | text | Files | advanced | Only file names matching this pattern are ingested; * matches any characters and ? matches one. |
| `maxFileSizeMb` | integer | No | `50` | 1..100 | number | Files | always | Larger files are rejected with FILE_TOO_LARGE. |
| `minFileAgeSeconds` | integer | No | `30` | 0..3600 | number | Files | advanced | Files changed more recently than this are left for the next run so half-written files are not read. |
| `afterIngest` | string | No | `"None"` | enum: None, Move, Delete | select | After ingest | always | Leave files untouched, move them to the processed folder, or delete them. Moving or deleting needs write access. |
| `processedFolder` | string | No | `"processed"` | length 1..200; pattern `^(?!.*\.\.)(?!\.$)[A-Za-z0-9 _.\-]+(?:[/\\][A-Za-z0-9 _.\-]+)*$`; relative path; no `..`, drive letter or leading separator | folderPath | After ingest | showWhen `afterIngest` = `"Move"` | Subfolder that receives files after they are ingested; it is never read as a source. |
| `errorFolder` | string | No | `""` | length 0..200; pattern `^$\|^(?!.*\.\.)(?!\.$)[A-Za-z0-9 _.\-]+(?:[/\\][A-Za-z0-9 _.\-]+)*$`; empty = leave rejected files in place; must differ from `processedFolder` | folderPath | After ingest | showWhen `afterIngest` = `"Move"` | Optional subfolder that receives files rejected as unusable, such as empty, corrupt or infected files. |
| `scheduleEnabled` | boolean | No | `true` | - | toggle | Schedule | always | Check for new documents automatically; turn off to sync only with Sync now. |
| `scheduleMinutes` | integer | No | `15` | 5..1440 | number | Schedule | showWhen `scheduleEnabled` = `true` | How often the source is checked for new or changed documents. |
| `maxItemsPerRun` | integer | No | `1000` | 1..10000 | number | Advanced | advanced | A run stops after this many new or changed files; the next run continues with the rest. |

#### 7.9.c `detail` composition

Format: `sftp://{host}[:{port} when not 22]{remotePath}`

Example: `sftp://sftp.partner.example/outbound/invoices`

#### 7.9.d Test checks (`checks[]`, in order)

| # | Check name | Passes when | Failure -> reason code (contract 10.2) |
|---|---|---|---|
| 1 | `Resolve host` | `host` resolves and passes the egress guard. | DNS_FAILED; EGRESS_BLOCKED: host denied (loopback, link-local, multicast, platform deny list, or a private host without `IntegrationsAllowPrivateSources`). |
| 2 | `Connect` | TCP connect and SSH key exchange complete within the timeout. | HOST_UNREACHABLE; TIMEOUT. |
| 3 | `Verify host key` | The presented host key's SHA-256 fingerprint equals one of `hostKeyFingerprints` (skipped, with message `Verification disabled by override`, when `verifyHostKey = false`). | HOST_KEY_MISMATCH: the message includes the observed fingerprint so an administrator can compare it. |
| 4 | `Authenticate` | Private-key (with optional passphrase) or password authentication succeeds. | AUTH_FAILED: includes an unreadable key or wrong passphrase. |
| 5 | `Resolve folder` | `remotePath` exists and is a directory. | NOT_FOUND; PERMISSION_DENIED. |
| 6 | `List files` | Files are listed; message states `N supported items found` (first 200 inspected). | PERMISSION_DENIED; TIMEOUT. Zero supported items passes with `reasonCode = EMPTY_FOLDER`. |
| 7 | `Check write access` | Only when `afterIngest` is `Move` or `Delete`: a probe file is created in and removed from the target. | PERMISSION_DENIED. |

#### 7.9.e Idempotency and cursor

- `sourceExternalId` = the path relative to the configured root, `/` separators, Unicode NFC, original case (for example `2026/INV-1001.pdf`).
- Change key (cursor, SRC-SF04) = `<relativePath>|<sizeBytes>|<mtimeSeconds>` stored per file; `mtimeSeconds` is the modification time as whole Unix seconds UTC (unit: seconds, not ticks). Equal key -> `SkippedUnchanged` (file not read). Different key -> file is read once, its SHA-256 `contentHash` computed in the same pass, and a hash already known in the tenant gives `SkippedDuplicate` (SR-03); otherwise `Ingested`.
- `sourceExternalVersion` (the version stored on the document): shared folder and network drive = `<contentSha256>|<mtimeSeconds>`; SFTP = `<relativePath>|<sizeBytes>|<mtimeSeconds>` (SRC-FT05 name + size + mtime).
- Files whose mtime is younger than `minFileAgeSeconds` are left alone and not recorded (they are picked up by a later run).
- Processed and error folders are never enumerated. Items are processed oldest mtime first, at most `maxItemsPerRun` per run.
- Move/Delete runs only after the document is durably registered; if the move or delete fails the item stays `Ingested`, the next run sees an equal change key (`SkippedUnchanged`, no duplicate) and `health.lastError` records `PERMISSION_DENIED`.
- Changing the location fields (root, host, share, path, remote path) clears the cursor; hash duplicate detection prevents duplicate documents afterwards. The run-level cursor is the per-file table; files that are `Failed` are not recorded, so the next run retries them.
- After-ingest outcomes: `Ingested` and `SkippedDuplicate` files go to `processedFolder`; files `Rejected` for `EMPTY_FILE`, `CORRUPT_FILE`, `MALWARE_DETECTED` or `FILE_TOO_LARGE` go to `errorFolder` when it is set (else stay in place and are not re-evaluated until they change); `SkippedUnsupported` and transiently `Failed` files are never moved. A name clash at the target gets the suffix `-<first 8 hex of contentHash>` before the extension.
- SFTP cursor (SRC-FT05) is name + size + mtime: the relative path is the name, size from the attribute listing, mtime in whole seconds UTC.
- `afterIngest = Delete` removes the remote file only after the document is durably registered (at-least-once: a crash before the delete re-reads the file and ends `SkippedDuplicate`). `sourceLocation` = `sftp://<host>[:<port>]/<absolute remote path>`.
- Remote symbolic links are not followed and are reported `SkippedUnsupported`.

#### 7.9.f Security

- **Host-key verification is on by default (SRC-FT04).** With `verifyHostKey = true` the connection is refused unless the host key matches a configured fingerprint; there is no trust-on-first-use.
- **Audited override (contract SR-01).** `verifyHostKey = false` requires the tenant-administrator role (else `403 INT-FORBIDDEN`), a `hostKeyOverrideReason` of 10 to 500 characters and writes the audit event `integration.override.host-key-check-disabled` with that reason; setting it back to `true` is audited as a normal update. The override is shown on the card and in the form as a warning.
- The private key is an environment variable of type `privateKey` (PEM or OpenSSH, validated on write, 2.4); the passphrase is a separate role. Neither is logged or returned; the key material is held in memory only for the connection.
- DSA keys, RSA keys under 2048 bits, CBC ciphers and `keyboard-interactive` authentication are not supported. Agent forwarding and port forwarding are disabled.
- Remote names that contain `/`, `\`, NUL or a `..` segment are `Rejected` `PATH_TRAVERSAL`; remote names are never used as local paths.
- Host rule (GAP-SEC-01, GAP-SEC-12, GAP-SEC-14): loopback, link-local and multicast always denied; private ranges only for a tenant-allow-listed host with `IntegrationsAllowPrivateSources` on; any port 1..65535 is permitted. The client connects to the IP literal validated by the guard (GAP-SEC-15); host-key verification uses the fingerprint, not the name, so there is no residual rebinding risk when `verifyHostKey = true`.

#### 7.9.g `configurationSchema`

Generated from the table in 7.9.b; `defaults` for the catalogue entry are the `default` values below (R-7).

```json
{
  "type": "object",
  "additionalProperties": false,
  "required": [
    "host",
    "username",
    "hostKeyFingerprints",
    "hostKeyOverrideReason"
  ],
  "properties": {
    "host": {
      "type": "string",
      "maxLength": 253,
      "pattern": "^[A-Za-z0-9](?:[A-Za-z0-9.\\-]{0,251}[A-Za-z0-9])?$",
      "x-ui": {
        "label": "Host",
        "helpText": "Host name or IPv4 address of the SFTP server.",
        "placeholder": "sftp.partner.example",
        "group": "Connection",
        "order": 1,
        "widget": "text"
      }
    },
    "port": {
      "type": "integer",
      "default": 22,
      "minimum": 1,
      "maximum": 65535,
      "x-ui": {
        "label": "Port",
        "helpText": "TCP port of the SSH service.",
        "group": "Connection",
        "order": 2,
        "widget": "number"
      }
    },
    "username": {
      "type": "string",
      "maxLength": 64,
      "pattern": "^[A-Za-z0-9_.@\\-]{1,64}$",
      "x-ui": {
        "label": "User name",
        "helpText": "Account used to sign in.",
        "group": "Authentication",
        "order": 3,
        "widget": "text"
      }
    },
    "authType": {
      "type": "string",
      "enum": [
        "PrivateKey",
        "Password"
      ],
      "default": "PrivateKey",
      "x-ui": {
        "label": "Authentication",
        "helpText": "Private key is recommended; password sign-in is supported for servers that need it.",
        "group": "Authentication",
        "order": 4,
        "widget": "select"
      }
    },
    "verifyHostKey": {
      "type": "boolean",
      "default": true,
      "x-ui": {
        "label": "Verify host key",
        "helpText": "Refuse to connect unless the server's host key matches a fingerprint below. Turning this off is a security override.",
        "group": "Security",
        "order": 5,
        "widget": "toggle"
      }
    },
    "hostKeyFingerprints": {
      "type": "array",
      "items": {
        "type": "string",
        "pattern": "^SHA256:[A-Za-z0-9+/]{43}$"
      },
      "minItems": 1,
      "maxItems": 5,
      "x-ui": {
        "label": "Trusted host-key fingerprints",
        "helpText": "One or more SHA256 fingerprints of the server's host keys, as printed by ssh-keygen -lf, for example SHA256:AbC…",
        "group": "Security",
        "order": 6,
        "widget": "textarea",
        "showWhen": {
          "field": "verifyHostKey",
          "equals": true
        }
      }
    },
    "hostKeyOverrideReason": {
      "type": "string",
      "minLength": 10,
      "maxLength": 500,
      "x-ui": {
        "label": "Reason for skipping host-key verification",
        "helpText": "Why verification is turned off; recorded in the audit trail.",
        "group": "Security",
        "order": 7,
        "widget": "text",
        "showWhen": {
          "field": "verifyHostKey",
          "equals": false
        }
      }
    },
    "remotePath": {
      "type": "string",
      "default": "/",
      "maxLength": 1024,
      "pattern": "^/(?!.*\\.\\.)[^\\\\\\x00]{0,1023}$",
      "x-ui": {
        "label": "Remote folder",
        "helpText": "Absolute folder on the server to read, for example /outbound/invoices.",
        "group": "Location",
        "order": 8,
        "widget": "folderPath"
      }
    },
    "includeSubfolders": {
      "type": "boolean",
      "default": false,
      "x-ui": {
        "label": "Include subfolders",
        "helpText": "Also read documents in folders below the one selected.",
        "group": "Location",
        "order": 9,
        "widget": "toggle"
      }
    },
    "maxDepth": {
      "type": "integer",
      "default": 5,
      "minimum": 1,
      "maximum": 20,
      "x-ui": {
        "label": "Subfolder depth limit",
        "helpText": "How many folder levels below the selected folder are read.",
        "group": "Location",
        "order": 10,
        "widget": "number",
        "showWhen": {
          "field": "includeSubfolders",
          "equals": true
        }
      }
    },
    "fileTypes": {
      "type": "array",
      "default": [
        "pdf",
        "docx",
        "png",
        "jpg",
        "jpeg"
      ],
      "items": {
        "type": "string",
        "enum": [
          "pdf",
          "docx",
          "png",
          "jpg",
          "jpeg"
        ]
      },
      "minItems": 1,
      "maxItems": 5,
      "x-ui": {
        "label": "File types",
        "helpText": "Only files with these extensions are ingested; other files are skipped.",
        "group": "Files",
        "order": 11,
        "widget": "multiselect"
      }
    },
    "fileNameFilter": {
      "type": "string",
      "default": "*",
      "minLength": 1,
      "maxLength": 200,
      "pattern": "^[A-Za-z0-9 _.\\-*?()]{1,200}$",
      "x-ui": {
        "label": "File name filter",
        "helpText": "Only file names matching this pattern are ingested; * matches any characters and ? matches one.",
        "group": "Files",
        "order": 12,
        "widget": "text",
        "advanced": true
      }
    },
    "maxFileSizeMb": {
      "type": "integer",
      "default": 50,
      "minimum": 1,
      "maximum": 100,
      "x-ui": {
        "label": "Maximum file size (MB)",
        "helpText": "Larger files are rejected with FILE_TOO_LARGE.",
        "group": "Files",
        "order": 13,
        "widget": "number"
      }
    },
    "minFileAgeSeconds": {
      "type": "integer",
      "default": 30,
      "minimum": 0,
      "maximum": 3600,
      "x-ui": {
        "label": "Wait for files to settle (seconds)",
        "helpText": "Files changed more recently than this are left for the next run so half-written files are not read.",
        "group": "Files",
        "order": 14,
        "widget": "number",
        "advanced": true
      }
    },
    "afterIngest": {
      "type": "string",
      "enum": [
        "None",
        "Move",
        "Delete"
      ],
      "default": "None",
      "x-ui": {
        "label": "After a file is ingested",
        "helpText": "Leave files untouched, move them to the processed folder, or delete them. Moving or deleting needs write access.",
        "group": "After ingest",
        "order": 15,
        "widget": "select"
      }
    },
    "processedFolder": {
      "type": "string",
      "default": "processed",
      "minLength": 1,
      "maxLength": 200,
      "pattern": "^(?!.*\\.\\.)(?!\\.$)[A-Za-z0-9 _.\\-]+(?:[/\\\\][A-Za-z0-9 _.\\-]+)*$",
      "x-ui": {
        "label": "Processed folder",
        "helpText": "Subfolder that receives files after they are ingested; it is never read as a source.",
        "group": "After ingest",
        "order": 16,
        "widget": "folderPath",
        "showWhen": {
          "field": "afterIngest",
          "equals": "Move"
        }
      }
    },
    "errorFolder": {
      "type": "string",
      "default": "",
      "maxLength": 200,
      "pattern": "^$|^(?!.*\\.\\.)(?!\\.$)[A-Za-z0-9 _.\\-]+(?:[/\\\\][A-Za-z0-9 _.\\-]+)*$",
      "x-ui": {
        "label": "Error folder",
        "helpText": "Optional subfolder that receives files rejected as unusable, such as empty, corrupt or infected files.",
        "group": "After ingest",
        "order": 17,
        "widget": "folderPath",
        "showWhen": {
          "field": "afterIngest",
          "equals": "Move"
        }
      }
    },
    "scheduleEnabled": {
      "type": "boolean",
      "default": true,
      "x-ui": {
        "label": "Run on a schedule",
        "helpText": "Check for new documents automatically; turn off to sync only with Sync now.",
        "group": "Schedule",
        "order": 18,
        "widget": "toggle"
      }
    },
    "scheduleMinutes": {
      "type": "integer",
      "default": 15,
      "minimum": 5,
      "maximum": 1440,
      "x-ui": {
        "label": "Check every (minutes)",
        "helpText": "How often the source is checked for new or changed documents.",
        "group": "Schedule",
        "order": 19,
        "widget": "number",
        "showWhen": {
          "field": "scheduleEnabled",
          "equals": true
        }
      }
    },
    "maxItemsPerRun": {
      "type": "integer",
      "default": 1000,
      "minimum": 1,
      "maximum": 10000,
      "x-ui": {
        "label": "Maximum items per run",
        "helpText": "A run stops after this many new or changed files; the next run continues with the rest.",
        "group": "Advanced",
        "order": 20,
        "widget": "number",
        "advanced": true
      }
    }
  }
}
```

#### 7.9.h Example `POST /api/v1/integrations/sources`

```json
{
  "name": "Partner SFTP drop",
  "kind": "sftp",
  "configuration": {
    "host": "sftp.partner.example",
    "port": 22,
    "username": "boldidp",
    "authType": "PrivateKey",
    "verifyHostKey": true,
    "hostKeyFingerprints": [
      "SHA256:uNiVztksCsDhcc0u9e8BujQXVUpKZIDTMczCvj3tD2s"
    ],
    "remotePath": "/outbound/invoices",
    "includeSubfolders": false,
    "fileTypes": [
      "pdf"
    ],
    "fileNameFilter": "INV-*",
    "maxFileSizeMb": 50,
    "minFileAgeSeconds": 30,
    "afterIngest": "Move",
    "processedFolder": "processed",
    "errorFolder": "",
    "scheduleEnabled": true,
    "scheduleMinutes": 15,
    "maxItemsPerRun": 1000
  },
  "credentials": {
    "privateKeyVariableName": "PARTNER_SFTP_KEY",
    "passphraseVariableName": "PARTNER_SFTP_KEY_PASSPHRASE"
  }
}
```

#### 7.9.i Failure modes the integration test must cover

- Server presents a different host key -> test `Failed` at `Verify host key`, `HOST_KEY_MISMATCH`, no authentication attempted (assert the test double saw no auth packet).
- `verifyHostKey = false` by a user without the tenant-administrator role -> `403 INT-FORBIDDEN`; with the role but no reason -> `400 INT-VALIDATION`, `field = configuration.hostKeyOverrideReason`; accepted request writes an `integration.override.host-key-check-disabled` audit event containing the reason.
- Wrong passphrase -> `Failed` at `Authenticate`, `AUTH_FAILED`; private-key variable that is not a parseable key -> `CREDENTIAL_INVALID`.
- Same file name, size and mtime on the next poll -> `SkippedUnchanged`; same name but larger size -> re-read and ingested as a new document with `sourceExternalVersion = <path>|<size>|<mtimeSeconds>`.
- `afterIngest = Delete`: remote file is gone after the run; if the delete is denied the item is still `Ingested` and a later run reports `SkippedUnchanged`.
- Folder reachable but empty -> test `Passed` with `EMPTY_FOLDER`.

### 7.10 Azure Blob Storage (`azure-blob`)

**Purpose.** Pull blobs from an Azure Storage container by polling.

**Requirements and task.** SRC-AB01..AB05, SRC-C01..C10 (SRC-AB03 event trigger: specified in contract 8.9, deferred; SRC-AB05 Key Vault: deferred, contract 2.4). Implementation and test task **T-207**. Direction: Source, category Storage. Capabilities: `{"pull":true,"push":false,"schedule":true,"eventTrigger":false,"dryRun":false}`.

#### 7.10.a Credential roles

| Role | Label | Req | Allowed variable types | Needed when |
|---|---|---|---|---|
| `secretVariableName` | Client secret | Yes* | `secret` | `authMode` = `"ServicePrincipal"` |

```json
[
  {
    "name": "secretVariableName",
    "label": "Client secret",
    "required": true,
    "variableTypes": [
      "secret"
    ],
    "showWhen": {
      "field": "authMode",
      "equals": "ServicePrincipal"
    }
  }
]
```

#### 7.10.b Configuration fields

| Field | Type | Req | Default | Validation | Widget | Group | Visibility | Help text (UI copy) |
|---|---|---|---|---|---|---|---|---|
| `authMode` | string | No | `"ManagedIdentity"` | enum: ManagedIdentity, ServicePrincipal; `ManagedIdentity` needs `accountName` on the operator-managed `IntegrationsManagedIdentityAccounts` list for the tenant (GAP-SEC-01, GAP-SEC-17), else `400`, `field = configuration.accountName` | select | Authentication | always | Managed identity (recommended) uses the identity of the Bold IDP host; Service principal uses an app registration and secret. |
| `directoryTenantId` | string | Yes* | none | length 0..253; pattern `^(?:[0-9a-fA-F]{8}(?:-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}\|[A-Za-z0-9][A-Za-z0-9.\-]{1,250}\.[A-Za-z]{2,})$` | text | Authentication | showWhen `authMode` = `"ServicePrincipal"` | Directory (tenant) id or primary domain that owns the app registration. |
| `clientId` | string | Yes* | none | pattern `^[0-9a-fA-F]{8}(?:-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}$` | text | Authentication | showWhen `authMode` = `"ServicePrincipal"` | Client id of the service principal. |
| `accountName` | string | Yes | none | length 0..24; pattern `^[a-z0-9]{3,24}$` | text | Location | always | Name of the storage account, 3 to 24 lower-case letters and digits. |
| `containerName` | string | Yes | none | length 3..63; pattern `^(?!.*--)[a-z0-9][a-z0-9\-]{1,61}[a-z0-9]$` | text | Location | always | Name of the blob container to read. |
| `prefix` | string | No | `""` | length 0..512; pattern `^(?!/)[^\\\x00]{0,512}$` | folderPath | Location | always | Only blobs whose name starts with this prefix are read; leave empty for the whole container. |
| `includeSubfolders` | boolean | No | `true` | default differs from folder sources: blob listing is flat | toggle | Location | always | Also read blobs whose names continue with / after the prefix; off reads only the prefix level. |
| `fileTypes` | array | No | `["pdf","docx","png","jpg","jpeg"]` | items string; 1..5 items; item enum: pdf, docx, png, jpg, jpeg | multiselect | Files | always | Only files with these extensions are ingested; other files are skipped. |
| `fileNameFilter` | string | No | `"*"` | length 1..200; pattern `^[A-Za-z0-9 _.\-*?()]{1,200}$`; matched by a linear-time glob matcher (GAP-SEC-22) | text | Files | advanced | Only file names matching this pattern are ingested; * matches any characters and ? matches one. |
| `maxFileSizeMb` | integer | No | `50` | 1..100 | number | Files | always | Larger files are rejected with FILE_TOO_LARGE. |
| `scheduleEnabled` | boolean | No | `true` | - | toggle | Schedule | always | Check for new documents automatically; turn off to sync only with Sync now. |
| `scheduleMinutes` | integer | No | `15` | 5..1440 | number | Schedule | showWhen `scheduleEnabled` = `true` | How often the source is checked for new or changed documents. |
| `maxItemsPerRun` | integer | No | `1000` | 1..10000 | number | Advanced | advanced | A run stops after this many new or changed files; the next run continues with the rest. |

#### 7.10.c `detail` composition

Format: `{accountName}/{containerName}[/{prefix without trailing /}]`

Example: `stcontoso/invoices/inbox`

#### 7.10.d Test checks (`checks[]`, in order)

| # | Check name | Passes when | Failure -> reason code (contract 10.2) |
|---|---|---|---|
| 1 | `Authenticate` | A Storage access token is acquired (managed identity, or client credentials for a service principal). | AUTH_FAILED: bad secret, tenant or client id; CREDENTIAL_INVALID: secret variable missing or unusable; PERMISSION_DENIED: `accountName` not on the managed-identity allow-list; HOST_UNREACHABLE / DNS_FAILED / TLS_FAILED / TIMEOUT. |
| 2 | `Resolve container` | `GET /{container}?restype=container` succeeds. | NOT_FOUND: no such account or container; PERMISSION_DENIED: no data-reader role. |
| 3 | `List blobs` | Blobs under `prefix` are listed; message states `N supported items found` (first 200 inspected). | PERMISSION_DENIED; RATE_LIMITED_BY_TARGET: 503 `ServerBusy`; TIMEOUT. Zero supported items passes with `reasonCode = EMPTY_FOLDER`. |

#### 7.10.e Idempotency and cursor

- `sourceExternalId` = the blob name (full name including prefix); `sourceLocation` = `https://<accountName>.blob.core.windows.net/<container>/<blobName>` (no SAS, no query).
- Change key = `<blobName>|<ETag>` (SRC-AB04); stored per blob. `sourceExternalVersion` = the `ETag`. Equal key -> `SkippedUnchanged` (no download, taken from the listing). New ETag -> download, hash; `SkippedDuplicate` or a new document (same rule as SharePoint). No run-level cursor: the per-blob table is the cursor and is committed per blob.
- Every run lists the prefix (`includeSubfolders = false` lists with delimiter `/`); only current blob versions are considered, snapshots and soft-deleted blobs are ignored. Oldest `Last-Modified` first, at most `maxItemsPerRun` new or changed blobs.
- Blobs in the Archive tier cannot be read: item `Failed` `DOWNLOAD_FAILED` (SR-16), retried on later runs (not recorded in the cursor).
- Changing `accountName`, `containerName` or `prefix` clears the cursor.

#### 7.10.f Security

- The storage endpoint is built by the server as `https://<accountName>.blob.core.windows.net`; no host or `endpointUrl` is accepted from the user, so there is no SSRF surface (test doubles are injected through the connector's transport port, never through configuration). TLS only; the HTTP client may pin the connection to the resolved IP (GAP-SEC-15).
- Managed identity (SRC-AB01, preferred): refused for storage accounts not on the operator-managed per-tenant list `IntegrationsManagedIdentityAccounts` (GAP-SEC-01, GAP-SEC-17), otherwise one tenant could read another's account through the shared identity. Needs the `Storage Blob Data Reader` role only.
- Service principal: `secretVariableName` is a `secret` variable; `Storage Blob Data Reader` only. Shared keys, account SAS and connection strings are not accepted (Choice C-08).
- Blob names are never used as local paths; the file name is the last segment, sanitised.
- Key Vault references (SRC-AB05) are deferred (contract 2.4, INT-D19): no schema field or variable type is used for them in Phase 1.
- Notification triggers (SRC-AB03 / SRC-S303) are specified in contract 8.9 and deferred in Phase 1: `eventTrigger = false`, polling only; no event field or secret role exists in the schema.

#### 7.10.g `configurationSchema`

Generated from the table in 7.10.b; `defaults` for the catalogue entry are the `default` values below (R-7).

```json
{
  "type": "object",
  "additionalProperties": false,
  "required": [
    "directoryTenantId",
    "clientId",
    "accountName",
    "containerName"
  ],
  "properties": {
    "authMode": {
      "type": "string",
      "enum": [
        "ManagedIdentity",
        "ServicePrincipal"
      ],
      "default": "ManagedIdentity",
      "x-ui": {
        "label": "Authentication",
        "helpText": "Managed identity (recommended) uses the identity of the Bold IDP host; Service principal uses an app registration and secret.",
        "group": "Authentication",
        "order": 1,
        "widget": "select"
      }
    },
    "directoryTenantId": {
      "type": "string",
      "maxLength": 253,
      "pattern": "^(?:[0-9a-fA-F]{8}(?:-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}|[A-Za-z0-9][A-Za-z0-9.\\-]{1,250}\\.[A-Za-z]{2,})$",
      "x-ui": {
        "label": "Microsoft Entra tenant",
        "helpText": "Directory (tenant) id or primary domain that owns the app registration.",
        "group": "Authentication",
        "order": 2,
        "widget": "text",
        "showWhen": {
          "field": "authMode",
          "equals": "ServicePrincipal"
        }
      }
    },
    "clientId": {
      "type": "string",
      "pattern": "^[0-9a-fA-F]{8}(?:-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}$",
      "x-ui": {
        "label": "Application (client) id",
        "helpText": "Client id of the service principal.",
        "group": "Authentication",
        "order": 3,
        "widget": "text",
        "showWhen": {
          "field": "authMode",
          "equals": "ServicePrincipal"
        }
      }
    },
    "accountName": {
      "type": "string",
      "maxLength": 24,
      "pattern": "^[a-z0-9]{3,24}$",
      "x-ui": {
        "label": "Storage account",
        "helpText": "Name of the storage account, 3 to 24 lower-case letters and digits.",
        "group": "Location",
        "order": 4,
        "widget": "text"
      }
    },
    "containerName": {
      "type": "string",
      "minLength": 3,
      "maxLength": 63,
      "pattern": "^(?!.*--)[a-z0-9][a-z0-9\\-]{1,61}[a-z0-9]$",
      "x-ui": {
        "label": "Container",
        "helpText": "Name of the blob container to read.",
        "group": "Location",
        "order": 5,
        "widget": "text"
      }
    },
    "prefix": {
      "type": "string",
      "default": "",
      "maxLength": 512,
      "pattern": "^(?!/)[^\\\\\\x00]{0,512}$",
      "x-ui": {
        "label": "Folder prefix",
        "helpText": "Only blobs whose name starts with this prefix are read; leave empty for the whole container.",
        "placeholder": "invoices/inbox/",
        "group": "Location",
        "order": 6,
        "widget": "folderPath"
      }
    },
    "includeSubfolders": {
      "type": "boolean",
      "default": true,
      "x-ui": {
        "label": "Include subfolders",
        "helpText": "Also read blobs whose names continue with / after the prefix; off reads only the prefix level.",
        "group": "Location",
        "order": 7,
        "widget": "toggle"
      }
    },
    "fileTypes": {
      "type": "array",
      "default": [
        "pdf",
        "docx",
        "png",
        "jpg",
        "jpeg"
      ],
      "items": {
        "type": "string",
        "enum": [
          "pdf",
          "docx",
          "png",
          "jpg",
          "jpeg"
        ]
      },
      "minItems": 1,
      "maxItems": 5,
      "x-ui": {
        "label": "File types",
        "helpText": "Only files with these extensions are ingested; other files are skipped.",
        "group": "Files",
        "order": 8,
        "widget": "multiselect"
      }
    },
    "fileNameFilter": {
      "type": "string",
      "default": "*",
      "minLength": 1,
      "maxLength": 200,
      "pattern": "^[A-Za-z0-9 _.\\-*?()]{1,200}$",
      "x-ui": {
        "label": "File name filter",
        "helpText": "Only file names matching this pattern are ingested; * matches any characters and ? matches one.",
        "group": "Files",
        "order": 9,
        "widget": "text",
        "advanced": true
      }
    },
    "maxFileSizeMb": {
      "type": "integer",
      "default": 50,
      "minimum": 1,
      "maximum": 100,
      "x-ui": {
        "label": "Maximum file size (MB)",
        "helpText": "Larger files are rejected with FILE_TOO_LARGE.",
        "group": "Files",
        "order": 10,
        "widget": "number"
      }
    },
    "scheduleEnabled": {
      "type": "boolean",
      "default": true,
      "x-ui": {
        "label": "Run on a schedule",
        "helpText": "Check for new documents automatically; turn off to sync only with Sync now.",
        "group": "Schedule",
        "order": 11,
        "widget": "toggle"
      }
    },
    "scheduleMinutes": {
      "type": "integer",
      "default": 15,
      "minimum": 5,
      "maximum": 1440,
      "x-ui": {
        "label": "Check every (minutes)",
        "helpText": "How often the source is checked for new or changed documents.",
        "group": "Schedule",
        "order": 12,
        "widget": "number",
        "showWhen": {
          "field": "scheduleEnabled",
          "equals": true
        }
      }
    },
    "maxItemsPerRun": {
      "type": "integer",
      "default": 1000,
      "minimum": 1,
      "maximum": 10000,
      "x-ui": {
        "label": "Maximum items per run",
        "helpText": "A run stops after this many new or changed files; the next run continues with the rest.",
        "group": "Advanced",
        "order": 13,
        "widget": "number",
        "advanced": true
      }
    }
  }
}
```

#### 7.10.h Example `POST /api/v1/integrations/sources`

```json
{
  "name": "Invoices blob container",
  "kind": "azure-blob",
  "configuration": {
    "authMode": "ServicePrincipal",
    "directoryTenantId": "contoso.onmicrosoft.com",
    "clientId": "0b9f6a6e-3c2d-4e8b-9a41-7d5c2e1f8a90",
    "accountName": "stcontoso",
    "containerName": "invoices",
    "prefix": "inbox/",
    "includeSubfolders": true,
    "fileTypes": [
      "pdf",
      "png",
      "jpg",
      "jpeg"
    ],
    "fileNameFilter": "*",
    "maxFileSizeMb": 50,
    "scheduleEnabled": true,
    "scheduleMinutes": 15,
    "maxItemsPerRun": 1000
  },
  "credentials": {
    "secretVariableName": "AZURE_BLOB_SP_SECRET"
  }
}
```

#### 7.10.i Failure modes the integration test must cover

- Wrong service-principal secret -> test `Failed` at `Authenticate`, `AUTH_FAILED`.
- `ManagedIdentity` with an account not on `IntegrationsManagedIdentityAccounts` -> save is `400 INT-VALIDATION`, `field = configuration.accountName`.
- A blob overwritten with new content -> new ETag, ingested as a new document; overwritten with identical content -> `SkippedDuplicate`; untouched -> `SkippedUnchanged`.
- Archive-tier blob -> item `Failed` `DOWNLOAD_FAILED`, run `PartiallySucceeded`, the other blobs ingest.
- `includeSubfolders = false` with blobs `inbox/a.pdf` and `inbox/old/b.pdf` under prefix `inbox/` -> only `a.pdf` ingests.
- `eventTrigger` is `false` in the catalogue entry and no event field is accepted: supplying `eventTriggerEnabled` -> `400 INT-VALIDATION` (unknown member, C-09).

### 7.11 Amazon S3 (`amazon-s3`)

**Purpose.** Pull objects from an S3 bucket and prefix by polling.

**Requirements and task.** SRC-S301..S305, SRC-C01..C10 (SRC-S303 EventBridge trigger: specified in contract 8.9, deferred). Implementation and test task **T-208**. Direction: Source, category Storage. Capabilities: `{"pull":true,"push":false,"schedule":true,"eventTrigger":false,"dryRun":false}`.

#### 7.11.a Credential roles

| Role | Label | Req | Allowed variable types | Needed when |
|---|---|---|---|---|
| `externalIdVariableName` | External id | Yes* | `secret` | `authMode` = `"IamRole"` |
| `secretAccessKeyVariableName` | Secret access key | Yes* | `secret` | `authMode` = `"AccessKey"` |

```json
[
  {
    "name": "externalIdVariableName",
    "label": "External id",
    "required": true,
    "variableTypes": [
      "secret"
    ],
    "showWhen": {
      "field": "authMode",
      "equals": "IamRole"
    }
  },
  {
    "name": "secretAccessKeyVariableName",
    "label": "Secret access key",
    "required": true,
    "variableTypes": [
      "secret"
    ],
    "showWhen": {
      "field": "authMode",
      "equals": "AccessKey"
    }
  }
]
```

#### 7.11.b Configuration fields

| Field | Type | Req | Default | Validation | Widget | Group | Visibility | Help text (UI copy) |
|---|---|---|---|---|---|---|---|---|
| `authMode` | string | No | `"IamRole"` | enum: IamRole, AccessKey | select | Authentication | always | IAM role (recommended) assumes a role in your AWS account; Access key uses a long-term key pair. |
| `roleArn` | string | Yes* | none | length 0..600; pattern `^arn:aws(?:-[a-z]+)*:iam::[0-9]{12}:role/[A-Za-z0-9+=,.@_/\-]{1,512}$`; the 12-digit account must not be listed in the operator setting `IntegrationsForbiddenAwsAccounts` (GAP-SEC-17), else `400`, `field = configuration.roleArn` | text | Authentication | showWhen `authMode` = `"IamRole"` | Role the platform assumes to read the bucket; its trust policy must require the external id. |
| `accessKeyId` | string | Yes* | none | length 0..20; pattern `^AKIA[A-Z0-9]{16}$` | text | Authentication | showWhen `authMode` = `"AccessKey"` | Id of the access key, for example AKIA…; the secret key is chosen below. |
| `region` | string | Yes | none | length 0..25; pattern `^[a-z]{2}(?:-[a-z]+)+-[0-9]{1,2}$` | text | Location | always | AWS region of the bucket, for example eu-west-1. |
| `bucket` | string | Yes | none | length 3..63; pattern `^[a-z0-9][a-z0-9.\-]{1,61}[a-z0-9]$` | text | Location | always | Name of the S3 bucket to read. |
| `prefix` | string | No | `""` | length 0..1024; pattern `^(?!/)[^\\\x00]{0,1024}$` | folderPath | Location | always | Only objects whose key starts with this prefix are read; leave empty for the whole bucket. |
| `includeSubfolders` | boolean | No | `true` | default differs from folder sources: S3 listing is flat | toggle | Location | always | Also read keys that continue with / after the prefix; off reads only the prefix level. |
| `fileTypes` | array | No | `["pdf","docx","png","jpg","jpeg"]` | items string; 1..5 items; item enum: pdf, docx, png, jpg, jpeg | multiselect | Files | always | Only files with these extensions are ingested; other files are skipped. |
| `fileNameFilter` | string | No | `"*"` | length 1..200; pattern `^[A-Za-z0-9 _.\-*?()]{1,200}$`; matched by a linear-time glob matcher (GAP-SEC-22) | text | Files | advanced | Only file names matching this pattern are ingested; * matches any characters and ? matches one. |
| `maxFileSizeMb` | integer | No | `50` | 1..100 | number | Files | always | Larger files are rejected with FILE_TOO_LARGE. |
| `scheduleEnabled` | boolean | No | `true` | - | toggle | Schedule | always | Check for new documents automatically; turn off to sync only with Sync now. |
| `scheduleMinutes` | integer | No | `15` | 5..1440 | number | Schedule | showWhen `scheduleEnabled` = `true` | How often the source is checked for new or changed documents. |
| `maxItemsPerRun` | integer | No | `1000` | 1..10000 | number | Advanced | advanced | A run stops after this many new or changed files; the next run continues with the rest. |

#### 7.11.c `detail` composition

Format: `s3://{bucket}[/{prefix without trailing /}]`

Example: `s3://acme-invoices/inbox`

#### 7.11.d Test checks (`checks[]`, in order)

| # | Check name | Passes when | Failure -> reason code (contract 10.2) |
|---|---|---|---|
| 1 | `Authenticate` | `sts:AssumeRole` (with the external id) or `GetCallerIdentity` (access key) succeeds. | AUTH_FAILED: bad key, role not assumable or external id mismatch; CREDENTIAL_INVALID: a referenced variable is missing, or the external id is shorter than 32 characters (GAP-SEC-17); HOST_UNREACHABLE / DNS_FAILED / TLS_FAILED / TIMEOUT. |
| 2 | `Resolve bucket` | `HeadBucket` succeeds in `region`. | NOT_FOUND: no such bucket; PERMISSION_DENIED; TARGET_REJECTED: bucket is in another region. |
| 3 | `List objects` | `ListObjectsV2` under `prefix` succeeds; message states `N supported items found` (first 200 inspected). | PERMISSION_DENIED; RATE_LIMITED_BY_TARGET: `SlowDown`; TIMEOUT. Zero supported items passes with `reasonCode = EMPTY_FOLDER`. |

#### 7.11.e Idempotency and cursor

- `sourceExternalId` = the object key (full key including prefix); `sourceLocation` = `s3://<bucket>/<key>` (no version query).
- Pre-download change key = `<key>|<ETag>` from `ListObjectsV2`; equal -> `SkippedUnchanged`. When the object is fetched, the `x-amz-version-id` response header is captured and the stored key becomes `<key>|<ETag>|<versionId or ->` (SRC-S304; Choice C-09). `sourceExternalVersion` = `<ETag>|<versionId or ->`. A new ETag -> download, hash, `SkippedDuplicate` or a new document.
- Every run lists the prefix (delimiter `/` when `includeSubfolders = false`), oldest `LastModified` first, at most `maxItemsPerRun` new or changed objects. Keys ending in `/` (folder markers) are ignored.
- Changing `bucket`, `region` or `prefix` clears the cursor.
- **SSE (SRC-S305).** SSE-S3 and SSE-KMS objects are read transparently: S3 decrypts on `GetObject`; for SSE-KMS the role or key needs `kms:Decrypt`, and a KMS denial is item `Failed` `PERMISSION_DENIED`. SSE-C objects cannot be read without a customer key and are item `Failed` `DOWNLOAD_FAILED`.

#### 7.11.f Security

- IAM role mode is preferred (SRC-S301): the platform assumes `roleArn` with a per-connection **external id** held in `externalIdVariableName` (at least 32 characters; platform-generated preferred), and `roleArn` must not belong to a platform AWS account (`IntegrationsForbiddenAwsAccounts`), so another tenant that guesses a role ARN cannot make the platform assume it (GAP-SEC-17, confused-deputy guard). Session duration 1 hour; read-only policy `s3:GetObject`, `s3:ListBucket` (+ `kms:Decrypt` for SSE-KMS) is all that is needed.
- Access-key mode: `secretAccessKeyVariableName` is a `secret` variable; `accessKeyId` is configuration (an identifier, not a secret) and shown in audit `changes`. Only `AKIA` long-term keys are accepted.
- The source has no `endpointUrl`: the endpoint is derived from `region` and `bucket` (virtual-hosted style, HTTPS only), so there is no SSRF surface. Test doubles are injected through the connector's transport port, never through configuration.
- Object keys are never used as local paths; the file name is the last key segment, sanitised.
- Notification triggers (SRC-AB03 / SRC-S303) are specified in contract 8.9 and deferred in Phase 1: `eventTrigger = false`, polling only; no event field or secret role exists in the schema.

#### 7.11.g `configurationSchema`

Generated from the table in 7.11.b; `defaults` for the catalogue entry are the `default` values below (R-7).

```json
{
  "type": "object",
  "additionalProperties": false,
  "required": [
    "roleArn",
    "accessKeyId",
    "region",
    "bucket"
  ],
  "properties": {
    "authMode": {
      "type": "string",
      "enum": [
        "IamRole",
        "AccessKey"
      ],
      "default": "IamRole",
      "x-ui": {
        "label": "Authentication",
        "helpText": "IAM role (recommended) assumes a role in your AWS account; Access key uses a long-term key pair.",
        "group": "Authentication",
        "order": 1,
        "widget": "select"
      }
    },
    "roleArn": {
      "type": "string",
      "maxLength": 600,
      "pattern": "^arn:aws(?:-[a-z]+)*:iam::[0-9]{12}:role/[A-Za-z0-9+=,.@_/\\-]{1,512}$",
      "x-ui": {
        "label": "IAM role ARN",
        "helpText": "Role the platform assumes to read the bucket; its trust policy must require the external id.",
        "group": "Authentication",
        "order": 2,
        "widget": "text",
        "showWhen": {
          "field": "authMode",
          "equals": "IamRole"
        }
      }
    },
    "accessKeyId": {
      "type": "string",
      "maxLength": 20,
      "pattern": "^AKIA[A-Z0-9]{16}$",
      "x-ui": {
        "label": "Access key id",
        "helpText": "Id of the access key, for example AKIA…; the secret key is chosen below.",
        "group": "Authentication",
        "order": 3,
        "widget": "text",
        "showWhen": {
          "field": "authMode",
          "equals": "AccessKey"
        }
      }
    },
    "region": {
      "type": "string",
      "maxLength": 25,
      "pattern": "^[a-z]{2}(?:-[a-z]+)+-[0-9]{1,2}$",
      "x-ui": {
        "label": "Region",
        "helpText": "AWS region of the bucket, for example eu-west-1.",
        "group": "Location",
        "order": 4,
        "widget": "text"
      }
    },
    "bucket": {
      "type": "string",
      "minLength": 3,
      "maxLength": 63,
      "pattern": "^[a-z0-9][a-z0-9.\\-]{1,61}[a-z0-9]$",
      "x-ui": {
        "label": "Bucket",
        "helpText": "Name of the S3 bucket to read.",
        "group": "Location",
        "order": 5,
        "widget": "text"
      }
    },
    "prefix": {
      "type": "string",
      "default": "",
      "maxLength": 1024,
      "pattern": "^(?!/)[^\\\\\\x00]{0,1024}$",
      "x-ui": {
        "label": "Folder prefix",
        "helpText": "Only objects whose key starts with this prefix are read; leave empty for the whole bucket.",
        "placeholder": "invoices/inbox/",
        "group": "Location",
        "order": 6,
        "widget": "folderPath"
      }
    },
    "includeSubfolders": {
      "type": "boolean",
      "default": true,
      "x-ui": {
        "label": "Include subfolders",
        "helpText": "Also read keys that continue with / after the prefix; off reads only the prefix level.",
        "group": "Location",
        "order": 7,
        "widget": "toggle"
      }
    },
    "fileTypes": {
      "type": "array",
      "default": [
        "pdf",
        "docx",
        "png",
        "jpg",
        "jpeg"
      ],
      "items": {
        "type": "string",
        "enum": [
          "pdf",
          "docx",
          "png",
          "jpg",
          "jpeg"
        ]
      },
      "minItems": 1,
      "maxItems": 5,
      "x-ui": {
        "label": "File types",
        "helpText": "Only files with these extensions are ingested; other files are skipped.",
        "group": "Files",
        "order": 8,
        "widget": "multiselect"
      }
    },
    "fileNameFilter": {
      "type": "string",
      "default": "*",
      "minLength": 1,
      "maxLength": 200,
      "pattern": "^[A-Za-z0-9 _.\\-*?()]{1,200}$",
      "x-ui": {
        "label": "File name filter",
        "helpText": "Only file names matching this pattern are ingested; * matches any characters and ? matches one.",
        "group": "Files",
        "order": 9,
        "widget": "text",
        "advanced": true
      }
    },
    "maxFileSizeMb": {
      "type": "integer",
      "default": 50,
      "minimum": 1,
      "maximum": 100,
      "x-ui": {
        "label": "Maximum file size (MB)",
        "helpText": "Larger files are rejected with FILE_TOO_LARGE.",
        "group": "Files",
        "order": 10,
        "widget": "number"
      }
    },
    "scheduleEnabled": {
      "type": "boolean",
      "default": true,
      "x-ui": {
        "label": "Run on a schedule",
        "helpText": "Check for new documents automatically; turn off to sync only with Sync now.",
        "group": "Schedule",
        "order": 11,
        "widget": "toggle"
      }
    },
    "scheduleMinutes": {
      "type": "integer",
      "default": 15,
      "minimum": 5,
      "maximum": 1440,
      "x-ui": {
        "label": "Check every (minutes)",
        "helpText": "How often the source is checked for new or changed documents.",
        "group": "Schedule",
        "order": 12,
        "widget": "number",
        "showWhen": {
          "field": "scheduleEnabled",
          "equals": true
        }
      }
    },
    "maxItemsPerRun": {
      "type": "integer",
      "default": 1000,
      "minimum": 1,
      "maximum": 10000,
      "x-ui": {
        "label": "Maximum items per run",
        "helpText": "A run stops after this many new or changed files; the next run continues with the rest.",
        "group": "Advanced",
        "order": 13,
        "widget": "number",
        "advanced": true
      }
    }
  }
}
```

#### 7.11.h Example `POST /api/v1/integrations/sources`

```json
{
  "name": "Invoices S3 bucket",
  "kind": "amazon-s3",
  "configuration": {
    "authMode": "IamRole",
    "roleArn": "arn:aws:iam::123456789012:role/BoldIdpInvoiceReader",
    "region": "eu-west-1",
    "bucket": "acme-invoices",
    "prefix": "inbox/",
    "includeSubfolders": true,
    "fileTypes": [
      "pdf",
      "png",
      "jpg",
      "jpeg"
    ],
    "fileNameFilter": "*",
    "maxFileSizeMb": 50,
    "scheduleEnabled": true,
    "scheduleMinutes": 15,
    "maxItemsPerRun": 1000
  },
  "credentials": {
    "externalIdVariableName": "ACME_S3_EXTERNAL_ID"
  }
}
```

#### 7.11.i Failure modes the integration test must cover

- Role trust policy with a different external id -> test `Failed` at `Authenticate`, `AUTH_FAILED`; an external id variable shorter than 32 characters -> `CREDENTIAL_INVALID`; a `roleArn` of a forbidden account -> `400 INT-VALIDATION`, `field = configuration.roleArn`.
- Bucket in another region -> `Failed` at `Resolve bucket`, `TARGET_REJECTED`.
- An object overwritten with a different body -> new ETag, ingested as a new document; re-uploaded with the same bytes -> `SkippedUnchanged` (same ETag).
- SSE-KMS object when the role lacks `kms:Decrypt` -> item `Failed` `PERMISSION_DENIED`, run `PartiallySucceeded`; SSE-S3 object -> `Ingested`.
- A key ending `/` and a `.txt` object -> not ingested (`SkippedUnsupported` for the `.txt`).
- Supplying `eventTriggerEnabled` -> `400 INT-VALIDATION` (unknown member); `capabilities.eventTrigger` is `false`.

## 8. Destination connectors

### 8.1 REST API (`rest-api`)

**Purpose.** POST (or PUT/PATCH) the approved-document envelope to a customer HTTPS endpoint.

**Requirements and task.** DST-R01..R07, DST-C01..C12. Implementation and test task **T-301**. Direction: Destination, category Delivery. Capabilities: `{"pull":false,"push":true,"schedule":false,"eventTrigger":false,"dryRun":false}`.

#### 8.1.a Credential roles

| Role | Label | Req | Allowed variable types | Needed when |
|---|---|---|---|---|
| `bearerTokenVariableName` | Bearer token | Yes* | `token`, `secret` | `authType` = `"Bearer"` |
| `clientSecretVariableName` | OAuth client secret | Yes* | `secret` | `authType` = `"OAuthClientCredentials"` |
| `passwordVariableName` | Password | Yes* | `password` | `authType` = `"Basic"` |
| `apiKeyVariableName` | API key | Yes* | `secret`, `token` | `authType` = `"ApiKey"` |

```json
[
  {
    "name": "bearerTokenVariableName",
    "label": "Bearer token",
    "required": true,
    "variableTypes": [
      "token",
      "secret"
    ],
    "showWhen": {
      "field": "authType",
      "equals": "Bearer"
    }
  },
  {
    "name": "clientSecretVariableName",
    "label": "OAuth client secret",
    "required": true,
    "variableTypes": [
      "secret"
    ],
    "showWhen": {
      "field": "authType",
      "equals": "OAuthClientCredentials"
    }
  },
  {
    "name": "passwordVariableName",
    "label": "Password",
    "required": true,
    "variableTypes": [
      "password"
    ],
    "showWhen": {
      "field": "authType",
      "equals": "Basic"
    }
  },
  {
    "name": "apiKeyVariableName",
    "label": "API key",
    "required": true,
    "variableTypes": [
      "secret",
      "token"
    ],
    "showWhen": {
      "field": "authType",
      "equals": "ApiKey"
    }
  }
]
```

#### 8.1.b Configuration fields

| Field | Type | Req | Default | Validation | Widget | Group | Visibility | Help text (UI copy) |
|---|---|---|---|---|---|---|---|---|
| `url` | string | Yes | none | length 0..2048; format uri; pattern `^https?://[^\s/?#@]+(?:/[^\s?#]*)?$`; `http://` only with `allowInsecureHttp = true`; no query string, user-info or fragment (GAP-SEC-20) | text | Target | always | Address that receives each delivery, for example https://erp.example.com/idp/events. |
| `method` | string | No | `"POST"` | enum: POST, PUT, PATCH | select | Target | always | Method used for the delivery. |
| `authType` | string | No | `"None"` | enum: None, Bearer, OAuthClientCredentials, Basic, ApiKey | select | Authentication | always | How the endpoint authenticates Bold IDP. Bearer sends a static token; OAuth 2.0 fetches a token with client credentials. |
| `tokenUrl` | string | Yes* | none | length 0..2048; format uri; pattern `^https://[^\s/?#@]+(?:/[^\s?#]*)?$`; HTTPS only; no query string or user-info; same outbound guard as `url` | text | Authentication | showWhen `authType` = `"OAuthClientCredentials"` | OAuth 2.0 token endpoint that issues the access token. |
| `clientId` | string | Yes* | none | length 0..200 | text | Authentication | showWhen `authType` = `"OAuthClientCredentials"` | Client id sent to the token endpoint. |
| `scope` | string | No | `""` | length 0..500 | text | Authentication | showWhen `authType` = `"OAuthClientCredentials"` | Optional scope requested with the token. |
| `basicUsername` | string | Yes* | none | length 0..200 | text | Authentication | showWhen `authType` = `"Basic"` | User name for Basic authentication. |
| `apiKeyName` | string | Yes* | none | length 0..64; pattern `^[A-Za-z0-9_\-]{1,64}$` | text | Authentication | showWhen `authType` = `"ApiKey"` | Name of the header or query parameter that carries the key. |
| `apiKeyLocation` | string | No | `"Header"` | enum: Header, Query | select | Authentication | showWhen `authType` = `"ApiKey"` | Send the key in a header or as a query parameter; a query key is hidden in every log. |
| `customHeaders` | array | No | `[]` | items string; 0..20 items; item pattern `^[A-Za-z0-9\-]{1,64}: [^\r\n\x00]{0,512}$`; rejected names (case-insensitive): `Authorization`, `Host`, `Content-Length`, `Content-Type`, `Content-Encoding`, `Transfer-Encoding`, `Connection`, `Upgrade`, `Expect`, `Cookie`, `User-Agent`, `Idempotency-Key`, `X-Correlation-Id`, `Proxy-*` and `X-BoldIdp-*`; values must not contain CR or LF | textarea | Target | advanced | Optional fixed headers, one Name: value per line; do not put secrets here. |
| `timeoutSeconds` | integer | No | `30` | 1..120 | number | Delivery | always | How long one delivery attempt may take before it is retried. |
| `allowInsecureHttp` | boolean | No | `false` | accepted only from a tenant administrator, with a reason (contract SR-01) | toggle | Security | advanced | Allow an http:// address. This sends data unencrypted and is recorded as a security override. |
| `insecureHttpReason` | string | Yes* | none | length 10..500 | text | Security | showWhen `allowInsecureHttp` = `true`; advanced | Why plain HTTP is needed; recorded in the audit trail. |
| `eventTypes` | array | No | `["document.approved"]` | items string; 1..2 items; item enum: document.approved, document.completed; `document.approved` + `document.completed` together can deliver twice (returned in `data.warnings[]`, contract 7.1) | multiselect | Events | always | Events that trigger a delivery; only approved and completed documents carry extracted data. |
| `documentTypes` | array | No | `[]` | items string; 0..50 items; item length 1..100; each name must be an existing document type of the tenant | textarea | Events | always | Only documents of these types are delivered; leave empty for all types. One type name per line. |
| `mapping` | object | No | `{}` | contract 7.4: <= 200 entries, every path root valid; non-empty when an event is data-bearing | mapping | Mapping | always | Choose which extracted fields are sent and the name each one has at the target; unmapped fields are never sent. |
| `maxConcurrency` | integer | No | `4` | 1..32 | number | Advanced | advanced | How many different documents are delivered at the same time; one document is always delivered in order. |

#### 8.1.c Delivery request

- `{method} {url}` with `Content-Type: application/json`, body = the contract 7.2 envelope (`data` produced by `mapping`), UTF-8.
- Headers: `Idempotency-Key: <contract 7.3 key>` (identical on every attempt of one delivery), `X-Correlation-Id`, `X-BoldIdp-Event: <eventType>.v1`, `X-BoldIdp-Delivery-Id`, `X-BoldIdp-Attempt`, `User-Agent: BoldIDP-Rest/1` (Choice C-10), the authentication header, then `customHeaders`.
- Authentication: `Bearer` -> `Authorization: Bearer <token>`; `OAuthClientCredentials` -> token fetched with `grant_type=client_credentials` (`client_id` = `clientId`, `client_secret` from `clientSecretVariableName` in the form body, optional `scope`), cached until 60 s before expiry; `Basic` -> `Authorization: Basic`; `ApiKey` -> header `<apiKeyName>: <key>` or query `?<apiKeyName>=<key>`.
- Status handling is contract 7.6: `2xx` success; `408`, `425`, `429`, `5xx`, network, DNS, TLS and timeout are `FailedRetryable` (`Retry-After` honoured on `429`/`503`, DST-R06); other `4xx` `FailedPermanent`; `3xx` `FailedPermanent` `REDIRECT_NOT_ALLOWED`. A `401` on a token-authenticated call refreshes the OAuth token once before counting as failed.
- The delivery log keeps the last status and a response body preview truncated to 4 KiB and redacted (DST-R07); `Authorization`, the API key header and a query-string key are replaced by `[redacted]`; `transportStatus = Http`. Mapped `data` values are masked in previews by default (GAP-SEC-21).

#### 8.1.d `detail` composition

Format: `{method} {scheme}://{host}[:{port}]{path}  (query string and user-info omitted)`

Example: `POST https://erp.example.com/idp/events`

#### 8.1.e Test checks (`checks[]`, in order)

| # | Check name | Passes when | Failure -> reason code (contract 10.2) |
|---|---|---|---|
| 1 | `Resolve host` | `url` host resolves and passes the outbound guard. | DNS_FAILED; EGRESS_BLOCKED: address denied by GAP-SEC-01/12. |
| 2 | `Connect` | TCP and TLS handshake succeed (certificate chain and host name valid). | HOST_UNREACHABLE; TLS_FAILED; TIMEOUT. |
| 3 | `Authenticate` | Only for `OAuthClientCredentials`: a token is obtained from `tokenUrl`. Other types: passed, nothing to do. | AUTH_FAILED: 400/401 from the token endpoint; CREDENTIAL_INVALID: the secret variable is missing or unusable; TIMEOUT; EGRESS_BLOCKED: `tokenUrl` denied by the guard. |
| 4 | `Probe endpoint` | `OPTIONS <url>` with the configured authentication and header `X-BoldIdp-Test: 1` returns any status except those below (404 and 405 count as reachable). No business data is sent. | CREDENTIAL_INVALID: the credential variable for the selected `authType` is missing or unusable; AUTH_FAILED: 401; PERMISSION_DENIED: 403; RATE_LIMITED_BY_TARGET: 429; REDIRECT_NOT_ALLOWED: 3xx; TARGET_REJECTED: 5xx; TIMEOUT. |

#### 8.1.f Idempotency

- `Idempotency-Key` header = the contract 7.3 key, lower-case hex of `SHA-256(tenantId|documentId|approvalVersion|connectorId|mappingVersion|eventType|forceSequence)`; unchanged on every attempt and on manual retry; the envelope `eventId` is the UUIDv5 of the same key (SR-09). `forceSequence` is `0` for a normal delivery and `+1` per forced re-delivery, so a forced send carries a new `Idempotency-Key` and a new `eventId`. `rest-api` accepts only data-bearing events, so `approvalVersion` is always used (never `lifecycleSequence`).
- The target is expected to deduplicate on `Idempotency-Key`; a target that does not is outside the exactly-once guarantee and the delivery log says so (7.3).

#### 8.1.g Security

- Outbound guard (GAP-SEC-01, GAP-SEC-12, GAP-SEC-15, GAP-SEC-20): the host is resolved and must not be loopback, link-local (including `169.254.169.254`), RFC 1918, unique-local IPv6 or multicast unless on the tenant's egress allow-list (`GET`/`PUT /integrations/settings`) **and** the operator setting `IntegrationsAllowPrivateSources` is on (GAP-SEC-14); loopback, link-local and multicast are never overridable and never inside the operator `IntegrationsPlatformDenyCidrs`; a refusal is reason `EGRESS_BLOCKED`. Resolution is repeated at connect time and the socket connects to the **validated IP literal** (`SocketsHttpHandler.ConnectCallback`) while TLS and SNI keep the original name (anti-rebinding); only ports 80/443 unless allow-listed; redirects are not followed. `url` and `endpointUrl` must not contain a query string or user-info.
- HTTPS is required (contract SR-11); `http://` is allowed only with `allowInsecureHttp = true`, a tenant-administrator caller (SR-01), an `insecureHttpReason` of 10 to 500 characters and the audit event `integration.override.insecure-http`.
- Every secret (bearer token, client secret, password, API key) is a variable resolved at send time (GAP-SEC-06); none appears in `configuration`, logs, delivery records or the test response. A query-string API key is redacted in every log and delivery detail.
- Payload contains only mapped fields (DST-C09); `approvedBy` is a stable id, never a name or e-mail.
- `customHeaders` cannot carry secrets by policy (values are stored in plain configuration and shown in audit `changes`); the denied header names above are rejected on save.

#### 8.1.h `configurationSchema`

Generated from the table in 8.1.b; `defaults` for the catalogue entry are the `default` values below (R-7).

```json
{
  "type": "object",
  "additionalProperties": false,
  "required": [
    "url",
    "tokenUrl",
    "clientId",
    "basicUsername",
    "apiKeyName",
    "insecureHttpReason"
  ],
  "properties": {
    "url": {
      "type": "string",
      "maxLength": 2048,
      "pattern": "^https?://[^\\s/?#@]+(?:/[^\\s?#]*)?$",
      "format": "uri",
      "x-ui": {
        "label": "Endpoint URL",
        "helpText": "Address that receives each delivery, for example https://erp.example.com/idp/events.",
        "placeholder": "https://erp.example.com/idp/events",
        "group": "Target",
        "order": 1,
        "widget": "text"
      }
    },
    "method": {
      "type": "string",
      "enum": [
        "POST",
        "PUT",
        "PATCH"
      ],
      "default": "POST",
      "x-ui": {
        "label": "HTTP method",
        "helpText": "Method used for the delivery.",
        "group": "Target",
        "order": 2,
        "widget": "select"
      }
    },
    "authType": {
      "type": "string",
      "enum": [
        "None",
        "Bearer",
        "OAuthClientCredentials",
        "Basic",
        "ApiKey"
      ],
      "default": "None",
      "x-ui": {
        "label": "Authentication",
        "helpText": "How the endpoint authenticates Bold IDP. Bearer sends a static token; OAuth 2.0 fetches a token with client credentials.",
        "group": "Authentication",
        "order": 3,
        "widget": "select"
      }
    },
    "tokenUrl": {
      "type": "string",
      "maxLength": 2048,
      "pattern": "^https://[^\\s/?#@]+(?:/[^\\s?#]*)?$",
      "format": "uri",
      "x-ui": {
        "label": "Token URL",
        "helpText": "OAuth 2.0 token endpoint that issues the access token.",
        "group": "Authentication",
        "order": 4,
        "widget": "text",
        "showWhen": {
          "field": "authType",
          "equals": "OAuthClientCredentials"
        }
      }
    },
    "clientId": {
      "type": "string",
      "maxLength": 200,
      "x-ui": {
        "label": "OAuth client id",
        "helpText": "Client id sent to the token endpoint.",
        "group": "Authentication",
        "order": 5,
        "widget": "text",
        "showWhen": {
          "field": "authType",
          "equals": "OAuthClientCredentials"
        }
      }
    },
    "scope": {
      "type": "string",
      "default": "",
      "maxLength": 500,
      "x-ui": {
        "label": "OAuth scope",
        "helpText": "Optional scope requested with the token.",
        "group": "Authentication",
        "order": 6,
        "widget": "text",
        "showWhen": {
          "field": "authType",
          "equals": "OAuthClientCredentials"
        }
      }
    },
    "basicUsername": {
      "type": "string",
      "maxLength": 200,
      "x-ui": {
        "label": "User name",
        "helpText": "User name for Basic authentication.",
        "group": "Authentication",
        "order": 7,
        "widget": "text",
        "showWhen": {
          "field": "authType",
          "equals": "Basic"
        }
      }
    },
    "apiKeyName": {
      "type": "string",
      "maxLength": 64,
      "pattern": "^[A-Za-z0-9_\\-]{1,64}$",
      "x-ui": {
        "label": "API key name",
        "helpText": "Name of the header or query parameter that carries the key.",
        "group": "Authentication",
        "order": 8,
        "widget": "text",
        "showWhen": {
          "field": "authType",
          "equals": "ApiKey"
        }
      }
    },
    "apiKeyLocation": {
      "type": "string",
      "enum": [
        "Header",
        "Query"
      ],
      "default": "Header",
      "x-ui": {
        "label": "API key location",
        "helpText": "Send the key in a header or as a query parameter; a query key is hidden in every log.",
        "group": "Authentication",
        "order": 9,
        "widget": "select",
        "showWhen": {
          "field": "authType",
          "equals": "ApiKey"
        }
      }
    },
    "customHeaders": {
      "type": "array",
      "default": [],
      "items": {
        "type": "string",
        "pattern": "^[A-Za-z0-9\\-]{1,64}: [^\\r\\n\\x00]{0,512}$"
      },
      "maxItems": 20,
      "x-ui": {
        "label": "Extra headers",
        "helpText": "Optional fixed headers, one Name: value per line; do not put secrets here.",
        "group": "Target",
        "order": 10,
        "widget": "textarea",
        "advanced": true
      }
    },
    "timeoutSeconds": {
      "type": "integer",
      "default": 30,
      "minimum": 1,
      "maximum": 120,
      "x-ui": {
        "label": "Timeout (seconds)",
        "helpText": "How long one delivery attempt may take before it is retried.",
        "group": "Delivery",
        "order": 11,
        "widget": "number"
      }
    },
    "allowInsecureHttp": {
      "type": "boolean",
      "default": false,
      "x-ui": {
        "label": "Allow plain HTTP",
        "helpText": "Allow an http:// address. This sends data unencrypted and is recorded as a security override.",
        "group": "Security",
        "order": 12,
        "widget": "toggle",
        "advanced": true
      }
    },
    "insecureHttpReason": {
      "type": "string",
      "minLength": 10,
      "maxLength": 500,
      "x-ui": {
        "label": "Reason for allowing plain HTTP",
        "helpText": "Why plain HTTP is needed; recorded in the audit trail.",
        "group": "Security",
        "order": 13,
        "widget": "text",
        "showWhen": {
          "field": "allowInsecureHttp",
          "equals": true
        },
        "advanced": true
      }
    },
    "eventTypes": {
      "type": "array",
      "default": [
        "document.approved"
      ],
      "items": {
        "type": "string",
        "enum": [
          "document.approved",
          "document.completed"
        ]
      },
      "minItems": 1,
      "maxItems": 2,
      "x-ui": {
        "label": "Send on events",
        "helpText": "Events that trigger a delivery; only approved and completed documents carry extracted data.",
        "group": "Events",
        "order": 14,
        "widget": "multiselect"
      }
    },
    "documentTypes": {
      "type": "array",
      "default": [],
      "items": {
        "type": "string",
        "minLength": 1,
        "maxLength": 100
      },
      "maxItems": 50,
      "x-ui": {
        "label": "Document types",
        "helpText": "Only documents of these types are delivered; leave empty for all types. One type name per line.",
        "group": "Events",
        "order": 15,
        "widget": "textarea"
      }
    },
    "mapping": {
      "type": "object",
      "default": {},
      "x-ui": {
        "label": "Field mapping",
        "helpText": "Choose which extracted fields are sent and the name each one has at the target; unmapped fields are never sent.",
        "group": "Mapping",
        "order": 16,
        "widget": "mapping"
      }
    },
    "maxConcurrency": {
      "type": "integer",
      "default": 4,
      "minimum": 1,
      "maximum": 32,
      "x-ui": {
        "label": "Parallel deliveries",
        "helpText": "How many different documents are delivered at the same time; one document is always delivered in order.",
        "group": "Advanced",
        "order": 17,
        "widget": "number",
        "advanced": true
      }
    }
  }
}
```

#### 8.1.i Example `POST /api/v1/integrations/destinations`

```json
{
  "name": "ERP approved invoices",
  "kind": "rest-api",
  "configuration": {
    "url": "https://erp.example.com/idp/events",
    "method": "POST",
    "authType": "Bearer",
    "customHeaders": [
      "X-Tenant-Hint: finance"
    ],
    "timeoutSeconds": 30,
    "eventTypes": [
      "document.approved"
    ],
    "documentTypes": [
      "Invoice"
    ],
    "mapping": {
      "invoiceNumber": "extraction.invoiceNumber",
      "totalAmount": {
        "path": "extraction.totalAmount",
        "type": "number",
        "required": true
      },
      "currency": "extraction.currency"
    },
    "maxConcurrency": 4
  },
  "credentials": {
    "bearerTokenVariableName": "ERP_API_TOKEN"
  }
}
```

#### 8.1.j Failure modes the integration test must cover

- Endpoint returns `503` twice then `200` -> attempts 1 and 2 `FailedRetryable`, attempt 3 `Succeeded`; all three carry the same `Idempotency-Key`.
- Endpoint returns `400` -> `FailedPermanent`, no retry; returns `301` -> `FailedPermanent` `REDIRECT_NOT_ALLOWED` and the redirect target is never contacted.
- `url` host resolving to `169.254.169.254` or `10.0.0.5` -> save succeeds, test `Failed` at `Resolve host`, `EGRESS_BLOCKED`; a delivery is never attempted. A `url` containing `?x=1` or `user:pw@` -> `400 INT-VALIDATION`, `field = configuration.url`.
- OAuth: token endpoint returns `401` -> test `Failed` at `Authenticate`, `AUTH_FAILED`; during delivery, one token refresh happens after a `401` from the API, then the attempt fails.
- `429` with `Retry-After: 120` -> next attempt not earlier than 120 s (and not later than `maxDelaySeconds`); the attempt record shows `responseCode = 429`.
- A delivery body preview in `GET …/deliveries/{id}` contains no `Authorization` value and no query-string API key; a `customHeaders` entry `Transfer-Encoding: chunked` or `Proxy-Authorization: x` -> `400 INT-VALIDATION`, `field = configuration.customHeaders`.
- Force-deliver an already delivered document (`force: true`, with `reason`) -> a second delivery with `forceSequence = 1`, a different `Idempotency-Key` and a different `eventId`.

### 8.2 Webhook (`webhook`)

**Purpose.** POST signed events to a customer HTTPS callback; the only destination that can receive `document.failed` and `document.status-changed`.

**Requirements and task.** DST-W01..W07, DST-C01..C12. Implementation and test task **T-302**. Direction: Destination, category Delivery. Capabilities: `{"pull":false,"push":true,"schedule":false,"eventTrigger":false,"dryRun":false}`.

#### 8.2.a Credential roles

| Role | Label | Req | Allowed variable types | Needed when |
|---|---|---|---|---|
| `secretVariableName` | Signing secret | Yes | `secret` | always |
| `previousSecretVariableName` | Previous signing secret | Yes* | `secret` | `rotationOverlapEnabled` = `true` |

```json
[
  {
    "name": "secretVariableName",
    "label": "Signing secret",
    "required": true,
    "variableTypes": [
      "secret"
    ]
  },
  {
    "name": "previousSecretVariableName",
    "label": "Previous signing secret",
    "required": true,
    "variableTypes": [
      "secret"
    ],
    "showWhen": {
      "field": "rotationOverlapEnabled",
      "equals": true
    }
  }
]
```

#### 8.2.b Configuration fields

| Field | Type | Req | Default | Validation | Widget | Group | Visibility | Help text (UI copy) |
|---|---|---|---|---|---|---|---|---|
| `url` | string | Yes | none | length 0..2048; format uri; pattern `^https?://[^\s/?#@]+(?:/[^\s?#]*)?$`; `http://` only with `allowInsecureHttp = true`; no query string, user-info or fragment (GAP-SEC-20) | text | Target | always | HTTPS address that receives the signed events. |
| `timeoutSeconds` | integer | No | `30` | 1..120 | number | Delivery | always | How long one delivery attempt may take before it is retried. |
| `rotationOverlapEnabled` | boolean | No | `false` | - | toggle | Security | always | While on, each delivery is signed with both the new and the previous secret so the receiver can switch over without gaps. |
| `rotationOverlapHours` | integer | No | `24` | 1..168 | number | Security | showWhen `rotationOverlapEnabled` = `true` | After this time since the connection was saved, only the current secret signs. |
| `allowInsecureHttp` | boolean | No | `false` | accepted only from a tenant administrator, with a reason (contract SR-01) | toggle | Security | advanced | Allow an http:// address. This sends data unencrypted and is recorded as a security override. |
| `insecureHttpReason` | string | Yes* | none | length 10..500 | text | Security | showWhen `allowInsecureHttp` = `true`; advanced | Why plain HTTP is needed; recorded in the audit trail. |
| `eventTypes` | array | No | `["document.approved"]` | items string; 1..4 items; item enum: document.approved, document.completed, document.failed, document.status-changed; `document.failed` and `document.status-changed` send metadata only | multiselect | Events | always | Events that trigger a delivery; only approved and completed documents carry extracted data. |
| `documentTypes` | array | No | `[]` | items string; 0..50 items; item length 1..100; each name must be an existing document type of the tenant | textarea | Events | always | Only documents of these types are delivered; leave empty for all types. One type name per line. |
| `mapping` | object | No | `{}` | contract 7.4: <= 200 entries, every path root valid; non-empty when an event is data-bearing | mapping | Mapping | always | Choose which extracted fields are sent and the name each one has at the target; unmapped fields are never sent. |
| `maxConcurrency` | integer | No | `4` | 1..32 | number | Advanced | advanced | How many different documents are delivered at the same time; one document is always delivered in order. |

#### 8.2.c Delivery request

- `POST <url>`, `Content-Type: application/json`, `User-Agent: BoldIDP-Webhook/1`, body = the contract 7.2 envelope. Headers and signature are exactly contract 7.5: `X-BoldIdp-Timestamp` (Unix seconds), `X-BoldIdp-Signature: v1=hex(HMAC-SHA256(secret, timestamp + "." + rawBody))`, `X-BoldIdp-Event: <eventType>.v1`, `X-BoldIdp-Delivery-Id`, `X-BoldIdp-Attempt`, `X-Correlation-Id`.
- Rotation overlap (DST-W05): while `rotationOverlapEnabled` and now < `updatedAtUtc of the saving version + rotationOverlapHours`, the signature header is `v1=<newHex>,v1=<oldHex>` (new = `secretVariableName`, old = `previousSecretVariableName`). After the window only the new signature is sent; the UI shows the window end on the card.
- Event types (DST-W04): `document.approved` and `document.completed` carry `approval` and `data` (mapped); `document.failed` and `document.status-changed` carry `{ documentId, fileName, documentType, previousStatus, status, occurredAtUtc }` and no `approval` or `data` (contract 7.1); `mapping` is not applied to them.
- A new signature timestamp is computed per attempt; `eventId` is the same on every attempt of one delivery (DST-W03).
- Response handling is contract 7.6 (it names `webhook`); a `2xx` body is ignored; `transportStatus = Http`.

#### 8.2.d `detail` composition

Format: `{scheme}://{host}[:{port}]{path}  (query string and user-info omitted)`

Example: `https://erp.example.com/idp/webhook`

#### 8.2.e Test checks (`checks[]`, in order)

| # | Check name | Passes when | Failure -> reason code (contract 10.2) |
|---|---|---|---|
| 1 | `Load signing secret` | The `secretVariableName` variable resolves and is at least 16 characters. | CREDENTIAL_INVALID: missing, unusable or too short. |
| 2 | `Resolve host` | `url` host resolves and passes the outbound guard. | DNS_FAILED; EGRESS_BLOCKED. |
| 3 | `Connect` | TCP and TLS handshake succeed. | HOST_UNREACHABLE; TLS_FAILED; TIMEOUT. |
| 4 | `Probe endpoint` | `OPTIONS <url>` with header `X-BoldIdp-Test: 1` (unsigned, no body) returns any status except those below (404 and 405 count as reachable). | AUTH_FAILED: 401; PERMISSION_DENIED: 403; RATE_LIMITED_BY_TARGET: 429; REDIRECT_NOT_ALLOWED: 3xx; TARGET_REJECTED: 5xx; TIMEOUT. |

#### 8.2.f Idempotency

- `eventId` = UUIDv5 (RFC 4122 DNS namespace, SR-09) of the contract 7.3 key `SHA-256(tenantId|documentId|approvalVersion|connectorId|mappingVersion|eventType|forceSequence)`, stable across every attempt of a delivery (DST-W03); the attempt number is in `X-BoldIdp-Attempt`; `X-BoldIdp-Delivery-Id` is the delivery record id. Consumers deduplicate on `eventId`. A forced re-delivery has `forceSequence + 1` and therefore a new `eventId`. For `document.failed` and `document.status-changed` the key uses `lifecycleSequence` in place of `approvalVersion`, so repeated events are not deduplicated away.
- No `Idempotency-Key` header is sent (the contract lists it for `rest-api` only, 7.3).

#### 8.2.g Security

- **HTTPS only (DST-W07).** `http://` is allowed only with `allowInsecureHttp = true`, a tenant-administrator caller (contract SR-01), an `insecureHttpReason` of 10 to 500 characters and the audit event `integration.override.insecure-http`.
- Outbound guard (GAP-SEC-01, GAP-SEC-12, GAP-SEC-15, GAP-SEC-20): the host is resolved and must not be loopback, link-local (including `169.254.169.254`), RFC 1918, unique-local IPv6 or multicast unless on the tenant's egress allow-list (`GET`/`PUT /integrations/settings`) **and** the operator setting `IntegrationsAllowPrivateSources` is on (GAP-SEC-14); loopback, link-local and multicast are never overridable and never inside the operator `IntegrationsPlatformDenyCidrs`; a refusal is reason `EGRESS_BLOCKED`. Resolution is repeated at connect time and the socket connects to the **validated IP literal** (`SocketsHttpHandler.ConnectCallback`) while TLS and SNI keep the original name (anti-rebinding); only ports 80/443 unless allow-listed; redirects are not followed. `url` and `endpointUrl` must not contain a query string or user-info.
- The signing secret is a variable of type `secret` (DST-W01), resolved at send time; the signature is the only secret-derived value on the wire and `X-BoldIdp-Signature` is redacted in the delivery log. Receivers should reject timestamps older than 5 minutes (7.5).
- Timeouts are enforced (`timeoutSeconds`, DST-W06); delivery never runs inside a request thread (REL-01).
- Payloads contain only mapped fields; metadata-only events never contain extraction values.

#### 8.2.h `configurationSchema`

Generated from the table in 8.2.b; `defaults` for the catalogue entry are the `default` values below (R-7).

```json
{
  "type": "object",
  "additionalProperties": false,
  "required": [
    "url",
    "insecureHttpReason"
  ],
  "properties": {
    "url": {
      "type": "string",
      "maxLength": 2048,
      "pattern": "^https?://[^\\s/?#@]+(?:/[^\\s?#]*)?$",
      "format": "uri",
      "x-ui": {
        "label": "Endpoint URL",
        "helpText": "HTTPS address that receives the signed events.",
        "placeholder": "https://erp.example.com/idp/webhook",
        "group": "Target",
        "order": 1,
        "widget": "text"
      }
    },
    "timeoutSeconds": {
      "type": "integer",
      "default": 30,
      "minimum": 1,
      "maximum": 120,
      "x-ui": {
        "label": "Timeout (seconds)",
        "helpText": "How long one delivery attempt may take before it is retried.",
        "group": "Delivery",
        "order": 2,
        "widget": "number"
      }
    },
    "rotationOverlapEnabled": {
      "type": "boolean",
      "default": false,
      "x-ui": {
        "label": "Accept two secrets during rotation",
        "helpText": "While on, each delivery is signed with both the new and the previous secret so the receiver can switch over without gaps.",
        "group": "Security",
        "order": 3,
        "widget": "toggle"
      }
    },
    "rotationOverlapHours": {
      "type": "integer",
      "default": 24,
      "minimum": 1,
      "maximum": 168,
      "x-ui": {
        "label": "Overlap period (hours)",
        "helpText": "After this time since the connection was saved, only the current secret signs.",
        "group": "Security",
        "order": 4,
        "widget": "number",
        "showWhen": {
          "field": "rotationOverlapEnabled",
          "equals": true
        }
      }
    },
    "allowInsecureHttp": {
      "type": "boolean",
      "default": false,
      "x-ui": {
        "label": "Allow plain HTTP",
        "helpText": "Allow an http:// address. This sends data unencrypted and is recorded as a security override.",
        "group": "Security",
        "order": 5,
        "widget": "toggle",
        "advanced": true
      }
    },
    "insecureHttpReason": {
      "type": "string",
      "minLength": 10,
      "maxLength": 500,
      "x-ui": {
        "label": "Reason for allowing plain HTTP",
        "helpText": "Why plain HTTP is needed; recorded in the audit trail.",
        "group": "Security",
        "order": 6,
        "widget": "text",
        "showWhen": {
          "field": "allowInsecureHttp",
          "equals": true
        },
        "advanced": true
      }
    },
    "eventTypes": {
      "type": "array",
      "default": [
        "document.approved"
      ],
      "items": {
        "type": "string",
        "enum": [
          "document.approved",
          "document.completed",
          "document.failed",
          "document.status-changed"
        ]
      },
      "minItems": 1,
      "maxItems": 4,
      "x-ui": {
        "label": "Send on events",
        "helpText": "Events that trigger a delivery; only approved and completed documents carry extracted data.",
        "group": "Events",
        "order": 7,
        "widget": "multiselect"
      }
    },
    "documentTypes": {
      "type": "array",
      "default": [],
      "items": {
        "type": "string",
        "minLength": 1,
        "maxLength": 100
      },
      "maxItems": 50,
      "x-ui": {
        "label": "Document types",
        "helpText": "Only documents of these types are delivered; leave empty for all types. One type name per line.",
        "group": "Events",
        "order": 8,
        "widget": "textarea"
      }
    },
    "mapping": {
      "type": "object",
      "default": {},
      "x-ui": {
        "label": "Field mapping",
        "helpText": "Choose which extracted fields are sent and the name each one has at the target; unmapped fields are never sent.",
        "group": "Mapping",
        "order": 9,
        "widget": "mapping"
      }
    },
    "maxConcurrency": {
      "type": "integer",
      "default": 4,
      "minimum": 1,
      "maximum": 32,
      "x-ui": {
        "label": "Parallel deliveries",
        "helpText": "How many different documents are delivered at the same time; one document is always delivered in order.",
        "group": "Advanced",
        "order": 10,
        "widget": "number",
        "advanced": true
      }
    }
  }
}
```

#### 8.2.i Example `POST /api/v1/integrations/destinations`

```json
{
  "name": "ERP Approved Invoice Webhook",
  "kind": "webhook",
  "configuration": {
    "url": "https://erp.tenant.example/idp/events",
    "timeoutSeconds": 30,
    "rotationOverlapEnabled": false,
    "eventTypes": [
      "document.approved",
      "document.completed"
    ],
    "documentTypes": [],
    "mapping": {
      "invoiceNumber": "extraction.invoiceNumber",
      "totalAmount": "extraction.totalAmount",
      "currency": "extraction.currency"
    },
    "maxConcurrency": 4
  },
  "credentials": {
    "secretVariableName": "ERP_WEBHOOK_SIGNING_SECRET"
  }
}
```

#### 8.2.j Failure modes the integration test must cover

- A receiver that recomputes `HMAC-SHA256(secret, timestamp + "." + rawBody)` accepts every delivery; with overlap on, the header contains two `v1=` entries and verification passes with either secret.
- `url` = `http://…` without the override -> `400 INT-VALIDATION`, `field = configuration.url`; with the override but no reason -> `400`, `field = configuration.insecureHttpReason`; accepted request writes `integration.override.insecure-http` with the reason.
- Receiver times out beyond `timeoutSeconds` -> attempt `FailedRetryable`, `errorDetail` mentions the timeout, same `eventId` on the retry with a higher `X-BoldIdp-Attempt`.
- Subscribed to `document.failed`: a document that fails processing produces one delivery with no `data` member; a `Ready` or `ReviewRequired` document produces none.
- Receiver answers `302` -> `FailedPermanent` `REDIRECT_NOT_ALLOWED`.
- After retries are exhausted the delivery is `DeadLettered`; manual retry re-sends with the same `eventId`.

### 8.3 SQL database (`sql-database`)

**Purpose.** Upsert one tenant-scoped row per approved document into a SQL Server or PostgreSQL table.

**Requirements and task.** DST-D01..D08, DST-C01..C12. Implementation and test task **T-303**. Direction: Destination, category Delivery. Capabilities: `{"pull":false,"push":true,"schedule":false,"eventTrigger":false,"dryRun":true}`.

#### 8.3.a Credential roles

| Role | Label | Req | Allowed variable types | Needed when |
|---|---|---|---|---|
| `secretVariableName` | Connection string | Yes | `connectionString` | always |

```json
[
  {
    "name": "secretVariableName",
    "label": "Connection string",
    "required": true,
    "variableTypes": [
      "connectionString"
    ]
  }
]
```

#### 8.3.b Configuration fields

| Field | Type | Req | Default | Validation | Widget | Group | Visibility | Help text (UI copy) |
|---|---|---|---|---|---|---|---|---|
| `provider` | string | Yes | none | enum: SqlServer, PostgreSql | select | Target | always | Type of database that holds the table. |
| `schemaName` | string | No | `""` | length 0..63; pattern `^$\|^[A-Za-z_][A-Za-z0-9_]{0,62}$`; identifier characters are letters, digits and `_` only (no `$`) | text | Target | always | Schema of the table; empty uses dbo for SQL Server and public for PostgreSQL. |
| `tableName` | string | Yes | none | length 0..63; pattern `^[A-Za-z_][A-Za-z0-9_]{0,62}$`; identifier characters are letters, digits and `_` only (no `$`) | text | Target | always | Table that receives one row per document. |
| `tenantIdColumn` | string | No | `"tenant_id"` | length 0..63; pattern `^[A-Za-z_][A-Za-z0-9_]{0,62}$` | text | Target | always | Column that receives the tenant id on every write; it is part of the natural key. |
| `naturalKeyColumns` | array | Yes | none | items string; 1..8 items; item pattern `^[A-Za-z_][A-Za-z0-9_]{0,62}$`; each name must be a key of `mapping` with `required: true`; the table needs a unique constraint over tenant column + these | textarea | Target | always | Columns, besides the tenant id, that identify one row; each must be mapped below. One name per line. |
| `idempotencyKeyColumn` | string | No | `"idempotency_key"` | length 0..63; pattern `^[A-Za-z_][A-Za-z0-9_]{0,62}$` | text | Target | advanced | Column that stores the delivery's idempotency key; it makes a retry a no-op. |
| `approvalVersionColumn` | string | No | `"approval_version"` | length 0..63; pattern `^[A-Za-z_][A-Za-z0-9_]{0,62}$` | text | Target | advanced | Column that stores the approval version so an older delivery never overwrites a newer row. |
| `allowUnencryptedConnection` | boolean | No | `false` | accepted only from a tenant administrator, with a reason (contract SR-01, SR-11) | toggle | Security | advanced | Allow a connection without TLS. This sends data unencrypted and is recorded as a security override. |
| `unencryptedConnectionReason` | string | Yes* | none | length 10..500 | text | Security | showWhen `allowUnencryptedConnection` = `true`; advanced | Why an unencrypted connection is needed; recorded in the audit trail. |
| `timeoutSeconds` | integer | No | `30` | 1..300 | number | Delivery | always | How long one delivery attempt may take before it is retried. |
| `eventTypes` | array | No | `["document.approved"]` | items string; 1..2 items; item enum: document.approved, document.completed; `document.approved` + `document.completed` together can deliver twice (returned in `data.warnings[]`, contract 7.1) | multiselect | Events | always | Events that trigger a delivery; only approved and completed documents carry extracted data. |
| `documentTypes` | array | No | `[]` | items string; 0..50 items; item length 1..100; each name must be an existing document type of the tenant | textarea | Events | always | Only documents of these types are delivered; leave empty for all types. One type name per line. |
| `mapping` | object | No | `{}` | contract 7.4: <= 200 entries, every path root valid; non-empty when an event is data-bearing; every entry must be a field rule with `type` (path-string shorthand rejected); keys are column names (`^[A-Za-z_][A-Za-z0-9_]{0,62}$`, no `.`); `[]` paths only with `type: string` (stored as JSON text, SR-10) | mapping | Mapping | always | Choose which extracted fields are sent and the name each one has at the target; unmapped fields are never sent. |
| `maxConcurrency` | integer | No | `4` | 1..32 | number | Advanced | advanced | How many different documents are delivered at the same time; one document is always delivered in order. |

#### 8.3.c Row written

One row per `(tenant, natural key)`. Columns written: the tenant column (parameter type GUID), every `mapping` key, the idempotency-key column (text, 64) and the approval-version column (integer). `number` rules bind as `decimal(28,10)`, `date` as UTC `datetime2` / `timestamptz`, `string` as Unicode text, `boolean` as `bit` / `boolean`; a `null` value is bound with its declared type. A path ending in `[]` binds the JSON array text (arrays map only to JSON/text columns, SR-10).

#### 8.3.d Upsert statement (parameterised template)

Identifiers come only from validated configuration (quoted: `"…"` PostgreSQL, `[…]` SQL Server); **every value is a parameter** (`@p_…`), never concatenated (DST-D04). `nk*` are the natural-key columns, `c*` the remaining mapped columns.

PostgreSQL:

```sql
INSERT INTO "{schema}"."{table}" ("{tenantCol}", "{nk1}", "{c1}", "{keyCol}", "{verCol}")
VALUES (@p_tenant, @p_nk1, @p_c1, @p_key, @p_ver)
ON CONFLICT ("{tenantCol}", "{nk1}") DO UPDATE SET
  "{c1}" = EXCLUDED."{c1}", "{keyCol}" = EXCLUDED."{keyCol}", "{verCol}" = EXCLUDED."{verCol}"
WHERE "{table}"."{keyCol}" IS DISTINCT FROM EXCLUDED."{keyCol}"
  AND "{table}"."{verCol}" <= EXCLUDED."{verCol}";
```

SQL Server:

```sql
MERGE [{schema}].[{table}] WITH (HOLDLOCK) AS t
USING (SELECT @p_tenant AS [{tenantCol}], @p_nk1 AS [{nk1}], @p_c1 AS [{c1}], @p_key AS [{keyCol}], @p_ver AS [{verCol}]) AS s
  ON t.[{tenantCol}] = s.[{tenantCol}] AND t.[{nk1}] = s.[{nk1}]
WHEN MATCHED AND t.[{keyCol}] <> s.[{keyCol}] AND t.[{verCol}] <= s.[{verCol}] THEN
  UPDATE SET t.[{c1}] = s.[{c1}], t.[{keyCol}] = s.[{keyCol}], t.[{verCol}] = s.[{verCol}]
WHEN NOT MATCHED THEN
  INSERT ([{tenantCol}], [{nk1}], [{c1}], [{keyCol}], [{verCol}]) VALUES (s.[{tenantCol}], s.[{nk1}], s.[{c1}], s.[{keyCol}], s.[{verCol}]);
```

Semantics (contract SR-11: the upsert applies only when the incoming `approvalVersion` is not lower than the stored one): the statement runs in one explicit transaction (ReadCommitted) and rolls back on any error (DST-D06). The same idempotency key -> the guard is false, zero rows change and the delivery is `Succeeded` (already applied). A later `approvalVersion`, a changed mapping (`mappingVersion`) or a forced re-delivery (`forceSequence + 1`) changes the key and updates the row; a lower `approvalVersion` never overwrites a newer one (zero rows changed; the delivery is `Succeeded` with `errorDetail = "Superseded"`).

#### 8.3.e Dry run (DST-D08)

`POST /destinations/{id}/deliver` with `"dryRun": true` (contract 5.2; `sql-database` only) returns `200 { "statement": "<final SQL text>", "parameters": [ { "name", "value", "masked" } ] }`; values of mapped fields classified sensitive are masked. It **opens no write transaction**: parameters are rendered by the connector without connecting for write, no statement is executed and no delivery record is created. The document must still be eligible (`409 INT-DOC-NOT-ELIGIBLE` otherwise).

#### 8.3.f Connection string allow-list (GAP-SEC-16)

Only these keywords (case-insensitive, aliases listed) are accepted; any other keyword is `CREDENTIAL_INVALID` at test and at use. Exactly one host; `Data Source=np:`, `lpc:`, `(localdb)`, unix-socket hosts, comma-separated multiple hosts and `Failover Partner` are rejected.

| Provider | Allowed keywords and accepted values |
|---|---|
| SQL Server (`Microsoft.Data.SqlClient`) | `Data Source` / `Server` / `Address` / `Addr` / `Network Address` (`host[,port]`), `Initial Catalog` / `Database`, `User ID` / `UID`, `Password` / `PWD`, `Authentication` = `Sql Password` only, `Encrypt` = `True` / `Mandatory` / `Strict` (anything else only with `allowUnencryptedConnection`), `TrustServerCertificate` = `False` only, `HostNameInCertificate`, `Connect Timeout` / `Connection Timeout`, `Application Name`, `Application Intent`, `Pooling`, `Min Pool Size`, `Max Pool Size`, `Persist Security Info` = `False` |
| PostgreSQL (`Npgsql`) | `Host` / `Server`, `Port`, `Database` / `DB`, `Username` / `User Name` / `User Id` / `UID`, `Password` / `PSW`, `SSL Mode` = `Require` / `VerifyCA` / `VerifyFull` (`Disable`, `Allow`, `Prefer` only with `allowUnencryptedConnection`), `Trust Server Certificate` = `false` only, `Timeout`, `Command Timeout`, `Pooling`, `Minimum Pool Size`, `Maximum Pool Size`, `Application Name`, `Search Path` |

Explicitly rejected (among others): `Authentication=Active Directory Managed Identity`, `…Default`, `…Integrated`, `Integrated Security`, `AttachDbFilename`, `Passfile`, `SslCertificate`, `SslKey`, `RootCertificate`, `Failover Partner`, `Data Source=np:`.

#### 8.3.g Failure classification

Transient -> `FailedRetryable`: SQL Server 1205, -2, 10053, 10054, 10060, 40197, 40501, 40613; PostgreSQL SQLSTATE `40001`, `40P01`, `53*`, `57P03`, `08*`. Permanent (`FailedPermanent`, delivery `DeadLettered`) with reason: login failure (SQL Server 18456, 4060; PostgreSQL `28P01`, `28000`, `3D000`) -> `AUTH_FAILED`; undefined object or column (SQL Server 207, 208; PostgreSQL `42*` except `42501`) -> `SCHEMA_MISMATCH`; insufficient privilege (SQL Server 229, 230; PostgreSQL `42501`) -> `PERMISSION_DENIED`; constraint violation or truncation (SQL Server 547, 2601, 2627, 2628, 8152; PostgreSQL `23*`, `22*`) -> `TARGET_REJECTED`. `transportStatus = Sql`.

#### 8.3.h `detail` composition

Format: `{SQL Server | PostgreSQL} › {schemaName or default}.{tableName}`

Example: `SQL Server › dbo.approved_invoices`

#### 8.3.i Test checks (`checks[]`, in order)

| # | Check name | Passes when | Failure -> reason code (contract 10.2) |
|---|---|---|---|
| 1 | `Load connection string` | The variable resolves and every keyword is on the provider allow-list below with an accepted value. | CREDENTIAL_INVALID: variable missing, or a keyword or value is not allowed (the keyword name is in the message, never its value). |
| 2 | `Resolve host` | The single host in the connection string resolves and passes the outbound guard (default ports 1433 / 5432). | DNS_FAILED; EGRESS_BLOCKED. |
| 3 | `Connect` | Connection opens; encryption is required unless the audited override is set. | HOST_UNREACHABLE; TLS_FAILED: server certificate or encryption not acceptable; TIMEOUT. |
| 4 | `Authenticate` | Login succeeds and the database opens. | AUTH_FAILED: SQL Server 18456 / 4060, PostgreSQL 28P01 / 28000 / 3D000. |
| 5 | `Check table` | `schema.table` exists. | SCHEMA_MISMATCH: the message names the table. |
| 6 | `Check columns` | Every mapped column, the tenant, idempotency-key and approval-version columns exist, a unique constraint covers tenant column + `naturalKeyColumns`, and mapped types can hold the rule types. | SCHEMA_MISMATCH: the message names the column. |
| 7 | `Check privileges` | `INSERT` and `UPDATE` on the table are granted (read-only catalog query; no row is written). | PERMISSION_DENIED. |

#### 8.3.j Idempotency

- Natural key = `tenantIdColumn` + `naturalKeyColumns` (DST-D05). The contract 7.3 idempotency key (`SHA-256(tenantId|documentId|approvalVersion|connectorId|mappingVersion|eventType|forceSequence)`) is the **tiebreaker**: stored in `idempotencyKeyColumn`; an equal key is a no-op; a different key updates only when the stored `approvalVersion` is not newer (SR-11).
- A natural-key component that resolves to `null` is a `FailedPermanent` `MAPPING_REQUIRED_MISSING` (hence `required: true` on those mapping entries).
- A changed mapping or a forced re-delivery changes the idempotency key but not the natural key: the row is updated, not duplicated.

#### 8.3.k Security

- **Parameterised SQL only (DST-D04).** Values are never concatenated; identifiers are validated against `^[A-Za-z_][A-Za-z0-9_]{0,62}$` (no `$` inside identifiers) and quoted. Mapping keys that are not valid identifiers are rejected on save.
- **Tenant column mandatory and auto-populated (DST-D03):** written from the delivery's tenant on every statement; a mapping key equal to `tenantIdColumn`, `idempotencyKeyColumn` or `approvalVersionColumn` is rejected on save.
- **Connection string = allow-list of provider keywords only (GAP-SEC-16)**, see the table above; it is a `connectionString` variable (DST-D07), resolved at use time, never stored in configuration. **Encrypted connection required (SR-11)** with the same audited override as webhooks: `allowUnencryptedConnection = true` + `unencryptedConnectionReason` (10 to 500 characters), tenant administrator only, audit event `integration.override.insecure-http` (Gap G-21).
- Outbound guard (GAP-SEC-01, GAP-SEC-12, GAP-SEC-15, GAP-SEC-20): the host is resolved and must not be loopback, link-local (including `169.254.169.254`), RFC 1918, unique-local IPv6 or multicast unless on the tenant's egress allow-list (`GET`/`PUT /integrations/settings`) **and** the operator setting `IntegrationsAllowPrivateSources` is on (GAP-SEC-14); loopback, link-local and multicast are never overridable and never inside the operator `IntegrationsPlatformDenyCidrs`; a refusal is reason `EGRESS_BLOCKED`. Resolution is repeated at connect time and the socket connects to the **validated IP literal** (`SocketsHttpHandler.ConnectCallback`) while TLS and SNI keep the original name (anti-rebinding); only ports 80/443 unless allow-listed; redirects are not followed.  Default ports 1433 / 5432 are allowed. **IP-literal connect (GAP-SEC-15):** SqlClient and Npgsql cannot connect to an IP literal while keeping the original name for SNI and certificate checks; the residual DNS-rebinding risk is recorded in the T-303 task card (confirmed at its Context Gate) and the connector relies on the platform deny list (GAP-SEC-12).
- The test never writes a row (read-only catalog checks); SQL error text is never returned (GAP-SEC-07), only the reason code and, for `SCHEMA_MISMATCH`, the table or column name.
- Least privilege: the login needs `INSERT`, `UPDATE` (and `SELECT` on the key columns for the guard) on the one table.

#### 8.3.l `configurationSchema`

Generated from the table in 8.3.b; `defaults` for the catalogue entry are the `default` values below (R-7).

```json
{
  "type": "object",
  "additionalProperties": false,
  "required": [
    "provider",
    "tableName",
    "naturalKeyColumns",
    "unencryptedConnectionReason"
  ],
  "properties": {
    "provider": {
      "type": "string",
      "enum": [
        "SqlServer",
        "PostgreSql"
      ],
      "x-ui": {
        "label": "Database",
        "helpText": "Type of database that holds the table.",
        "group": "Target",
        "order": 1,
        "widget": "select"
      }
    },
    "schemaName": {
      "type": "string",
      "default": "",
      "maxLength": 63,
      "pattern": "^$|^[A-Za-z_][A-Za-z0-9_]{0,62}$",
      "x-ui": {
        "label": "Schema",
        "helpText": "Schema of the table; empty uses dbo for SQL Server and public for PostgreSQL.",
        "group": "Target",
        "order": 2,
        "widget": "text"
      }
    },
    "tableName": {
      "type": "string",
      "maxLength": 63,
      "pattern": "^[A-Za-z_][A-Za-z0-9_]{0,62}$",
      "x-ui": {
        "label": "Table",
        "helpText": "Table that receives one row per document.",
        "group": "Target",
        "order": 3,
        "widget": "text"
      }
    },
    "tenantIdColumn": {
      "type": "string",
      "default": "tenant_id",
      "maxLength": 63,
      "pattern": "^[A-Za-z_][A-Za-z0-9_]{0,62}$",
      "x-ui": {
        "label": "Tenant id column",
        "helpText": "Column that receives the tenant id on every write; it is part of the natural key.",
        "group": "Target",
        "order": 4,
        "widget": "text"
      }
    },
    "naturalKeyColumns": {
      "type": "array",
      "items": {
        "type": "string",
        "pattern": "^[A-Za-z_][A-Za-z0-9_]{0,62}$"
      },
      "minItems": 1,
      "maxItems": 8,
      "x-ui": {
        "label": "Natural key columns",
        "helpText": "Columns, besides the tenant id, that identify one row; each must be mapped below. One name per line.",
        "group": "Target",
        "order": 5,
        "widget": "textarea"
      }
    },
    "idempotencyKeyColumn": {
      "type": "string",
      "default": "idempotency_key",
      "maxLength": 63,
      "pattern": "^[A-Za-z_][A-Za-z0-9_]{0,62}$",
      "x-ui": {
        "label": "Idempotency key column",
        "helpText": "Column that stores the delivery's idempotency key; it makes a retry a no-op.",
        "group": "Target",
        "order": 6,
        "widget": "text",
        "advanced": true
      }
    },
    "approvalVersionColumn": {
      "type": "string",
      "default": "approval_version",
      "maxLength": 63,
      "pattern": "^[A-Za-z_][A-Za-z0-9_]{0,62}$",
      "x-ui": {
        "label": "Approval version column",
        "helpText": "Column that stores the approval version so an older delivery never overwrites a newer row.",
        "group": "Target",
        "order": 7,
        "widget": "text",
        "advanced": true
      }
    },
    "allowUnencryptedConnection": {
      "type": "boolean",
      "default": false,
      "x-ui": {
        "label": "Allow unencrypted connection",
        "helpText": "Allow a connection without TLS. This sends data unencrypted and is recorded as a security override.",
        "group": "Security",
        "order": 8,
        "widget": "toggle",
        "advanced": true
      }
    },
    "unencryptedConnectionReason": {
      "type": "string",
      "minLength": 10,
      "maxLength": 500,
      "x-ui": {
        "label": "Reason for allowing an unencrypted connection",
        "helpText": "Why an unencrypted connection is needed; recorded in the audit trail.",
        "group": "Security",
        "order": 9,
        "widget": "text",
        "showWhen": {
          "field": "allowUnencryptedConnection",
          "equals": true
        },
        "advanced": true
      }
    },
    "timeoutSeconds": {
      "type": "integer",
      "default": 30,
      "minimum": 1,
      "maximum": 300,
      "x-ui": {
        "label": "Timeout (seconds)",
        "helpText": "How long one delivery attempt may take before it is retried.",
        "group": "Delivery",
        "order": 10,
        "widget": "number"
      }
    },
    "eventTypes": {
      "type": "array",
      "default": [
        "document.approved"
      ],
      "items": {
        "type": "string",
        "enum": [
          "document.approved",
          "document.completed"
        ]
      },
      "minItems": 1,
      "maxItems": 2,
      "x-ui": {
        "label": "Send on events",
        "helpText": "Events that trigger a delivery; only approved and completed documents carry extracted data.",
        "group": "Events",
        "order": 11,
        "widget": "multiselect"
      }
    },
    "documentTypes": {
      "type": "array",
      "default": [],
      "items": {
        "type": "string",
        "minLength": 1,
        "maxLength": 100
      },
      "maxItems": 50,
      "x-ui": {
        "label": "Document types",
        "helpText": "Only documents of these types are delivered; leave empty for all types. One type name per line.",
        "group": "Events",
        "order": 12,
        "widget": "textarea"
      }
    },
    "mapping": {
      "type": "object",
      "default": {},
      "x-ui": {
        "label": "Field mapping",
        "helpText": "Choose which extracted fields are sent and the name each one has at the target; unmapped fields are never sent.",
        "group": "Mapping",
        "order": 13,
        "widget": "mapping"
      }
    },
    "maxConcurrency": {
      "type": "integer",
      "default": 4,
      "minimum": 1,
      "maximum": 32,
      "x-ui": {
        "label": "Parallel deliveries",
        "helpText": "How many different documents are delivered at the same time; one document is always delivered in order.",
        "group": "Advanced",
        "order": 14,
        "widget": "number",
        "advanced": true
      }
    }
  }
}
```

#### 8.3.m Example `POST /api/v1/integrations/destinations`

```json
{
  "name": "ERP staging table",
  "kind": "sql-database",
  "configuration": {
    "provider": "SqlServer",
    "schemaName": "dbo",
    "tableName": "approved_invoices",
    "tenantIdColumn": "tenant_id",
    "naturalKeyColumns": [
      "document_id"
    ],
    "idempotencyKeyColumn": "idempotency_key",
    "approvalVersionColumn": "approval_version",
    "allowUnencryptedConnection": false,
    "timeoutSeconds": 30,
    "eventTypes": [
      "document.approved"
    ],
    "documentTypes": [
      "Invoice"
    ],
    "mapping": {
      "document_id": {
        "path": "document.documentId",
        "type": "string",
        "required": true
      },
      "invoice_number": {
        "path": "extraction.invoiceNumber",
        "type": "string",
        "required": true
      },
      "total_amount": {
        "path": "extraction.totalAmount",
        "type": "number"
      },
      "invoice_date": {
        "path": "extraction.invoiceDate",
        "type": "date"
      },
      "line_items": {
        "path": "extraction.lineItems[]",
        "type": "string"
      }
    },
    "maxConcurrency": 4
  },
  "credentials": {
    "secretVariableName": "ERP_SQL_CONNECTION"
  }
}
```

#### 8.3.n Failure modes the integration test must cover

- Deliver the same document twice (retry after a timeout) -> one row; second delivery `Succeeded`, row `idempotency_key` unchanged.
- A mapped value `'; DROP TABLE x; --` is stored verbatim in its column and no other statement runs (assert via captured command text: no value inside the SQL text).
- Re-approval (`approvalVersion` 2) -> same row updated, `approval_version = 2`; a late retry of version 1 afterwards changes nothing.
- Column in `mapping` missing from the table -> test `Failed` at `Check columns`, `SCHEMA_MISMATCH` naming the column; table missing -> `Failed` at `Check table`, `SCHEMA_MISMATCH`.
- Wrong password -> test `Failed` at `Authenticate`, `AUTH_FAILED`; a delivery that meets SQL error 18456 is `FailedPermanent` `AUTH_FAILED`; one that meets 208 (invalid object) is `FailedPermanent` `SCHEMA_MISMATCH`; deadlock 1205 -> `FailedRetryable`, transaction rolled back, second attempt writes the row once; a `NOT NULL` violation -> `FailedPermanent` `TARGET_REJECTED`.
- A connection string with `TrustServerCertificate=True`, `Failover Partner=…` or `Authentication=Active Directory Default` -> test `Failed` at `Load connection string`, `CREDENTIAL_INVALID`; `Encrypt=False` is accepted only with the audited override.
- `dryRun` for one document returns the SQL and parameters (sensitive values `masked: true`), the table row count is unchanged, no delivery record and no write transaction exist.

### 8.4 Data lake (`data-lake`)

**Purpose.** Write one Parquet or JSON object per approved document to Amazon S3, Azure Data Lake Storage (ABFS) or an S3-compatible store.

**Requirements and task.** DST-L01..L06, DST-C01..C12. Implementation and test task **T-304**. Direction: Destination, category Delivery. Capabilities: `{"pull":false,"push":true,"schedule":false,"eventTrigger":false,"dryRun":false}`.

#### 8.4.a Credential roles

| Role | Label | Req | Allowed variable types | Needed when |
|---|---|---|---|---|
| `externalIdVariableName` | External id | Yes* | `secret` | `authMode` = `"IamRole"` |
| `secretAccessKeyVariableName` | Secret access key | Yes* | `secret` | `authMode` = `"AccessKey"` |
| `clientSecretVariableName` | Client secret | Yes* | `secret` | `authMode` = `"ServicePrincipal"` |

```json
[
  {
    "name": "externalIdVariableName",
    "label": "External id",
    "required": true,
    "variableTypes": [
      "secret"
    ],
    "showWhen": {
      "field": "authMode",
      "equals": "IamRole"
    }
  },
  {
    "name": "secretAccessKeyVariableName",
    "label": "Secret access key",
    "required": true,
    "variableTypes": [
      "secret"
    ],
    "showWhen": {
      "field": "authMode",
      "equals": "AccessKey"
    }
  },
  {
    "name": "clientSecretVariableName",
    "label": "Client secret",
    "required": true,
    "variableTypes": [
      "secret"
    ],
    "showWhen": {
      "field": "authMode",
      "equals": "ServicePrincipal"
    }
  }
]
```

#### 8.4.b Configuration fields

| Field | Type | Req | Default | Validation | Widget | Group | Visibility | Help text (UI copy) |
|---|---|---|---|---|---|---|---|---|
| `provider` | string | No | `"AmazonS3"` | enum: AmazonS3, AzureDataLake | select | Target | always | Where the objects are written. |
| `authMode` | string | No | `"IamRole"` | enum: IamRole, AccessKey, ManagedIdentity, ServicePrincipal; `IamRole`/`AccessKey` need `provider = AmazonS3`; `ManagedIdentity`/`ServicePrincipal` need `AzureDataLake`; `ManagedIdentity` needs `accountName` on the operator-managed `IntegrationsManagedIdentityAccounts` list for the tenant (GAP-SEC-01, GAP-SEC-17) | select | Authentication | always | IAM role and Access key apply to Amazon S3; Managed identity and Service principal apply to Azure Data Lake. |
| `bucket` | string | Yes* | none | length 3..63; pattern `^[a-z0-9][a-z0-9.\-]{1,61}[a-z0-9]$` | text | Target | showWhen `provider` = `"AmazonS3"` | Name of the S3 bucket. |
| `region` | string | Yes* | none | length 0..25; pattern `^[a-z]{2}(?:-[a-z]+)+-[0-9]{1,2}$` | text | Target | showWhen `provider` = `"AmazonS3"` | AWS region of the bucket, for example eu-west-1. |
| `endpointUrl` | string | No | none | length 0..2048; format uri; pattern `^https://[^\s/?#@]+(?:/[^\s?#]*)?$`; only with `authMode = AccessKey`; outbound guard applies (GAP-SEC-01); no query string or user-info (GAP-SEC-20) | text | Target | showWhen `provider` = `"AmazonS3"`; advanced | Optional HTTPS endpoint of an S3-compatible store; leave empty for Amazon S3. |
| `accountName` | string | Yes* | none | length 0..24; pattern `^[a-z0-9]{3,24}$` | text | Target | showWhen `provider` = `"AzureDataLake"` | Name of the Azure storage account. |
| `fileSystem` | string | Yes* | none | length 3..63; pattern `^(?!.*--)[a-z0-9][a-z0-9\-]{1,61}[a-z0-9]$` | text | Target | showWhen `provider` = `"AzureDataLake"` | Name of the ADLS Gen2 file system (container). |
| `roleArn` | string | Yes* | none | length 0..600; pattern `^arn:aws(?:-[a-z]+)*:iam::[0-9]{12}:role/[A-Za-z0-9+=,.@_/\-]{1,512}$`; the 12-digit account must not be listed in `IntegrationsForbiddenAwsAccounts` (GAP-SEC-17) | text | Authentication | showWhen `authMode` = `"IamRole"` | Role the platform assumes to write to the bucket; its trust policy must require the external id. |
| `accessKeyId` | string | Yes* | none | length 0..20; pattern `^AKIA[A-Z0-9]{16}$` | text | Authentication | showWhen `authMode` = `"AccessKey"` | Id of the access key; the secret key is chosen below. |
| `directoryTenantId` | string | Yes* | none | length 0..253; pattern `^(?:[0-9a-fA-F]{8}(?:-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}\|[A-Za-z0-9][A-Za-z0-9.\-]{1,250}\.[A-Za-z]{2,})$` | text | Authentication | showWhen `authMode` = `"ServicePrincipal"` | Directory (tenant) id or primary domain that owns the app registration. |
| `clientId` | string | Yes* | none | pattern `^[0-9a-fA-F]{8}(?:-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}$` | text | Authentication | showWhen `authMode` = `"ServicePrincipal"` | Client id of the service principal. |
| `pathTemplate` | string | No | `"tenant/{tenantId}/documentType/{documentType}/year={yyyy}/month={mm}/{documentId}"` | length 0..512; pattern `^(?!/)(?!.*\.\.)(?!.*//)[A-Za-z0-9_.=\-/{}]{1,512}$`; unknown `{placeholder}` rejected naming it; may end in `.parquet` or `.json` only if equal to `format`; rendered key <= 1024 bytes | text | Target | always | Where each object is written; allowed placeholders: {tenantId} {documentId} {documentType} {classification} {approvalVersion} {eventType} {idempotencyKey} {yyyy} {mm} {dd}. |
| `partitionDatePath` | string | No | `"approval.approvedAtUtc"` | length 0..120; pattern `^(?:extraction\|document\|approval)\.[A-Za-z][A-Za-z0-9_]{0,99}$`; a path that does not resolve to a date falls back to `approval.approvedAtUtc` (UTC) | text | Target | advanced | Field whose date fills {yyyy}, {mm} and {dd}; defaults to the approval date. |
| `format` | string | No | `"Parquet"` | enum: Parquet, Json | select | Target | always | Parquet for analytics engines; JSON writes the delivery envelope as one line. |
| `encryption` | string | No | `"Aes256"` | enum: Aes256, CustomerManagedKey | select | Security | always | AES-256 uses the provider's managed keys; Customer-managed key uses the key you name below. |
| `encryptionKeyId` | string | Yes* | none | length 0..2048; pattern `^[A-Za-z0-9:/_+=,.@\-]{1,2048}$` | text | Security | showWhen `encryption` = `"CustomerManagedKey"` | KMS key ARN or alias for Amazon S3, or the encryption scope name for Azure Data Lake. |
| `storageClass` | string | No | `"Default"` | enum: Default, Standard, InfrequentAccess, ColdArchive; S3: Standard=STANDARD, InfrequentAccess=STANDARD_IA, ColdArchive=GLACIER_IR; ADLS: Hot, Cool, Cold | select | Advanced | advanced | Class the object is written in; Default uses the bucket or account default. |
| `retentionClass` | string | No | `""` | length 0..64; pattern `^[A-Za-z0-9_\-]{0,64}$` | text | Advanced | advanced | Optional label written as the tag bidp-retention-class so lifecycle rules can act on it. |
| `objectTags` | array | No | `[]` | items string; 0..10 items; item pattern `^[A-Za-z0-9 _.:/=+\-@]{1,128}=[A-Za-z0-9 _.:/=+\-@]{0,256}$` | textarea | Advanced | advanced | Optional key=value tags for lifecycle rules, one per line; at most 10 including the retention tag. |
| `tempPrefix` | string | No | `"_bidp_tmp/"` | length 0..100; pattern `^(?!/)(?!.*\.\.)[A-Za-z0-9_.\-/]{1,100}/$` | text | Advanced | advanced | Prefix where objects are staged before they are moved into place; consumers should not read it. |
| `timeoutSeconds` | integer | No | `60` | 5..600 | number | Delivery | always | How long one delivery attempt may take before it is retried. |
| `eventTypes` | array | No | `["document.approved"]` | items string; 1..2 items; item enum: document.approved, document.completed; `document.approved` + `document.completed` together can deliver twice (returned in `data.warnings[]`, contract 7.1) | multiselect | Events | always | Events that trigger a delivery; only approved and completed documents carry extracted data. |
| `documentTypes` | array | No | `[]` | items string; 0..50 items; item length 1..100; each name must be an existing document type of the tenant | textarea | Events | always | Only documents of these types are delivered; leave empty for all types. One type name per line. |
| `mapping` | object | No | `{}` | contract 7.4: <= 200 entries, every path root valid; non-empty when an event is data-bearing; every entry must be a field rule with `type` (path-string shorthand rejected); keys become Parquet column names (`.` replaced by `_`) | mapping | Mapping | always | Choose which extracted fields are sent and the name each one has at the target; unmapped fields are never sent. |
| `maxConcurrency` | integer | No | `4` | 1..32 | number | Advanced | advanced | How many different documents are delivered at the same time; one document is always delivered in order. |

#### 8.4.c Path template placeholders (complete list)

| Placeholder | Value |
|---|---|
| `{tenantId}` | Tenant id (GUID, lower-case, no braces) |
| `{documentId}` | Document id (GUID) |
| `{documentType}` | Document type name |
| `{classification}` | Classification result name; equals `{documentType}` when the document type was not overridden |
| `{approvalVersion}` | Integer approval version |
| `{eventType}` | `document.approved` or `document.completed` |
| `{idempotencyKey}` | The full 64-character contract 7.3 idempotency key (lower-case hex); when present, no automatic suffix is added |
| `{yyyy}` `{mm}` `{dd}` | Year (4 digits), month (2), day (2) of the partition date (`partitionDatePath`, UTC) |

Every substituted value has each character outside `[A-Za-z0-9._=-]` replaced by `_`, `..` replaced by `_`, an empty value replaced by `unknown`, and is cut to 100 characters (so a value can never add a path segment or traverse). Literal text in the template is validated on save (no leading `/`, no `\`, no `..`, no empty segment). Any other `{name}` is rejected on save with the placeholder named.

#### 8.4.d Object key, content and atomic write

- **Key (contract SR-11)** = rendered template; if it does not already end in `.parquet`/`.json` the extension of `format` is appended; unless the template contains `{idempotencyKey}`, the suffix `.<first 16 hex of the idempotency key>` is inserted **before the extension**. Example: `tenant/…/year=2026/month=11/6d0e….9f2c4a1b7e3d5c80.parquet`.
- **Metadata**: the full idempotency key is stored on the object as user metadata (`x-amz-meta-bidp-idempotency-key` on S3; `x-ms-meta-bidp_idempotency_key` on ADLS).
- **Existing object**: before promotion the final key is checked (`HEAD`). Present **with the same metadata** -> no-op success (the temp object is deleted, `errorDetail = "AlreadyDelivered"`, the ETag is recorded). Present with different or missing metadata -> permanent `TARGET_REJECTED` (`FailedPermanent`, delivery `DeadLettered`); an existing object is never overwritten.
- **Parquet**: one file, one row group, one row, Snappy compression. Columns: every `mapping` key (a `.` becomes `_`) typed from its rule (`string` UTF8, `number` DECIMAL(38,10), `date` TIMESTAMP(MICROS, UTC), `boolean` BOOLEAN; an `[]` path is JSON text), followed by `_tenant_id`, `_document_id`, `_document_type`, `_approval_version`, `_event_type`, `_event_id`, `_idempotency_key`, `_occurred_at_utc`.
- **JSON**: UTF-8, one line terminated by `\n`, equal to the contract 7.2 envelope (`data` from `mapping`).
- **Atomic write (DST-L03)**: write to `<tempPrefix><uuid>/<name>` with the metadata; verify the byte count; promote (S3 `CopyObject` to the final key then `DeleteObject` of the temp key; ADLS rename); consumers listing outside `tempPrefix` never see a partial object. A failure deletes the temp object best-effort; a lifecycle rule on `tempPrefix` (1 day) is recommended. `transportStatus = ObjectStore`.
- **Encryption (DST-L05)**: S3 `x-amz-server-side-encryption: AES256` (`Aes256`) or `aws:kms` + `encryptionKeyId` (`CustomerManagedKey`); ADLS: service-side encryption with Microsoft-managed keys (`Aes256`) or `x-ms-encryption-scope: <encryptionKeyId>`. Objects are never written unencrypted; a refusal is `FailedPermanent` `TARGET_REJECTED`.
- **Lifecycle (DST-L06)**: `storageClass` and tags `bidp-retention-class=<retentionClass>` (when set) plus `objectTags` are set on write.

#### 8.4.e `detail` composition

Format: `Amazon S3: `s3://{bucket}/{literal start of pathTemplate}`; Azure: `abfss://{fileSystem}@{accountName}.dfs.core.windows.net/{literal start of pathTemplate}`; literal start = text before the first `{`, followed by `…` when the template continues`

Example: `s3://acme-lake/tenant/…`

#### 8.4.f Test checks (`checks[]`, in order)

| # | Check name | Passes when | Failure -> reason code (contract 10.2) |
|---|---|---|---|
| 1 | `Validate path template` | The template renders with sample values, every placeholder is allowed and the key is valid. | SCHEMA_MISMATCH: message names the placeholder. |
| 2 | `Authenticate` | Credentials are accepted (STS `AssumeRole` with external id, access-key identity call, managed identity or client-credentials token). | AUTH_FAILED; CREDENTIAL_INVALID: a referenced variable is missing, or the external id is shorter than 32 characters; EGRESS_BLOCKED: `endpointUrl` denied by the guard; HOST_UNREACHABLE; DNS_FAILED; TLS_FAILED; TIMEOUT. |
| 3 | `Resolve target` | The bucket (`HeadBucket`) or file system exists. | NOT_FOUND; PERMISSION_DENIED; TARGET_REJECTED: bucket in another region. |
| 4 | `Check write access` | A zero-byte probe object is written under `tempPrefix` with the configured encryption headers and the idempotency metadata, then deleted. | PERMISSION_DENIED; TARGET_REJECTED: encryption or storage class refused. |
| 5 | `Check promote` | The probe object is copied (S3) or renamed (ADLS) to a probe key outside `tempPrefix` and both are deleted. | PERMISSION_DENIED. |

#### 8.4.g Idempotency

- Object key suffix = `.<first 16 hex>` of the contract 7.3 key `SHA-256(tenantId|documentId|approvalVersion|connectorId|mappingVersion|eventType|forceSequence)` (DST-L01), or the full key where `{idempotencyKey}` is in the template. This connector accepts data-bearing events only, so `approvalVersion` is always used.
- A retry or manual retry produces the identical key; the existing object carries the same metadata, so the retry is a no-op success (SR-11) and the delivery records the object ETag (`Object key + etag`, section 6.1).
- A re-approval (`approvalVersion`), a mapping change (`mappingVersion`) or a forced re-delivery (`forceSequence + 1`) changes the key, so a new object is written; the old one is untouched (retention is the customer's lifecycle policy).

#### 8.4.h Security

- Outbound guard for `endpointUrl` (GAP-SEC-01, GAP-SEC-12, GAP-SEC-20: HTTPS, no query string or user-info; `EGRESS_BLOCKED`); the Amazon S3 and ADLS endpoints are derived from `region`/`bucket` and `accountName` and are not user-supplied. The HTTP client pins the connection to the validated IP literal for `endpointUrl` (GAP-SEC-15); AWS and Azure SDK endpoints are fixed vendor hosts.
- **Confused deputy (GAP-SEC-17).** S3 IAM role mode requires an external id of at least 32 characters (platform-generated preferred) in `externalIdVariableName`, and `roleArn` must not belong to an account in `IntegrationsForbiddenAwsAccounts`; Azure `ManagedIdentity` is refused for storage accounts not on `IntegrationsManagedIdentityAccounts`. Least privilege: `s3:PutObject`, `s3:GetObject`/`s3:HeadObject` on the target prefix and `s3:DeleteObject` on the temp prefix (+ `kms:GenerateDataKey` for CMK); `Storage Blob Data Contributor` for ADLS.
- Template values cannot escape the path (sanitised substitution; literal parts validated); tenant-owned buckets are the isolation boundary, `{tenantId}` is recommended when a bucket is shared.
- Secrets are variables resolved at use time; none in configuration, logs, delivery records or the test response. Test doubles are injected through the connector's storage port, never through configuration.
- Payload carries only mapped fields plus the fixed metadata columns (DST-C09); delivery previews mask mapped values by default (GAP-SEC-21).

#### 8.4.i `configurationSchema`

Generated from the table in 8.4.b; `defaults` for the catalogue entry are the `default` values below (R-7).

```json
{
  "type": "object",
  "additionalProperties": false,
  "required": [
    "bucket",
    "region",
    "accountName",
    "fileSystem",
    "roleArn",
    "accessKeyId",
    "directoryTenantId",
    "clientId",
    "encryptionKeyId"
  ],
  "properties": {
    "provider": {
      "type": "string",
      "enum": [
        "AmazonS3",
        "AzureDataLake"
      ],
      "default": "AmazonS3",
      "x-ui": {
        "label": "Storage",
        "helpText": "Where the objects are written.",
        "group": "Target",
        "order": 1,
        "widget": "select"
      }
    },
    "authMode": {
      "type": "string",
      "enum": [
        "IamRole",
        "AccessKey",
        "ManagedIdentity",
        "ServicePrincipal"
      ],
      "default": "IamRole",
      "x-ui": {
        "label": "Authentication",
        "helpText": "IAM role and Access key apply to Amazon S3; Managed identity and Service principal apply to Azure Data Lake.",
        "group": "Authentication",
        "order": 2,
        "widget": "select"
      }
    },
    "bucket": {
      "type": "string",
      "minLength": 3,
      "maxLength": 63,
      "pattern": "^[a-z0-9][a-z0-9.\\-]{1,61}[a-z0-9]$",
      "x-ui": {
        "label": "Bucket",
        "helpText": "Name of the S3 bucket.",
        "group": "Target",
        "order": 3,
        "widget": "text",
        "showWhen": {
          "field": "provider",
          "equals": "AmazonS3"
        }
      }
    },
    "region": {
      "type": "string",
      "maxLength": 25,
      "pattern": "^[a-z]{2}(?:-[a-z]+)+-[0-9]{1,2}$",
      "x-ui": {
        "label": "Region",
        "helpText": "AWS region of the bucket, for example eu-west-1.",
        "group": "Target",
        "order": 4,
        "widget": "text",
        "showWhen": {
          "field": "provider",
          "equals": "AmazonS3"
        }
      }
    },
    "endpointUrl": {
      "type": "string",
      "maxLength": 2048,
      "pattern": "^https://[^\\s/?#@]+(?:/[^\\s?#]*)?$",
      "format": "uri",
      "x-ui": {
        "label": "S3-compatible endpoint",
        "helpText": "Optional HTTPS endpoint of an S3-compatible store; leave empty for Amazon S3.",
        "group": "Target",
        "order": 5,
        "widget": "text",
        "showWhen": {
          "field": "provider",
          "equals": "AmazonS3"
        },
        "advanced": true
      }
    },
    "accountName": {
      "type": "string",
      "maxLength": 24,
      "pattern": "^[a-z0-9]{3,24}$",
      "x-ui": {
        "label": "Storage account",
        "helpText": "Name of the Azure storage account.",
        "group": "Target",
        "order": 6,
        "widget": "text",
        "showWhen": {
          "field": "provider",
          "equals": "AzureDataLake"
        }
      }
    },
    "fileSystem": {
      "type": "string",
      "minLength": 3,
      "maxLength": 63,
      "pattern": "^(?!.*--)[a-z0-9][a-z0-9\\-]{1,61}[a-z0-9]$",
      "x-ui": {
        "label": "File system",
        "helpText": "Name of the ADLS Gen2 file system (container).",
        "group": "Target",
        "order": 7,
        "widget": "text",
        "showWhen": {
          "field": "provider",
          "equals": "AzureDataLake"
        }
      }
    },
    "roleArn": {
      "type": "string",
      "maxLength": 600,
      "pattern": "^arn:aws(?:-[a-z]+)*:iam::[0-9]{12}:role/[A-Za-z0-9+=,.@_/\\-]{1,512}$",
      "x-ui": {
        "label": "IAM role ARN",
        "helpText": "Role the platform assumes to write to the bucket; its trust policy must require the external id.",
        "group": "Authentication",
        "order": 8,
        "widget": "text",
        "showWhen": {
          "field": "authMode",
          "equals": "IamRole"
        }
      }
    },
    "accessKeyId": {
      "type": "string",
      "maxLength": 20,
      "pattern": "^AKIA[A-Z0-9]{16}$",
      "x-ui": {
        "label": "Access key id",
        "helpText": "Id of the access key; the secret key is chosen below.",
        "group": "Authentication",
        "order": 9,
        "widget": "text",
        "showWhen": {
          "field": "authMode",
          "equals": "AccessKey"
        }
      }
    },
    "directoryTenantId": {
      "type": "string",
      "maxLength": 253,
      "pattern": "^(?:[0-9a-fA-F]{8}(?:-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}|[A-Za-z0-9][A-Za-z0-9.\\-]{1,250}\\.[A-Za-z]{2,})$",
      "x-ui": {
        "label": "Microsoft Entra tenant",
        "helpText": "Directory (tenant) id or primary domain that owns the app registration.",
        "group": "Authentication",
        "order": 10,
        "widget": "text",
        "showWhen": {
          "field": "authMode",
          "equals": "ServicePrincipal"
        }
      }
    },
    "clientId": {
      "type": "string",
      "pattern": "^[0-9a-fA-F]{8}(?:-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}$",
      "x-ui": {
        "label": "Application (client) id",
        "helpText": "Client id of the service principal.",
        "group": "Authentication",
        "order": 11,
        "widget": "text",
        "showWhen": {
          "field": "authMode",
          "equals": "ServicePrincipal"
        }
      }
    },
    "pathTemplate": {
      "type": "string",
      "default": "tenant/{tenantId}/documentType/{documentType}/year={yyyy}/month={mm}/{documentId}",
      "maxLength": 512,
      "pattern": "^(?!/)(?!.*\\.\\.)(?!.*//)[A-Za-z0-9_.=\\-/{}]{1,512}$",
      "x-ui": {
        "label": "Path template",
        "helpText": "Where each object is written; allowed placeholders: {tenantId} {documentId} {documentType} {classification} {approvalVersion} {eventType} {idempotencyKey} {yyyy} {mm} {dd}.",
        "group": "Target",
        "order": 12,
        "widget": "text"
      }
    },
    "partitionDatePath": {
      "type": "string",
      "default": "approval.approvedAtUtc",
      "maxLength": 120,
      "pattern": "^(?:extraction|document|approval)\\.[A-Za-z][A-Za-z0-9_]{0,99}$",
      "x-ui": {
        "label": "Partition date source",
        "helpText": "Field whose date fills {yyyy}, {mm} and {dd}; defaults to the approval date.",
        "group": "Target",
        "order": 13,
        "widget": "text",
        "advanced": true
      }
    },
    "format": {
      "type": "string",
      "enum": [
        "Parquet",
        "Json"
      ],
      "default": "Parquet",
      "x-ui": {
        "label": "File format",
        "helpText": "Parquet for analytics engines; JSON writes the delivery envelope as one line.",
        "group": "Target",
        "order": 14,
        "widget": "select"
      }
    },
    "encryption": {
      "type": "string",
      "enum": [
        "Aes256",
        "CustomerManagedKey"
      ],
      "default": "Aes256",
      "x-ui": {
        "label": "Encryption",
        "helpText": "AES-256 uses the provider's managed keys; Customer-managed key uses the key you name below.",
        "group": "Security",
        "order": 15,
        "widget": "select"
      }
    },
    "encryptionKeyId": {
      "type": "string",
      "maxLength": 2048,
      "pattern": "^[A-Za-z0-9:/_+=,.@\\-]{1,2048}$",
      "x-ui": {
        "label": "Customer-managed key",
        "helpText": "KMS key ARN or alias for Amazon S3, or the encryption scope name for Azure Data Lake.",
        "group": "Security",
        "order": 16,
        "widget": "text",
        "showWhen": {
          "field": "encryption",
          "equals": "CustomerManagedKey"
        }
      }
    },
    "storageClass": {
      "type": "string",
      "enum": [
        "Default",
        "Standard",
        "InfrequentAccess",
        "ColdArchive"
      ],
      "default": "Default",
      "x-ui": {
        "label": "Storage class",
        "helpText": "Class the object is written in; Default uses the bucket or account default.",
        "group": "Advanced",
        "order": 17,
        "widget": "select",
        "advanced": true
      }
    },
    "retentionClass": {
      "type": "string",
      "default": "",
      "maxLength": 64,
      "pattern": "^[A-Za-z0-9_\\-]{0,64}$",
      "x-ui": {
        "label": "Retention class",
        "helpText": "Optional label written as the tag bidp-retention-class so lifecycle rules can act on it.",
        "group": "Advanced",
        "order": 18,
        "widget": "text",
        "advanced": true
      }
    },
    "objectTags": {
      "type": "array",
      "default": [],
      "items": {
        "type": "string",
        "pattern": "^[A-Za-z0-9 _.:/=+\\-@]{1,128}=[A-Za-z0-9 _.:/=+\\-@]{0,256}$"
      },
      "maxItems": 10,
      "x-ui": {
        "label": "Extra tags",
        "helpText": "Optional key=value tags for lifecycle rules, one per line; at most 10 including the retention tag.",
        "group": "Advanced",
        "order": 19,
        "widget": "textarea",
        "advanced": true
      }
    },
    "tempPrefix": {
      "type": "string",
      "default": "_bidp_tmp/",
      "maxLength": 100,
      "pattern": "^(?!/)(?!.*\\.\\.)[A-Za-z0-9_.\\-/]{1,100}/$",
      "x-ui": {
        "label": "Temporary folder",
        "helpText": "Prefix where objects are staged before they are moved into place; consumers should not read it.",
        "group": "Advanced",
        "order": 20,
        "widget": "text",
        "advanced": true
      }
    },
    "timeoutSeconds": {
      "type": "integer",
      "default": 60,
      "minimum": 5,
      "maximum": 600,
      "x-ui": {
        "label": "Timeout (seconds)",
        "helpText": "How long one delivery attempt may take before it is retried.",
        "group": "Delivery",
        "order": 21,
        "widget": "number"
      }
    },
    "eventTypes": {
      "type": "array",
      "default": [
        "document.approved"
      ],
      "items": {
        "type": "string",
        "enum": [
          "document.approved",
          "document.completed"
        ]
      },
      "minItems": 1,
      "maxItems": 2,
      "x-ui": {
        "label": "Send on events",
        "helpText": "Events that trigger a delivery; only approved and completed documents carry extracted data.",
        "group": "Events",
        "order": 22,
        "widget": "multiselect"
      }
    },
    "documentTypes": {
      "type": "array",
      "default": [],
      "items": {
        "type": "string",
        "minLength": 1,
        "maxLength": 100
      },
      "maxItems": 50,
      "x-ui": {
        "label": "Document types",
        "helpText": "Only documents of these types are delivered; leave empty for all types. One type name per line.",
        "group": "Events",
        "order": 23,
        "widget": "textarea"
      }
    },
    "mapping": {
      "type": "object",
      "default": {},
      "x-ui": {
        "label": "Field mapping",
        "helpText": "Choose which extracted fields are sent and the name each one has at the target; unmapped fields are never sent.",
        "group": "Mapping",
        "order": 24,
        "widget": "mapping"
      }
    },
    "maxConcurrency": {
      "type": "integer",
      "default": 4,
      "minimum": 1,
      "maximum": 32,
      "x-ui": {
        "label": "Parallel deliveries",
        "helpText": "How many different documents are delivered at the same time; one document is always delivered in order.",
        "group": "Advanced",
        "order": 25,
        "widget": "number",
        "advanced": true
      }
    }
  }
}
```

#### 8.4.j Example `POST /api/v1/integrations/destinations`

```json
{
  "name": "Analytics lake",
  "kind": "data-lake",
  "configuration": {
    "provider": "AmazonS3",
    "authMode": "IamRole",
    "bucket": "acme-lake",
    "region": "eu-west-1",
    "roleArn": "arn:aws:iam::123456789012:role/BoldIdpLakeWriter",
    "pathTemplate": "tenant/{tenantId}/documentType/{documentType}/year={yyyy}/month={mm}/{documentId}",
    "partitionDatePath": "extraction.invoiceDate",
    "format": "Parquet",
    "encryption": "CustomerManagedKey",
    "encryptionKeyId": "alias/bold-idp-lake",
    "storageClass": "Standard",
    "retentionClass": "7y",
    "objectTags": [
      "team=finance"
    ],
    "tempPrefix": "_bidp_tmp/",
    "timeoutSeconds": 60,
    "eventTypes": [
      "document.approved"
    ],
    "documentTypes": [],
    "mapping": {
      "invoice_number": {
        "path": "extraction.invoiceNumber",
        "type": "string",
        "required": true
      },
      "total_amount": {
        "path": "extraction.totalAmount",
        "type": "number"
      },
      "invoice_date": {
        "path": "extraction.invoiceDate",
        "type": "date"
      }
    },
    "maxConcurrency": 4
  },
  "credentials": {
    "externalIdVariableName": "ACME_LAKE_EXTERNAL_ID"
  }
}
```

#### 8.4.k Failure modes the integration test must cover

- Run a delivery: the final key exists with the expected bytes and the idempotency metadata, no object remains under `tempPrefix`, and a reader listing the final prefix during the write never sees a partial file (test double records ordering: temp put, copy, temp delete).
- Deliver the same document twice -> the second delivery is a no-op `Succeeded` (`AlreadyDelivered`) with the same ETag and one object; pre-place an object at the final key **without** the metadata -> permanent `TARGET_REJECTED`, delivery `DeadLettered`, object untouched.
- Force-deliver (`forceSequence = 1`) -> a second object with a different `.<16 hex>` suffix; a template containing `{idempotencyKey}` has no extra suffix.
- `pathTemplate` with `{customerName}` -> `400 INT-VALIDATION` naming `{customerName}`; a `documentType` of `../x` renders as the single segment `___x`, never `../x`.
- Promote step denied -> test `Failed` at `Check promote`, `PERMISSION_DENIED`; write succeeds but promote fails during delivery -> `FailedRetryable`, temp object removed.
- `encryption = CustomerManagedKey` with a key the role cannot use -> test `Failed` at `Check write access`, `TARGET_REJECTED`; an external id of 20 characters -> `CREDENTIAL_INVALID`; `roleArn` of a forbidden account -> `400 INT-VALIDATION`, `field = configuration.roleArn`.
- `format = Parquet`: reading the file back yields one row whose typed columns equal the mapped values.

### 8.5 Analytics platform (`analytics-platform`)

**Purpose.** Deliver approved rows in batches to a warehouse through the versioned HTTPS adapter contract (Snowflake, BigQuery or equivalent sit behind the adapter). Phase 1 ships one generic SQL-warehouse reference adapter plus the adapter contract (SR-11).

**Requirements and task.** DST-A01..A06, DST-C01..C12. Implementation and test task **T-305**. Direction: Destination, category Delivery. Capabilities: `{"pull":false,"push":true,"schedule":false,"eventTrigger":false,"dryRun":false}`.

#### 8.5.a Credential roles

| Role | Label | Req | Allowed variable types | Needed when |
|---|---|---|---|---|
| `secretVariableName` | Adapter credential | Yes | `secret`, `token` | always |

```json
[
  {
    "name": "secretVariableName",
    "label": "Adapter credential",
    "required": true,
    "variableTypes": [
      "secret",
      "token"
    ]
  }
]
```

#### 8.5.b Configuration fields

| Field | Type | Req | Default | Validation | Widget | Group | Visibility | Help text (UI copy) |
|---|---|---|---|---|---|---|---|---|
| `adapter` | string | No | `"GenericHttps"` | enum: GenericHttps; vendor adapters are added to this enum later without a schema change (DEC-05) | select | Target | always | Adapter type; Generic HTTPS speaks the Bold IDP analytics adapter contract. |
| `adapterContractVersion` | string | No | `"1"` | enum: 1 | select | Target | advanced | Version of the adapter contract the endpoint implements. |
| `endpointUrl` | string | Yes | none | length 0..2048; format uri; pattern `^https://[^\s/?#@]+(?:/[^\s?#]*)?$`; HTTPS only; no query string, user-info or fragment (GAP-SEC-20); outbound guard applies | text | Target | always | HTTPS base address of the adapter, for example https://adapter.example.com/bold-idp. |
| `targetDataset` | string | Yes | none | length 0..128; pattern `^[A-Za-z0-9_.\-]{1,128}$` | text | Target | always | Warehouse database, dataset or schema that holds the table. |
| `targetTable` | string | Yes | none | length 0..128; pattern `^[A-Za-z0-9_.\-]{1,128}$` | text | Target | always | Table that receives the rows. |
| `authType` | string | No | `"Bearer"` | enum: Bearer, ApiKey | select | Authentication | always | How the adapter authenticates Bold IDP. |
| `apiKeyHeaderName` | string | No | `"X-Api-Key"` | length 0..64; pattern `^[A-Za-z0-9\-]{1,64}$`; rejected names as for `rest-api` `customHeaders` (`Authorization`, `Host`, `Transfer-Encoding`, `Proxy-*`, `X-BoldIdp-*`, ...) | text | Authentication | showWhen `authType` = `"ApiKey"` | Header that carries the key. |
| `maxBatchSize` | integer | No | `100` | 1..1000 | number | Delivery | always | A batch is sent as soon as it holds this many documents. |
| `flushIntervalSeconds` | integer | No | `60` | 1..3600 | number | Delivery | always | A batch is sent when its oldest document has waited this long, even if it is not full. |
| `rejectPolicy` | string | No | `"RejectDocument"` | enum: RejectDocument, NullAndWarn | select | Mapping | always | Reject the document, or send the row with empty values and a warning in the batch manifest. |
| `timeoutSeconds` | integer | No | `60` | 5..600 | number | Delivery | always | How long one delivery attempt may take before it is retried. |
| `eventTypes` | array | No | `["document.approved"]` | items string; 1..2 items; item enum: document.approved, document.completed; `document.approved` + `document.completed` together can deliver twice (returned in `data.warnings[]`, contract 7.1) | multiselect | Events | always | Events that trigger a delivery; only approved and completed documents carry extracted data. |
| `documentTypes` | array | No | `[]` | items string; 0..50 items; item length 1..100; each name must be an existing document type of the tenant | textarea | Events | always | Only documents of these types are delivered; leave empty for all types. One type name per line. |
| `mapping` | object | No | `{}` | contract 7.4: <= 200 entries, every path root valid; non-empty when an event is data-bearing; every entry must be a field rule with `type` (path-string shorthand rejected); keys are column names (`^[A-Za-z_][A-Za-z0-9_]{0,127}$`) | mapping | Mapping | always | Choose which extracted fields are sent and the name each one has at the target; unmapped fields are never sent. |
| `maxConcurrency` | integer | No | `4` | 1..32 | number | Advanced | advanced | How many different documents are delivered at the same time; one document is always delivered in order. |

#### 8.5.c Adapter contract v1 (`bidp-analytics-adapter/1`)

`GET {endpointUrl}/v1/info` -> `200 { "adapterContract": "bidp-analytics-adapter/1", "ready": true }`.

`POST {endpointUrl}/v1/batches`, `Content-Type: application/json`, headers `Authorization: Bearer <credential>` (or the API-key header), `Idempotency-Key: <batchId>`, `X-Correlation-Id`, `User-Agent: BoldIDP-Analytics/1`:

```json
{
  "adapterContract": "bidp-analytics-adapter/1",
  "manifest": {
    "batchId": "3f2a9c1e-7b34-5d6a-9a52-0c8e1f3b7d44",
    "tenantId": "…", "destinationId": "…", "connectorId": "analytics-platform",
    "target": { "dataset": "analytics", "table": "approved_documents" },
    "documentCount": 2, "rowCount": 2, "schemaVersion": "4",
    "checksum": "sha256:9f2c…e71a", "createdAtUtc": "2026-11-05T10:00:30Z", "flushReason": "Interval"
  },
  "columns": [ { "name": "invoice_number", "type": "string", "nullable": false },
               { "name": "total_amount", "type": "number", "nullable": true } ],
  "rows": [ { "_rowKey": "<idempotency key>", "_documentId": "…", "_approvalVersion": 1,
              "invoice_number": "INV-1001", "total_amount": 1234.50 } ]
}
```

With `X-BoldIdp-Validate-Only: true` the adapter validates `target` and `columns` and returns `200` without writing. Normal response `200 { "batchId": "…", "accepted": 2, "rejected": [ { "rowKey": "…", "reason": "…" } ] }`. The adapter MUST deduplicate by `batchId` (a repeated batch returns `200` with the original result) and upsert rows by `_rowKey`; a `409` with the same `batchId` is treated as already applied. Status handling is contract 7.6 (it names `analytics-platform`); a row listed in `rejected` fails that document's delivery `FailedPermanent` `TARGET_REJECTED` while the other rows' deliveries succeed. `transportStatus = Batch`.

#### 8.5.d Batching and flush rules (DST-A05)

- Approved deliveries for the destination are collected as `Queued` delivery records and sent together. A batch is flushed when it holds `maxBatchSize` documents, **or** its oldest delivery has waited `flushIntervalSeconds`, **or** the serialised batch would exceed 5 MiB (fixed), whichever comes first. NFR-02 does not apply to this connector (contract 12).
- A batch holds at most one delivery per document (per-document order, DST-C12): a second delivery for the same document waits for the next batch. Up to `maxConcurrency` batches are in flight.
- A delivery becomes `Succeeded` when the adapter accepts its row. A whole-batch failure (`5xx`, timeout, network) leaves every delivery in the batch `Failed` with a retry scheduled; the retry rebuilds the batch from the same deliveries, so `batchId` (below) is unchanged when the set is unchanged.

#### 8.5.e Batch manifest fields (DST-A04) and checksum

| Field | Definition |
|---|---|
| `batchId` | UUIDv5 over the sorted list of the rows' idempotency keys, so rebuilding the same set after a crash gives the same id |
| `tenantId`, `destinationId`, `connectorId` | Owning identifiers |
| `target` | `{ dataset, table }` from configuration |
| `documentCount`, `rowCount` | Number of deliveries and rows in the batch (equal; one row per document) |
| `schemaVersion` | The destination's `mappingVersion` as a string |
| `checksum` | `sha256:` + lower-case hex SHA-256 of the canonical JSON of `rows` **in delivery order** (the order the deliveries entered the batch: ascending delivery `createdAtUtc`, ties by `deliveryId`; member names ordered ordinally, no insignificant whitespace, UTF-8), so an independent recomputation from the rows found in the target equals it (WP-013 AC-305-04) |
| `createdAtUtc` | Time the batch was sealed |
| `flushReason` | `Size`, `Interval` or `Bytes` |
| `warnings[]` | With `rejectPolicy = NullAndWarn`: `{ rowKey, field, reason }` entries |

The manifest is stored by the platform and returned by the reconciliation route (contract 8.4).

#### 8.5.f Type coercion and reject policy (DST-A03)

Applied per mapping rule `type` before the batch is built: `string` -> text as is; `number` -> a JSON number or a string matching `^[+-]?[0-9]+(\.[0-9]+)?$` (no grouping or currency); `date` -> ISO-8601 or the rule `format`, emitted as ISO-8601 UTC; `boolean` -> `true`/`false`, `1`/`0`, `yes`/`no` (case-insensitive). A mandatory field (`required: true`) that is missing, or any value that fails coercion: `rejectPolicy = RejectDocument` -> that delivery is `FailedPermanent` (`MAPPING_REQUIRED_MISSING` or `MAPPING_COERCION_FAILED`) and is excluded from the batch; `NullAndWarn` -> the column is sent `null`, a warning is added to the manifest, the delivery proceeds (the column must be `nullable` in `columns[]`).

#### 8.5.g `detail` composition

Format: `{endpointUrl host} › {targetDataset}.{targetTable}`

Example: `adapter.example.com › analytics.approved_documents`

#### 8.5.h Test checks (`checks[]`, in order)

| # | Check name | Passes when | Failure -> reason code (contract 10.2) |
|---|---|---|---|
| 1 | `Resolve host` | The adapter host resolves and passes the outbound guard. | DNS_FAILED; EGRESS_BLOCKED. |
| 2 | `Connect` | TCP and TLS handshake succeed. | HOST_UNREACHABLE; TLS_FAILED; TIMEOUT. |
| 3 | `Adapter info` | `GET {endpointUrl}/v1/info` with authentication returns `200 { "adapterContract": "bidp-analytics-adapter/1", "ready": true }`. | CREDENTIAL_INVALID: the credential variable is missing or unusable; AUTH_FAILED: 401; PERMISSION_DENIED: 403; REDIRECT_NOT_ALLOWED: 3xx; TARGET_REJECTED: wrong contract version or `ready = false`; RATE_LIMITED_BY_TARGET; TIMEOUT. |
| 4 | `Validate schema` | `POST {endpointUrl}/v1/batches` with header `X-BoldIdp-Validate-Only: true` and the `columns[]` of the mapping returns `200`; nothing is written. | SCHEMA_MISMATCH: adapter reports a missing table or a column that cannot hold the type; the message names the column. |

#### 8.5.i Idempotency

- Row key (`_rowKey`) = the contract 7.3 idempotency key `SHA-256(tenantId|documentId|approvalVersion|connectorId|mappingVersion|eventType|forceSequence)`; adapters upsert on it. Batch key = `batchId` (see manifest), sent as `Idempotency-Key`; a retried batch with the same document set repeats the same `batchId`. This connector accepts data-bearing events only (`approvalVersion` always used).
- A re-approval, a changed mapping or a forced re-delivery (`forceSequence + 1`) changes the row key; adapters that need replace-semantics key on `_documentId` plus the higher `_approvalVersion`.

#### 8.5.j Security

- Outbound guard (GAP-SEC-01, GAP-SEC-12, GAP-SEC-15, GAP-SEC-20): the host is resolved and must not be loopback, link-local (including `169.254.169.254`), RFC 1918, unique-local IPv6 or multicast unless on the tenant's egress allow-list (`GET`/`PUT /integrations/settings`) **and** the operator setting `IntegrationsAllowPrivateSources` is on (GAP-SEC-14); loopback, link-local and multicast are never overridable and never inside the operator `IntegrationsPlatformDenyCidrs`; a refusal is reason `EGRESS_BLOCKED`. Resolution is repeated at connect time and the socket connects to the **validated IP literal** (`SocketsHttpHandler.ConnectCallback`) while TLS and SNI keep the original name (anti-rebinding); only ports 80/443 unless allow-listed; redirects are not followed. `url` and `endpointUrl` must not contain a query string or user-info. The adapter URL must be `https`; there is no plain-HTTP override for this connector (Choice C-12).
- The adapter credential is a `secret`/`token` variable resolved at send time; `Authorization` and the API-key header are redacted in delivery details.
- Row values are limited to mapped fields plus `_rowKey`, `_documentId`, `_approvalVersion`; the manifest carries no extraction values; previews mask mapped values by default (GAP-SEC-21).
- The adapter is the customer's trust boundary: Bold IDP never receives warehouse credentials, only the adapter credential.

#### 8.5.k `configurationSchema`

Generated from the table in 8.5.b; `defaults` for the catalogue entry are the `default` values below (R-7).

```json
{
  "type": "object",
  "additionalProperties": false,
  "required": [
    "endpointUrl",
    "targetDataset",
    "targetTable"
  ],
  "properties": {
    "adapter": {
      "type": "string",
      "enum": [
        "GenericHttps"
      ],
      "default": "GenericHttps",
      "x-ui": {
        "label": "Adapter",
        "helpText": "Adapter type; Generic HTTPS speaks the Bold IDP analytics adapter contract.",
        "group": "Target",
        "order": 1,
        "widget": "select"
      }
    },
    "adapterContractVersion": {
      "type": "string",
      "enum": [
        "1"
      ],
      "default": "1",
      "x-ui": {
        "label": "Adapter contract version",
        "helpText": "Version of the adapter contract the endpoint implements.",
        "group": "Target",
        "order": 2,
        "widget": "select",
        "advanced": true
      }
    },
    "endpointUrl": {
      "type": "string",
      "maxLength": 2048,
      "pattern": "^https://[^\\s/?#@]+(?:/[^\\s?#]*)?$",
      "format": "uri",
      "x-ui": {
        "label": "Adapter URL",
        "helpText": "HTTPS base address of the adapter, for example https://adapter.example.com/bold-idp.",
        "group": "Target",
        "order": 3,
        "widget": "text"
      }
    },
    "targetDataset": {
      "type": "string",
      "maxLength": 128,
      "pattern": "^[A-Za-z0-9_.\\-]{1,128}$",
      "x-ui": {
        "label": "Dataset",
        "helpText": "Warehouse database, dataset or schema that holds the table.",
        "group": "Target",
        "order": 4,
        "widget": "text"
      }
    },
    "targetTable": {
      "type": "string",
      "maxLength": 128,
      "pattern": "^[A-Za-z0-9_.\\-]{1,128}$",
      "x-ui": {
        "label": "Table",
        "helpText": "Table that receives the rows.",
        "group": "Target",
        "order": 5,
        "widget": "text"
      }
    },
    "authType": {
      "type": "string",
      "enum": [
        "Bearer",
        "ApiKey"
      ],
      "default": "Bearer",
      "x-ui": {
        "label": "Authentication",
        "helpText": "How the adapter authenticates Bold IDP.",
        "group": "Authentication",
        "order": 6,
        "widget": "select"
      }
    },
    "apiKeyHeaderName": {
      "type": "string",
      "default": "X-Api-Key",
      "maxLength": 64,
      "pattern": "^[A-Za-z0-9\\-]{1,64}$",
      "x-ui": {
        "label": "API key header",
        "helpText": "Header that carries the key.",
        "group": "Authentication",
        "order": 7,
        "widget": "text",
        "showWhen": {
          "field": "authType",
          "equals": "ApiKey"
        }
      }
    },
    "maxBatchSize": {
      "type": "integer",
      "default": 100,
      "minimum": 1,
      "maximum": 1000,
      "x-ui": {
        "label": "Batch size (documents)",
        "helpText": "A batch is sent as soon as it holds this many documents.",
        "group": "Delivery",
        "order": 8,
        "widget": "number"
      }
    },
    "flushIntervalSeconds": {
      "type": "integer",
      "default": 60,
      "minimum": 1,
      "maximum": 3600,
      "x-ui": {
        "label": "Flush interval (seconds)",
        "helpText": "A batch is sent when its oldest document has waited this long, even if it is not full.",
        "group": "Delivery",
        "order": 9,
        "widget": "number"
      }
    },
    "rejectPolicy": {
      "type": "string",
      "enum": [
        "RejectDocument",
        "NullAndWarn"
      ],
      "default": "RejectDocument",
      "x-ui": {
        "label": "When a mandatory field is missing",
        "helpText": "Reject the document, or send the row with empty values and a warning in the batch manifest.",
        "group": "Mapping",
        "order": 10,
        "widget": "select"
      }
    },
    "timeoutSeconds": {
      "type": "integer",
      "default": 60,
      "minimum": 5,
      "maximum": 600,
      "x-ui": {
        "label": "Timeout (seconds)",
        "helpText": "How long one delivery attempt may take before it is retried.",
        "group": "Delivery",
        "order": 11,
        "widget": "number"
      }
    },
    "eventTypes": {
      "type": "array",
      "default": [
        "document.approved"
      ],
      "items": {
        "type": "string",
        "enum": [
          "document.approved",
          "document.completed"
        ]
      },
      "minItems": 1,
      "maxItems": 2,
      "x-ui": {
        "label": "Send on events",
        "helpText": "Events that trigger a delivery; only approved and completed documents carry extracted data.",
        "group": "Events",
        "order": 12,
        "widget": "multiselect"
      }
    },
    "documentTypes": {
      "type": "array",
      "default": [],
      "items": {
        "type": "string",
        "minLength": 1,
        "maxLength": 100
      },
      "maxItems": 50,
      "x-ui": {
        "label": "Document types",
        "helpText": "Only documents of these types are delivered; leave empty for all types. One type name per line.",
        "group": "Events",
        "order": 13,
        "widget": "textarea"
      }
    },
    "mapping": {
      "type": "object",
      "default": {},
      "x-ui": {
        "label": "Field mapping",
        "helpText": "Choose which extracted fields are sent and the name each one has at the target; unmapped fields are never sent.",
        "group": "Mapping",
        "order": 14,
        "widget": "mapping"
      }
    },
    "maxConcurrency": {
      "type": "integer",
      "default": 4,
      "minimum": 1,
      "maximum": 32,
      "x-ui": {
        "label": "Parallel deliveries",
        "helpText": "How many different documents are delivered at the same time; one document is always delivered in order.",
        "group": "Advanced",
        "order": 15,
        "widget": "number",
        "advanced": true
      }
    }
  }
}
```

#### 8.5.l Example `POST /api/v1/integrations/destinations`

```json
{
  "name": "Warehouse approved documents",
  "kind": "analytics-platform",
  "configuration": {
    "adapter": "GenericHttps",
    "adapterContractVersion": "1",
    "endpointUrl": "https://adapter.example.com/bold-idp",
    "targetDataset": "analytics",
    "targetTable": "approved_documents",
    "authType": "Bearer",
    "maxBatchSize": 100,
    "flushIntervalSeconds": 60,
    "rejectPolicy": "RejectDocument",
    "timeoutSeconds": 60,
    "eventTypes": [
      "document.approved"
    ],
    "documentTypes": [],
    "mapping": {
      "invoice_number": {
        "path": "extraction.invoiceNumber",
        "type": "string",
        "required": true
      },
      "total_amount": {
        "path": "extraction.totalAmount",
        "type": "number"
      },
      "invoice_date": {
        "path": "extraction.invoiceDate",
        "type": "date"
      }
    },
    "maxConcurrency": 4
  },
  "credentials": {
    "secretVariableName": "WAREHOUSE_ADAPTER_TOKEN"
  }
}
```

#### 8.5.m Failure modes the integration test must cover

- Send 150 approvals with `maxBatchSize = 100` -> two batches (100, then 50 after the interval), each with a manifest whose `documentCount` and `checksum` match the rows in delivery order (recompute in the test); `transportStatus = Batch` on the attempts.
- One approval and nothing else for `flushIntervalSeconds` -> flushed by `Interval`, `flushReason = Interval`.
- Adapter repeats a batch (`409` same `batchId`) -> deliveries `Succeeded`, no duplicate rows in the adapter double.
- `rejectPolicy = RejectDocument` and a missing `required` field -> that delivery `FailedPermanent` `MAPPING_REQUIRED_MISSING`, batch sent without that row; with `NullAndWarn` -> row sent with `null` and a manifest warning.
- Adapter answers `503` -> all deliveries in the batch `Failed` with a retry, then the same `batchId` on the retry.
- Two approvals of one document 1 s apart (versions 1 and 2) -> sent in different batches in order; `endpointUrl` with a query string -> `400 INT-VALIDATION`, `field = configuration.endpointUrl`.

## 9. Choices made here

Review list for the product owner. Each row is a place where the requirement or contract left a genuine choice; the choice below is what this document implements. Choices that the contract has since adopted or overruled were removed in review round 2 (section 11).

| ID | Item | Choice | Why |
|---|---|---|---|
| C-01 | `fileTypes` representation | Items are lower-case extensions without a leading dot (`pdf`, `docx`, `png`, `jpg`, `jpeg`); the enum is the contract 12 whitelist and `fileTypes` can only narrow it. `mobile-upload` allows `pdf, png, jpg, jpeg` (matches 8.7 `allowedContentTypes`). | Contract 12 (round 3): lower-case, no leading dot, also in `upload-policy`. |
| C-02 | Widget for array fields | `multiselect` when `items.enum` exists, else `textarea` one value per line (R-6). | Contract lists both widgets but not their array semantics. |
| C-03 | Manual-only pull sources | `scheduleEnabled` (default `true`); when `false` the source syncs only through `Sync now` and reports `schedule.mode = Manual`. | SRC says "scheduled / on-demand"; without a switch a source could not be on-demand only. |
| C-04 | Modified files at the source | A changed item whose content is new is ingested as a **new document**; unchanged content is `SkippedDuplicate`. | SRC-SP04 implies changed files are re-ingested; SRC-C07 and SR-03 forbid duplicates and overwrites. |
| C-05 | OneDrive external share | Uses children enumeration with the per-item change key, never delta. | Delta availability on items shared from another tenant is not guaranteed; keeps OD05 independent of it. |
| C-06 | Google-native files | Docs, Sheets and Slides are `SkippedUnsupported` (SR-16), not exported to PDF. | Not required by SRC-GD*; export would add a lossy conversion. |
| C-07 | Sovereign clouds | Only the commercial Microsoft and Azure clouds (`*.sharepoint.com`, `blob.core.windows.net`) in Phase 1. | Not in the requirement; fixed hosts keep the SSRF surface closed. |
| C-08 | Azure Blob authentication modes | Managed identity and service principal only; no account key, SAS or connection string. | SRC-AB01 names exactly these two. |
| C-09 | S3 version id in the key | Unchanged test uses key + ETag; the version id from `GetObject` is stored with them. | `ListObjectsV2` does not return version ids; fetching them for every object would add a call per object per run. |
| C-10 | REST `User-Agent` | `BoldIDP-Rest/1` (analytics: `BoldIDP-Analytics/1`). | Contract fixes only `BoldIDP-Webhook/1`; same pattern. |
| C-11 | REST OAuth member names | `tokenUrl`, `clientId`, `scope` and role `clientSecretVariableName` for `authType = OAuthClientCredentials`. | Contract 7.6 names `tokenUrl`, `clientId`, `scope` and "a secret variable". |
| C-12 | HTTPS for analytics | HTTPS only, no override. | A new connector with no legacy endpoints; an override can be added later. |
| C-13 | `includeSubfolders` default | `false` for folder-tree sources (the SharePoint example passes `true` explicitly); `true` for blob and S3 whose listing is flat. | Recursing by default would ingest more than the user selected. |
| C-14 | After-ingest default | `None` (read-only). Network drive also gets the move policy although SRC-ND* only cites the Shared folder rules. | Least privilege by default; DEC-06 says one SMB implementation. |
| C-15 | Per-source file limits | Every pull source has `maxFileSizeMb` (default 50, 1..100), `fileNameFilter` (linear-time glob), `maxItemsPerRun` (default 1000, matches NFR-01); file servers add `minFileAgeSeconds` (default 30, a field not a constant). | PIPE-05 needs one size rule for all paths; `maxItemsPerRun` bounds a run; the settle time avoids reading half-written files. Contract 12 delegates these defaults to this document. |
| C-16 | `dryRun` capability on web-upload | `true` for `web-upload` and `batch-upload`. | Both use `POST /batch-uploads`, which accepts `dryRun`. |
| C-17 | Typed mapping for column-oriented targets | `sql-database`, `data-lake`, `analytics-platform` require a field rule with `type` per entry. | Column types and null binding need a declared type (DST-A03). |
| C-18 | Line items in SQL | `extraction.<table>[]` allowed only with `type: string`, stored as JSON text; no child tables. | SR-10: arrays map only to JSON columns; child-table writes are beyond DST-D02 (one table). |
| C-19 | Data-lake template and metadata | A template ending `.parquet`/`.json` must equal `format`, otherwise the extension is appended; the full key is stored as object metadata `bidp-idempotency-key` (ADLS: `bidp_idempotency_key`); `{idempotencyKey}` is a placeholder. | SR-11 fixes the suffix, the metadata and the no-op rule but not the metadata names or the extension handling. |
| C-20 | `{classification}` placeholder | Classification result name, falling back to the document type. | DST-L04 lists classification as a partition column without defining it. |
| C-21 | How destination tests probe | `OPTIONS` with `X-BoldIdp-Test: 1` for HTTP targets (404/405 count as reachable); catalog-only checks for SQL; probe objects for the lake; `GET /v1/info` and a validate-only POST for analytics. | Sending a real or fake event would create business-visible records. |
| C-22 | Timeouts and platform constants | Destination `timeoutSeconds` ranges as in 4.1; source connect 30 s, operation 60 s, run 60 min fixed. | Contract 12 gives only REST and webhook. |
| C-23 | Analytics adapter and flush | `GenericHttps` only (DEC-05, TF-Q5); `flushIntervalSeconds` default 60, 1..3600; 5 MiB batch ceiling. | Needed for a testable default. |
| C-24 | Manifest checksum order | Rows are serialised in delivery order: ascending delivery `createdAtUtc`, ties by `deliveryId`. | WP-013 AC-305-04 says "delivery order" without defining it. |
| C-25 | `detail` format | Format strings in each section, 120 characters, left-truncated path. | Contract 4.1 says only that the server composes it. |
| C-26 | Credential role names | `secretVariableName` when one primary secret; otherwise `<thing>VariableName` per mode. | Keeps `variableTypes` exact per role and every `showWhen` a single `equals`. |
| C-27 | SFTP host key | Fingerprints are required when verification is on (no trust-on-first-use); a mismatch message includes the observed fingerprint. | SRC-FT02/FT04 want verification by default; the fingerprint is public and helps onboarding. |
| C-28 | Secret rotation overlap fields | `rotationOverlapEnabled`, `rotationOverlapHours` (default 24, 1..168) and role `previousSecretVariableName`. | DST-W05 needs both secrets available at once; contract 6.2 `overlapSeconds` keeps the old value verifiable but a role is still needed to read it. |
| C-29 | `documentTypes` input | Plain `textarea`, one name per line, validated on save. | A picker backed by `GET /integrations/document-types` can be added without a schema change. |
| C-30 | SharePoint folder path | Starts with `/`; the first segment may be the library name (`Shared Documents`), stripped when it matches the library. | Makes the contract's own example path valid. |
| C-31 | Data-lake encryption keys | `encryptionKeyId` is a KMS key ARN/alias (S3) or encryption scope (ADLS). | DST-L05 "customer-managed keys where the platform provides them". |
| C-32 | SQL bookkeeping columns | Tenant, idempotency-key and approval-version columns are written automatically; names configurable. | DST-D03, DST-D05 and contract 7.3 / SR-11 need them but do not name them. |
| C-33 | SQL connection-string keywords | The per-provider allow-list in 8.3.f (GAP-SEC-16 lists only rejected keywords). | An allow-list is what GAP-SEC-16 requires; its content is a security decision for review. |

## 10. Contract gaps found

Holes or conflicts found while writing the first version of this document. All rows marked *Adopted* have been resolved in the API Contract (the contract wins); they are kept as an audit trail. Rows marked *Open* were found in review round 2 and still need a decision; until then this document states the behaviour it implements.

| ID | Where | Finding | Proposed resolution | Status |
|---|---|---|---|---|
| G-01 | Contract 3 / 3.1: `credentialRoles` | A role cannot be conditional, but modes need different secrets. | Add optional `showWhen` to each credential role; `required` then means required while visible. | Adopted: contract 3.1 |
| G-02 | Contract 3.1: keyword subset | `array` is allowed but `items`, `minItems`, `maxItems` were not listed. | Add `items` (`type`, `enum`, `pattern`, `minLength`, `maxLength`), `minItems`, `maxItems`. | Adopted: contract 3.1 |
| G-03 | Contract 3.1: conditional rules | Silent on `required` + `showWhen`, defaults for absent fields, boolean `equals`, supplied hidden fields, cross-field rules. | Rules R-1..R-5 of section 3.2 of this document. | Adopted: contract 3.1 (R-1..R-5 normative) |
| G-04 | Contract 4.2: test check shape | A check had no place for the reason code or `EMPTY_FOLDER`. | Add `reasonCode` to a check and top-level `reason` / `message`. | Adopted: contract 4.2 |
| G-05 | Contract 10.2: reason codes | No code for unusable credential, unavailable dependency, egress refusal, scanner unavailable. | Add `CREDENTIAL_INVALID`, `DEPENDENCY_UNAVAILABLE`, `EGRESS_BLOCKED`, `SCAN_UNAVAILABLE`. | Adopted: contract 10.2, SR-12 |
| G-06 | Contract 8: inbound notifications | SRC-SP06, SRC-AB03, SRC-S303 need an inbound route. | `POST /sources/{sourceId}/events`, anonymous, secret header, `202`, only requests a run. | Adopted and deferred: contract 8.9 |
| G-07 | Contract 4.1: `schedule.mode` | Only `Interval` was shown. | `Interval` or `Manual`. | Adopted: contract 4.1 |
| G-08 | Contract 4.2 / 5.2: `retryPolicy` | No member in the create/update body. | Optional top-level `retryPolicy` on `POST`/`PUT /destinations`. | Adopted: contract 5.2 |
| G-09 | Contract 5.2: destination dry run | DST-D08 had no route. | `dryRun: true` on `deliver`, `sql-database` only. | Adopted: contract 5.2 |
| G-10 | Contract 11, GAP-SEC-01 | Scope omitted `sql-database` and `endpointUrl`; internal source hosts and ports unclear. | Extend the guard; literal reading for the internal sources. | Adopted: GAP-SEC-01, -12, -14, -15 |
| G-11 | Contract 11: shared platform identity | Managed identity and IAM role modes are confused-deputy risks. | External id; per-tenant managed-identity allow-list. | Adopted: GAP-SEC-01, -17 |
| G-12 | Requirement SRC-AB05 / contract 2.4 | Key Vault references had no representation. | Env-var type `keyVaultReference`. | Adopted and deferred: contract 2.4 (INT-D19) |
| G-13 | Contract 7.6: scope | Written for the REST destination only. | State that 7.6 applies to `rest-api`, `webhook`, `analytics-platform`. | Adopted: contract 7.6 |
| G-14 | Contract 2.3: `FailedPermanent` | Delivery status after a permanent failure was not stated. | `DeadLettered` immediately. | Adopted: contract 2.3, SR-04 |
| G-15 | Contract 5.2 / 7.3: forced delivery | A forced delivery kept the same `Idempotency-Key`. | `forceSequence` in the key. | Adopted: contract 7.3 |
| G-16 | Contract 7.1: warnings | No channel for the duplicate-event-type warning. | `data.warnings[]`. | Adopted: contract 7.1, 5.1 |
| G-17 | Requirement NFR-02 / DST-A05 | NFR-02 cannot hold for batched analytics delivery. | Exclude `analytics-platform`. | Adopted: contract 12 |
| G-18 | Contract 6.3 / 8.7: mobile source | Relationship of links to the `mobile-upload` source unclear. | One source per tenant; `410` while disabled. | Adopted: contract 8.10, SR-14 |
| G-19 | Requirement PIPE-05 / contract 8.1 | The file-type whitelist was never listed. | Publish it once. | Adopted: contract 12 (`.pdf .docx .png .jpg .jpeg`; the earlier assumption of TIFF is withdrawn) |
| G-20 | Contract 2.1 / SRC-C05 | A modified item gives two documents with the same `sourceExternalId`. | Add `sourceExternalVersion` to the document read model. | Adopted: contract 2.1 |
| G-21 | Contract SR-11 / SR-01 / 9.2 | SR-11 requires an encrypted SQL connection "with the same audited override as webhooks", but SR-01 names only the HTTP and host-key override members and 9.2 has no SQL override action. | Name the members `allowUnencryptedConnection` + `unencryptedConnectionReason` (as used in 8.3) and reuse the audit action `integration.override.insecure-http`, or add `integration.override.unencrypted-sql` to 9.2. | Adopted: contract SR-01 (`allowUnencryptedConnection` + `unencryptedConnectionReason`) |
| G-22 | Contract GAP-SEC-01 vs GAP-SEC-14 | GAP-SEC-01 says private ranges are allowed for `sftp`, `shared-folder`, `network-drive`; GAP-SEC-14 says private-range source hosts require the operator setting `IntegrationsAllowPrivateSources`. | State that GAP-SEC-14 is the operator gate on GAP-SEC-01's permission (this document does). | Adopted: GAP-SEC-01 and -14 merged (tenant allow-list + `IntegrationsAllowPrivateSources`; loopback, link-local, multicast always denied) |
| G-23 | Contract GAP-SEC-22 | `\z` anchoring is not ECMAScript; a literal `\z` in a browser `RegExp` matches the letter `z`. | State in 3.1 that the client replaces `\z` by `$` (no `m` flag) before building a `RegExp` (R-8). | Adopted: GAP-SEC-22 (patterns are ECMAScript-style `^…$`, no `\z`; line breaks rejected before matching; 100 ms timeout) - the proposal is withdrawn |
| G-24 | Contract 8.1 / 12 vs schemas | `upload-policy` returns dotted extensions (`.pdf`); `fileTypes` items here are plain tokens. | State the form in 12, or return plain tokens from `upload-policy`. | Adopted: contract 12 (lower-case, no leading dot, also in `upload-policy`) |
| G-25 | Contract 8.7 / GAP-SEC-18 | "No more than any other FILE_REJECTED" does not say whether `reason = DUPLICATE` may be returned. | Return `reason = UNKNOWN` for a duplicate on the public route. | Adopted: contract 8.7 (duplicate `422` has `reason` null) |

## 11. Review rounds 2 and 3

Changes made after the contract amendment (contract 2.4, 3.1, 4.2, 5.2, 7.1 to 7.6, 8.1, 8.7 to 8.11, 10, 11 including GAP-SEC-01 to 22, 12 and 13 SR-01 to SR-19). The contract wins in every case.

| # | Topic | Change |
|---|---|---|
| 1 | Idempotency key | Formula now includes `forceSequence` and `lifecycleSequence` (contract 7.3) in section 6, 8.1, 8.2, 8.3, 8.4, 8.5; forced delivery changes key, `eventId` and the lake object key. |
| 2 | Event triggers deferred | `eventTrigger = false` for `sharepoint`, `azure-blob`, `amazon-s3`; removed `eventTriggerEnabled`, `eventSecretVariableName`, `Event subscription` and `Check event secret`; noted once in 5.5 as specified in contract 8.9. |
| 3 | Delegated, authorization-code and personal modes deferred | Enum values kept and listed in `x-ui.disabledValues` (`Delegated`, `OAuthAuthorizationCode`, `Personal`); server rejects with `400`, `field = configuration.authMode` / `accountType`. Removed `delegatedConsentConfirmed`, `refreshTokenVariableName`, Google `clientSecretVariableName` and `oauthClientId`, the Google role is now `secretVariableName`; dropped the earlier delegated gap and the OneDrive-personal choice. |
| 4 | Override member names | Unchanged and now cited as contract SR-01 (`verifyHostKey` / `hostKeyOverrideReason`, `allowInsecureHttp` / `insecureHttpReason`). |
| 5 | Public upload errors | `LINK_INVALID`, `LINK_EXPIRED`, `LINK_REVOKED`, `LINK_EXHAUSTED`, `FILE_TOO_LARGE`, `UNSUPPORTED_FILE_TYPE`, `FILE_REJECTED`, `RATE_LIMITED`; duplicate = `422 FILE_REJECTED` without decrement; `sourceLocation` = `supplierReference`; `Idempotency-Key` replay. |
| 6 | File types | Enum is `pdf, docx, png, jpg, jpeg`; mobile `pdf, png, jpg, jpeg` with `maxItems` 4 and a four-item default; TIFF removed from schemas, examples and text. |
| 7 | Data-lake key (SR-11) | `.<first 16 hex>` before the extension unless `{idempotencyKey}` is in the template; placeholder added; metadata stored; same metadata = no-op success, else permanent `TARGET_REJECTED`; choice rewritten. |
| 8 | Run and health semantics | `PartiallySucceeded` is success for health; `counts.failed` = `Failed` + `Rejected`; run cursor commits only when no item is `Failed`; per-item table unchanged. |
| 9 | Reason codes and SQL | `EGRESS_BLOCKED`, `CREDENTIAL_INVALID`, `DEPENDENCY_UNAVAILABLE`, `SCAN_UNAVAILABLE` applied in every check table; SQL login failures `AUTH_FAILED`, undefined objects `SCHEMA_MISMATCH`; no `$` in identifiers; dry run opens no write transaction; connection-string keyword allow-list per provider; unencrypted override fields added. |
| 10 | REST | `authType` is `None, Bearer, OAuthClientCredentials, Basic, ApiKey`; OAuth members `tokenUrl`, `clientId`, `scope`; header deny-list extended; `url`, `tokenUrl` and `endpointUrl` patterns reject query string and user-info. |
| 11 | Analytics | `transportStatus = Batch`; manifest checksum in delivery order; reference adapter noted. |
| 12 | `sourceExternalVersion` | Exact value stated for all 11 sources; time unit whole seconds. |
| 13 | Security GAP-SEC-12..22 | Mount roots and Integrated-mode host allow-list; `IntegrationsAllowPrivateSources`; AWS forbidden accounts and 32-character external id; Azure managed-identity list; IP-literal connect per connector with residual-risk notes; every pattern is ECMAScript-style `^…$` in round 3 (R-8); linear-time glob; `minFileAgeSeconds` is a field. |
| 14 | Stale text removed | "reasonCode assumed", "until a gap is resolved" and conflicting custom-endpoint statements; sources have no `endpointUrl` and test doubles are injected through a transport port. |
| 15 | Audit trail | Section 10 gains a Status column (all earlier gaps adopted in the contract) and five open gaps found in this round. |
| R3 | Review round 3 | Gaps G-21 to G-25 adopted in the contract (see section 10 Status). Every pattern is ECMAScript-style `^…$`: the trailing `\z` of round 2 is removed from all 76 patterns, rule R-8 and the SQL and analytics texts are rewritten (line breaks rejected before matching, 100 ms timeout). Private-range source and SQL hosts need the tenant allow-list and `IntegrationsAllowPrivateSources`; loopback, link-local and multicast are always denied. Extensions are lower-case without a dot everywhere. The public duplicate `422` has `reason` null (the earlier Choice for `UNKNOWN` is removed). Round 2 items 13 and 15 are superseded accordingly. |
