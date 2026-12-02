# S-010-IMPL Client (bold-idp): implementation spec

Version 1.0 · 2026-11-26 · Counterpart: `bold-idp-server/openspec/specs/identity/S-010-IMPL/README.md`

This spec adds the screens for built-in sign-in. New files are given in full; small files that change a lot are given in full as REPLACE; other existing files are changed with exact find-and-replace steps. The work is copying, not designing. The server side must be done with its own S-010-IMPL spec; the screens call its API.

| Feature | Screens |
| --- | --- |
| Sign-in | Real email and password sign-in. In development (`npm run dev`) the form is pre-filled with john@bold-idp.local / demo1234. |
| Session | Bearer token in localStorage (`bold-idp-auth-token`); restored on reload; a 401 signs the user out and returns to the sign-in page. |
| Role-based access | Menu items, routes and Administration tabs appear only for roles that may use them (`src/app/access/roleAccess.ts`). |
| Administration | Users (invite, edit, disable, enable, delete, resend or copy invitation, reset password), Roles (read-only overview), Audit log. |
| Invitation and password pages | `/accept-invitation?token=…`, `/forgot-password`, `/reset-password?token=…` |

Which roles see which section:

| Section | Roles |
| --- | --- |
| Documents | all |
| Review | roles with `Review.Read` |
| Integrations, Schemas | Tenant Administrator, Schema Designer |
| Monitor | Tenant Administrator, Schema Designer, Document Processor, Processing Supervisor |
| Analytics | Tenant Administrator, Schema Designer, Processing Supervisor |
| Administration › Users, Audit log | Tenant Administrator |

## 1. Starting point

Use the repository as it was **before** sign-in was added. Check all of these before you start. If any check fails, stop and report it; do not continue.

1. The folders `src/app/access` and `src/modules/admin/users` do **not** exist.
2. `src/modules/authentication/pages/AcceptInvitationPage.tsx`, `ForgotPasswordPage.tsx` and `ResetPasswordPage.tsx` do **not** exist.
3. `src/services/auth.service.ts` contains `const SESSION_KEY = 'bold-idp.mock-session';` and exports `loginWithMockCredentials`.
4. `src/services/apiClient.ts` exports `requestJson`, `ApiError` and `isServerApiConfigured`.

No npm package change is needed.

## 2. Rules for the implementing agent

1. Follow this repository's `AGENTS.md` process (task id, branch `IDP-<ID>`, Context Gate) before touching `src/**`.
2. Do the parts in order, Part 1 to Part 5, and the files inside each part in order.
3. **CREATE**: make the file (and any missing folders) and write the content exactly as given: every line, same names, same order, same comments. Do not shorten, summarise, reformat, change imports, or write `...`.
4. **REPLACE**: the file exists; replace its whole content with the content given.
5. **EDIT**: each step quotes text that appears exactly once in the file. Replace it with the given text, or insert the given lines directly after or before it, exactly as the step says. Change nothing else in that file. Do the steps in order. If the text is not found exactly once, stop and report.
6. `src/services/apiClient.ts` is a protected file. Change only the lines its steps show.
7. Keep the file's existing line endings (the repository uses CRLF).
8. Do not change any file that is not listed. Do not "fix" or "improve" anything.
9. Each CREATE or REPLACE states the expected number of lines. After writing a file, check its line count matches. A shorter file means content was lost: write it again.
10. Do not run checks between parts. Early parts import modules that later parts create.

## 3. Parts

| Part | File | Content | Files |
| --- | --- | --- | --- |
| 1 | `part-01-services-and-store.md` | API routes, bearer token, auth / invitation / reset services, store, texts | 9 |
| 2 | `part-02-access-shell-and-routing.md` | Role access, section guard, routes, navigation, session bridge, styles | 9 |
| 3 | `part-03-authentication-pages.md` | Sign-in page, accept invitation, forgot and reset password | 4 |
| 4 | `part-04-administration.md` | Users, Roles and Audit log panels, Admin page | 6 |
| 5 | `part-05-tests.md` | Updated and new tests | 11 |

Total: 17 new files, 12 replaced files and 10 edited files.

## 4. Verify

Run from the repository root:

```powershell
npx tsc --noEmit -p .
npx vitest run
```

- `tsc` must finish with no errors.
- All tests must pass except these known failures, which fail **before and after** this change and are not caused by it. Record them, do not try to fix them:
  - `src/shared/syncfusion/inputResizeGuard.test.tsx`
  - `src/features/review-workspace/test/components/ReviewAuditPanel.test.tsx` (corrected field example)
  - `src/features/review-workspace/test/pages/ReviewQueuePage.test.tsx` (hidden columns)
  - `src/features/review-workspace/test/validation/wp-spec4.specificationValidation.test.ts` (protected files)
- If `tsc` fails, compare the file named in the first error with its part, line by line. Do not redesign code to make it compile.
- Following the repo rules, if a gate fails or cannot run, stop and ask the user. `NOT RUN` is never `PASS`.

## 5. Manual check

