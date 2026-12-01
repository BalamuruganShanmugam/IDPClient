# Schema package Web API: client contract

Status: taken from the server team's endpoint summary, not from server source. The server code is not in this repository, so the client has not run against a real server. Items marked "to confirm" are not in that summary.

All paths sit under `/api/v1/schema-packages` and use the bearer token stored by the login flow. Errors use `application/problem+json`. The client shows `detail` to the user and reads `errors[]` as field errors.

| Client action | Request | Response the client reads |
|---|---|---|
| List the catalog | `GET /` with `search`, `source`, `status`, `page`, `pageSize`, `sortBy`, `sortDirection`, `includeArchived=true` | `{ items, totalCount }` |
| Get one package | `GET /{id}` | package details, or 404 |
| Create a schema | `POST /` with `{ packageName, documentCategory, businessArea, tags, description, source, ... }`. The server returns 400 if `PackageName`, `DocumentCategory` or `BusinessArea` is missing | `{ packageId, workspaceRoute, serverErrors, ... }` (to confirm) |
| Enable or disable | `PUT /{id}/enabled` with `{ enabled }` | `{ packageId, status }` (to confirm) |
| Archive | `DELETE /{id}?reason=...` | `{ packageId, status }` |
| Restore | `POST /{id}/restore` | `{ packageId, status }`; the package returns as Disabled |
| Duplicate | `POST /{id}/duplicate` with `{ packageName }` | `{ packageId, workspaceRoute, ... }` (to confirm) |
| Export | `GET /{id}/export` | `{ downloadUrl, fileName, contentLength }` |
| Download the zip | `GET /{id}/export/download` | the zip; the client sends the bearer token |
| Check an import | `POST /import/validate`, multipart field `file` | `{ errors, warnings, conflicts, preview }`; nothing is imported |
| Import | `POST /import`, multipart field `file` | `{ packageId, workspaceRoute, ... }`; the package arrives Imported and Disabled |

## Rules the server owns

- Delete never removes a package. It archives the package and records who, when and why. Archived packages are hidden unless `includeArchived=true`.
- An archived package allows only Export and Restore. System packages cannot be archived, and an enabled package must be disabled first.
- `permissions.canEdit` and `permissions.allowedActions` decide which actions the grid offers. The client does not infer them from source or status.
- Import validates again on the server, so the validate call is advisory. The client uploads the file untouched and never reads or builds a ZIP.
- Field and rule counts come from the package's schema definition and are only displayed.

## Not yet used by the client

The server also has per-artifact saves (`PUT /{id}/schema`, `/classifier`, `/mapping`, `/test-assets`, `/readme`) and a package-wide `PUT /{id}`. They need an `If-Match` header carrying the version being edited: a missing header returns 428 and a stale one returns 412. The workspace editors still save through mocks. Wiring them is separate work.

## Where this lives in the client

- Paths: `src/features/schema-management/api/schemaPackageEndpoints.ts`
- HTTP helper, errors and authenticated download: `src/features/schema-management/api/schemaHttpClient.ts`
- Catalog calls: `catalog/api/schemaCatalogApi.ts`, `exportPackageApi.ts`, `duplicatePackageApi.ts`, `schemaCreationApi.ts`
- Import calls: `import/importPackageApi.ts`
- Test fake of the server: `src/features/schema-management/test/fakeSchemaServer.ts`
