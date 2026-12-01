# Email and folder intake implementation guide, server (bold-idp-server): implementation spec

Version 1.0 · 2026-11-24 · Counterpart: `bold-idp/openspec/specs/integrations/S-009-IMPL/README.md`

This spec adds three document intake sources to the Bold IDP server. Every file is given in full, so the work is copying, not designing. Follow it exactly and the solution builds and its tests pass.

| Feature | What it does | Behaviour spec (created in Part 10) |
| --- | --- | --- |
| Gmail email intake | Popup Google sign-in; background checks every 5, 15 or 60 minutes; imports PDF, JPG and PNG attachments; archives or marks the email | `openspec/specs/integrations/S-009C/spec.md` |
| Microsoft 365 email intake | Popup Microsoft sign-in; own or shared mailboxes; mark as read or move. Includes **read-only mode** (`Mail.Read` only, emails left in the mailbox, each imported once) | same |
| Watched folder (local) | Imports PDF, JPG and PNG files dropped into a folder on the server; moves them to `Processed` or deletes them; failures go to `Failed` | `openspec/specs/integrations/S-009D/spec.md` |

## 1. Starting point

Use the repository as it was **before** these features. Check all of these before you start. If any check fails, stop and report it; do not continue.

1. The folders `src/BoldIdp.Application/EmailIntake`, `src/BoldIdp.Application/FolderIntake`, `src/BoldIdp.Domain/EmailIntake` and `src/BoldIdp.Infrastructure/EmailIntake` do **not** exist.
2. `src/BoldIdp.Api/Program.cs` contains this line exactly once:
   `builder.Services.AddAuthorization(options => { options.AddReviewPolicies(); options.AddSchemaPolicies(); });`
3. `src/BoldIdp.Application/DefaultTenant.cs` declares `public interface ITenantProvider` in namespace `BoldIdp.Application`.
4. `src/BoldIdp.Application/Documents.cs` has `UploadDocumentCommand`, and `BoldIdp.Contracts` has `UploadDocumentRequest` with a `SourceSystem` property.

No NuGet package or `.csproj` change is needed.

## 2. Rules for the implementing agent

1. Follow this repository's `AGENTS.md` process (task id, branch `IDP-<ID>`, Context Gate) before touching `src/**`.
2. Do the parts in order, Part 1 to Part 10, and the files inside each part in order.
3. **CREATE**: make the file (and any missing folders) and write the content exactly as given: every line, same names, same order, same comments. Do not shorten, summarise, reformat, add or remove `using` lines, or write `...`.
4. **EDIT**: find the quoted text (it appears exactly once), then replace it or insert next to it as the step says. Change nothing else in that file. If the text is not found exactly once, stop and report.
5. Do not change any file that is not listed. Do not "fix" or "improve" anything.
6. Each CREATE states the expected number of lines. After writing a file, check its line count matches. A shorter file means content was lost: write it again.
7. Do not build between parts. Part 1 refers to classes that later parts create, so the build only succeeds after Part 9.
8. Never put a client ID, client secret or any other key into a file. Keys are set with user-secrets or environment variables (section 6).

## 3. Parts

| Part | File | Content | Files |
| --- | --- | --- | --- |
| 1 | `part-01-wiring-and-domain.md` | 6 edits to existing files + domain model | 9 |
| 2 | `part-02-application-email-core.md` | Email abstractions, DTOs, processor, registration | 4 |
| 3 | `part-03-application-email-services.md` | OAuth sign-in service, email source service | 2 |
| 4 | `part-04-application-folder.md` | Watched folder application layer | 5 |
| 5 | `part-05-infrastructure-email-stores.md` | Infrastructure registration, stores, simulated mailboxes | 4 |
| 6 | `part-06-infrastructure-email-live.md` | Microsoft Graph and Gmail connectors, OAuth providers | 2 |
| 7 | `part-07-folder-infrastructure-and-api.md` | Folder file system and repositories, both controllers | 4 |
| 8 | `part-08-unit-tests-email.md` | Email unit tests | 4 |
| 9 | `part-09-folder-and-integration-tests.md` | Folder unit tests, API integration tests | 3 |
| 10 | `part-10-docs-and-specs.md` | Setup guide, S-009C and S-009D specs | 3 |

Total: 34 new files and 6 edited files.

## 4. Verify

Run from the repository root:

```powershell
dotnet build BoldIdp.Server.sln
dotnet test BoldIdp.Server.sln
```

