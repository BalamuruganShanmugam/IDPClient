# CLIENTPKG-013 Integrations Sources Tab

## Enterprise Work Package

### 1. Status

Draft Baseline

- Task coverage: T-402 (Sources tab) and T-406 (Batch upload and mobile link panels).
- Depends on: CLIENTPKG-012 (all shared components, keys, http layer, copy, reason maps; this file never redefines them), server tasks T-107 (sources API), T-109 (upload links), T-202/T-203 behaviour for batch and mobile.
- Normative inputs: `docs/integrations/Integrations-API-Contract.md` §2, §3, §4, §6.3, §8.1, §8.2, §10; `docs/integrations/REQ-INTEGRATIONS-001-Requirements.md` §5, §9.2 (Sources tab), §9.3, §12.4; `docs/integrations/Integrations-Connector-Config-Schemas.md` (field definitions, referenced only).
- Contract revision: this revision follows the amended contract (`currentSyncRunId`, `isBuiltIn`, `reasonCode` on checks, typed `ApiError.details`, sync-run get-by-id, `schedule.mode` `Manual`, `GET /upload-policy`, dry-run reports, the 409 `INT-STATE-INVALID` rules of §4.2 and §8.10).
- Tooling reality: `tsc -b`, `vite build`, `vitest`, Testing Library, `jsdom`, `msw` only. There is no linter, accessibility rule engine, browser runner or QR library (Implementation Completeness Contract §4). Criteria needing them are named human review steps (CLIENTPKG-012 §23.6), never passes.
- Repository rule: written without reading `src/**`. Names marked "to be confirmed at the Context Gate" are confirmed there; the behaviour next to them is fixed.
- Single owners: URL state, drawer sizes, test-ID prefixes and canonical copy are defined once in CLIENTPKG-012 §7.8; the test panel and its `int-test-*` IDs are CLIENTPKG-012 §10.11. This file refers to them and does not restate them.

### 2. Objective

Deliver the Sources tab of `/integrations?tab=sources`: a card grid of configured sources with status, last sync and 24-hour counters; the actions Test connection, Sync now, Edit, Enable/Disable and Delete; the `+ Add source` flow (11 connector types, schema-driven form, create, test prompt, enable); Sync-now with run polling (resumable after a reload) and a Sync history drawer with per-item outcomes; the Batch upload panel; and the Mobile upload link panel (issue, one-time URL with copy, list, revoke).

### 3. Scope

#### Included
- Sources tab panel at `?tab=sources` with toolbar (search, filters, actions), card grid `<div className="grid c3">`, pager, and all states
- Source card, status pill (CLIENTPKG-012 `ConnectionStatusPill`), card actions and the overflow menu
- Add source flow: `ConnectorPickerDialog` (011 sources) then `SourceFormDrawer` (create) then created step (test, enable)
- Edit source drawer (same form, `version` conflict handling from 012)
- Enable, Disable (with confirmation), Delete (with confirmation)
- Test connection dialog (uses the shared `TestResultPanel` of CLIENTPKG-012 §10.11)
- Sync now with polling and the Sync history drawer (runs, items, outcome filter, reason sentences)
- Batch upload drawer: source choice, multi-file picker and drag/drop, client-side pre-validation mirroring server limits, dry-run and archive toggles, upload progress, per-file outcome table, CSV report download
- Mobile upload link drawer: issue form, one-time URL panel with copy, list of issued links, revoke
- Data layer, models, copy, test IDs, tests, acceptance criteria
- Repository source badge and filter **dependency statement** (no edits to other packages)

#### Excluded
- Destinations, API clients, Environment variables (CLIENTPKG-014/015)
- The public mobile page that the link opens (CLIENTPKG-016)
- Any change to CLIENTPKG-006 (repository) or 011 (viewer); see §7.9 for what those amendments need
- A read-only configuration view for users who hold only `Integration.Read` (they see cards, status and sync history, not configuration)
- Cancelling a running sync (no contract route)
- Editing or deleting individual upload links (only issue, list, revoke)
- Share sheet (`navigator.share`) for the issued link
- A QR code for the issued link. **QR code: optional follow-up, needs dependency approval (TD-03)**: no QR library is installed; until a dependency decision and its vulnerability gate (GAP-SEC-09) are done the drawer shows the link and `Copy link` only
- Reconciliation, audit and metrics UI (contract §8.4, Hardening wave)

### 4. Business Requirements

#### User Story 1
As a tenant administrator, I want to add a SharePoint, S3, SFTP or other source by filling a form that only asks for what that source needs, and to know it works before I turn it on.

#### User Story 2
As an operator, I want to see at a glance which sources are healthy, when they last synced and how many documents they ingested, and to start a sync and follow it to the end.

#### User Story 3
As an operator, I want to upload a day's invoices in bulk, see which files were accepted or rejected and why, and download that report.

#### User Story 4
As a field agent coordinator, I want to issue a time-limited upload link for a supplier, share it as a link, see whether it was used, and revoke it immediately.

#### User Story 5
As a security reviewer, I want the one-time link to exist on screen only until the issuer has copied it, and nowhere after.

### 5. Functional Requirements

FR-013-01. The tab loads `GET /integrations/sources` with `page`, `pageSize=24`, `sort=name:asc`, `q`, `kind` (repeatable), `state`, `health`, and renders one card per item in `div.grid.c3` (UI-02).
FR-013-02. A card shows connector kind, name, status pill, `detail`, last sync, schedule, 24-hour counters, a "test required" or last-error notice, and the actions allowed by the user's claims (§7.5 of CLIENTPKG-012).
FR-013-03. `+ Add source` opens the connector picker with the 11 source entries from `GET /integrations/sources/catalog`; choosing one opens the create drawer rendered by `ConnectorForm`; saving calls `POST /integrations/sources` (created `Disabled`) and moves to the created step that prompts for a test and then enable.
FR-013-04. `Edit` opens the same drawer pre-filled from `GET /integrations/sources/{id}`; saving calls `PUT` with the `version` last read; a `409 INT-VERSION-CONFLICT` is handled per CLIENTPKG-012 §11.9.
FR-013-05. `Test connection` calls `POST …/{id}/test`, shows progress then the `checks[]` result; a failed test is a normal `200` result, not an error.
FR-013-06. `Enable` calls `POST …/enable`, disabled with a reason while `requiresTest` is true; `Disable` asks for confirmation then calls `POST …/disable`.
FR-013-07. `Delete` asks for confirmation then calls `DELETE`; for a user-defined source it is disabled with `Disable it before deleting` (`canon.deleteDisabled`) while the source is Enabled; for a built-in source (`isBuiltIn = true`) it is not rendered.
FR-013-08. `Sync now` is rendered for `Integration.Manage` users on sources whose catalogue `capabilities.pull` is true; it is **disabled with a reason** while the source is Disabled (`Enable the source to sync`) or while a run is queued or running (`Sync in progress`) (§7.3). It calls `POST …/sync`, then polls `GET …/sync-runs/{syncRunId}` until the run reaches a terminal status, then reports the outcome in a toast and refreshes the card. After a page reload a source whose summary carries a non-null `currentSyncRunId` resumes polling that run.
FR-013-09. `Sync history` opens a drawer listing runs and, per run, items with an outcome filter and the reason sentence for every non-ingested item.
FR-013-10. `Batch upload` (existing upload permission) opens a drawer that pre-validates files from `GET /integrations/upload-policy` and the chosen source's limits (never from constants), submits `POST /integrations/batch-uploads` as `multipart/form-data` with progress, shows the per-file outcome table, and downloads the CSV report from `GET …/report` (also for dry runs).
FR-013-11. `Mobile upload link` (`Integration.Manage`) opens a drawer that issues a link through `POST /integrations/upload-links`, shows the URL once with `Copy link`, and lists issued links with status, uses, expiry and a Revoke action.
FR-013-12. No secret-bearing value (link `url`, `token`) is held anywhere after the one-time panel is dismissed (GAP-SEC-08).
FR-013-13. Every state in §13 renders the exact text given; every error shows `Reference: <id>`.
FR-013-14. The tab works down to 1024 px without horizontal scrolling of the card grid (UI-10).
FR-013-15. A twelfth source type added to the catalogue renders in the picker and form with no change to this package (SRC-C09).

### 6. Business rules and permissions recap

Claims come from CLIENTPKG-012 §7.5. In this tab: list and Sync history need `Integration.Read`; Add, Edit, Enable, Disable, Delete, Sync now, Issue link, Revoke need `Integration.Manage`; Test connection needs `Integration.Test`; Batch upload needs the existing upload permission. Controls the user lacks are hidden. The **only** controls that are shown disabled with a reason are `Enable` (`requiresTest`), `Delete` (source Enabled) and `Sync now` (source Disabled or sync running); every other unavailable control is hidden.

### 7. Client Contract

#### 7.1 Route and URL state

| Item | Value |
|---|---|
| Route | `/integrations?tab=sources` (default tab) |
| Parameters | `q` (string), `kind` (connectorId, repeatable), `state` (`Enabled` or `Disabled`), `health` (`Healthy`, `Degraded`, `Failed`, `Unknown`), `page` (integer ≥ 1) |
| Defaults (omitted from the URL) | `page=1`, no filters, `sort=name:asc`, `pageSize=24` (a multiple of 3 and 2 so the grid never ends on a partial row at 2 or 3 columns) |
| Drawers and dialogs | Not in the URL. Opening one does not change history; closing returns focus to the opener |

#### 7.2 Layout

Management Layout inside the tab panel, top to bottom:

1. Panel heading `h2` `Sources` and the result count (live region, `{n} sources`)
2. Toolbar (`AppToolbar`): left group, search input then `Type` multi-select, `State` select, `Health` select, `Clear filters` text button (visible only when a filter or search is active); right group, `Add source` (primary, `canManage`), `Batch upload` (secondary, `canUpload`), `Mobile upload link` (secondary, `canManage`)
3. Card grid or state (empty, loading, error)
4. `Pager` below the grid when `totalCount > pageSize`

One primary action only (UI-Standards §3.3): `Add source`. Order of the right group: `Add source`, `Batch upload`, `Mobile upload link`.

Filters: `Type` options are the catalogue entries (source direction) labelled with `displayName`; `State` options and `Health` options are the canonical labels of CLIENTPKG-012 §7.8 Table 4 (`All states`, `Enabled`, `Disabled`; `All health`, `Active` for `Healthy`, `Degraded`, `Error` for `Failed`, `Not yet checked` for `Unknown`). Search debounces 300 ms and sends `q` (name contains, contract §4.2). Any filter or search change sets `page=1`.

#### 7.3 Source card

`CardGrid` renders `div.grid.c3[role=list]`; each child `div[role=listitem]` holds `article.card` (`AppCard`) with `aria-labelledby` the title id.

| Region | Content (top to bottom) |
|---|---|
| Header | `ConnectorIcon` (catalogue `icon`) and kind label (catalogue `displayName`, fallback `CONNECTOR_LABELS`), with the text `Built in` after it when `isBuiltIn`; right: `ConnectionStatusPill` from `state` and `health.status` |
| Title | `h3` `name` (single line, ellipsis, `title` = full name) |
| Detail | `detail` verbatim, monospace, single line with ellipsis, `title` = full text. The client never composes it (contract §4.1) |
| Meta (`dl`) | `Last sync`: `formatRelative(lastSyncAtUtc)` or `Never` (row omitted when `schedule` is null and `lastSyncAtUtc` is null, i.e. user-channel sources with no activity). `Schedule` (row only when `schedule` non-null): see below. `Last 24 hours`: `{ingestedLast24h} ingested · {failedLast24h} failed` |
| Notices | Disabled and `requiresTest`: `Test required before enabling.` Enabled and `health.status` is `Degraded` or `Failed` and `health.lastError` present: `Last error: {summary}`. Sync tracking line when a tracked sync exists (§7.6) |
| Footer | Buttons `Test connection` (`canTest`), `Sync now` (`canManage` and `capabilities.pull`), `Edit` (`canManage`), then `ActionMenu` `More actions for {name}` |

Schedule text: `schedule.mode = 'Interval'` and state Enabled: `Every {n} min` (when `n` is a multiple of 60: `Every {h} h`) then ` · next {formatRelative(nextRunAtUtc)}` if present; `schedule.mode = 'Manual'`: `Manual sync only`; state Disabled (either mode): `Paused`; an unknown mode value: `Scheduled`.

`ActionMenu` items in order: `Sync history` (`canRead` and `capabilities.pull`), `View documents` (only when `REPOSITORY_SOURCE_FILTER_AVAILABLE` is true, §7.9), `Enable` or `Disable` (`canManage`), `Delete` (`canManage`, destructive tone, **absent for built-in sources**). Reasons (disabled items stay focusable and show the reason, CLIENTPKG-012 §10.6): `Enable` disabled when `requiresTest` is true with `canon.enableDisabled` (or `canon.enableDisabledNoTest` when not `canTest`); `Delete` disabled when the source is Enabled with `canon.deleteDisabled` (user-defined sources only). The footer button `Sync now` follows the rule of §6: rendered for `canManage` and `capabilities.pull`, disabled with `Enable the source to sync` when state is Disabled and with `Sync in progress` while a tracked sync is queued or running.

While any mutation for this source id is pending (`useIsMutating({ mutationKey: ['integrations','sources','mutate', id] })`), every footer button and menu item of that card is disabled and the card has `aria-busy="true"`; other cards stay usable.

#### 7.4 Add source flow

```text
+ Add source -> ConnectorPickerDialog (11 entries)
   -> select -> SourceFormDrawer (mode=create, header "Add {kind label}", link "Change type")
   -> Create source -> POST /sources -> 201
   -> Created step (same drawer): banner "Source created", Test connection, Enable source (disabled until passed), Close
   -> test passed -> Enable source enabled -> POST enable -> banner "<name> is enabled." -> Done
```

