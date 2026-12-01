# Email and folder intake implementation guide, server (bold-idp-server) — Part 10 of 10: Setup guide and behaviour specs

Read `README.md` in this folder first. Do the files below in order. Do not change any file that is not listed.

The administrator setup guide and the S-009C / S-009D behaviour specs. After creating them, add an Implementation Log row with your task id to both spec files (see README).

| # | File | Action | Lines |
|---|---|---|---|
| 1 | `docs/integrations/email-sign-in-setup.md` | CREATE | 144 |
| 2 | `openspec/specs/integrations/S-009C/spec.md` | CREATE | 188 |
| 3 | `openspec/specs/integrations/S-009D/spec.md` | CREATE | 124 |

---

### 1. CREATE `docs/integrations/email-sign-in-setup.md`

New file. Write the content below exactly, every line, nothing changed. Expected length: **144 lines**.

~~~~markdown
# Email sources: real Microsoft 365 and Gmail sign-in setup

Spec: `openspec/specs/integrations/S-009C/spec.md` (v1.1). This guide turns on the real sign-in popups and the 5-minute background
mailbox checks. Without it the server runs in **Fake** mode: simulated sign-in and simulated mailboxes.

## 1. How it works

1. In Integrations > Email sources, the admin clicks **Sign in with Microsoft** or **Sign in with Google**. A popup opens.
2. The server sends the popup to Microsoft or Google. The admin signs in and approves access there; Bold IDP never sees the password.
3. Microsoft or Google redirects the popup to the server callback. The server exchanges the code for an access token and a
   **refresh token**, reads the account's email address, and stores the refresh token **encrypted**.
4. The background job checks each source every 5, 15 or 60 minutes, using the refresh token. **No browser is needed after sign-in.**
5. If the refresh token is rejected (password changed, access revoked, admin policy), the source shows **Needs attention**.
   An admin clicks **Sign in again**.

## 2. Server URL and redirect URIs