- The build must finish with **0 errors**.
- These new test classes must pass: `EmailSourceRulesTests`, `EmailFilterTests`, `EmailIntakeOAuthTests`, `EmailIntakeProcessorTests`, `FolderIntakeTests` (unit) and `EmailSourcesApiTests`, `FolderSourcesApiTests` (integration). Existing tests must still pass.
- If the build fails, compare the file named in the first error with its part, line by line. The usual cause is a file that was not copied completely. Do not redesign code to make it compile.
- Following the repo rules, if a gate fails or cannot run, stop and ask the user. `NOT RUN` is never `PASS`.

Quick run check (Development): start `dotnet run --project src/BoldIdp.Api` and open:

| URL | Expected |
| --- | --- |
| `https://localhost:56432/api/v1/email-sources/settings` | `{"connectorMode":"Fake","providers":{"Microsoft365":false,"Gmail":false},"readOnlyProviders":[]}` (no keys set yet) |
| `https://localhost:56432/api/v1/folder-sources/settings` | `"enabled":false` until `FolderIntake:AllowedRoots` is set |

## 5. Spec sync

Part 10 creates `openspec/specs/integrations/S-009C/spec.md` and `S-009D/spec.md`. Their `# Implementation Log` tables already record the original work. Add one row at the end of each table with your task id, today's date, `S-009-IMPL applied` and your gate results.

## 6. Configuration after merge (not code)

Real sign-in needs each organisation's own app registration. Set the values with user-secrets in development, and as environment variables (`__` instead of `:`) on servers. Full steps are in `docs/integrations/email-sign-in-setup.md`.

| Key | Example | Needed for |
| --- | --- | --- |
| `EmailIntake:ConnectorMode` | `Live` | Real Gmail / Microsoft sign-in (default `Fake` = simulated) |
| `EmailIntake:OAuth:RedirectBaseUrl` | `https://localhost:56432` | Both providers |
| `EmailIntake:OAuth:Google:ClientId` / `ClientSecret` | from Google Cloud | Gmail |
| `EmailIntake:OAuth:Microsoft:ClientId` / `ClientSecret` | from Microsoft Entra | Microsoft 365 |
| `EmailIntake:OAuth:Microsoft:Tenant` | `organizations` | Microsoft 365 (default) |
| `EmailIntake:OAuth:Microsoft:ReadOnly` | `true` | Read-only testing mode only |
| `EmailIntake:Storage:Mode` | `File` | Keep sources across restarts (default File in Live, Memory in Fake) |
| `FolderIntake:AllowedRoots` | `["D:\\BoldIdpIntake"]` | Watched folders (feature off when empty) |

Redirect URIs to register: `{RedirectBaseUrl}/api/v1/email-sources/oauth/google/callback` and `{RedirectBaseUrl}/api/v1/email-sources/oauth/microsoft/callback`.

## 7. API added

All routes need the placeholder authentication already used by the API. Read routes need `Integrations.Read`; changing routes need `Integrations.Manage`.

| Route | Purpose |
| --- | --- |
| `GET/POST /api/v1/email-sources`, `GET/PUT/DELETE /api/v1/email-sources/{id}` | Email source CRUD |
| `POST /api/v1/email-sources/{id}/pause`, `/resume`, `/reconnect` | Status and sign-in again |
| `POST /api/v1/email-sources/test`, `GET /api/v1/email-sources/folders` | Test connection, list folders or labels |
| `GET /api/v1/email-sources/settings`, `/activity` | Mode and providers; email activity |
| `POST /api/v1/email-sources/oauth/{provider}/start`, `GET /oauth/{provider}/callback`, `GET /oauth/result` | Popup sign-in |
| `GET/POST /api/v1/folder-sources`, `GET/PUT/DELETE /api/v1/folder-sources/{id}` | Watched folder CRUD |
| `POST /api/v1/folder-sources/{id}/pause`, `/resume`, `/check-again`, `POST /test`, `GET /browse`, `GET /settings` | Folder status, test, browse |
| `GET /api/v1/source-activity` | Shared activity log (email and folder rows) |

## 8. Known limits (by design)

- One server instance only: the poll lock and sign-in state are kept in memory.
- Email activity is kept in memory and clears on restart.
- Watched folders: local folders only, no network shares.
- Google External apps in Testing need sign-in again every 7 days.

## 9. Commit

`<ID>: S-009-IMPL email intake (Gmail, Microsoft 365) and watched folder intake`
