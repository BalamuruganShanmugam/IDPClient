# Multi-Role Access (client)

Spec format: leaf-v3
Specification ID: S-MR
Domain: identity
Repository: client (server counterpart: bold-idp-server `openspec/specs/identity/spec.md`)
Work item: IDP-273473
Status: IN PROGRESS

One user can hold several roles. The client shows menus, pages and buttons only from the permissions and schema scopes that the server sends. It never works out access from role names.

Source: Multi-Role User Management – Refined Requirements v1.1 (FR-005, FR-006, FR-009, FR-010, FR-012). The open decisions use the recommendations in that document.

## Requirements

- **C-1** `canAccess` uses only `user.permissions`. Role-name fallbacks are removed for server sessions. Monitor and Analytics need `Analytics.Read`, Integrations need `Integrations.Read`, Schemas need `Schema.Read`, and Admin needs the admin permissions.
- **C-2** Every signed-in route has a guard: upload needs `Documents.Upload`, classification needs `Documents.Classify`, document review needs `Review.Read`, and the processing pages need the document upload permission. A signed-in user without the permission sees the Unauthorized page and stays signed in.
- **C-3** Buttons check the Manage permission: Integrations create/edit/delete need `Integrations.Manage`, schema edit needs `Schema.Manage`, upload needs `Documents.Upload`, and classification override needs `Documents.Classify`.
- **C-4** The client re-reads `GET /auth/session` when the window regains focus, every 5 minutes while signed in, after any 403, and after an admin saves their own user. Menus update without a reload, and a page whose access was removed shows Unauthorized.
- **C-6** The session carries `permissionScopes` (`{ [permission]: { allSchemas, schemaIds } }`). The store keeps it, and the Users list flags a scoped role that has no schemas left as "No schemas".
- No duplicate menu entries when two roles grant the same permission.

Behaviour notes (273473):

- Offline mock users have no permission list. They use a mock role-to-permission map that mirrors the server. Server sessions use only `user.permissions`.
- `/documents/:id/classification` needs `Documents.Classify`; every `/processing/*` page (including the processing classification viewer) needs `Documents.Upload`.
- Integrations create/edit/delete buttons are hidden without `Integrations.Manage`. The schema editor is read-only without `Schema.Manage`. The classification override is disabled without `Documents.Classify`.
- Session reads run one at a time. A 403 from `/auth/*` does not trigger a re-read.
- The Users list shows such a role as "<Role> (No schemas)".

# Implementation Log

| Task | Scope | Notes |
|---|---|---|
| 273473 | C-1, C-2, C-3, C-4, C-6 | Permission-only `canAccess`; route guards for upload, document review, classification and processing; Manage button checks; session re-read on focus, every 5 minutes, after 403 and after saving own user; `permissionScopes` stored; "No schemas" flag. C-5 and C-7 not done. |
