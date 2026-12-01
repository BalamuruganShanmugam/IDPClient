# Specification Index

Citable leaf-v3 specs. Open one leaf per task.

| Domain | Spec | Path | Scope |
|---|---|---|---|
| review-experience | S-004R | `openspec/specs/review-experience/S-004R/spec.md` | Review queue, workspace, locking, draft, approve, reject, audit |
| integrations | S-009 | `openspec/specs/integrations/spec.md` | Connectors (11 inputs, 5 outputs), API clients, secrets, Integrations UI, public mobile upload. Drafts: contract and packages in `docs/integrations/` |
| integrations | S-009B | `openspec/specs/integrations/S-009B/spec.md` | Client export and delivery: Export column on Documents, Deliveries page, export drawer, retry, review notice. Depends on S-009A (server) and S-009 |
| integrations | S-009C | `openspec/specs/integrations/S-009C/spec.md` | Email sources: Microsoft 365 and Gmail intake page, add/edit dialog, activity. Server counterpart in bold-idp-server |
| integrations | S-009D | `openspec/specs/integrations/S-009D/spec.md` | Watched folders: local server folder intake page, add/edit dialog with Browse and Test, folder activity. Server counterpart in bold-idp-server |
| operate | S-011 | `openspec/specs/operate/S-011/spec.md` | Home (KPIs, drop zone, pipeline, attention list, documents per day), Monitor (overview, transactions, errors with CSV) and Analytics (range, KPIs, STP, corrected fields, sources) from real server data. Server counterpart ST-011 in bold-idp-server |
| schema-management | S-005R | `openspec/specs/schema-management/S-005R/spec.md` | Metadata consumption (ready). Schema package administration (blocked on server APIs) |

Full documents:
- S-004R: `openspec/architecture/review-experience/`
- S-009: `docs/integrations/` (README.md is the entry point)
- S-009B: `openspec/specs/integrations/S-009B/spec.md`
- S-005R: `openspec/specs/schema-management/S-005R/` (client-specification.md, planning.md, alignment-report.md, workpackages/)