Pick the public base URL of the API server. Development default: `https://localhost:56432` (the client's default API URL).
The redirect URIs are:

| Provider | Redirect URI |
|---|---|
| Microsoft | `{server}/api/v1/email-sources/oauth/microsoft/callback` |
| Google | `{server}/api/v1/email-sources/oauth/google/callback` |

Register **exactly** these (scheme, host, port and path must match). Add one per environment (dev, test, production).

## 3. Microsoft 365 (Microsoft Entra ID)

1. Sign in to the [Microsoft Entra admin center](https://entra.microsoft.com) > **Identity > Applications > App registrations > New registration**.
2. Name: `Bold IDP Email Intake`.
3. Supported account types: **Accounts in any organizational directory (Multitenant)** so customer tenants can sign in.
   For your own tenant only, choose single tenant and set `Tenant` (below) to your tenant id.
4. Redirect URI: platform **Web**, value `https://localhost:56432/api/v1/email-sources/oauth/microsoft/callback`. Register.
5. Copy the **Application (client) ID**.
6. **Certificates & secrets > New client secret**. Copy the secret **value** (shown once). Note the expiry date and plan its rotation.
7. **API permissions > Add a permission > Microsoft Graph > Delegated permissions**, add:
   `openid`, `email`, `profile`, `offline_access`, `User.Read`, `Mail.ReadWrite`, `Mail.ReadWrite.Shared`.
8. Many organisations block user consent. A tenant admin clicks **Grant admin consent for <tenant>** (or approves the
   consent prompt the first time). Each customer tenant needs this once.
9. Shared mailboxes: the account that signs in needs **Full Access** to the shared mailbox (Exchange admin center >
   Recipients > Mailboxes > the shared mailbox > Delegation).

## 4. Gmail / Google Workspace (Google Cloud)

1. [Google Cloud console](https://console.cloud.google.com) > create or choose a project.
2. **APIs & Services > Library > Gmail API > Enable**.
3. **APIs & Services > OAuth consent screen** (Google Auth Platform > Branding / Audience):
   - **Internal**: only users of your own Google Workspace domain. No verification needed. Best for your own use and testing.
   - **External**: any Google account. While in **Testing**, add up to 100 test users, and refresh tokens **expire after 7 days**
     (sources then need **Sign in again** weekly). To publish, Google requires **app verification** and, because
     `gmail.modify` is a restricted scope, a yearly **security assessment (CASA)**. Start this early; it takes weeks.
4. Data access / scopes: add `openid`, `.../auth/userinfo.email` and `https://www.googleapis.com/auth/gmail.modify`.
5. **Credentials > Create credentials > OAuth client ID**, type **Web application**.
   Authorized redirect URI: `https://localhost:56432/api/v1/email-sources/oauth/google/callback`. Create.
6. Copy the **Client ID** and **Client secret**.
7. On the consent screen users must leave the Gmail permission ticked. If they untick it, Bold IDP refuses the sign-in and asks again.

## 5. Configure the server

Secrets never go in `appsettings.json` or source control. In development use user-secrets (the API project already has a `UserSecretsId`):

```powershell
cd D:\Bold-IDP\source\bold-idp-server
dotnet user-secrets --project src/BoldIdp.Api set "EmailIntake:ConnectorMode" "Live"
dotnet user-secrets --project src/BoldIdp.Api set "EmailIntake:OAuth:RedirectBaseUrl" "https://localhost:56432"
dotnet user-secrets --project src/BoldIdp.Api set "EmailIntake:OAuth:Microsoft:ClientId" "<application id>"
dotnet user-secrets --project src/BoldIdp.Api set "EmailIntake:OAuth:Microsoft:ClientSecret" "<secret value>"
dotnet user-secrets --project src/BoldIdp.Api set "EmailIntake:OAuth:Google:ClientId" "<client id>.apps.googleusercontent.com"
dotnet user-secrets --project src/BoldIdp.Api set "EmailIntake:OAuth:Google:ClientSecret" "<client secret>"
```

In other environments set the same keys as environment variables (`EmailIntake__OAuth__Google__ClientSecret`, ...) or from a
key vault. Optional keys:

| Key | Default | Meaning |
|---|---|---|
| `EmailIntake:ConnectorMode` | `Fake` | `Live` turns on real sign-in and mailbox access |
| `EmailIntake:OAuth:Microsoft:Tenant` | `organizations` | `organizations` (work accounts), `common`, or a tenant id |
| `EmailIntake:Storage:Mode` | `File` in Live, `Memory` in Fake | Where sources and sign-ins are kept |
| `EmailIntake:Storage:Path` | `%LOCALAPPDATA%\BoldIdp\email-intake` | Folder for `sources.json`, `connections.json` and the `keys` folder |
| `EmailIntake:TickSeconds` | `30` | How often the scheduler looks for due sources |
| `Cors:AllowedOrigins` | dev ports | The client origin must be listed, or sign-in is refused |

The client needs no secrets. It reads `GET /api/v1/email-sources/settings` and shows real sign-in buttons in Live mode.

## 6. Storage and encryption

- `sources.json`: source settings (no secrets). `connections.json`: signed-in accounts with the refresh token encrypted by
  ASP.NET Core Data Protection. The key ring is in `{Storage:Path}\keys` (protected with DPAPI on Windows).
- Back up the whole folder together. Losing `keys` makes saved sign-ins unreadable: sources show **Needs attention** and need **Sign in again**.
- Give only the app's service account access to the folder.
- Production: move the key ring to a key vault or shared store, and move sources/connections to a database (follow-up task).
- Email activity is still kept in memory and is cleared on restart.

## 7. Keep the background checks running

The checks run inside the API process, not in the browser. The process must stay up:

- **IIS**: application pool **Start Mode = AlwaysRunning**, **Idle Time-out = 0**, and the site's **Preload Enabled = True**
  (Application Initialization feature). Otherwise IIS stops the app after 20 idle minutes and checks stop.
- **Windows service / Docker / Kubernetes**: keep one instance running (restart policy *always*).
- **One instance only** for now: the poll lock and the sign-in state are in memory. Running several instances needs a shared
  lock and state store (follow-up task) or two servers could import the same email.

## 8. Try it

1. Restart the API. `GET /api/v1/email-sources/settings` returns `"connectorMode":"Live"` and `true` for each configured provider.
2. Open the client > Integrations > **Open Email sources** > **Add email source**, choose a type, click **Sign in with ...**.
3. Approve access in the popup. The dialog shows **Connected** with your address and loads your folders or labels.
4. **Test connection**, then **Save and start**. Send yourself an email with a PDF attachment and wait up to the chosen interval.
5. The email appears under **Email activity** and the document in Documents (source "Email").

## 9. Troubleshooting

| Symptom | Cause and fix |
|---|---|
| "Your browser blocked the sign-in window" | Allow pop-ups for the client site |
| `AADSTS50011` / `redirect_uri_mismatch` | The redirect URI in Entra or Google differs from `{RedirectBaseUrl}/api/v1/...`. Match it exactly |
| `AADSTS65001` / "Need admin approval" | A tenant admin must grant consent (section 3, step 8) |
| "did not grant offline access" | Google: remove the app at myaccount.google.com > Security > Third-party access, then sign in again |
| "needs permission to read and change mail" | The Gmail or Mail.ReadWrite permission was unticked; sign in again and allow it |
| Google sources need sign-in every week | Consent screen is External in Testing; use Internal or complete verification |
| "No permission ... Shared mailboxes need Full Access" | Grant the signed-in user Full Access to the shared mailbox |
| "This client origin is not allowed" | Add the client URL to `Cors:AllowedOrigins` |
| Checks stop after a while on IIS | See section 7 |

## Watched folders (S-009D)

Watched folders need no sign-in. The administrator only tells the server which local folders it may read:

```json
"FolderIntake": {
  "AllowedRoots": [ "D:\\BoldIdpIntake" ]
}
```

or as an environment variable: `FolderIntake__AllowedRoots__0=D:\BoldIdpIntake`. Restart the server after a change.

1. Create the root folder (for example `D:\BoldIdpIntake`) and the folders scanners save into below it.
2. Give the account the server runs as (IIS app pool identity or service account) **Modify** rights on the root, so imported files can be moved to `Processed` or deleted.
3. In Bold IDP open **Integrations > Open Watched folders > Add watched folder**, click **Browse…**, pick the folder, then **Test folder** and **Save and start**.

Only PDF, JPG and PNG files are imported (up to `FolderIntake:MaxFileSizeMb`, default 100 MB). Network shares are not supported yet.
~~~~

### 2. CREATE `openspec/specs/integrations/S-009C/spec.md`

New file. Write the content below exactly, every line, nothing changed. Expected length: **188 lines**.

~~~~markdown
# S-009C Email Sources (Microsoft 365 and Gmail intake)

Spec format: leaf-v3
Specification ID: S-009C
Domain: integrations
Repository: server (client counterpart: bold-idp `openspec/specs/integrations/S-009C/spec.md`)
Work item: IDP-0000 (placeholder, replace with the ADO id before commit)
Status: DRAFT. v1.0 fake connectors; v1.1 real Microsoft 365 and Gmail sign-in (Live mode)
Version: 1.1
Depends on: ST-001 Default Tenant, document upload pipeline (UploadDocumentCommand), S-009 Integrations

Source documents: `RequirementsForSourceMail.docx` (Microsoft 365 and Gmail requirements), review "Email intake: consolidated problems and suggestions", UI template `Bold IDP - Email integration (updated).html`.

## 1. Scope

In scope (this slice):
- Email source configuration for two types: Microsoft 365 (Outlook, Graph) and Gmail / Google Workspace (Gmail API).
- CRUD, pause, resume, reconnect ("sign in again"), test connection and folder/label listing.
- Scheduled polling per source (5 minutes, 15 minutes, 1 hour) by a hosted service.
- Import of PDF, JPG and PNG attachments through the existing upload pipeline (`UploadDocumentCommand`, `SourceSystem = "Email"`).
- Filters: sender allow-list, subject contains, only unread.
- After-import actions with the dynamic availability rule.
- Failure handling: retry count, then move to the failure folder or label.
- Email activity log (imported, skipped, failed, with reason).
- Mailbox access behind `IMailboxConnector`. This slice ships an in-memory fake connector for both types.

Out of scope (follow-ups, each a new task):
- Real Microsoft Graph and Gmail OAuth, token refresh and secure token storage. Blocked by the placeholder authentication and the missing secrets store.
- Service account, domain-wide delegation, Graph application permissions.
- Email body import, DOCX/TIFF, dedicated forwarding address, IMAP.
- Persistent storage (EF Core). Repositories are in-memory like the rest of the server today.
- Email provenance (sender, subject) on the document record. `UploadDocumentRequest` has no field for it; adding one is a contract change.
- SPF/DKIM/DMARC checks, malware scanning.

## 2. Domain model

`EmailSource` (aggregate, tenant scoped):

| Field | Rule |
|---|---|
| Name | Required, max 100 characters |
| Type | `Microsoft365` or `Gmail` |
| Account | Signed-in account. Required |
| MailboxAddress | Microsoft 365 only. Required, valid email. User or shared mailbox |
| Folder | Folder (Microsoft 365) or label (Gmail) to watch. Default `Inbox` |
| AllowedSenders | Optional list. Empty accepts every sender |
| SubjectContains | Optional |
| OnlyUnread | Default true |
| IgnoreInlineImages | Default true (Proposed) |
| AfterImport | See §3 |
| ImportedFolder | Required when the action moves the email (Microsoft 365 only) |
| FailedFolder | Always required (Proposed). Must differ from ImportedFolder |
| MaxRetries | 1, 3 or 5. Default 3 (Proposed) |
| PollInterval | 5, 15 or 60 minutes. Default 5 |
| Enabled | Paused when false |
| ConnectionError | Set when sign-in or mailbox access fails. Status becomes NeedsAttention |
| LastCheckedOn | Time of the last poll |

Status is derived: `Paused` when not enabled, else `NeedsAttention` when ConnectionError is set, else `Active`.

`EmailActivity`: source, received time, from, subject, attachment count, result (`Imported`, `Skipped`, `Failed`), detail, imported document ids.

## 3. After-import actions

| Type | Only unread on | Only unread off |
|---|---|---|
| Microsoft 365 | MarkReadAndMove (default), MarkRead, Move, MoveToDeletedItems | Move, MoveToDeletedItems |
| Gmail | MarkReadAndArchive (default), MarkRead, Archive, MoveToTrash | Archive, MoveToTrash |

- An action not valid for the type and unread setting is rejected with 400 (`afterImport`).
- MarkReadAndMove and Move need ImportedFolder.
- Delete never deletes permanently: Microsoft 365 moves to Deleted Items, Gmail moves to Trash.

## 4. Processing rules

1. The scheduler runs every `EmailIntake:TickSeconds` (default 30). A source is polled when it is enabled, has no ConnectionError and `LastCheckedOn + PollInterval <= now`.
2. One poll per source at a time (`IEmailSourceLock`). A second poll of the same source is skipped.
3. Missing credentials or an authentication failure set ConnectionError. Polling stops until reconnect.
4. Messages come from the watched folder. With OnlyUnread, read messages are ignored.
5. Sender filter: comma separated, case-insensitive. `*@domain` and `@domain` match a domain. Anything else is an exact address match.
6. Subject filter: case-insensitive substring.
7. A message filtered out is recorded once as `Skipped` and left untouched in the mailbox.
8. Attachments: PDF, JPG/JPEG, PNG by extension or content type. Other types are skipped and named in the activity detail. With IgnoreInlineImages, inline images and images under 10 KB are skipped.
9. A message with no importable attachment is recorded once as `Skipped` and left untouched.
10. Each importable attachment is sent to `UploadDocumentCommand`. Attachments already imported for a message are not sent again on retry.
11. The after-import action runs only after all attachments of the message are imported.
12. When an attachment fails, the message stays in place and is retried on the next poll. After MaxRetries failed polls the message is moved to FailedFolder and recorded as `Failed`.
13. Phase 1 state (retry counts, imported attachment keys, skipped markers) is in memory. A restart can import a message again.

## 5. API

Base: `/api/v1/email-sources`. Permissions: `Integrations.Read` for GET, `Integrations.Manage` for everything else.

| Method | Path | Result |
|---|---|---|
| GET | `/` | `EmailSourceDto[]` |
| GET | `/{id}` | `EmailSourceDto` or 404 |
| POST | `/` | 201 `EmailSourceDto`; 400 problem with `errors[{field,message}]` |
| PUT | `/{id}` | 200 `EmailSourceDto`; 400; 404 |
| DELETE | `/{id}` | 204; 404. Removes stored credentials. Mailbox untouched |
| POST | `/{id}/pause` | 200 |
| POST | `/{id}/resume` | 200 |
| POST | `/{id}/reconnect` | 200. Body `{ account }`. Clears ConnectionError |
| POST | `/test` | 200 `{ succeeded, checks[{name, passed, detail}] }` |
| GET | `/folders?type=&account=` | `string[]` |
| GET | `/activity?sourceId=&page=&pageSize=` | `{ items, page, pageSize, total }`, newest first, page size max 100 |
| POST | `/{id}/simulated-messages` | Development only (`EmailIntake:AllowSimulatedMail`). Puts a message in the fake mailbox |

`EmailSourceDto` fields: id, name, type, account, mailboxAddress, folder, allowedSenders, subjectContains, onlyUnread, ignoreInlineImages, afterImport, importedFolder, failedFolder, maxRetries, pollIntervalMinutes, enabled, status, connectionError, lastCheckedOn, createdOn, updatedOn. Credentials are never returned.

## 6. Security
- Tenant from `ITenantProvider` (ST-001). Every repository call is tenant filtered.
- Refresh tokens are stored with the mailbox connection (`IMailboxConnectionStore`), encrypted at rest in Live mode, never on the source, never logged, never returned.
- Simulated mail endpoint returns 404 unless enabled in configuration.

## 7. Acceptance criteria
- AC-01 Create, read, update, delete, pause, resume and reconnect work through the API.
- AC-02 Name over 100 characters, missing account, missing Microsoft 365 mailbox, missing failure folder, same imported and failure folder, retries outside 1/3/5 and intervals outside 5/15/60 are rejected with field errors.
- AC-03 After-import actions follow §3 for both types and both unread settings.
- AC-04 PDF, JPG and PNG attachments are imported with SourceSystem "Email"; other types are skipped and named.
- AC-05 Inline and small images are skipped when IgnoreInlineImages is on.
- AC-06 Sender and subject filters follow §4.5 and §4.6; filtered messages are logged once and left in the mailbox.
- AC-07 The after-import action runs only after all attachments are imported.
- AC-08 A failing message is retried, then moved to the failure folder after MaxRetries and logged as Failed.
- AC-09 A retried message does not import an attachment twice.
- AC-10 Authentication failure sets NeedsAttention and stops polling until reconnect.
- AC-11 Paused sources and sources not yet due are not polled; one poll per source at a time.
- AC-12 Read endpoints need Integrations.Read, write endpoints need Integrations.Manage.
- AC-13 Credentials never appear in API responses.

## 8. Test map
- Unit: `tests/BoldIdp.UnitTests/EmailIntake/EmailSourceRulesTests.cs` (AC-02, AC-03), `EmailFilterTests.cs` (AC-05, AC-06), `EmailIntakeProcessorTests.cs` (AC-04 to AC-11).
- Integration: `tests/BoldIdp.IntegrationTests/EmailSourcesApiTests.cs` (AC-01, AC-02, AC-12, AC-13).

# v1.1 Real sign-in (Live mode)

## 1. Modes
- `EmailIntake:ConnectorMode` = `Fake` (default) or `Live`. Fake keeps the v1.0 behaviour. Live uses real sign-in and mailbox APIs.
- `GET /api/v1/email-sources/settings` returns `{ connectorMode, providers: { Microsoft365, Gmail } }` so the client can label simulated mode.
- Simulated messages are refused in Live mode.

## 2. Storage
- `EmailIntake:Storage:Mode` = `File` (default in Live) or `Memory` (default in Fake).
- File: `sources.json` (no secrets) and `connections.json` (refresh token encrypted with ASP.NET Core Data Protection, purpose
  `BoldIdp.EmailIntake.RefreshTokens.v1`), key ring in `{path}/keys`, DPAPI-protected on Windows. Writes are atomic.
- Activity log stays in memory.

## 3. Popup sign-in (OAuth 2.0 authorization code + PKCE, server side)
| Method | Path | Rule |
|---|---|---|
| POST | `/oauth/{microsoft\|google}/start` | Manage. Body `{ clientOrigin }`, must be in `Cors:AllowedOrigins`. Returns `{ authorizationUrl, state }` |
| GET | `/oauth/{provider}/callback` | Anonymous; protected by single-use state (10 minutes). Exchanges the code, checks the mail scope and a refresh token were granted, stores the connection, returns a page that posts `{type, state, status}` to the client origin and closes |
| GET | `/oauth/result?state=` | Manage. `Pending`, `Completed` (connectionId, account) or `Failed` (error); 404 when unknown or expired |

- The client opens the popup before any request (no pop-up blocking), polls `/oauth/result` and treats postMessage only as a hint.
- Microsoft: `login.microsoftonline.com/{tenant}/oauth2/v2.0`, scopes `offline_access openid email profile User.Read Mail.ReadWrite Mail.ReadWrite.Shared`, account from Graph `/me`.
- Google: `accounts.google.com/o/oauth2/v2/auth`, `access_type=offline`, `prompt=consent`, scopes `openid email gmail.modify`, account from Gmail `/users/me/profile`, revoke on delete.
- Create, update, test and folders accept `connectionId`; the account is taken from the connection (a client cannot claim another account).
- Reconnect body `{ account?, connectionId? }`. Replaced or deleted connections are released (revoked, deleted). Unused connections older than 1 day are removed by the scheduler.

## 4. Live connectors
- Microsoft Graph: folders by path up to 3 levels, `messages?$filter=isRead eq false`, file attachments only (item and reference attachments skipped), mark read via PATCH, move via `/move`, Deleted Items via `deleteditems`, folders created on demand.
- Gmail API: labels as folders (`Inbox` = INBOX plus user labels), `messages?labelIds=&q=is:unread`, attachments from MIME parts, mark read / archive / move by label changes, trash via `/trash`, labels created on demand.
- 50 messages per poll. 429/503 retried once (Retry-After up to 10 s), then `MailboxTransientException`: the poll stops, the source stays Active.
- 401 or a rejected refresh token: Needs attention. Access tokens cached per connection; rotated refresh tokens are saved.
- The poll result is saved onto the latest stored copy so edits made during a poll are kept.

## 5. Operations
- Checks run in the API process (`EmailIntakeHostedService`), independent of any browser. The host must stay running (IIS AlwaysRunning).
- Single instance: poll lock and OAuth state are in memory.
- Setup: `docs/integrations/email-sign-in-setup.md`.

## 6. Acceptance criteria (v1.1)
- AC-14 Live mode: popup sign-in stores an encrypted connection and the dialog shows the signed-in account.
- AC-15 Denied consent, missing offline access, missing mail scope, expired or replayed state fail with a message and store nothing.
- AC-16 Access tokens are refreshed when expired and rotated refresh tokens are saved; a rejected refresh sets Needs attention.
- AC-17 Sign in again replaces the connection; delete revokes it.
- AC-18 Sources and connections survive a restart in File mode; the plain refresh token is never written to disk.
- AC-19 Throttling leaves the source Active.
- AC-20 Fake mode is labelled simulated in API settings and the client.

# Implementation Log

| Task | Date | Change | Gates |
|---|---|---|---|
| IDP-0000 | 2026-11-23 | S-009C slice: domain, application services, scheduler, fake connectors, API, tests | NOT RUN (written without a .NET SDK; run harness gates locally) |
| IDP-0000 | 2026-11-23 | v1.1: Live mode, OAuth popup endpoints, encrypted file store, Graph and Gmail connectors, setup guide | Unit and integration tests written; NOT RUN here (no .NET SDK) |
| IDP-0000 | 2026-11-24 | Testing switch `EmailIntake:OAuth:Microsoft:ReadOnly`: sign-in asks only Mail.Read, Microsoft 365 sources use "Leave in mailbox" (own mailbox, emails received after saving, each imported once via `imported-emails.json`) | Unit tests written; NOT RUN here (no .NET SDK) |
~~~~

### 3. CREATE `openspec/specs/integrations/S-009D/spec.md`

New file. Write the content below exactly, every line, nothing changed. Expected length: **124 lines**.

~~~~markdown
# S-009D Watched Folder Source (local folder)

Spec format: leaf-v3
Specification ID: S-009D
Domain: integrations
Repository: server (client counterpart: bold-idp `openspec/specs/integrations/S-009D/spec.md`)
Work item: IDP-0000 (placeholder, replace with the ADO id before commit)
Status: IMPLEMENTED (v1). Mockup: `watched-folder-template.html`
Version: 1.0
Depends on: S-009C (scheduler, lock, retry state, activity, file store), upload pipeline (`UploadDocumentCommand`), ST-001

## 1. Scope

In scope (v1):
- A folder on the Bold IDP server's own disks, inside an allowed root set by configuration.
- Scheduled scan (1, 5, 15 or 60 minutes); files imported through `UploadDocumentCommand` with `SourceSystem = "Folder"`.
- File types: PDF, JPG/JPEG and PNG (same as email). Optional file name pattern.
- Stability check before import. After import: move to Processed (default) or delete. Failure folder after retries.
- CRUD, pause, resume, check again, test, browse (allowed roots only), shared Source activity log.

Out of scope (later):
- Network shares (`\\server\share`) and stored share credentials. Not shown in the UI in v1.
- "Leave in place" with a fingerprint list.
- File-change notifications (FileSystemWatcher) for faster pickup.
- Several server instances (lock and retry state are in memory, as in S-009C).

## 2. Configuration

```json
"FolderIntake": {
  "AllowedRoots": [ "D:\\BoldIdpIntake" ],
  "MaxFileSizeMb": 100,
  "MaxFilesPerScan": 200,
  "TickSeconds": 30
}
```
- Empty `AllowedRoots` means the feature is off: the API refuses new folders and the client shows a "not configured" note.
- Roots are full, local paths. Set them in `appsettings.Development.json`, `appsettings.Production.json` or the environment (`FolderIntake__AllowedRoots__0=D:\BoldIdpIntake`). Restart after a change.
- Watched folders are stored with the email sources (`folder-sources.json` when EmailIntake storage is File, memory otherwise).

## 3. Domain: `FolderSource`

| Field | Rule |
|---|---|
| Name | Required, max 100 |
| Path | Required, full path, must resolve inside an allowed root (see §6) |
| IncludeSubfolders | Default false. Processed and Failed folders are never scanned |
| FileTypes | At least one of PDF, JPG, PNG. Default all |
| NamePattern | Optional, `*` and `?` wildcards, case-insensitive, max 100 |
| SettleSeconds | 10, 30, 60 or 120. Default 30 |
| AfterImport | `Move` (default) or `Delete` |
| ProcessedFolder | Required when Move. A single folder name (no `\ / : * ? " < > |`, not `.` or `..`). Default `Processed` |
| FailedFolder | Required. Single folder name, different from ProcessedFolder. Default `Failed` |
| MaxRetries | 1, 3 or 5. Default 3 |
| PollIntervalMinutes | 1, 5, 15 or 60. Default 5 |
| Enabled, ConnectionError, LastCheckedOn | As S-009C. Status Active, Paused, NeedsAttention |

Processed and Failed folders are created inside the watched folder when missing.

## 4. Scan rules

1. Due sources are scanned by the existing scheduler; one scan per source at a time.
2. Folder missing, not readable or outside the allowed roots: NeedsAttention with the reason. **Check again** clears it.
3. Files are listed oldest first, at most 200 per scan. Hidden, system, zero-byte-temporary (`~$*`, `*.tmp`, `*.part`, `*.crdownload`) files are ignored silently.
4. Type filter by extension; name pattern on the file name. A non-matching file is logged once as Skipped and left in place.
5. Stability: a file is imported only when its last-write time is older than SettleSeconds **and** it opens with exclusive read access. Otherwise it is left for the next scan (no log entry).
6. Larger than `MaxFileSizeMb` or empty: Failed straight away, moved to Failed.
7. Import reads the bytes and calls `UploadDocumentCommand` (file name = original name, content type from extension).
8. Success: Move to Processed (name collision: append ` (2)`, ` (3)` …) or Delete. Logged as Imported with the document id.
9. Failure: retried on later scans; after MaxRetries moved to Failed and logged as Failed. Retry state keyed by full path + size + last-write time.
10. A file that disappears between listing and import is ignored.

## 5. API (`/api/v1/folder-sources`, Integrations.Read / Integrations.Manage)

| Method | Path | Result |
|---|---|---|
| GET | `/` | `FolderSourceDto[]` |
| GET | `/{id}` | `FolderSourceDto` / 404 |
| POST | `/` | 201 / 400 `errors[{field,message}]` |
| PUT | `/{id}` | 200 / 400 / 404 |
| DELETE | `/{id}` | 204. Files on disk are not touched |
| POST | `/{id}/pause`, `/{id}/resume`, `/{id}/check-again` | 200 |
| POST | `/test` | `{ succeeded, checks[{name,passed,detail}] }`: allowed location, exists, can read, can create/move (writes and removes a probe file), files waiting |
| GET | `/settings` | `{ enabled, allowedRoots[], fileTypes[], maxFileSizeMb }` |
| GET | `/browse?path=` | Subfolders of a path inside the allowed roots (roots when empty). Never files, never outside roots |
| GET | `/api/v1/source-activity?sourceId=&page=&pageSize=` | Shared activity (email and folder), newest first |

Email activity moves to the shared Source activity log; `GET /email-sources/activity` keeps working.

## 6. Security

- Path rules: must be absolute and local (no `\\` UNC in v1); normalised with `Path.GetFullPath`; must equal or be under an allowed root on a directory boundary; `..` segments rejected; any reparse point (junction, symlink) in the path or under it is not followed and is rejected for the watched folder itself.
- Browse lists directory names only, under allowed roots only.
- Only Integrations.Manage can create, edit, browse or test. File contents are never returned by the API.
- The server account (IIS app pool / service) needs Modify rights on the watched folder. The setup guide states this.

## 7. Acceptance criteria

- AC-01 CRUD, pause, resume and check again work through the API and UI.
- AC-02 Paths outside the allowed roots, relative paths, UNC paths, `..` and junctions are rejected.
- AC-03 Only selected file types and matching names are imported; others are logged once as Skipped and left in place.
- AC-04 A file still being written (recent write time or locked) is not imported until it settles.
- AC-05 Imported files are moved to Processed (default) or deleted; name collisions get a suffix.
- AC-06 Failing files are retried, then moved to Failed and logged.
- AC-07 Empty and oversized files fail immediately.
- AC-08 A missing or unreadable folder sets Needs attention; Check again resumes.
- AC-09 Processed and Failed folders are never scanned, even with Include subfolders.
- AC-10 Browse never shows folders outside the allowed roots, and never files.
- AC-11 Test connection reports each check.

## 8. Decisions (v1)

1. 200 files per scan and 100 MB per file (both configurable).
2. Delete is allowed; Move to Processed stays the default and the dialog warns when Delete is chosen.
3. No per-folder document type: files are auto-classified, as for email.
4. If a file is imported but cannot be moved or deleted, the folder is set to Needs attention so the file is not imported twice.

# Implementation Log

| Task | Date | Change | Gates |
|---|---|---|---|
| IDP-0000 | 2026-11-24 | Draft spec and mockup for review | n/a (no code) |
| IDP-0000 | 2026-11-24 | v0.2: file types limited to PDF, JPG, PNG; network share option removed from the UI | n/a (no code) |
| IDP-0000 | 2026-11-24 | v1.0: implemented domain, scan processor/scheduler/hosted service, path policy, physical file system, memory and file repositories, `FolderSourcesController` + `/source-activity`, unit and integration tests | Run locally: `dotnet build`, `dotnet test` |
~~~~

---

This is the last part. Go to **Verify** in `README.md`.
