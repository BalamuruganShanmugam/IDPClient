# S-004R Client Backlog

**Specification:** S-004R (Client) · **Created:** from approved Architecture Lock · **Status values:** Open / In Progress / Done
Priority: High = on critical path; Medium; Low.

| WP | Title | Features | Priority | Risk | Status |
|----|-------|----------|----------|------|--------|
| WP-CS004R-01 | Foundations and characterization tests | F01 | High | Low | Open |
| WP-CS004R-02 | Review API layer | F02, F14 (base) | High | Medium | Open |
| WP-CS004R-03 | Compatibility layer (fieldId, highlight, documentUrl) | F17 | High | **High** | Open |
| WP-CS004R-04 | Permissions | F13 | High | Low | Open |
| WP-CS004R-05 | Review queue and queue routes | F03, F16 | High | Medium | Open |
| WP-CS004R-06 | Read-only workspace | F04, F16 | High | **High** | Open |
| WP-CS004R-07 | Locking | F05 | High | Medium | Open |
| WP-CS004R-08 | Draft editing | F06, F07, F15, F18 | High | **High** | Open |
| WP-CS004R-09 | Approve / Reject | F08, F09, F15, F18 | High | Medium | Open |
| WP-CS004R-10 | Assignment (phase 1, abstraction) | F10 | Medium | Low | Open |
| WP-CS004R-11 | Audit | F11 | Medium | Low | Open |
| WP-CS004R-12 | Statistics | F12 | Low | Low | Open |
| WP-CS004R-13 | Integration and error handling finalization | F14, F19 | High | Medium | Open |
| WP-CS004R-14 | Production hardening | F20 | Medium | Low | Open |

## External dependency entries

| ID | Dependency | Priority | Blocks | Does not block |
|----|-----------|----------|--------|----------------|
| S-004R-DEP-001 | Reviewer Directory API (`.agent/backlog/items/S-004R-DEP-001.md`) | Medium | Assignment/Reassignment enhancements (post WP-10 phase 2) | all 14 packages |
| S-004R-DEP-002 | Audit paging field confirmation (`{items,totalCount,page,pageSize,hasMore}`) | Low | nothing (client tolerant) | all packages |
| S-004R-DEP-003 | `viewer.documentUrl` byte-serving confirmation (Lock P2) | Low | nothing (canonical per D06) | all packages |

DEP-002 and DEP-003 are recorded here as plan-level confirmations; they are not created as `.agent/backlog/items` files because the Lock classifies them as informational.

## Follow-up (out of scope, own tasks)
- Removal of unreferenced `EnterpriseReviewWorkspacePage` (Lock cleanup candidate).
- WP-10 phase 2 after S-004R-DEP-001 delivers (picker, reassign, search, filtering).
