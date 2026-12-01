# M1-R1 Server contract evidence

Status: BLOCKED. The server specification (S005R FR-12) is not in this repository.

## Where I looked

- `openspec/`, `docs/` and the whole repository, for "FR-12" and "S005R". Only the client S-005R documents mention them. They quote FR-12 (`spec.md` lines 25 and 75) but do not define the server DTOs.
- No OpenAPI file or server DTO source exists in the repository.

I did not infer the contract from client types or mock data.

## Client contract

The server fields are camelCase, additive, and absent or null until the server assigns them. Confidence is 0.0 to 1.0 (client `spec.md` SR-1).

| Field | Client DTO | Client type | Server name, type, nullability, endpoint | Status |
|---|---|---|---|---|
| documentType | `DocumentRepositoryItemDto`, `DocumentWorkspaceDto` (required `string`) | string | not confirmed | UNVERIFIED |
| documentType | `ReviewQueueItem` (optional, nullable, added in M1-R1) | `string | null` | not confirmed | UNVERIFIED |
| classificationConfidence | `DocumentRepositoryItemDto` | `number | null`, optional | not confirmed | UNVERIFIED |
| schemaName | `DocumentRepositoryItemDto`, `ReviewQueueItem` | `string | null`, optional | not confirmed | UNVERIFIED |
| schemaVersion | `DocumentRepositoryItemDto`, `ReviewQueueItem` | `string | null`, optional | not confirmed | UNVERIFIED |
| lifecycleStatus | no DTO field. Existing DTOs use `documentStatus` and `status`. | not applicable | not confirmed | UNVERIFIED |
| all five | `ReviewDetail` (workspace) | not declared | not confirmed | deferred to WP-S005R-04 |
| all five | Viewer and History DTOs | not declared | not confirmed | deferred to WP-S005R-05 and 06 |

## Human action needed

Provide the server DTO specification or OpenAPI document for FR-12. Then confirm each row. In particular, confirm whether `lifecycleStatus` is a new field or a rename of `documentStatus`, and whether `documentType` can be null.
