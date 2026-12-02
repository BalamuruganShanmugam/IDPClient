# S-RBAC-DEMO Temporary Role Switch (Testing Only)

Spec format: leaf-v3
Specification ID: S-RBAC-DEMO
Domain: access-control
Repository: client
Status: TEMPORARY. Remove once role-based testing for all five roles is complete.
Requirement: openspec/specs/identity/S-010-IMPL (role-based access through `canAccess`)

## 1. Scope

- A "Switch role (testing)" dropdown inside the account menu, which the chevron on the signed-in user block opens.
- The list shows the five roles in display order. A user signed in with several roles also gets a first option, "Signed-in roles (…)", which returns to all of them.
- Choosing a role makes the browser act as a user who holds only that role, with the permissions the server grants it. The menu, page guards, Admin tabs and Home blocks change at once.
- The real signed-in roles are kept, so the switch can return to them. When the client re-reads the session from the server, an active test role stays selected and the real roles behind it are updated.
- Out of scope: any server change. The server checks the real session on every request, so the switch cannot grant access the user does not have.

## 2. Acceptance Criteria

- AC-1: The dropdown lists exactly the five roles. It starts on the signed-in role, or on "Signed-in roles (…)" for a user with several roles.
- AC-2: Choosing a role updates the displayed role and the permissions used by the access checks.
- AC-3: Choosing "Signed-in roles" (or the signed-in role) restores the real roles and permissions.
- AC-4: Moving between pages, which re-reads the session, keeps the chosen test role.
- AC-5: The feature is isolated (`TestRoleSwitch.tsx`, `app/access/testRoleSwitch.ts`, one optional field on the auth user), so it can be removed cleanly.

## 3. Security

This is a client-only testing aid. The server remains the authority for authorization.

# Implementation Log

| Task | Date | Change |
|---|---|---|
| T-role-switch | 2026-11-25 | Added the test role switch to the profile section (single-role model). |
| T-273473 | 2026-11-29 | Rebuilt on S-010-IMPL `canAccess`: several roles, "Signed-in roles" option, test role kept when the session is re-read. |
| T-273473 | 2026-11-30 | Moved into the account menu; the sidebar shows avatar, name and highest role only. |