Rules:
1. The picker lists catalogue entries with `direction = 'Source'`. User-channel entries (`web-upload`, `batch-upload`, `mobile-upload`) are creatable like any other (REQ §9.2 "the 11 supported source types").
2. The drawer header shows `Add {displayName}`. Under it `Type: {displayName}` and a tertiary button `Change type`, which reopens the picker (dirty form: unsaved-changes prompt first).
3. Footer: `Create source` (primary), `Cancel`. `Create source` is disabled while submitting; on success the drawer swaps to the created step and the list is invalidated.
4. Created step: success `InlineBanner` `Source created` / `"{name}" is disabled until you test it.`; the shared `TestResultPanel` (CLIENTPKG-012 §10.11) area initially empty; buttons `Test connection` (primary, `canTest`; absent otherwise and replaced by `Ask someone with test permission to run a test before enabling.`), `Enable source` (disabled with `canon.enableDisabled` until a passed result for the created `version`), `Close`. Closing at this step never prompts (the record is saved).
6. `POST /sources` answering `409 INT-STATE-INVALID` for kind `mobile-upload` (a tenant has at most one `mobile-upload` source, contract §8.10) keeps the drawer open and shows an `InlineBanner tone=error` `Only one mobile upload source is allowed. Edit the existing one instead.` with the button `Show mobile upload source` (closes the drawer and sets the list filter `kind=mobile-upload`) and `Reference: <id>`. Other `INT-STATE-INVALID` causes use the generic §14.3 text of CLIENTPKG-012.
5. After a passed test the banner area shows the success result and `Enable source` becomes the primary button. After enabling, the drawer shows `"{name}" is enabled.` and one button `Done`.

#### 7.5 Edit source drawer

- Opens `SourceFormDrawer` (mode=edit). It fetches `GET /sources/{id}` (staleTime 0) and shows `LoadingSkeleton variant=form` until loaded. Header `Edit source`; under it `Type: {displayName}` read-only (kind is immutable, contract §4.2).
- The form pre-fills `name`, `description`, `configuration`, and the credential pickers with `credentials[].variableName` and the fingerprint helper.
- Re-test warning: when the source `state` is `Enabled` and the form reports `configDirty` through `onConfigDirtyChange` (CLIENTPKG-012 §10.8: the normalized `configuration` or `credentials` differ from the loaded ones), an `InlineBanner tone=warning` appears above the footer: `Saving changes to settings or credentials disables this source until you test it again.` Changing only `name` or `description` shows no banner (contract §2.2).
- Save sends `PUT /sources/{id}` with `{ name, description?, kind, configuration, credentials, version }`. On success: if the response `state = 'Disabled'` and `requiresTest = true`, toast `Saved. "{name}" is now disabled until you test it again.` and the drawer swaps to the created step (test prompt) with the banner text `Saved` / `"{name}" is disabled until you test it.`; otherwise toast `Saved.` and the drawer closes.
- A `404` while editing (deleted elsewhere): banner `This source no longer exists` (§14.3 of 012, not-found) and a `Close` button; the list is invalidated.

#### 7.6 Sync now and tracking

`Sync now` state machine per card (`useSyncTracker`, a context at the panel level; entries are removed on terminal status, on unmount of the panel, or after 30 minutes):

```text
idle -> POST sync (pending) -> queued -> running -> terminal (Succeeded | PartiallySucceeded | Failed | Cancelled) -> idle
                  \-> 409 INT-SYNC-IN-PROGRESS -> track errors[0].details.syncRunId (via detailsOf; never parse message)
list load with currentSyncRunId != null and no tracker entry -> track that run (resume after reload or in another session)
```

- On `202` the tracker stores `{ sourceId, syncRunId, startedAtClient }`, the card shows the notice line `Sync queued…`, and a toast `Sync started for "{name}".` (success, 5 s).
- **Resume.** When the sources list (or a detail) returns a source with a non-null `currentSyncRunId` that the tracker does not yet hold, the tracker adds `{ sourceId, syncRunId: currentSyncRunId }` and polling starts without any user action; no start toast is shown. The card therefore shows `Syncing…` after a reload or when another user started the run.
- **Polling** uses `useSyncRunQuery(sourceId, syncRunId)` = `GET /sources/{id}/sync-runs/{syncRunId}` (contract §4.2) with `refetchInterval` 2 000 ms for the first 30 s after tracking starts, then 5 000 ms, `refetchIntervalInBackground: false`. Status `Queued` shows `Sync queued…`; `Running` shows `Syncing…`. There is no list searching.
- A tracked run that is still `Queued` or `Running` after 60 s: notice `Syncing… this is taking longer than expected. It continues in the background.`; polling continues until the 30-minute cap, after which tracking stops silently and the notice is removed (history remains the source of truth). A `404` for the run stops tracking and invalidates the list.
- On a terminal status: stop polling; invalidate `sources.lists()`, `sources.detail(id)`, `sources.syncRuns(id, *)`; invalidate the repository documents list queries when a key factory exists (to be confirmed at the Context Gate), because ingestion changes the repository; show the outcome toast (§13.4) with the action `View history` that opens the history drawer on that run.
- A `409 INT-STATE-INVALID` (source not Enabled or no pull capability) shows the error toast with `Reload`.

#### 7.7 Sync history drawer

`SyncHistoryDrawer` (`IntegrationDrawer size="wide"`, CLIENTPKG-012 §7.8 Table 2). Title `Sync history`, subtitle `"{name}"`.

- Runs table (`IntegrationsTable`, `GET …/sync-runs?page&pageSize=25&sort=startedAtUtc:desc`): columns `Started` (relative with absolute `title`), `Trigger` (`Scheduled`, `Manual`, `Event`), `Status` (pill, §12.2), `Found`, `Ingested`, `Skipped`, `Failed` (from `counts`), `Duration` (`finishedAtUtc - startedAtUtc` via `formatDuration`, `Running` for non-terminal, `–` otherwise), and a `Details` toggle button (`aria-expanded`, `aria-controls`).
- A run with `error` shows `error.summary` under the row (contract §4.2: `error` is `{ code, summary, atUtc }` or `null`).
- Expanding a run loads items (`GET …/sync-runs/{runId}/items?page&pageSize=25[&outcome=<value>]`) in a nested table: `File` (`fileName`), `Location` (`location`, monospace, ellipsis), `Size` (`formatBytes`), `Outcome` (pill, §12.2), `Reason` (ingestion reason sentence from CLIENTPKG-012 §18.5 for any item with a `reason`; blank otherwise), `Processed` (`formatRelative(processedAtUtc)`), `Document` (link `View` to `/documents/{documentId}` when `documentId` is present).
- Outcome filter `Outcome`: `All outcomes`, `Ingested`, `Duplicate` (`SkippedDuplicate`), `Unchanged` (`SkippedUnchanged`), `Unsupported` (`SkippedUnsupported`), `Rejected`, `Failed`. Single-valued (GAP-013-08). Changing it resets the item page to 1.
- Polling: while any run in view is `Queued` or `Running`, the runs query refetches every 5 s; an expanded `Running` run refetches its items every 5 s. Polling stops when the drawer closes.
- Opening from a sync-finished toast scrolls the matching run into view and expands it.

#### 7.8 Batch upload drawer

Opened by `Batch upload`. `IntegrationDrawer size="wide"` (CLIENTPKG-012 §7.8 Table 2). Single instance; one batch at a time. Layout top to bottom:

