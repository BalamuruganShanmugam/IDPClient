# S-005R Governance Clarification Register

Decision: D-S005R-SPG-01

## 1. Governance model

| Area | Old behavior | New behavior | Reason | Impact |
|---|---|---|---|---|
| System packages | Read-only client UX | Editable client UX; server controls authorization and persistence | Align client guidance with server-owned governance | Schema administration UX can expose add, edit, delete, reorder and save affordances for system packages |
| Archived packages | Not consistently specified | Read-only client UX | Archived artifacts are immutable historical versions | Archived packages must disable add, edit, delete, reorder and save |

## 2. Traceability matrix

| Artifact | Updated |
|---|---|
| spec.md | Yes |
| client-specification.md | Yes |
| WP-S005R-09 | Yes |
| WP-S005R-10 | Yes |
| WP-S005R-11 | Yes |
| WP-S005R-12 | Yes |
| WP-S005R-13 | Yes |
| WP-S005R-14 | Yes |
| WP-S005R-16 | Yes |
| WP-S005R-20 | Yes |
| Validation prompts | Yes |

## 3. Validation impact

- Validation prompts must treat system packages as editable in the client UX and archived packages as read-only.
- Acceptance criteria that previously said system packages are read-only now require replacement text that reserves final authorization for the server.
- No server runtime, package APIs or client code change is included in this clarification.