Start the server (S-010-IMPL applied, Development) and the client with `npm run dev`, then open `http://localhost:5173`.

1. You land on **Sign in to Bold IDP** with john@bold-idp.local / demo1234 pre-filled. Sign in: the dashboard opens and the menu shows every section.
2. Reload the page: you stay signed in.
3. Administration › Users › **Invite user**: invite a Manual Review Operator. Without SMTP, use **Copy invite link** on the user's row, open it in a private window, set a name and password, and sign in as that user. The menu has no Integrations, Monitor, Analytics or Administration; opening `/integrations` directly shows **Unauthorized** ("You do not have permission to view this screen.").
4. Sign out, choose **Forgot password?**, enter the user's email. Without SMTP the reset link is in the server log (line starting `Email is not configured.`). Open it, set a new password and sign in with it.
5. Sign in as John again: Administration › Audit lists the invitation, the sign-ins and the password reset.

## 6. Configuration

The client uses the existing server address setting (`isServerApiConfigured()` in `apiClient.ts`); nothing new is configured. The pre-filled sign-in exists only in development builds (`import.meta.env.DEV`).

## 7. Known limits (by design)

- No single sign-on (SSO) button: sign-in is email and password only.
- Sessions live 8 hours; there is no "remember me".

## 8. Order with other specs

Apply S-010-IMPL **before** S-009-IMPL version 1.1 (email and folder intake). S-009 v1.1 places its routes inside the Integrations role guard created here.

## 9. Commit

`<ID>: S-010-IMPL sign-in screens, role-based access and user administration`

## 10. Changes after S-010-IMPL

### Home dashboard by role

The Home blocks follow the user's roles and permissions (`src/modules/dashboard/dashboardSections.ts`). The blocks of every role add up, so a user invited with several roles sees the blocks of all of them. The primary role (`user.role`) alone never limits what is shown.

| Block | Shown when the user has |
|---|---|
| KPI row | Tenant Administrator, Document Processor or Processing Supervisor |
| Upload drop zone | Tenant Administrator or Document Processor |
| Pipeline right now | Tenant Administrator, Document Processor, Processing Supervisor, or schema access (Schema Designer) |
| Needs your attention | Review access (`canAccess(user, 'review')`, from `Review.Read`) |
| Documents per day | Tenant Administrator or Processing Supervisor |
| Schemas card | Schema access (`canAccess(user, 'adminSchemas')`) |

Example: a user with Manual Review Operator and Document Processor sees the KPI row, the upload drop zone, the pipeline and the attention list.

The blocks are read from the store with a subscription, so they change at once when the signed-in roles change (for example with the S-RBAC-DEMO test role switch).

### Notices close after 3 seconds

A notice on Admin › Users (invite, save, resend, disable, enable, delete, reset password) closes after 3 seconds. A notice that holds a link to copy by hand stays until the next action, so the link is not lost.

### Enable and disable instead of show and hide (approved 2026-11-30)

Every user sees the same menu, Admin tabs and Home blocks. What a user's roles do not allow stays in place, greyed out, with the tooltip "Not available for your role", and cannot be opened. Nothing is added or removed when roles change, so the layout stays the same. Opening a disabled address directly still shows the Unauthorized page, and the server checks every request.

| Section | Tenant Administrator | Schema Designer | Document Processor | Manual Review Operator | Processing Supervisor |
|---|---|---|---|---|---|
| Home, Documents | Enabled | Enabled | Enabled | Enabled | Enabled |
| Review | Enabled | Disabled | Disabled | Enabled | Enabled |
| Integrations | Enabled | Enabled | Disabled | Disabled | Disabled |
| Monitor | Enabled | Enabled | Enabled | Disabled | Enabled |
| Analytics | Enabled | Enabled | Disabled | Disabled | Enabled |
| Administration › Schemas | Enabled | Enabled | Disabled | Disabled | Disabled |
| Administration › Users, Roles, Audit | Enabled | Disabled | Disabled | Disabled | Disabled |

A user with several roles gets a section when any of the roles allows it. This keeps today's access (`canAccess`); only the presentation changed.

### Signed-in user block

The bottom of the sidebar shows the avatar letter, the name and the highest role only, in this order: Tenant Administrator, Processing Supervisor, Schema Designer, Manual Review Operator, Document Processor (the server's primary-role order). Access still comes from all of the user's roles. The chevron opens the account menu with "Switch role (testing)" (S-RBAC-DEMO, temporary) and Sign out.

# Implementation Log

| Task | Date | Change |
|---|---|---|
| T-273473 | 2026-11-27 | Home dashboard blocks from all roles and permissions; Admin › Users notices close after 3 seconds. |
| T-273473 | 2026-11-29 | Home blocks follow role changes at once; test role switch (S-RBAC-DEMO) added to the sidebar; verified in a browser that Admin › Users notices close after 3 s. |
| T-273473 | 2026-11-30 | Menu, Admin tabs and Home blocks greyed out instead of hidden; profile shows avatar, name and highest role with an account menu. |