1. **Upload source** select (`aria-label="Upload source"`): first option `Default batch upload source` (omits `sourceConnectorId`; the server uses the tenant's built-in `batch-upload` source, contract §8.1), then every source of kind `batch-upload` or `web-upload` with `state = Enabled` (from `GET /sources?kind=batch-upload&kind=web-upload&state=Enabled&pageSize=100`; built-in records are listed with their name and the `Built in` marker and, for the built-in `batch-upload` source, are the record the default option resolves to), labelled `{name} ({kind label})`. Selecting an option fetches `GET /sources/{id}` for its limits (for the default option, the built-in `batch-upload` record when it exists in the list; when it does not exist yet, the policy values apply and archive expansion is unavailable).
2. **Limits line** (always visible): `Up to {maxFiles} files per upload, {maxSize} MB each.` Limits are **never constants**. They come from `useUploadPolicy()` (`GET /integrations/upload-policy`, existing upload permission, CLIENTPKG-012 §8.6) and the chosen source record, resolved by the pure function `resolveUploadLimits(policy, kind, sourceDetail?)`:
   - `maxFiles` = `sourceDetail.configuration.maxFilesPerRequest` when present, else `policy.maxFilesPerRequest[kind]` (`kind` is `batch-upload` or `web-upload`)
   - `maxSizeMb` = `sourceDetail.configuration.maxFileSizeMb` when present, else `policy.maxFileSizeMb`
   - `allowedExtensions` = `policy.allowedExtensions` (lower-case, **no leading dot**, for example `pdf`, `jpeg`; contract §8.1 and §12), narrowed to the entries also present in `sourceDetail.configuration.fileTypes` when that array exists (connector `fileTypes` can only narrow the platform whitelist; same lower-case, dot-less form, compared exactly with no normalization)
   - `expansionAllowed` = kind is `batch-upload` and `sourceDetail.configuration.allowArchiveExpansion === true`; the displayed archive limits are `archiveMaxEntries`, `archiveMaxExpandedMb`, `archiveMaxRatio` from the source when present, else `policy.archiveLimits`
   While the policy or the source record is loading the line reads `Checking limits…` and `Upload` is disabled. If the policy request fails: `InlineBanner` `Upload rules couldn't be loaded.` with `Reference` and `Try again`, and `Upload` stays disabled; **there is no fallback to constants**.
3. **File intake**: `AppUploader` (drag-and-drop zone and `Choose files` button; `multiple`; `autoUpload` off; Syncfusion `UploaderComponent` through the wrapper). Zone text `Drag files here or choose files`. Accepted extensions are `allowedExtensions` from step 2, plus `zip` only while `Expand .zip archives` is on; because the uploader's `allowedExtensions` setting expects a leading dot, the wrapper receives `allowedExtensions.map(e => '.' + e)` (the only place a dot is added).
4. **Options** (`Switch` controls): `Check files only (dry run)` shown when the chosen catalogue entry has `capabilities.dryRun`; helper `Validates the files and reports the result. Nothing is stored.` `Expand .zip archives` shown **only when `expansionAllowed` is true** for the chosen source; helper `Each file inside a .zip is checked separately. Up to {entries} files and {expandedMb} MB when expanded.` When the control is hidden, `expandArchives` is not sent (the server rejects `expandArchives = true` for a source with `allowArchiveExpansion = false`, `400`, `field = expandArchives`).
5. **Selection table**: one row per selected file: `File`, `Size`, `Check` (`Ready` or the pre-validation sentence), and `Remove` (icon button, `aria-label="Remove {name}"`). Heading `Selected files ({n})`, plus `Clear all`.
6. **Footer**: `Upload {n} files` (primary; label `Check {n} files` in dry-run; singular `Upload 1 file`), `Cancel`.

Client-side pre-validation (mirrors contract §8.1 from the resolved limits; the server remains the authority):

| Check | Rule | Result |
|---|---|---|
| Type | the file's extension, taken as the text after the last `.` in the name and lower-cased (a name without `.` has none), is not in the effective `allowedExtensions` (or is not `zip` while expansion is on) | `UNSUPPORTED_FILE_TYPE` |
| Size | `file.size > maxSizeMb × 1 048 576` | `FILE_TOO_LARGE` with sentence `This file is larger than {maxSize} MB.` |
| Empty | `file.size = 0` | `EMPTY_FILE` |
| Count | number of files that passed the checks above exceeds `maxFiles` | Whole-request block, see below |

Files failing a per-file check are **not sent**; they stay listed with `Not sent` and the sentence (reason map of CLIENTPKG-012 §18.5) and appear in the final outcome table as `Not sent` rows (client-side, not in the CSV). When the sendable count exceeds `maxFiles`, a banner `You selected {n} files. This source accepts up to {max} at a time. Remove {k} to continue.` shows and `Upload` is disabled with that reason. Duplicate detection is left to the server (`Duplicate` outcome).

Submit: `POST /integrations/batch-uploads` multipart with repeated `files`, optional `sourceConnectorId`, `dryRun`, and `expandArchives` (only when the control is shown). Progress uses `uploadWithProgress` (CLIENTPKG-012 §8.7):

- Uploading: determinate bar (`role=progressbar`, `aria-valuenow`) and text `Uploading… {percent}% ({sent} of {total})`; `Cancel upload` aborts the request (`Upload cancelled. No files were registered.`).
- After the last byte, until the response: indeterminate bar and `Checking files…`; `Cancel upload` becomes disabled.
- `202`: result view (below). `400 INT-VALIDATION` with `field = files`: inline error under the selection table with the server message; selection is kept. `409 INT-STATE-INVALID` (the named source is Disabled): `InlineBanner` `The selected upload source is disabled. Choose another source, or enable it first.`, the source options are refetched and the selection of files is kept. Other errors: `InlineBanner` with mapped text, `Reference`, `Try again` (resubmits the same selection).

Result view:

- Summary line (`role=status`): `{total} files: {accepted} accepted, {rejected} rejected, {duplicates} duplicates.`; in dry-run: `{total} files checked: {valid} valid, {rejected} rejected. Nothing was stored.` (`valid` = count of `DryRunValid`). `total` counts submitted files, or archive entries after expansion (contract §8.1).
- Batch status: `Processing` shows `Registering documents…` with polling (`GET /batch-uploads/{batchId}?page=1&pageSize=100`) every 3 s, up to 10 minutes; `Completed` `Completed`; `CompletedWithErrors` `Completed with errors`; `Failed` `Registration failed. No documents were registered.` A dry run has no registration step and is shown as `Completed`.
- Outcome table (`IntegrationsTable`, 100 per page via the GET route, page count `ceil(total/100)`): `#` (`index + 1`), `File`, `Size`, `Outcome` (pill, §12.2: `Accepted`, `Rejected`, `Duplicate`, `Valid` for `DryRunValid`), `Reason` (sentence from the 012 reason map), `Document` (link when `documentId` is non-null). Client-only `Not sent` rows are shown first with outcome `Not sent` (pill `p-n`).
- Outcome filter (client-side over the loaded page): `All outcomes`, `Accepted`, `Rejected`, `Duplicate`, `Valid`.
- Actions: `Download CSV report` (secondary; `GET …/report` via `getBlob`, saved as `batch-<batchId>.csv`; it works for dry runs too, contract §8.1; error `The report couldn't be downloaded.` with `Reference`), `Upload more files` (resets to the selection view), `Close`.
- After a non-dry-run batch is reported: invalidate `sources.lists()` (counters) and the repository documents list queries (to be confirmed at the Context Gate).
- Closing the drawer with a non-empty, unsubmitted selection prompts `Discard selected files?` / `The files you chose haven't been uploaded.` / `Keep files` / `Discard files`. Selected `File` objects are held only in component state.

#### 7.9 Repository source badge and filter dependency

Contract §8.2 and §2.1 add `sourceKind`, `sourceConnectorId`, `sourceConnectorName`, `sourceExternalId`, `sourceExternalVersion`, `sourceLocation`, `sourceRetrievedAtUtc` and `sourceTrust` (`Trusted` or `Unrecognised`, GAP-SEC-11) to `GET /api/v1/documents` and `GET /api/v1/documents/{documentId}` and the filters `sourceKind` (repeatable) and `sourceConnectorId`. This package does **not** edit CLIENTPKG-006 or 011. What those amendments need (written as separate follow-on work packages) and what this package provides:

| Need | Owner | Provided here |
|---|---|---|
| Repository grid Source column and Source filter (`sourceKind`, `sourceConnectorId`) | CLIENTPKG-006 amendment | `SOURCE_KIND_LABELS`, `models/sourceKind.ts` (012) |
| Viewer header source line from `sourceConnectorName` and `sourceLocation` | CLIENTPKG-011 amendment | Same |
| `sourceTrust` on document read models (`Unrecognised` documents are routed to human review and never eligible for straight-through processing) | Server and the CLIENTPKG-006 / 011 amendments, if they choose to display it | **Nothing.** No Integrations screen (CLIENTPKG-012 to 016) displays or filters on `sourceTrust`; the type `SourceTrust` exists in CLIENTPKG-012 `models/sourceKind.ts` for the amendments to reuse. This is a dependency note only; no UI change is required here |
| Repository reading `?sourceConnectorId=<id>` from the URL | CLIENTPKG-006 amendment | This tab's `View documents` menu item navigates to `/documents/repository?sourceConnectorId={sourceId}` |

`View documents` is rendered only while the constant `REPOSITORY_SOURCE_FILTER_AVAILABLE` (in `constants.ts`) is `true`; it ships `false`, and the repository amendment flips it in its own pull request. Until then the menu item is absent. Document links from sync history and the batch table go to `/documents/{documentId}` (CLIENTPKG-011) and need no amendment.

#### 7.10 Mobile upload link drawer

Opened by `Mobile upload link` (`Integration.Manage`). `IntegrationDrawer size="wide"`. Two regions: **Issue a link** form (top) and **Issued links** table (below). Links use the tenant's built-in `mobile-upload` source; no source selection.

Issue form (`AppForm`, own fields, not the connector form):

| Field | Control | Rules (contract §6.3) | Default |
|---|---|---|---|
| `Name` (`name`) | TextBox, required | 1 to 80 characters | empty |
| `Supplier reference` (`supplierReference`) | TextBox | 0 to 120 characters, optional; helper `Optional. Shown to you in the list, not to the person using the link.` | empty |
| `Expires in` (`expiresInMinutes`) | DropDownList presets `15 minutes` (15), `1 hour` (60), `4 hours` (240), `24 hours` (1440), `7 days` (10080), `Custom…` | 5 to 10 080 | `1 hour` |
| `Custom minutes` | NumericTextBox, shown for `Custom…` | integer 5 to 10 080; message `Enter a number from 5 to 10080.` | none |
| `Uses allowed` (`maxUses`) | NumericTextBox | integer 1 to 100; message `Enter a number from 1 to 100.` | 1 |
| `Largest file (MB)` (`maxFileSizeMb`) | NumericTextBox | integer 1 to 100; message `Enter a number from 1 to 100.` | 25 |

Submit button `Issue link` (primary). Validation and error placement follow CLIENTPKG-012 §11.5 and §11.8 (summary, inline, focus). Server `INT-VALIDATION` errors map by `field` to these controls. A dirty issue form prompts on drawer close with the unsaved-changes dialog (`Your new upload link hasn't been saved.`). `409 INT-STATE-INVALID` (the `mobile-upload` source is Disabled, contract §8.10) shows an `InlineBanner tone=error` `The mobile upload source is disabled. Enable it, then issue the link.` with the button `Show mobile upload source` (closes the drawer and sets the list filter `kind=mobile-upload`) and `Reference: <id>`; the form values are kept.

On `201` the drawer shows `OneTimeSecretPanel` (dialog size `md`, modal over the drawer) with: title `Upload link for "{name}"`; label `Upload link`; value `url` exactly as returned (never rebuilt from `window.location`); `revealByDefault`; `extra` = the line `Expires {formatDateTime(expiresAtUtc)} · {maxUses} use(s) · up to {maxFileSizeMb} MB`; warning `Anyone with this link can upload documents until it expires or is used up. It can't be shown again.`; acknowledgement `I have copied or shared this link.`; buttons `Copy link` and `Done`.

**QR code: optional follow-up, needs dependency approval (TD-03).** No QR library is installed (Implementation Completeness Contract §4). This package ships no QR code, no canvas and no hard-coded colour pair; the only way to hand over the link is `Copy link`. If the dependency is later approved and passes the vulnerability gate (GAP-SEC-09), the QR view is added as a follow-on task: client-side inline SVG from the same `url`, error correction `M`, unmounted with the panel, with its own colour-literal exception recorded then.

Issued links table (`IntegrationsTable`, `GET /upload-links?page&pageSize=25&sort=createdAtUtc:desc[&status]`): `Name`, `Supplier reference` (blank if none), `Status` (pill: `Active` p-ok, `Exhausted` p-warn, `Expired` p-n, `Revoked` p-bad), `Uses` (`{uses} of {maxUses}`), `Expires` (`formatRelative` with absolute `title`), `Last used` (`formatRelative(lastUsedAtUtc)` or `Never`), `Created by`, `Actions` (`Revoke`, only for `Active` links, `canManage`). Status filter `All statuses`, `Active`, `Exhausted`, `Expired`, `Revoked`. The table never shows `url` or `token` (the list does not return them).

`Revoke` opens `ConfirmDialog` (destructive): title `Revoke "{name}"?`, body `Anyone using this link is blocked immediately, including uploads in progress. This can't be undone.`, confirm `Revoke link`; success invalidates the links list and toasts `"{name}" was revoked.`

### 8. API Contract

All routes under `/api/v1/integrations`; envelope `ApiResponse<T>` except the CSV report. Permissions per contract §1.4.

| Method | Route | Permission | Used for | Contract |
|---|---|---|---|---|
| GET | `/sources/catalog` | Read | Picker, schema, labels, limits | §3 (012 hook) |
| GET | `/sources?page&pageSize&sort&q&kind&state&health` | Read | Card grid; upload source choice | §4.1, §4.2 |
| GET | `/sources/{id}` | Read | Edit drawer, upload limits | §4.1 |
| POST | `/sources` | Manage | Create (`201`, `Location`) | §4.2 |
| PUT | `/sources/{id}` | Manage | Update with `version` | §4.2, §1.3 |
| DELETE | `/sources/{id}` | Manage | Delete (`204`) | §4.2 |
| POST | `/sources/{id}/test` | Test | Connection test (`200`, failed test is `200`) | §4.2 |
| POST | `/sources/{id}/enable`, `/disable` | Manage | State change (`200` `SourceDto`) | §4.2 |
| POST | `/sources/{id}/sync` | Manage | On-demand pull (`202`) | §4.2 |
| GET | `/sources/{id}/sync-runs` | Read | History list | §4.2 |
| GET | `/sources/{id}/sync-runs/{syncRunId}` | Read | Polling a tracked run (`SyncRunDto`) | §4.2 |
| GET | `/sources/{id}/sync-runs/{runId}/items` | Read | History items (`outcome` filter) | §4.2 |
| GET | `/sources/{id}/health` | Read | Not used in Phase 1 UI (health comes from the summary); route and key defined in 012 | §4.2 |
| POST | `/batch-uploads` | existing upload permission | Batch submit (`202`) | §8.1 |
| GET | `/batch-uploads/{batchId}` | existing upload permission | Status polling, paged items | §8.1 |
| GET | `/batch-uploads/{batchId}/report` | existing upload permission | CSV (`text/csv`) | §8.1 |
| GET | `/upload-policy` | existing upload permission | Batch pre-validation limits (CLIENTPKG-012 `useUploadPolicy`) | §8.1 |
| POST | `/upload-links` | Manage | Issue (`201`) | §6.3 |
| GET | `/upload-links?page&pageSize&sort&status` | Read | List | §6.3 |
| DELETE | `/upload-links/{linkId}` | Manage | Revoke (`204`) | §6.3 |

Request bodies (exact members, C-09):

```ts
// POST /sources
{ name: string; description?: string; kind: ConnectorId; configuration: Record<string, unknown>; credentials: Record<string, string> }
// PUT /sources/{id}: the same members plus
{ version: number }
// POST /upload-links
{ name: string; supplierReference?: string; expiresInMinutes: number; maxUses: number; maxFileSizeMb: number }
// POST /batch-uploads: multipart fields "files" (repeated), "sourceConnectorId"?, "dryRun", "expandArchives"
```

`description` and `supplierReference` are omitted when empty. `credentials` omits optional roles with no selection. `configuration` carries visible fields only (012 §11.1).

Error handling per route follows CLIENTPKG-012 §8.4 and §14.3; route-specific mappings:

| Route | Status / code | UI |
|---|---|---|
| POST `/sources` and PUT | `400 INT-VALIDATION` | Field errors via `mapServerErrors`; `credentials.<role>` on the role picker (a missing variable); an operator-gated refusal (private host, mount root, integrated identity, managed identity, AWS account, `AuthorizationCode`) arrives as `400 INT-VALIDATION` with the fixed message `Not permitted by your administrator's policy.` and is shown verbatim on the offending field (CLIENTPKG-012 §11.8) |
| POST `/sources` | `409 INT-NAME-CONFLICT` | Name field: `A source named "{name}" already exists. Choose a different name.` |
| PUT `/sources/{id}` | `409 INT-VERSION-CONFLICT` | 012 §11.9 banner |
| PUT/DELETE/enable/sync | `404 INT-NOT-FOUND` | `This source no longer exists` banner or toast; invalidate list |
| enable | `409 INT-TEST-REQUIRED` | Toast `Run a successful test before enabling.` with action `Test connection`; invalidate the record |
| delete, disable, sync | `409 INT-STATE-INVALID` | Toast with server `message` or `This action isn't allowed in the current state.`; invalidate the record. Deleting a built-in source is not offered (no Delete control) |
| POST `/sources` (`mobile-upload`) | `409 INT-STATE-INVALID` | Banner `Only one mobile upload source is allowed. Edit the existing one instead.` with `Show mobile upload source` (§7.4) |
| POST `/upload-links` | `409 INT-STATE-INVALID` | Banner `The mobile upload source is disabled. Enable it, then issue the link.` with `Show mobile upload source` (§7.10) |
| POST `/batch-uploads` | `409 INT-STATE-INVALID` | Banner `The selected upload source is disabled. Choose another source, or enable it first.` (§7.8) |
| sync | `409 INT-SYNC-IN-PROGRESS` | Track `errors[0].details.syncRunId` read with `detailsOf` (§7.6) and toast `A sync is already running for "{name}". Following it now.`; if `details` is missing the toast links to the history drawer instead (the message is never parsed) |
| test, sync | `429 INT-RATE-LIMITED` | The canonical rate-limit strings of CLIENTPKG-012 §7.8 Table 4 with the countdown; in the test dialog the shared `TestResultPanel` shows them |
| POST `/batch-uploads` | `400` with `field = files` | Inline under the selection table |
| upload link routes and every other `403` | `403 INT-FORBIDDEN` | `canon.forbidden.mutation` (CLIENTPKG-012 §7.8 Table 4) |

### 9. TypeScript Models

In `features/integrations/models/sources.ts`, `uploadLinks.ts`, `batchUploads.ts`; members match the contract exactly. Shared types (`Health`, `ConnectionState`, `ConnectorId`, `Paged`) come from CLIENTPKG-012.

```ts
export type SyncTrigger = 'Schedule' | 'Manual' | 'Event';
export type SyncRunStatus = 'Queued' | 'Running' | 'Succeeded' | 'PartiallySucceeded' | 'Failed' | 'Cancelled';
export type SyncItemOutcome = 'Ingested' | 'SkippedDuplicate' | 'SkippedUnchanged' | 'SkippedUnsupported' | 'Rejected' | 'Failed';
export type BatchStatus = 'Processing' | 'Completed' | 'CompletedWithErrors' | 'Failed';
export type BatchItemOutcome = 'Accepted' | 'Rejected' | 'Duplicate' | 'DryRunValid';
export type UploadLinkStatus = 'Active' | 'Exhausted' | 'Expired' | 'Revoked';

export interface SourceSchedule { mode: 'Interval' | 'Manual'; intervalMinutes: number | null; nextRunAtUtc: string | null }   // Manual has null interval and next run
export interface SourceCounters { ingestedLast24h: number; failedLast24h: number }
export interface SourceSummaryDto {
  sourceId: string; name: string; kind: ConnectorId; category: ConnectorCategory;
  state: ConnectionState; requiresTest: boolean; detail: string; health: Health;
  schedule: SourceSchedule | null; lastSyncAtUtc: string | null; counters: SourceCounters;
  isBuiltIn: boolean; currentSyncRunId: string | null;
  version: number; createdAtUtc: string; updatedAtUtc: string;
}
export interface SourceCredentialRef { role: string; variableName: string; fingerprint: string }
export interface SourceDto extends SourceSummaryDto {
  description: string | null; configuration: Record<string, unknown>; credentials: SourceCredentialRef[];
}
// TestCheck and TestResultDto (with reasonCode, reason, message) are shared: CLIENTPKG-012 models/testResult.ts
export interface SyncTriggerResponse { jobId: string; syncRunId: string; status: 'Queued' }
export interface SyncRunCounts { discovered: number; ingested: number; skipped: number; failed: number }
export interface SyncRunError { code: string; summary: string; atUtc: string }
export interface SyncRunDto {
  syncRunId: string; trigger: SyncTrigger; status: SyncRunStatus;
  startedAtUtc: string; finishedAtUtc: string | null; counts: SyncRunCounts;
  error: SyncRunError | null;
}
export interface SyncItemDto {
  externalId: string; location: string; fileName: string; sizeBytes: number;
  outcome: SyncItemOutcome; documentId?: string | null; reason?: string | null; processedAtUtc: string;
}
export interface BatchUploadItemDto { index: number; fileName: string; sizeBytes: number; outcome: BatchItemOutcome; documentId: string | null; reason: string | null }
export interface BatchUploadDto { batchId: string; status: BatchStatus; dryRun: boolean; total: number; accepted: number; rejected: number; duplicates: number; items: BatchUploadItemDto[] }
export interface UploadLinkIssueRequest { name: string; supplierReference?: string; expiresInMinutes: number; maxUses: number; maxFileSizeMb: number }
export interface UploadLinkIssuedDto {
  linkId: string; name: string; url: string; token: string; expiresAtUtc: string;
  maxUses: number; uses: number; status: UploadLinkStatus; maxFileSizeMb: number;
}
export interface UploadLinkDto {       // list item: no url, no token
  linkId: string; name: string; supplierReference: string | null; expiresAtUtc: string; maxUses: number;
  uses: number; status: UploadLinkStatus; maxFileSizeMb: number; lastUsedAtUtc: string | null;
  createdBy: string; createdAtUtc: string;
}
```

`UploadLinkIssuedDto` is never stored in a query, a context or a module variable; it exists only inside the `onSuccess` closure and the `OneTimeSecretPanel` props (§10).


### 10. Component Inventory

| Component | Responsibility | Props | Wrapper / custom |
|---|---|---|---|
| `SourcesTab` | Tab panel: URL state, toolbar, grid, pager, drawers/dialogs host | none | `AppPage` content region |
| `SourcesToolbar` | Search, filters, action buttons | `params`, `onChange`, `catalog`, permissions | `AppToolbar` + form primitives |
| `SourceCard` | One card (§7.3) | `source: SourceSummaryDto`, `entry?: CatalogEntry`, `tracked?: TrackedSync`, handlers | `AppCard` via `ConnectionCard` |
| `SourceCardActions` | Footer buttons and menu | `source`, `entry`, `permissions`, `busy` | Custom + `ActionMenu` |
| `AddSourceFlow` | Picker then drawer then created step | `open`, `onClose` | 012 `ConnectorPickerDialog`, `IntegrationDrawer` |
| `SourceFormDrawer` | Create/edit drawer around `ConnectorForm`; created step | `mode`, `sourceId?`, `entry`, `onClose` | 012 `IntegrationDrawer`, `ConnectorForm` |
| `TestConnectionDialog` | Runs a test from a card and renders the shared `TestResultPanel` (CLIENTPKG-012 §10.11, test IDs `int-test-*`) | `source`, `onClose`, `onEnable`, `onEdit` | `AppDialog` (dialog size `md`) |
| `useSyncTracker` / `SyncTrackerProvider` | Tracked runs and polling | n/a | Custom hook/context |
| `SyncStatusLine` | Card notice during a tracked sync | `tracked` | Custom |
| `SyncHistoryDrawer` | Runs and items | `sourceId`, `name`, `focusRunId?`, `onClose` | `IntegrationDrawer`, `IntegrationsTable` |
| `BatchUploadDrawer` | Whole batch flow | `open`, `onClose` | `IntegrationDrawer` |
| `UploadSourceSelect` | Source choice; fetches the chosen record and feeds `resolveUploadLimits(policy, kind, sourceDetail?)` | `value`, `onChange` | Form primitives |
| `FileSelectionTable` | Selected files, pre-validation, remove | `files`, `limits`, `onRemove` | `AppGrid` via `IntegrationsTable` |
| `BatchProgress` | Progress bar and cancel | `phase`, `percent`, `sent`, `total`, `onCancel` | Syncfusion `ProgressBarComponent` via wrapper if one exists, else custom `role=progressbar` |
| `BatchOutcomeTable` | Outcome table, filter, CSV | `batch`, `clientRejected`, `page`, handlers | `IntegrationsTable` |
| `UploadLinksDrawer` | Issue form + list | `open`, `onClose` | `IntegrationDrawer` (`size="wide"`) |
| `IssueLinkForm` | Issue form | `onIssued(issued)` | `AppForm` |
| `UploadLinksTable` | Issued links | `params`, handlers | `IntegrationsTable` |
| `RunStatusPill`, `ItemOutcomePill`, `LinkStatusPill`, `BatchOutcomePill` | Pill mapping (§12.2) | status | Custom `span.pill` |

All shared pieces (`ConnectorForm`, `ConfirmDialog`, `OneTimeSecretPanel`, `TestResultPanel`, `ActionMenu`, `Pager`, state primitives, toasts, `FakeXhr`, `makeFile`) come from CLIENTPKG-012 unchanged. Pure helpers owned here: `resolveUploadLimits`, `preValidate`, `sourceCardModel`. File upload intake uses `AppUploader` only; no raw `UploaderComponent`.

### 11. Forms

- Source create/edit: CLIENTPKG-012 §11 in full (schema-driven fields, credentials, summary, dirty guard, conflict banner). This package adds only the re-test warning banner (§7.5) and the created step (§7.4).
- Issue link form: fields and rules in §7.10. Validation on blur and submit; summary with focus; error placement under each control; dirty prompt on close.
- Batch upload: no schema form; the selection table is the form. Submit is disabled (with reason) when there are no sendable files, when the count exceeds `maxFiles`, or while uploading.
- Search and filter controls are uncontrolled by the form system: they write straight to the URL.

### 12. Data Layer

#### 12.1 Hooks, keys, timing

| Hook | Key (`integrationsKeys`) | Stale | Refetch / polling | Notes |
|---|---|---|---|---|
| `useSourcesList(params)` | `sources.list(params)` | 15 s | 30 s while the tab is visible; on window focus | `keepPreviousData`; `pageSize=24` |
| `useSourceDetail(id, enabled)` | `sources.detail(id)` | 0 | none | Enabled only while an edit drawer or the batch limits read needs it |
| `useUploadPolicy()` | `uploadPolicy()` (012) | 10 min | none | Batch drawer; no fallback constants |
| `useSyncRunQuery(id, syncRunId)` | `sources.syncRun(id, syncRunId)` | 0 | Tracker: 2 s for 30 s then 5 s; stops at a terminal status | `refetchIntervalInBackground: false`; replaces list searching |
| `useSyncRunsQuery(id, params, opts)` | `sources.syncRuns(id, params)` | 0 | History: 5 s only while a listed run is `Queued`/`Running` | History drawer only |
| `useSyncRunItems(id, runId, params)` | `sources.syncRunItems(id, runId, params)` | 15 s | 5 s while the run is `Running` | `enabled` only when the run row is expanded |
| `useUploadLinksList(params)` | `uploadLinks.list(params)` | 15 s | on window focus | `pageSize=25` |
| `useBatchUpload(batchId, params, initial)` | `batchUploads.detail(batchId, params)` | 0 | 3 s while `Processing`, capped at 10 min | `initialData` = the POST response for page 1 |
| `useUploadSourceOptions()` | `sources.list({ kind:['batch-upload','web-upload'], state:'Enabled', pageSize:100 })` | 15 s | none | Batch drawer only |

Mutations (`mutationKey: ['integrations','sources','mutate', id?]` unless noted):

| Mutation | On success | Invalidates | Optimistic | Abort |
|---|---|---|---|---|
| `createSource` | `setQueryData(sources.detail(id), dto)` | `sources.lists()` | No | none |
| `updateSource` | `setQueryData(sources.detail(id), dto)` | `sources.lists()` | No | none |
| `deleteSource` | `removeQueries(sources.detail(id))` and the source's run/item queries | `sources.lists()` | No | none |
| `enableSource`, `disableSource` | `setQueryData(sources.detail(id), dto)` | `sources.lists()` | No | none |
| `testSource` | `setQueryData` `requiresTest` into detail when cached | `sources.detail(id)`, `sources.lists()` | No | `Cancel` aborts the wait; on cancel invalidate both keys (the server may still have completed the test) |
| `syncSource` | start tracker (`syncRunId` from the `202`, or `details.syncRunId` from a `409 INT-SYNC-IN-PROGRESS`) | `sources.lists()` | No | none |
| `issueUploadLink` (`gcTime: 0`) | Copy `url` into panel state inside `onSuccess`, then `reset()` | `uploadLinks.lists()` | No | none |
| `revokeUploadLink` | none | `uploadLinks.lists()` | No | none |
| `submitBatch` (`gcTime: 0`) | Seed `batchUploads.detail(batchId, {page:1,pageSize:100})` with the response | `sources.lists()` and repository documents lists when not a dry run (key factory to be confirmed at the Context Gate) | No | `Cancel upload` aborts the XHR |

Optimistic updates: **none** (reasons in CLIENTPKG-012 §13.1). Abort handling: every query passes TanStack's `signal`; the batch XHR and the test wait have explicit cancel actions; `aborted` errors are never displayed. Retry: queries per 012 §13.1; mutations never auto-retry.

Constants (`constants.ts`): `SOURCES_PAGE_SIZE=24`, `SYNC_POLL_FAST_MS=2000`, `SYNC_POLL_FAST_WINDOW_MS=30000`, `SYNC_POLL_SLOW_MS=5000`, `SYNC_TRACK_MAX_MS=1800000`, `SYNC_SLOW_NOTICE_MS=60000`, `BATCH_POLL_MS=3000`, `BATCH_POLL_MAX_MS=600000`, `SOURCES_SEARCH_DEBOUNCE_MS=300`, `REPOSITORY_SOURCE_FILTER_AVAILABLE=false`. There are no upload-limit constants: limits come from `GET /upload-policy` and the source record.

#### 12.2 Pill mappings (all use `pill` plus the variant class)

| Component | Value | Label | Class |
|---|---|---|---|
| `RunStatusPill` | `Queued` | `Queued` | `p-n` |
| | `Running` | `Running` | `p-n` |
| | `Succeeded` | `Succeeded` | `p-ok` |
| | `PartiallySucceeded` | `Partly succeeded` | `p-warn` |
| | `Failed` | `Failed` | `p-bad` |
| | `Cancelled` | `Cancelled` | `p-n` |
| `ItemOutcomePill` | `Ingested` | `Ingested` | `p-ok` |
| | `SkippedDuplicate` | `Duplicate` | `p-n` |
| | `SkippedUnchanged` | `Unchanged` | `p-n` |
| | `SkippedUnsupported` | `Unsupported` | `p-warn` |
| | `Rejected` | `Rejected` | `p-warn` |
| | `Failed` | `Failed` | `p-bad` |
| `BatchOutcomePill` | `Accepted` | `Accepted` | `p-ok` |
| | `DryRunValid` | `Valid` | `p-ok` |
| | `Duplicate` | `Duplicate` | `p-warn` |
| | `Rejected` | `Rejected` | `p-bad` |
| | client-only | `Not sent` | `p-n` |
| `LinkStatusPill` | `Active` | `Active` | `p-ok` |
| | `Exhausted` | `Exhausted` | `p-warn` |
| | `Expired` | `Expired` | `p-n` |
| | `Revoked` | `Revoked` | `p-bad` |

### 13. State Matrix

`Ref` means the `Reference: <id>` line with copy button is shown. Strings are literal; `{…}` are tokens.

#### 13.1 Sources tab and cards

| Component | State | Visible text | Recovery action |
|---|---|---|---|
| Panel | Loading | 6 skeleton cards (`aria-busy`), toolbar visible but filters disabled | none |
| Panel | Empty, no filters, `canManage` | `No sources yet` / `Add a source to start bringing documents in automatically, or upload files in bulk.` | Buttons `Add source`, `Batch upload` (if `canUpload`) |
| Panel | Empty, no filters, read-only | `No sources yet` / `No sources have been set up yet.` | none |
| Panel | Empty with filters | `No sources match your filters` / `Try a different search or clear the filters.` | `Clear filters` |
| Panel | Error (first load) | `Sources couldn't be loaded.` + mapped detail + Ref | `Try again` |
| Panel | Partial (refetch failed, data shown) | Banner `Couldn't refresh. Showing the last loaded data.` + Ref | `Try again` |
| Panel | Forbidden (`403`) | `canon.forbidden.read` (`You don't have permission to view this.`) / `canon.forbidden.hint` with `Integration.Read` | none |
| Panel | Offline / timeout | Network: `canon.network.title` / `canon.network.text`; timeout: `canon.timeout.title` / `canon.timeout.text` (CLIENTPKG-012 §7.8 Table 4) | `Try again` |
| Panel | Success | Grid, live region `{n} sources` or `{n} sources match your filters` | n/a |
| Panel | Out-of-range page | none visible | Replace URL with the last page |
| Card | Disabled, test required | Pill `Disabled`, `Test required before enabling.` | `Test connection` |
| Card | Enabled, healthy | Pill `Active` | n/a |
| Card | Enabled, health unknown | Pill `Active` (neutral), sr-only `Not yet checked` | `Test connection` |
| Card | Degraded or Error | Pill `Degraded` or `Error`, `Last error: {summary}` | `Test connection`, `Sync now` |
| Card | Built-in source | Header text `Built in`; no `Delete` item | n/a |
| Card | Sync resumed (`currentSyncRunId` non-null after a reload) | `Syncing…` (or `Sync queued…`), no start toast | none |
| Card | Busy (mutation pending) | Buttons disabled, `aria-busy` | none |
| Card | Forbidden action (`403`) | Error toast `canon.forbidden.mutation` + Ref | none |
| Card | Not found action (`404`) | Error toast `This source no longer exists` / `It may have been deleted by someone else.` + Ref | `Reload list` |

#### 13.2 Add and edit

| Component | State | Visible text | Recovery action |
|---|---|---|---|
| Picker | Loading / empty / error / no match | per CLIENTPKG-012 §14.2 | per 012 |
| Create drawer | Loading catalogue entry | `LoadingSkeleton variant=form` | none |
| Create drawer | Validation error | Summary `There is a problem` + field errors | Fix and `Create source` |
| Create drawer | Name conflict | Name field: `A source named "{name}" already exists. Choose a different name.` | Edit name |
| Create drawer | Missing variable | Credentials field: server message, e.g. variable not found | Pick another or `Create variable` |
| Create drawer | Submitting | `Create source` shows `Working…`, fields disabled | none |
| Create drawer | Server/network/timeout | Banner mapped text + Ref | `Try again` (resubmits) |
| Create drawer | Forbidden | `canon.forbidden.mutation` + Ref | `Close` |
| Create drawer | `409 INT-STATE-INVALID` for `mobile-upload` | Banner `Only one mobile upload source is allowed. Edit the existing one instead.` + Ref | `Show mobile upload source` |
| Created step | Success | `Source created` / `"{name}" is disabled until you test it.` | `Test connection` |
| Created step | No `canTest` | `Ask someone with test permission to run a test before enabling.` | `Close` |
| Edit drawer | Loading | form skeleton | none |
| Edit drawer | Load error | `This source couldn't be loaded.` + Ref | `Try again`, `Close` |
| Edit drawer | Not found | `This source no longer exists` | `Close` |
| Edit drawer | Re-test warning | `Saving changes to settings or credentials disables this source until you test it again.` | none |
| Edit drawer | Version conflict | 012 §11.9 | `Load latest values` / `Save my changes anyway` |
| Edit drawer | Saved, now disabled | Toast `Saved. "{name}" is now disabled until you test it again.`; created step | `Test connection` |
| Edit drawer | Saved, unchanged state | Toast `Saved.`; drawer closes | none |

#### 13.3 Test, enable, disable, delete

| Component | State | Visible text | Recovery action |
|---|---|---|---|
| Test dialog | Running, Passed, Failed (message or reason sentence, checks up to the failing one, `EMPTY_FOLDER` note), Rate limited (canonical text and countdown), other error with Ref | Exact text and ids are the shared `TestResultPanel` of CLIENTPKG-012 §10.11 and `int-test-*` IDs; none of it is restated here | `Cancel` while running |
| Test dialog | Passed, source Disabled, `canManage` | Panel as above | `Enable source`, `Close` |
| Test dialog | Failed | Panel as above | `Edit source` (`canManage`), `Test again` (`canTest`, disabled during the countdown), `Close` |
| Test dialog | Error | Panel as above | `Try again`, `Close` |
| Enable | Success | Toast `"{name}" is enabled.` | n/a |
| Enable | `INT-TEST-REQUIRED` | Toast `Run a successful test before enabling.` + Ref | `Test connection` |
| Disable confirm | Open | Title `Disable "{name}"?`; body for pull sources `New documents will no longer be pulled from this source and its schedule stops. Documents already ingested are kept. A sync that is running stops after the current file.`; for other sources `This source will stop accepting new documents. Documents already ingested are kept.`; confirm `Disable source`; cancel `Cancel` | n/a |
| Disable confirm | Error | Inline banner mapped text + Ref; dialog stays | `Disable source` again, `Cancel` |
| Disable | Success | Toast `"{name}" is disabled.` | n/a |
| Delete confirm | Open | Title `Delete "{name}"?`; body `This removes the source configuration. Documents already ingested are kept and still show this source's name. This can't be undone.`; confirm `Delete source` | n/a |
| Delete confirm | `INT-STATE-INVALID` | Inline banner `Disable it before deleting.` (`canon.deleteDisabled`) + Ref | `Cancel` |
| Delete | Success | Toast `"{name}" was deleted.`; focus moves to the panel heading | n/a |

#### 13.4 Sync

| Component | State | Visible text | Recovery action |
|---|---|---|---|
| Card notice | Queued | `Sync queued…` | none |
| Card notice | Running | `Syncing…` | none |
| Card notice | Slow (> 60 s not found) | `Syncing… this is taking longer than expected. It continues in the background.` | `Sync history` |
| Toast | Succeeded | `Sync finished for "{name}": {ingested} ingested, {skipped} skipped, {failed} failed.` (success) | `View history` |
| Toast | Partly succeeded | same text (warning) | `View history` |
| Toast | Failed | `Sync failed for "{name}".` plus error text (error) + Ref when known | `View history` |
| Toast | Cancelled | `Sync cancelled for "{name}".` (info) | none |
| Sync trigger | `INT-SYNC-IN-PROGRESS` | Toast `A sync is already running for "{name}". Following it now.` | none |
| Sync trigger | `INT-STATE-INVALID` | Toast server message or `This action isn't allowed in the current state.` + Ref | `Reload` |
| Sync trigger | Rate limited | `canon.rateLimited.title` / `canon.rateLimited.text` | `canon.rateLimited.button` after the countdown |
| History drawer | Loading | 5 skeleton rows | none |
| History drawer | Empty | `No sync runs yet` / `Runs appear here after the first sync.` | `Close` |
| History drawer | Error | `Sync history couldn't be loaded.` + Ref | `Try again` |
| History drawer | Run with an error | `error.summary` of the run under its row | none |
| History drawer | Items loading | 3 skeleton rows under the run | none |
| History drawer | Items empty | `No files in this run.`; with a filter `No files with this outcome.` | `Clear filters` (with filter) |
| History drawer | Items error | `The files for this run couldn't be loaded.` + Ref | `Try again` |
| History drawer | Forbidden | `canon.forbidden.read` | `Close` |
| History drawer | Offline / timeout | Canonical network and timeout strings | `Try again` |

#### 13.5 Batch upload

| Component | State | Visible text | Recovery action |
|---|---|---|---|
| Drawer | Idle, empty | Drop zone `Drag files here or choose files`; limits line; `Upload` disabled with `Choose at least one file.` | `Choose files` |
| Drawer | Limits loading (policy or chosen source record) | Limits line `Checking limits…`; zone enabled; submit disabled | none |
| Drawer | Upload policy error | Banner `Upload rules couldn't be loaded.` + Ref; `Upload` stays disabled; no fallback constants | `Try again` |
| Selection | File not sendable | `Not sent` + sentence (`This file type isn't supported.`, `This file is larger than {n} MB.`, `This file is empty.`) | `Remove` |
| Selection | Too many files | `You selected {n} files. This source accepts up to {max} at a time. Remove {k} to continue.` | `Remove` |
| Upload | Uploading | `Uploading… {percent}% ({sent} of {total})` | `Cancel upload` |
| Upload | Server checking | `Checking files…` | none |
| Upload | Cancelled | `Upload cancelled. No files were registered.` | `Choose files` |
| Upload | Timeout (no progress 60 s) | `This is taking longer than expected` / `The upload stalled. Try again.` (`canon.timeout.title` plus the upload-specific text) | `Try again` |
| Upload | Network | `canon.network.title` / `canon.network.text` | `Try again` |
| Upload | `400` files count | server message under the table | `Remove` |
| Upload | Forbidden | `canon.forbidden.mutation` + Ref | `Close` |
| Upload | `409 INT-STATE-INVALID` (source Disabled) | Banner `The selected upload source is disabled. Choose another source, or enable it first.` + Ref | Choose another source; the options refetch |
| Result | Success (all accepted) | `{total} files: {accepted} accepted, 0 rejected, {duplicates} duplicates.` | `Upload more files` |
| Result | Partial | same text with non-zero rejected; table rows with reasons | `Download CSV report` |
| Result | Dry run | `{total} files checked: {valid} valid, {rejected} rejected. Nothing was stored.` | `Upload for real` (switches dry-run off, keeps the selection), `Download CSV report` |
| Result | Processing | `Registering documents…` | none |
| Result | Completed with errors | `Completed with errors` | `Download CSV report` |
| Result | Failed | `Registration failed. No documents were registered.` + Ref | `Try again` |
| Result | Status poll error | Banner `Couldn't refresh the status.` + Ref | `Try again` |
| Report | Downloading | Button `Downloading…` | none |
| Report | Error | Toast `The report couldn't be downloaded.` + Ref | `Download CSV report` |
| Report | Success (also for a dry run) | File `batch-<batchId>.csv` saved | n/a |

#### 13.6 Mobile link drawer

| Component | State | Visible text | Recovery action |
|---|---|---|---|
| Issue form | Validation | Summary and inline messages (§7.10) | Fix |
| Issue form | Submitting | `Issue link` shows `Working…` | none |
| Issue form | Error | Mapped text + Ref | `Try again` |
| Secret panel | Shown | §7.10 text; `Copy link`; acknowledgement | `Done` after acknowledging |
| Secret panel | Copy failed | `Copy failed. Select the text and copy it manually.` | select text |
| Links table | Loading | 5 skeleton rows | none |
| Links table | Empty | `No links issued yet` / `Links you issue appear here with their status and usage.` | focus the form |
| Links table | Empty with filter | `No links with this status.` | `Clear filters` |
| Links table | Error | `Links couldn't be loaded.` + Ref | `Try again` |
| Links table | Forbidden | `canon.forbidden.read` | `Close` |
| Issue form | `409 INT-STATE-INVALID` (mobile source Disabled) | Banner `The mobile upload source is disabled. Enable it, then issue the link.` + Ref; form values kept | `Show mobile upload source` |
| Revoke confirm | Open | §7.10 text | `Revoke link`, `Cancel` |
| Revoke | `404` | Inline `This link no longer exists.` + Ref | `Cancel` (list invalidated) |
| Revoke | Success | Toast `"{name}" was revoked.` | n/a |
| Links table | Partial refetch failure | `Couldn't refresh. Showing the last loaded data.` | `Try again` |

### 14. Accessibility

Inherits CLIENTPKG-012 §15. Package-specific:

| Area | Requirement |
|---|---|
| Grid | `div.grid.c3[role=list]` labelled `Sources`; items `role=listitem`; each card `article` with `aria-labelledby` its `h3`; pill text is the status; card buttons have unique accessible names via `aria-label`: `Test connection for {name}`, `Sync now for {name}`, `Edit {name}` (visible text stays `Test connection`, `Sync now`, `Edit`) |
| Result count | Polite live region updates `{n} sources` after search and filters settle (after the debounce) |
| Dialogs and drawers | 012 §15; initial focus: picker search, create drawer `Name` input, edit drawer `Name` input after load, test dialog the heading, confirm Cancel, history drawer the title, batch drawer the `Choose files` button, link drawer the `Name` input |
| Focus return | Close returns to the opener (card button or toolbar button); when the opener's card was deleted, focus goes to the `Sources` `h2` (`tabIndex=-1`) |
| Test result | Roles and live regions are those of the shared `TestResultPanel` (CLIENTPKG-012 §10.11) |
| Sync | Outcome toast is announced (success `role=status`, error `role=alert`); card notice region `aria-live=polite` |
| History | `Details` toggle `aria-expanded` and `aria-controls` the nested items table; nested table has an `aria-label` `Files in the sync started {absolute time}` |
| Batch drop zone | The drop zone is a labelled button (`Choose files`) so keyboard users never depend on drag and drop; progress `role=progressbar` with `aria-valuemin=0`, `aria-valuemax=100`, `aria-valuenow`, `aria-label="Upload progress"`; completion summary in `role=status`. Drag-and-drop itself is verified by human review step HR-03 only |
| Selection table | `Remove {name}` buttons; focus moves to the next row's remove button, or to `Choose files` when empty, after a removal |
| Reveal/copy | 012 §10.3 |
| Keyboard map | Cards: Tab through buttons; menu per 012 §10.6; drawers: Esc closes (prompt if dirty); tables: Tab to controls, no custom grid navigation; drop zone: Enter or Space opens the file dialog |

### 15. Responsive Behaviour

- ≥ 1280 px: 3 columns; toolbar one row; drawer sizes per CLIENTPKG-012 §7.8 Table 2 (`form` for create/edit, `wide` for history, batch and links).
- 1024 to 1279 px (UI-10): `.int-panel .grid.c3` override from CLIENTPKG-012 §16 drops to 2 columns before a card is narrower than 280 px; toolbar wraps (search on the first row, filters and actions on the second); wide tables (history items, batch outcomes, links) hide `Location`, `Created by` and `Supplier reference` below 1280 px and show them in the row's details toggle. **No horizontal scroll of the grid or page is verified by human review step HR-01**, not by a jsdom assertion.
- 768 to 1023 px: 1 to 2 columns; drawers full width; tables scroll inside their own region (`role=region`, `tabindex=0`).
- < 768 px: not a target; nothing breaks (single column, stacked toolbar, full-screen dialogs). Mobile intake is CLIENTPKG-016.

### 16. Copy

All strings live in `copy.ts` under `sources.*`, `batch.*`, `links.*` (typed, English). Shared strings come from CLIENTPKG-012 §18. Conventions are the same (ASCII quotes, `…`, ` · `).

#### 16.1 Toolbar, grid, card

| Key | Text |
|---|---|
| `sources.heading` | `Sources` |
| `sources.searchLabel` / `sources.searchPlaceholder` | `Search sources` / `Search sources` |
| `sources.filterType` / `filterState` / `filterHealth` | `Type` / `State` / `Health` |
| `sources.allTypes` / `allOutcomes` / `allStatuses` | `All types` / `All outcomes` / `All statuses` (`All states` and `All health` are `canon.state.all` and `canon.health.all`) |
| `sources.stateEnabled` / `stateDisabled` | Aliases of `canon.state.Enabled` / `canon.state.Disabled` (CLIENTPKG-012 §7.8 Table 4) |
| `sources.healthHealthy` / `healthDegraded` / `healthFailed` / `healthUnknown` | Aliases of `canon.health.Healthy` (`Active`) / `Degraded` / `Failed` (`Error`) / `Unknown` (`Not yet checked`); the text exists once |
| `sources.add` | `Add source` |
| `sources.batch` | `Batch upload` |
| `sources.mobileLink` | `Mobile upload link` |
| `sources.count` | `{n} source` (n = 1) / `{n} sources` |
| `sources.countFiltered` | `{n} source matches your filters` / `{n} sources match your filters` |
| `sources.emptyTitle` | `No sources yet` |
| `sources.emptyTextManage` | `Add a source to start bringing documents in automatically, or upload files in bulk.` |
| `sources.emptyTextReadOnly` | `No sources have been set up yet.` |
| `sources.emptyFilteredTitle` | `No sources match your filters` |
| `sources.emptyFilteredText` | `Try a different search or clear the filters.` |
| `sources.loadError` | `Sources couldn't be loaded.` |
| `sources.refreshError` | `Couldn't refresh. Showing the last loaded data.` |
| `sources.cardLastSync` / `cardSchedule` / `cardLast24h` | `Last sync` / `Schedule` / `Last 24 hours` |
| `sources.never` | `Never` |
| `sources.everyMin` / `everyHour` | `Every {n} min` / `Every {n} h` |
| `sources.nextRun` | `next {when}` |
| `sources.paused` | `Paused` |
| `sources.scheduleManual` | `Manual sync only` |
| `sources.builtIn` | `Built in` |
| `sources.scheduled` | `Scheduled` |
| `sources.counters` | `{ingested} ingested · {failed} failed` |
| `sources.testRequired` | `Test required before enabling.` |
| `sources.lastError` | `Last error: {summary}` |
| `sources.test` / `sync` / `edit` | `Test connection` / `Sync now` / `Edit` |
| `sources.testFor` / `syncFor` / `editFor` | `Test connection for {name}` / `Sync now for {name}` / `Edit {name}` |
| `sources.menuHistory` / `menuDocuments` / `menuEnable` / `menuDisable` / `menuDelete` | `Sync history` / `View documents` / `Enable` / `Disable` / `Delete` |
| `sources.syncNeedsEnable` | `Enable the source to sync` |
| `sources.syncBusy` | `Sync in progress` |
| `sources.syncQueued` / `syncRunning` / `syncSlow` | `Sync queued…` / `Syncing…` / `Syncing… this is taking longer than expected. It continues in the background.` |

#### 16.2 Add, edit, test, state changes

| Key | Text |
|---|---|
| `sources.addTitle` | `Add {kind}` |
| `sources.editTitle` | `Edit source` |
| `sources.typeLine` | `Type: {kind}` |
| `sources.changeType` | `Change type` |
| `sources.create` | `Create source` |
| `sources.createdTitle` | `Source created` |
| `sources.createdText` | `"{name}" is disabled until you test it.` |
| `sources.savedTitle` | `Saved` |
| `sources.askForTest` | `Ask someone with test permission to run a test before enabling.` |
| `sources.enableSource` | `Enable source` |
| `sources.enabledLine` | `"{name}" is enabled.` |
| `sources.done` | `Done` |
| `sources.retestWarning` | `Saving changes to settings or credentials disables this source until you test it again.` |
| `sources.nameConflict` | `A source named "{name}" already exists. Choose a different name.` |
| `sources.loadOneError` | `This source couldn't be loaded.` |
| `sources.notFoundTitle` / `notFoundText` | `This source no longer exists` / `It may have been deleted by someone else.` |
| `sources.toastCreated` | `Source created.` |
| `sources.toastSaved` | `Saved.` |
| `sources.toastSavedDisabled` | `Saved. "{name}" is now disabled until you test it again.` |
| `sources.toastEnabled` / `toastDisabled` / `toastDeleted` | `"{name}" is enabled.` / `"{name}" is disabled.` / `"{name}" was deleted.` |
| `sources.toastSyncStarted` | `Sync started for "{name}".` |
| `sources.toastSyncDone` | `Sync finished for "{name}": {ingested} ingested, {skipped} skipped, {failed} failed.` |
| `sources.toastSyncFailed` | `Sync failed for "{name}".` |
| `sources.toastSyncCancelled` | `Sync cancelled for "{name}".` |
| `sources.toastSyncAlready` | `A sync is already running for "{name}". Following it now.` |
| `sources.toastTestRequired` | `Run a successful test before enabling.` |
| `sources.testAgain` / `editSource` | Aliases of `test.again` (CLIENTPKG-012 §18.4) / `Edit source`. The test texts (`test.running`, `test.passed`, `test.failed`, `test.duration`, `test.hint`, `test.checkPassed`, `test.checkFailed`, `test.emptyFolderNote`) and the rate-limit wait text are owned by CLIENTPKG-012 and not restated here |
| `sources.disableTitle` | `Disable "{name}"?` |
| `sources.disableBodyPull` | `New documents will no longer be pulled from this source and its schedule stops. Documents already ingested are kept. A sync that is running stops after the current file.` |
| `sources.disableBodyPush` | `This source will stop accepting new documents. Documents already ingested are kept.` |
| `sources.disableConfirm` | `Disable source` |
| `sources.deleteTitle` | `Delete "{name}"?` |
| `sources.deleteBody` | `This removes the source configuration. Documents already ingested are kept and still show this source's name. This can't be undone.` |
| `sources.deleteConfirm` | `Delete source` |
| `sources.deleteNeedsDisable` | Alias of `canon.deleteDisabled` (`Disable it before deleting`) |
| `sources.mobileOnlyOne` | `Only one mobile upload source is allowed. Edit the existing one instead.` |
| `sources.showMobileSource` | `Show mobile upload source` |
| `sources.mobileDisabledForLink` | `The mobile upload source is disabled. Enable it, then issue the link.` |
| `sources.uploadSourceDisabled` | `The selected upload source is disabled. Choose another source, or enable it first.` |

#### 16.3 Sync history

| Key | Text |
|---|---|
| `history.title` | `Sync history` |
| `history.colStarted` / `colTrigger` / `colStatus` / `colFound` / `colIngested` / `colSkipped` / `colFailed` / `colDuration` | `Started` / `Trigger` / `Status` / `Found` / `Ingested` / `Skipped` / `Failed` / `Duration` |
| `history.triggerSchedule` / `triggerManual` / `triggerEvent` | `Scheduled` / `Manual` / `Event` |
| `history.waiting` | `Waiting to start` |
| `history.running` | `Running` |
| `history.details` / `hideDetails` | `Details` / `Hide details` |
| `history.itemsLabel` | `Files in the sync started {when}` |
| `history.colFile` / `colLocation` / `colSize` / `colOutcome` / `colReason` / `colProcessed` / `colDocument` | `File` / `Location` / `Size` / `Outcome` / `Reason` / `Processed` / `Document` |
| `history.viewDocument` | `View` |
| `history.empty` / `emptyText` | `No sync runs yet` / `Runs appear here after the first sync.` |
| `history.error` | `Sync history couldn't be loaded.` |
| `history.itemsEmpty` / `itemsEmptyFiltered` | `No files in this run.` / `No files with this outcome.` |
| `history.itemsError` | `The files for this run couldn't be loaded.` |
| `history.outcomeIngested` / `Duplicate` / `Unchanged` / `Unsupported` / `Rejected` / `Failed` | `Ingested` / `Duplicate` / `Unchanged` / `Unsupported` / `Rejected` / `Failed` |
| `history.statusQueued` / `Running` / `Succeeded` / `Partial` / `Failed` / `Cancelled` | `Queued` / `Running` / `Succeeded` / `Partly succeeded` / `Failed` / `Cancelled` |

#### 16.4 Batch upload

| Key | Text |
|---|---|
| `batch.title` | `Batch upload` |
| `batch.sourceLabel` | `Upload source` |
| `batch.defaultSource` | `Default batch upload source` |
| `batch.sourceOption` | `{name} ({kind})` |
| `batch.limits` | `Up to {max} files per upload, {size} MB each.` |
| `batch.limitsLoading` | `Checking limits…` |
| `batch.policyError` | `Upload rules couldn't be loaded.` |
| `batch.dropZone` | `Drag files here or choose files` |
| `batch.chooseFiles` | `Choose files` |
| `batch.dryRun` / `dryRunHelp` | `Check files only (dry run)` / `Validates the files and reports the result. Nothing is stored.` |
| `batch.expand` / `expandHelp` | `Expand .zip archives` / `Each file inside a .zip is checked separately. Up to 500 files and 200 MB when expanded.` |
| `batch.selected` | `Selected files ({n})` |
| `batch.clearAll` | `Clear all` |
| `batch.remove` | `Remove {name}` |
| `batch.colFile` / `colSize` / `colCheck` / `colIndex` / `colOutcome` / `colReason` / `colDocument` | `File` / `Size` / `Check` / `#` / `Outcome` / `Reason` / `Document` |
| `batch.ready` / `notSent` | `Ready` / `Not sent` |
| `batch.tooLarge` | `This file is larger than {size} MB.` |
| `batch.tooMany` | `You selected {n} files. This source accepts up to {max} at a time. Remove {k} to continue.` |
| `batch.chooseOne` | `Choose at least one file.` |
| `batch.upload` / `uploadOne` / `check` | `Upload {n} files` / `Upload 1 file` / `Check {n} files` |
| `batch.uploading` | `Uploading… {percent}% ({sent} of {total})` |
| `batch.checking` | `Checking files…` |
| `batch.cancelUpload` | `Cancel upload` |
| `batch.cancelled` | `Upload cancelled. No files were registered.` |
| `batch.stalledTitle` / `stalledText` | `This is taking longer than expected` / `The upload stalled. Try again.` |
| `batch.summary` | `{total} files: {accepted} accepted, {rejected} rejected, {duplicates} duplicates.` |
| `batch.summaryDry` | `{total} files checked: {valid} valid, {rejected} rejected. Nothing was stored.` |
| `batch.processing` | `Registering documents…` |
| `batch.completed` / `completedErrors` | `Completed` / `Completed with errors` |
| `batch.failed` | `Registration failed. No documents were registered.` |
| `batch.statusError` | `Couldn't refresh the status.` |
| `batch.download` / `downloading` | `Download CSV report` / `Downloading…` |
| `batch.reportError` | `The report couldn't be downloaded.` |
| `batch.more` | `Upload more files` |
| `batch.uploadForReal` | `Upload for real` |
| `batch.outValid` / `outAccepted` / `outRejected` / `outDuplicate` | `Valid` / `Accepted` / `Rejected` / `Duplicate` |
| `batch.discardTitle` | `Discard selected files?` |
| `batch.discardBody` | `The files you chose haven't been uploaded.` |
| `batch.keepFiles` / `discardFiles` | `Keep files` / `Discard files` |

#### 16.5 Mobile upload links

| Key | Text |
|---|---|
| `links.title` | `Mobile upload links` |
| `links.issueHeading` | `Issue a link` |
| `links.name` / `supplier` / `expires` / `custom` / `uses` / `maxSize` | `Name` / `Supplier reference` / `Expires in` / `Custom minutes` / `Uses allowed` / `Largest file (MB)` |
| `links.supplierHelp` | `Optional. Shown to you in the list, not to the person using the link.` |
| `links.presets` | `15 minutes`, `1 hour`, `4 hours`, `24 hours`, `7 days`, `Custom…` |
| `links.rangeMinutes` | `Enter a number from 5 to 10080.` |
| `links.rangeUses` / `rangeSize` | `Enter a number from 1 to 100.` |
| `links.issue` | `Issue link` |
| `links.unsavedBody` | `Your new upload link hasn't been saved.` |
| `links.panelTitle` | `Upload link for "{name}"` |
| `links.panelLabel` | `Upload link` |
| `links.panelMeta` | `Expires {when} · {uses} · up to {size} MB` |
| `links.usesOne` / `usesMany` | `1 use` / `{n} uses` |
| `links.panelWarning` | `Anyone with this link can upload documents until it expires or is used up. It can't be shown again.` |
| `links.panelAck` | `I have copied or shared this link.` |
| `links.copyLink` | `Copy link` |
| `links.listHeading` | `Issued links` |
| `links.colName` / `colSupplier` / `colStatus` / `colUses` / `colExpires` / `colLastUsed` / `colCreatedBy` / `colActions` | `Name` / `Supplier reference` / `Status` / `Uses` / `Expires` / `Last used` / `Created by` / `Actions` |
| `links.usesOf` | `{uses} of {max}` |
| `links.statusActive` / `Exhausted` / `Expired` / `Revoked` | `Active` / `Exhausted` / `Expired` / `Revoked` |
| `links.revoke` | `Revoke` |
| `links.revokeTitle` | `Revoke "{name}"?` |
| `links.revokeBody` | `Anyone using this link is blocked immediately, including uploads in progress. This can't be undone.` |
| `links.revokeConfirm` | `Revoke link` |
| `links.revokedToast` | `"{name}" was revoked.` |
| `links.revokeNotFound` | `This link no longer exists.` |
| `links.empty` / `emptyText` | `No links issued yet` / `Links you issue appear here with their status and usage.` |
| `links.emptyFiltered` | `No links with this status.` |
| `links.loadError` | `Links couldn't be loaded.` |

### 17. Security Model

1. **One-time link** (GAP-SEC-08, UI-07): the issued `url` and `token` exist only in the `onSuccess` closure and `OneTimeSecretPanel` props. The mutation uses `gcTime: 0` and `reset()`. They are never passed to `setQueryData`, a key, Redux, storage, `history.state`, a console call or a log. After dismissal neither value is present in `document.body.textContent`, `localStorage`, `sessionStorage`, the query cache or the mutation cache (tests in §21).
2. **List reads** never return `url` or `token` (contract §6.3); the table has no column or tooltip for them.
3. **Upload bytes**: `File` objects live only in component state; no `File` content, name or size is logged or placed in a query key; the batch response items are not persisted outside the query cache for the batch (gc after 5 minutes of inactivity; cleared on `Upload more files`).
4. **CSV**: the client does not build the report; it saves the server's `text/csv` blob (CSV-injection guard is server-side, GAP-SEC-04). The downloaded filename is client-set to `batch-<batchId>.csv` using a GUID-validated `batchId`.
5. **Error text** from the server (`health.lastError.summary`, `checks[].message`, `error.summary`, `reason`) is rendered as text only and is already redacted (contract §4.2, GAP-SEC-07); the client never expects provider error bodies and never parses `message` for data (typed `details` only, CLIENTPKG-012 §8.4).
6. **Permissions** per CLIENTPKG-012 §7.5; hidden is presentation only.
7. **Credentials in forms**: the connector form holds variable *names*, never secret values; fingerprints are shown only as read-only helper text.
8. **Pre-validation is advisory**: the client never treats its own check as authorization and always lets the server decide what is accepted.
9. **File type**: extension checks are for fast feedback only; content sniffing is the server's (GAP-SEC-05).

### 18. Validation Rules

- Sources list parameters: `page` positive integer; `kind` values from the catalogue's source `connectorId`s (unknown values are dropped from the URL); `state` in `Enabled|Disabled`; `health` in `Healthy|Degraded|Failed|Unknown`; invalid values are removed by a replace navigation.
- Source form: CLIENTPKG-012 §11.5 for name (1 to 80), description (0 to 500) and every schema rule; field definitions are in `Integrations-Connector-Config-Schemas.md`.
- Issue link form: name 1 to 80; supplierReference 0 to 120; expiresInMinutes integer 5 to 10 080; maxUses integer 1 to 100; maxFileSizeMb integer 1 to 100.
- Batch: pre-validation of §7.8 from `GET /upload-policy` and the source record (no constants); `dryRun` and `expandArchives` booleans (`expandArchives` only when the source's `allowArchiveExpansion` is true); `sourceConnectorId` GUID or omitted.
- Identifiers inserted into URLs pass through `encodeURIComponent`; `batchId`, `linkId`, `sourceId`, `syncRunId` are validated as GUIDs before use in a route or a download filename.

### 19. Audit Requirements

The client writes no audit events; it triggers these server audit actions, which the MSW handlers assert were requested exactly once per user action (contract §9.2): `integration.source.created|updated|deleted|enabled|disabled|tested|synced` (and `sync-completed` by the server), `integration.batch.submitted`, `integration.uploadlink.issued|revoked`. Every request carries `X-Correlation-Id`; every error shows the reference. A cancelled upload or test is shown as cancelled, never as success, and the lists are refetched because the server may have completed the action.

### 20. Test IDs

Convention and prefix ownership: CLIENTPKG-012 §7.8 Table 3 (format `int-<area>-<element>[-<qualifier>][-<id>]`; `<id>` is the full GUID; children of a repeated parent carry the parent id first). Declared in `types/testIds.ts`. The test panel and test dialog use the single `int-test-*` set of CLIENTPKG-012 §22; it is not repeated here. Generic `int-confirm-*`, `int-secret-*`, `int-drawer-*`, `int-table-*`, `int-menu-*` IDs also apply inside this package's dialogs and drawers.

| Area | IDs |
|---|---|
| Panel | `int-src-panel`, `int-src-heading`, `int-src-count`, `int-src-search`, `int-src-filter-type`, `int-src-filter-state`, `int-src-filter-health`, `int-src-filter-clear`, `int-src-add`, `int-src-batch`, `int-src-mobile-link`, `int-src-grid`, `int-src-pager`, `int-src-loading`, `int-src-empty`, `int-src-empty-add`, `int-src-empty-filtered`, `int-src-error`, `int-src-retry`, `int-src-refresh-banner` |
| Card | `int-src-card-<id>`, `int-src-card-title-<id>`, `int-src-card-builtin-<id>`, `int-src-card-pill-<id>`, `int-src-card-detail-<id>`, `int-src-card-lastsync-<id>`, `int-src-card-schedule-<id>`, `int-src-card-counters-<id>`, `int-src-card-notice-<id>`, `int-src-card-syncline-<id>`, `int-src-card-test-<id>`, `int-src-card-sync-<id>`, `int-src-card-edit-<id>`, `int-src-card-menu-<id>` (trigger), `int-src-card-menu-history-<id>`, `int-src-card-menu-documents-<id>`, `int-src-card-menu-enable-<id>`, `int-src-card-menu-disable-<id>`, `int-src-card-menu-delete-<id>` |
| Add/edit | `int-srcform-drawer`, `int-srcform-title`, `int-srcform-type`, `int-srcform-change-type`, `int-srcform-submit`, `int-srcform-cancel`, `int-srcform-retest-warning`, `int-srcform-mobile-conflict`, `int-srcform-show-mobile`, `int-srcform-created`, `int-srcform-created-test`, `int-srcform-created-enable`, `int-srcform-created-close`, `int-srcform-load-error`, `int-srcform-not-found` (form field IDs come from CLIENTPKG-012: `int-form-*`) |
| Confirm | `int-src-confirm-disable`, `int-src-confirm-delete` |
| History | `int-hist-drawer`, `int-hist-runs`, `int-hist-run-<runId>`, `int-hist-run-<runId>-status`, `int-hist-run-<runId>-toggle`, `int-hist-run-<runId>-error`, `int-hist-run-<runId>-items`, `int-hist-run-<runId>-item-<index>`, `int-hist-run-<runId>-item-<index>-outcome`, `int-hist-run-<runId>-item-<index>-reason`, `int-hist-run-<runId>-item-<index>-doc`, `int-hist-run-<runId>-filter-outcome`, `int-hist-empty`, `int-hist-error`, `int-hist-retry`, `int-hist-run-<runId>-items-empty`, `int-hist-run-<runId>-items-error` |
| Batch | `int-batch-drawer`, `int-batch-source`, `int-batch-limits`, `int-batch-policy-error`, `int-batch-policy-retry`, `int-batch-drop`, `int-batch-choose`, `int-batch-dryrun`, `int-batch-expand`, `int-batch-selection`, `int-batch-row-<index>`, `int-batch-row-<index>-check`, `int-batch-row-<index>-remove`, `int-batch-clear`, `int-batch-toomany`, `int-batch-submit`, `int-batch-cancel`, `int-batch-progress`, `int-batch-cancel-upload`, `int-batch-summary`, `int-batch-status`, `int-batch-outcomes`, `int-batch-out-<index>`, `int-batch-out-<index>-outcome`, `int-batch-out-<index>-reason`, `int-batch-out-<index>-doc`, `int-batch-filter-outcome`, `int-batch-download`, `int-batch-more`, `int-batch-for-real`, `int-batch-error`, `int-batch-retry`, `int-batch-source-disabled`, `int-batch-discard` |
| Links | `int-link-drawer`, `int-link-form`, `int-link-name`, `int-link-supplier`, `int-link-expires`, `int-link-custom`, `int-link-uses`, `int-link-size`, `int-link-issue`, `int-link-mobile-disabled`, `int-link-show-mobile`, `int-link-summary`, `int-link-table`, `int-link-row-<linkId>`, `int-link-row-<linkId>-status`, `int-link-row-<linkId>-revoke`, `int-link-filter-status`, `int-link-empty`, `int-link-error`, `int-link-retry`, `int-link-confirm-revoke` (secret panel IDs come from CLIENTPKG-012: `int-secret-*`) |

### 21. Test Plan

Tooling and `NOT RUN` rules are those of CLIENTPKG-012 §23 (Vitest, Testing Library, `user-event`, `msw` with typed fixtures, `jsdom`; no linter, no accessibility rule engine, no browser runner, no QR library). The batch upload tests use the shared `FakeXhr` and `makeFile` helpers (CLIENTPKG-012 §8.7): files are chosen by dispatching `change` on the uploader's hidden `input[type=file]`, progress is driven by `FakeXhr.emitUploadProgress`, and drag-and-drop is **not** simulated (human review step HR-03). Every suite states the acceptance criteria it proves (`AC-013-nn`, §22); `supplementary` suites prove none.

#### 21.1 Unit

| Suite | Behaviour proven | Proves |
|---|---|---|
| `sourceCardModel.test` | Schedule text for Interval, Manual, Disabled and an unknown mode; last-sync text; notice selection; button and menu visibility and disabled reasons for every claim combination and state, including built-in sources (no Delete) and the `Sync now` rule of §6 | AC-013-02, AC-013-07 |
| `resolveUploadLimits.test` | Limits come from the policy and the source record (`maxFilesPerRequest`, `maxFileSizeMb`, `fileTypes` narrowing, `allowArchiveExpansion`, archive limits) with the resolution order of §7.8; no constants are consulted; absent built-in record uses the policy and hides expansion | AC-013-11 |
| `preValidate.test` | Type (extension lower-cased from the last `.`, compared with dot-less lower-case policy entries; `REPORT.PDF` passes, `archive` with no extension fails), size (exactly the limit passes, +1 byte fails), empty, `zip` allowed only while expansion is on, count over max blocks without marking files | AC-013-11 |
| `syncTracker.test` | queued then running then terminal; `409` adopts `details.syncRunId`; missing `details` does not parse `message`; `currentSyncRunId` resume without a start toast; 60 s slow notice; 30-minute cap; fast then slow cadence; `404` stops tracking | AC-013-09 |
| `issueLinkSchema.test` | Each range boundary of §7.10; preset to minutes mapping | AC-013-13 |
| `pills.test` | Every row of §12.2 and an unknown value renders a neutral pill | AC-013-10, AC-013-13, AC-013-21 |
| `copy.sources.test` | Every key of §16 exists; aliases resolve to the canonical keys of CLIENTPKG-012 | supplementary |
| `sourceScans013.test` | Over the sources files: no colour literal (CLIENTPKG-012 §17 expression), no `qrcode` import or `<canvas>`, no `UPLOAD_LIMIT` identifier or numeric file-limit literal (`100`, `20`, `50` next to `files`/`MB`) in `utils/`, no connector id literal in `components/sources/**` | AC-013-03, AC-013-11, AC-013-18 |

#### 21.2 Component

| Suite | Behaviour proven | Proves |
|---|---|---|
| `SourcesTab.test` | Loading, empty (manage and read-only), empty filtered, error, partial, forbidden, offline/timeout, success; live-region count; page clamp after delete | AC-013-01, AC-013-15 |
| `SourceCard.test` | Exact content of §7.3 for a SharePoint, an S3, a `web-upload` and a built-in fixture; menu items and reasons; busy state; `View documents` absent while the flag is false | AC-013-01, AC-013-02, AC-013-07, AC-013-22 |
| `AddSourceFlow.test` | 11 picker entries; select opens the form for that schema; `Change type` prompt when dirty; create posts exactly `name`, optional `description`, `kind`, `configuration`, `credentials`; created step prompts a test; enable disabled until a passed result; enable posts; closing the created step never prompts; `409 INT-STATE-INVALID` for `mobile-upload` shows the banner and `Show mobile upload source`; a `400 INT-VALIDATION` with the message `Not permitted by your administrator's policy.` is shown verbatim on its field | AC-013-03, AC-013-04 |
| `EditSource.test` | Prefill including credentials and fingerprint; re-test warning only when `configDirty` on an Enabled source (name-only change shows none); saved-disabled toast and created step; `409 INT-VERSION-CONFLICT` keeps edits; `404` state; `PUT` carries `version` and never a different `kind` | AC-013-05 |
| `TestConnection.test` | Dialog runs `POST …/test`; renders through the shared panel (`int-test-*`); `reasonCode` and `reason` sentences from the 012 map; failed outcome is not an error; 429 countdown with canonical text; enable action after a pass | AC-013-06 |
| `DisableDelete.test` | Confirmation text names the source and uses the exact copy; delete disabled with `canon.deleteDisabled` while Enabled and absent for built-in sources; server errors inline; focus return and the heading fallback after deletion | AC-013-08 |
| `SyncNow.test` | 202 then queued then running then success toast with counts using `GET …/sync-runs/{id}`; partial and failed toasts; 409 in-progress follows `details.syncRunId`; resume after reload from `currentSyncRunId`; polling stops on terminal and on unmount; list invalidated | AC-013-09 |
| `SyncHistory.test` | Runs table with `error.summary`; expand loads items; `outcome` filter sent as a single value; reason sentences from the 012 map; document link; polling only while a run is active; unique per-run item test IDs; drawer states | AC-013-10, AC-013-15 |
| `BatchUpload.test` | Source select incl. default and built-in; limits line from policy; `Checking limits…` and policy-error states block upload with no fallback; pre-validation rows and count block; `Expand .zip archives` shown only with `allowArchiveExpansion`; multipart body has repeated `files` and only the shown flags; progress via `FakeXhr`; cancel aborts; result summary for normal and dry run; outcome pills; CSV download via blob with `batch-<id>.csv` for both normal and dry runs; `409 INT-STATE-INVALID` banner; discard prompt; `Upload for real` | AC-013-11, AC-013-12 |
| `UploadLinks.test` | Issue form validation boundaries; body exact keys; panel shows url, `Copy link`, expiry meta and no QR; acknowledgement gating; list rows and pills; revoke confirmation and success; no url or token in the list DOM; `409 INT-STATE-INVALID` banner | AC-013-04, AC-013-13 |
| `OneTimeLink.security.test` | After dismissal: `document.body.textContent`, `localStorage`, `sessionStorage`, `document.cookie`, query cache and mutation cache contain neither `url` nor `token`; `console` spies never receive them | AC-013-14 |
| `a11y.sources.test` | Testing Library role and name queries: grid and list semantics, unique card button names, dialog and drawer labels and initial focus, `Details` toggles `aria-expanded`, progress bar attributes, live regions; focus enter and return incl. the heading fallback; keyboard-only completion of add, test, enable and disable | AC-013-20 |

#### 21.3 Route

| Suite | Behaviour proven | Proves |
|---|---|---|
| `sourcesRoute.test` | `/integrations` default and `?tab=sources` load the tab; deep link with `kind`, `state`, `health`, `q`, `page`; invalid values dropped; tab switch drops the filters; no `edit`, `drawer` or `dialog` parameter is ever written | AC-013-17 |
| `sourcesPermissions.test` | Each claim combination shows exactly the controls of CLIENTPKG-012 §7.5 for this tab | AC-013-16 |

#### 21.4 Contract / MSW-level API

| Suite | Behaviour proven | Proves |
|---|---|---|
| `sources.contract.test` | Fixtures typed `satisfies` the §9 models; list query string `page=1&pageSize=24&sort=name:asc` plus repeatable `kind`, `state`, `health`, `q`; `PUT` carries `version`; unknown response members ignored; an unknown enum value renders neutrally | AC-013-01, AC-013-21 |
| `sourcesErrors.contract.test` | 400, 401, 403, 404, 409 (every code of the §8 table incl. `details`), 429, 500, network, timeout for each mutation produce the §13 surfaces | AC-013-15, AC-013-21 |
| `batch.contract.test` | `GET /upload-policy`, 202 body and GET status shape, paging by `page`/`pageSize`, report is `text/csv` and works for a dry-run batch | AC-013-11, AC-013-21 |
| `uploadLinks.contract.test` | Issue response parsed; list items lack `url` and `token` and carry `supplierReference` and `createdAtUtc`; revoke `204` | AC-013-13, AC-013-21 |
| `reasonMap.contract.test` | Every ingestion code of contract §10.3 (incl. `EGRESS_BLOCKED`, `SCAN_UNAVAILABLE`) renders the sentence of CLIENTPKG-012 §18.5; an unmapped code renders `Could not process this file.` | AC-013-10 |

#### 21.5 Named human review steps (not automatable with the installed tools)

Recorded in the task evidence with screenshots attached to the pull request (TF-03); never recorded as passes. HR-01 to HR-04 are defined in CLIENTPKG-012 §23.6 and apply to this tab's screens (HR-01 layout at 1280 and 1024 px, HR-02 light and dark and contrast, HR-03 drag-and-drop and the real file dialog for the batch uploader, HR-04 screen reader pass of the card grid, a drawer form and the batch result).

| ID | Step |
|---|---|
| HR-13-01 | In a real browser, issue a mobile upload link, copy it with `Copy link`, dismiss the panel, and confirm the link cannot be seen again anywhere in the visible page or in the browser's Local Storage, Session Storage and Cookies panels |
| HR-13-02 | Against a real server when available: batch-upload a mixed set (valid file, unsupported type, oversize file, a `.zip` on a source with `allowArchiveExpansion`) and compare the outcome table with the downloaded CSV; record `NOT RUN` if no server is available |

### 22. Acceptance Criteria

IDs use the form `AC-013-nn`; no suite is named with that form. Each is observable by the named suite or command.

| ID | Criterion | Proof |
|---|---|---|
| AC-013-01 | The tab renders one `article` card per source returned inside `div.grid.c3` with the exact meta text of §7.3; the list request is `GET /integrations/sources?page=1&pageSize=24&sort=name:asc` by default and carries `q`, repeatable `kind`, `state`, `health` when set | `SourceCard.test`, `SourcesTab.test`, `sources.contract.test` |
| AC-013-02 | Pill text and class match contract §2.2 for Disabled, Active (healthy and unknown), Degraded, Error; schedule text covers `Interval`, `Manual`, Disabled and unknown modes | `sourceCardModel.test`, `SourceCard.test` |
| AC-013-03 | `+ Add source` shows 11 source entries; choosing one renders its form from the catalogue schema with no connector-specific code; create sends exactly `name`, optional `description`, `kind`, `configuration`, `credentials`; the created step appears and `Enable source` is disabled until a passed test | `AddSourceFlow.test`, `sourceScans013.test` |
| AC-013-04 | `409 INT-STATE-INVALID` is handled for a second `mobile-upload` source, for issuing a link while the mobile source is Disabled, and for a batch naming a Disabled source, each with the exact banner of §13 and the recovery action | `AddSourceFlow.test`, `UploadLinks.test`, `BatchUpload.test` |
| AC-013-05 | Edit sends `version`; `409 INT-VERSION-CONFLICT` shows the CLIENTPKG-012 banner and keeps edits; the re-test warning appears only when configuration or credentials changed on an Enabled source; the saved-disabled toast and test prompt follow | `EditSource.test` |
| AC-013-06 | Test connection renders `checks[]` in order through the shared panel, stops at the first failure, shows the `reasonCode` sentence, never treats `outcome: "Failed"` as an HTTP error, and applies the 429 countdown | `TestConnection.test` |
| AC-013-07 | `Enable` is disabled with `canon.enableDisabled` while `requiresTest`; `Delete` is disabled with `canon.deleteDisabled` while Enabled and absent for built-in sources; `Sync now` is rendered for `canManage` and `capabilities.pull`, disabled with `Enable the source to sync` when Disabled and `Sync in progress` while a run is tracked; every other unavailable control is hidden | `sourceCardModel.test`, `SourceCard.test` |
| AC-013-08 | Disable and Delete confirmations name the source with the exact copy; server errors appear inside the dialog with a Reference | `DisableDelete.test` |
| AC-013-09 | `Sync now` triggers `POST …/sync`, polls `GET …/sync-runs/{syncRunId}` at 2 s then 5 s, stops at a terminal status, shows the outcome toast with counts, refreshes the card, follows `errors[0].details.syncRunId` on `409`, and resumes from `currentSyncRunId` after a reload | `SyncNow.test`, `syncTracker.test` |
| AC-013-10 | Sync history lists runs and items, filters by a single `outcome`, shows `error.summary`, and shows the 012 reason sentence for every item with a reason; per-run item test IDs are unique | `SyncHistory.test`, `reasonMap.contract.test`, `pills.test` |
| AC-013-11 | Batch upload pre-validates from `GET /upload-policy` and the source record with no constants; blocks over-limit counts; marks unsupported, oversize and empty files `Not sent` and does not send them; shows `Expand .zip archives` only when `allowArchiveExpansion` is true; sends `expandArchives` only when shown; downloads `batch-<batchId>.csv` for normal and dry runs | `resolveUploadLimits.test`, `preValidate.test`, `BatchUpload.test`, `batch.contract.test`, `sourceScans013.test` |
| AC-013-12 | The batch flow shows determinate progress from `FakeXhr` events, `Checking files…` after the last byte, cancel before the last byte, the summary text for normal and dry runs, per-file outcomes with reason sentences, and the `Upload for real` action after a dry run | `BatchUpload.test` |
| AC-013-13 | Issuing a link shows the URL once with `Copy link`, expiry and uses and no QR code; the list shows status, uses and expiry; revoke asks for confirmation | `UploadLinks.test`, `uploadLinks.contract.test`, `issueLinkSchema.test`, `pills.test` |
| AC-013-14 | After dismissing the link panel, the `url` and `token` appear in no DOM text, storage, cookie, query cache, mutation cache or console call | `OneTimeLink.security.test` |
| AC-013-15 | Every state row of §13 renders its exact text and recovery action | `SourcesTab.test`, `SyncHistory.test`, `sourcesErrors.contract.test` |
| AC-013-16 | Controls follow the claims: without `Integration.Manage` no Add, Edit, Enable, Disable, Delete, Sync now, Issue or Revoke; without `Integration.Test` no Test connection; without the upload permission no Batch upload | `sourcesPermissions.test` |
| AC-013-17 | URL state is exactly `tab` plus `q`, `kind`, `state`, `health`, `page`; drawers and dialogs never write the URL | `sourcesRoute.test` |
| AC-013-18 | The sources feature files contain no colour literal, no QR dependency or `<canvas>`, and no upload-limit constant; the colour diff command of CLIENTPKG-012 §17 prints nothing | `sourceScans013.test`; the recorded diff command output |
| AC-013-19 | `tsc -b && vite build` and `vitest run` pass with counts recorded; `python .agent/tools/harness.py gate run --lane inner` output is recorded | The recorded command outputs |
| AC-013-20 | Roles, accessible names, `aria-*` states, live regions, focus entry and return, and keyboard-only operation are present as §14 states, as far as Testing Library can observe them | `a11y.sources.test` |
| AC-013-21 | Every route of §8 is requested with the contract method, path, query and body keys; fixtures typed `satisfies` the §9 models; unknown response members are ignored; unknown enum values render neutrally | `sources.contract.test`, `sourcesErrors.contract.test`, `batch.contract.test`, `uploadLinks.contract.test` |
| AC-013-22 | `View documents` is absent while `REPOSITORY_SOURCE_FILTER_AVAILABLE` is `false` | `SourceCard.test` |

### 23. Contract gaps found

After the contract amendment. **Resolved** items are closed by the amended contract; **Open** items remain.

| ID | Gap | Status and resolution applied | Confirm with |
|---|---|---|---|
| GAP-013-01 | Test result lacked `reason`, `message`, `reasonCode` | **Resolved by contract §4.2** (shared `TestResultDto` in CLIENTPKG-012) | n/a |
| GAP-013-02 | No `currentSyncRunId` for cross-session progress | **Resolved by contract §4.2**; the tracker resumes from it (§7.6) | n/a |
| GAP-013-03 | No sync-run get-by-id | **Resolved by contract §4.2**; polling uses `GET …/sync-runs/{syncRunId}` | n/a |
| GAP-013-04 | `syncRunId` only in free-text `message` | **Resolved by contract C-04**: `errors[0].details.syncRunId`, read with `detailsOf` | n/a |
| GAP-013-05 | Cross-session discovery | **Resolved** with GAP-013-02 | n/a |
| GAP-013-06 | `schedule.mode` values | **Resolved by contract §4.1** (`Interval`, `Manual`) | n/a |
| GAP-013-07 | `SyncRunDto.error` shape | **Resolved by contract §4.2** (`{ code, summary, atUtc }`) | n/a |
| GAP-013-08 | `outcome` filter single or repeatable | **Resolved by contract §4.2** (single-valued) | n/a |
| GAP-013-09 | Default source kind for batch | **Resolved by contract §8.1** (the built-in `batch-upload` source) | n/a |
| GAP-013-10 | File-type whitelist not published | **Resolved by contract §8.1** (`GET /upload-policy`); no constants | n/a |
| GAP-013-11 | `expandArchives` availability | **Resolved**: shown only when the source's `allowArchiveExpansion` is true (Connector Config Schemas, batch-upload) | n/a |
| GAP-013-12 | Batch GET paging metadata | **Resolved by contract §8.1** (`total` counts submitted files or archive entries; page count `ceil(total/100)`) | n/a |
| GAP-013-13 | Dry-run report | **Resolved by contract §8.1** (the record is stored; the report works) | n/a |
| GAP-013-14 | Upload link list fields | **Resolved by contract §6.3** (`supplierReference`, `createdAtUtc` present) | n/a |
| GAP-013-15 | Built-in sources | **Resolved by contract §4.2 and SR-06** (`isBuiltIn`, listed, not deletable) | n/a |
| GAP-013-16 | Disabled upload sources | **Resolved by contract §4.2** (`409 INT-STATE-INVALID`); the select still offers only Enabled sources | n/a |
| GAP-013-17 | The connector configuration key that narrows upload extensions (`fileTypes`) and the exact archive limit keys (`archiveMaxEntries`, `archiveMaxExpandedMb`, `archiveMaxRatio`) are taken from Connector Config Schemas, not from the contract | **Open.** `resolveUploadLimits` reads them when present and falls back to the policy; verify the key names at the Context Gate against the final schemas document | Server contract owner |
| GAP-013-18 | Whether `SyncRunDto.finishedAtUtc` is null for a Queued or Running run (the contract example shows a timestamp) | **Open.** Modelled nullable; the Duration column shows `Running` for non-terminal runs | Server |
| GAP-013-19 | Browsers cannot read `Content-Disposition` because C-11 exposes only `Retry-After` and `X-Correlation-Id` | **Open.** The client names the CSV itself (`batch-<batchId>.csv`) | Server |
| GAP-013-20 | The repository documents query-key factory (for invalidation after sync or batch) is not known | **Open.** Confirmed at the Context Gate; until then only `sources.lists()` is invalidated | Context Gate |

### 24. Definition of Done

- [ ] Every acceptance criterion `AC-013-01` to `AC-013-22` is met and evidenced by its named suite or recorded command output; every suite in §21 maps to a criterion or is marked supplementary
- [ ] CLIENTPKG-012 is merged and no shared component, key, copy string, reason map, test panel or helper was duplicated here (`sourceScans013.test` and a review of imports)
- [ ] The Context Gate confirmed: the repository documents query-key factory, `AppUploader` and `AppDialog` props, the configuration key names of GAP-013-17
- [ ] Human review steps HR-01 to HR-04 (CLIENTPKG-012 §23.6) and HR-13-01, HR-13-02 are performed and recorded, or explicitly recorded as not done (never as passed)
- [ ] No secret, token or link `url` appears in source, logs, fixtures or snapshots (link fixtures use an obviously fake value)
- [ ] No existing public contract changed; CLIENTPKG-006 and 011 are untouched
- [ ] `tsc -b && vite build` and `vitest run` pass with results recorded (TF-08)
- [ ] Branch `IDP-<ID>`, commit `<ID>: <summary>`, PR title `Feature(<ID>): …`, PR body from `.agent/pr-templates/` as is

### 25. Follow-On Readiness

- The repository source badge and filter amendments (CLIENTPKG-006 and 011) can proceed independently; flipping `REPOSITORY_SOURCE_FILTER_AVAILABLE` to `true` activates the `View documents` menu item.
- CLIENTPKG-014 reuses the shared `TestResultPanel` and the confirmation copy pattern from CLIENTPKG-012; it follows this package (CLIENTPKG-012 §4).
- CLIENTPKG-016 consumes the issued link: the URL format `…/m/upload/<linkId>#t=<token>` is produced by the server; this package displays it unchanged.
- QR code for the issued link: optional follow-up task after a dependency decision (TD-03).
- Hardening wave: a reconciliation view and a connector health dashboard can reuse `integrationsKeys.sources.health(id)` (route and key already defined, unused in Phase 1).
