# CLIENTPKG-015 Integrations API Clients and Environment Variables

## Enterprise Work Package

### Status

Draft Baseline

- Tasks: T-404 (API clients tab) and T-405 (Environment variables tab), REQ-INTEGRATIONS-001-TF §6. Depends on CLIENTPKG-012 (shell, `integrationsHttp`, `IntegrationsApiError` and `detailsOf`, `OneTimeSecretPanel`, `WriteOnlySecretInput`, `VariableDialogsProvider` and its placeholder module, `ConfirmDialog`, `IntegrationsTable`, `IntegrationDrawer`, `ActionMenu`, state primitives, keys, copy, test-ID convention, `CheckboxField`, `RadioGroupField`) and on server tasks T-108 (API clients and token endpoint) and T-105 (secret store and environment-variable API).
- Normative sources: `docs/integrations/Integrations-API-Contract.md` (the "contract", v1.0 as amended) §1.2, §1.3, §1.4, §2.2, §2.4, §6.1, §6.2, §8.8, §9, §10, §11 (GAP-SEC-08), SR-01, SR-07, SR-15, SR-20; `docs/integrations/REQ-INTEGRATIONS-001-Requirements.md` §8.4, §8.5, §9.2, §9.3, §12.4; `docs/integrations/Implementation-Completeness-Contract.md` (the "ICC").
- Implementation starts with the Context Gate (`AGENTS.md`). Nothing here authorises reading `src/**` before `CONTEXT READY`.
- CLIENTPKG-012 is the single owner of every shared primitive and of the four convention tables (URL state, drawer and dialog sizes, test-ID prefixes, canonical copy, 012 §7.8). This package **uses** them by name and states only deltas. The contract wins over this document; points still open are in **Contract gaps found**.

### Objective

Deliver two tabs of the Integrations screen (SCR-013):

1. **API clients** (`/integrations?tab=api-clients`): administrators issue, edit, test, rotate and revoke the credentials that partner systems use to submit documents through the REST API.
2. **Environment variables** (`/integrations?tab=environment-variables`): administrators store the secrets that connectors reference by name. Values are write-only: entered once, never read back.

Business goal: credentials can be issued and rotated by the people who own them, without any secret ever being readable from the platform afterwards (CFG-02, CFG-06, G4).

### Scope

#### Included
- API clients table, filters, create and edit drawers (flow, scopes, token lifetime, redirect URIs), version-conflict handling, rotate secret with grace period, revoke, test, revoked-client display
- One-time secret display after create and rotate through the 012 `OneTimeSecretPanel`, with the exact technical measures that keep the secret out of every cache, store, URL, history entry, log and error report
- Environment variables table, filters, Create, Rotate (with optional overlap), Edit description, Delete (blocked while referenced) and the tenant-administrator note
- The bodies of the Create and Rotate variable dialogs: this package replaces the 012 placeholder module `components/envVars/VariableDialogs` in place, so `useVariableDialogs()` (012 §10.9) works over any form
- `validateSecretValue` (per-type value checks) used by those dialogs with the 012 `WriteOnlySecretInput`
- The Create-variable deep link `?tab=environment-variables&create=1` with `type`, `name`, `returnTo`, and the `createdVariable` return parameter
- Data layer, models, copy, test IDs, tests, acceptance criteria

#### Excluded
- Sources, destinations, upload links (CLIENTPKG-013, 014)
- `VariableDialogsProvider`, `useVariableDialogs`, `WriteOnlySecretInput`, `OneTimeSecretPanel`, `CheckboxField`, `RadioGroupField` and the credential picker (CLIENTPKG-012)
- Token issuance, the OAuth endpoints and consent screens (server, contract §8.8); the client displays the URLs the API returns
- A "Generate secret" helper: a generated value would have to be displayed to be copied, which contradicts the never-shown rule; users generate values in their own tooling
- Reading, revealing or exporting any secret value, client secret, token or fingerprint source
- Settings administration: this package only reads `GET /integrations/settings`; it never calls `PUT`
- Audit viewing and export, usage analytics of API clients, per-client token lists
- Any server, token or cryptographic logic

### Business Requirements

#### User Story 1
As an integration administrator, I want to create an API client with the narrowest scopes it needs and copy its secret exactly once, so that a partner system can submit documents without sharing a user account.

#### User Story 2
As an integration administrator, I want to rotate a client secret with a grace period, so that the partner system can switch over without downtime.

#### User Story 3
As a security officer, I want to revoke a client immediately and still see that it existed, so that access ends at once and the history is not lost.

#### User Story 4
As a tenant administrator, I want to store, rotate and delete connector secrets without ever seeing them again, and be told which connectors still depend on a variable before I delete it.

#### User Story 5
As an integration administrator creating a connector, I want to create a missing variable without losing the connector form I am filling in.

### Functional Requirements

| ID | Requirement |
|---|---|
| FR-015-01 | The API clients tab lists `GET /integrations/api-clients` (`pageSize` 25, `sort=name:asc`, filters `status`, `q`) with columns Name, Client ID (with copy), Flow, Scopes (chips), Token lifetime, Created, Last used, Status and Actions. |
| FR-015-02 | Revoked clients stay listed (contract §6.1: 90 days) with status Revoked, muted, with no actions except copying the Client ID. |
| FR-015-03 | Create API client sends `POST /integrations/api-clients`; the `201` secret is shown once in `OneTimeSecretPanel` with an acknowledgement, together with the `tokenUrl` (and `authorizeUrl` when returned) of the response. |
| FR-015-04 | Scope choices come from `GET /integrations/api-clients/scopes`; at least one scope is required; an unknown scope is a `400` on `scopes[n]` shown on the scope picker. |
| FR-015-05 | `flow = AuthorizationCode` is offered only when `GET /integrations/settings` reports `authorizationCodeEnabled: true`; otherwise only Client credentials is offered, with the note that Authorization code clients are not available. `AuthorizationCode` clients require 1 to 10 redirect URIs of at most 2 048 characters that pass the redirect-URI rules; `ClientCredentials` clients send none. |
| FR-015-06 | Token lifetime is entered in minutes or hours, stored as `tokenLifetimeSeconds`, range 300 to 86 400, default 3 600. |
| FR-015-07 | Edit loads `GET /integrations/api-clients/{clientId}`, sends `PUT` with `version` and `flow` (equal to the stored value); `409 INT-VERSION-CONFLICT` keeps the user's edits and uses the 012 §11.9 choices after refetching the same route. |
| FR-015-08 | Rotate secret sends `POST …/rotate-secret` with `graceSeconds` (0 to 86 400, default 0) and shows the new secret once. |
| FR-015-09 | Revoke sends `DELETE` after a confirmation naming the client; a repeated `DELETE` also answers `204`, so a retry after a timeout is safe. |
| FR-015-10 | Test sends `POST …/test` (`Integration.Test`) and shows the outcome; no token is ever shown. A `Revoked` client answers `409 INT-STATE-INVALID` for `PUT`, `rotate-secret` and `test`. |
| FR-015-11 | After a create or rotate secret is dismissed, the secret is absent from the DOM, query cache, mutation cache, `localStorage`, `sessionStorage`, `IndexedDB`, cookies, `history.state`, the URL, the console and any error report. |
| FR-015-12 | The Environment variables tab lists `GET /integrations/environment-variables` (`pageSize` 25, `sort=name:asc`, filters `type` (repeatable), `q`) with columns Name, Type, Value (masked and fingerprint), Description, Referenced by, Updated and Actions. |
| FR-015-13 | Create variable validates the name (`^[A-Z][A-Z0-9_]{2,63}$`, not `BOLDIDP_`-prefixed, lower-case is rejected), the type, the value (1 to 8 192 UTF-16 code units, format check per type) and an optional description (0 to 500). |
| FR-015-14 | The value is entered through the 012 `WriteOnlySecretInput` (paste-only, never rendered) and is cleared on submit success and failure, Cancel and unmount. |
| FR-015-15 | Rotate variable sends `PUT /environment-variables/{name}` with `value`, optional `overlapSeconds` (0 to 86 400) and `description`; Edit description sends `PUT` with `description` only (no `value`). Create, rotate and edit return an `EnvironmentVariableDto`. |
| FR-015-16 | Delete variable asks for confirmation; if the variable is referenced (known from `referencedBy` or from `409 INT-SECRET-REFERENCED`) deletion is blocked and the referencing connectors are named from `errors[i].details` (`kind`, `id`, `name`), never from `message`. |
| FR-015-17 | Users without `Integration.Secret` (or without the tenant-administrator role) see the table and a note that only tenant administrators can change variables; Create, Rotate, Edit description and Delete are hidden. |
| FR-015-18 | `?tab=environment-variables&create=1[&type=][&name=][&returnTo=]` opens the Create dialog prefilled and returns as specified in Deep link and return-to-form. |
| FR-015-19 | The bodies exported from `components/envVars/VariableDialogs` implement `openCreate` and `openRotate` of the 012 `useVariableDialogs()` over any open form, return the created or rotated variable to the caller, and never unmount the form. |
| FR-015-20 | Every screen has loading, empty, error, success, partial, forbidden and timeout handling as in the State Matrix. |
| FR-015-21 | All strings come from the copy table or the 012 canonical keys; all timestamps render in the user's locale from UTC values. |

### Client Contract

#### URL state

Defined by 012 §7.8 Table 1; this package adds nothing to it. Drawers, dialogs and wizards are **never** in the URL.

| Tab | URL | Parameters (owner 015) |
|---|---|---|
| API clients | `/integrations?tab=api-clients` | `status` (`Active` \| `Revoked`), `q`, `page` |
| Environment variables | `/integrations?tab=environment-variables` | `type` (repeatable), `q`, `page`; deep link `create=1`, `type`, `name`, `returnTo`; written for return: `createdVariable` |

Sort (Name) is component state, not a URL parameter. While `create=1` is present `type` means "preselect" (a single value) and is not a filter; when the dialog closes `create`, `type`, `name` and `returnTo` are removed with `replace`, so a deep link never leaves a `type` filter set. The deep link is the only drawer or dialog state that appears in the URL.

#### Permission matrix

Permissions come from 012 `useIntegrationPermissions()` (`canRead`, `canManage`, `canTest`, `canSecret`); secret controls require `Integration.Secret` and the tenant-administrator role (contract §1.4).

| Control | Visible when | Otherwise |
|---|---|---|
| Both tabs, tables | `canRead` | Forbidden state |
| Create API client, Edit, Rotate secret, Revoke | `canManage` | Hidden |
| Test (API client) | `canTest` | Hidden |
| Create variable, Rotate, Edit description, Delete | `canSecret` | Hidden, and the note "Only tenant administrators can create, rotate or delete environment variables." is shown |

Hiding is presentation only; every mutation handles `403 INT-FORBIDDEN` (`canon.forbidden.mutation`).

#### Navigation flow

```text
?tab=api-clients
  ├─ Create API client → drawer → 201 → OneTimeSecretPanel (ack) → table row
  ├─ Row: Edit → drawer → save | version conflict
  ├─ Row menu: Rotate secret → dialog (grace) → OneTimeSecretPanel (ack)
  ├─ Row menu: Test → result dialog
  └─ Row menu: Revoke → confirm → row shows Revoked

?tab=environment-variables
  ├─ Create variable → dialog → toast + row
  ├─ Row: Rotate → dialog → toast (new fingerprint); Edit description → dialog
  ├─ Row: Delete → confirm | blocked dialog (referencing connectors)
  └─ ?create=1[&type][&name][&returnTo] → Create dialog → (returnTo) back to the form route with createdVariable

Any connector form (013, 014) → credential picker "Create variable" → useVariableDialogs().openCreate → dialog over the form → name returned to the picker
```

### API Contract

Types are in the next section. `apiRoutes.integrations.apiClients` (`list, detail(clientId), rotateSecret(clientId), test(clientId), scopes`) and `apiRoutes.integrations.environmentVariables` (`list, detail(name)`) are defined by 012 §8.1; `apiRoutes.integrations.settings` is read through the 012 hook. Identifiers in URLs pass through `encodeURIComponent`. Status codes follow contract C-07 and §10.1; `integrationsHttp` adds `Authorization: Bearer` and `X-Correlation-Id`.

| Method | Route (`/api/v1/integrations` + ...) | Permission | Contract | Request | Success | Codes handled |
|---|---|---|---|---|---|---|
| GET | `/api-clients` | Read | §1.2, §6.1 | `page,pageSize,sort,status,q` | `200 Paged<ApiClientDto>` | 400, 403 |
| GET | `/api-clients/{clientId}` | Read | §6.1 | none | `200 ApiClientDto` | 403, 404 |
| GET | `/api-clients/scopes` | Read | §6.1 | none | `200 ApiScopeDto[]` | 403 |
| POST | `/api-clients` | Manage | §6.1, SR-07 | `CreateApiClientRequest` | `201 ApiClientCreatedDto` | 400 with `field` (including `scopes[n]`, `redirectUris[n]`, `flow` policy refusal SR-20), 403, 409 `INT-NAME-CONFLICT` |
| PUT | `/api-clients/{clientId}` | Manage | §1.3, §6.1 | `UpdateApiClientRequest` | `200 ApiClientDto` | 400, 403, 404, 409 `INT-VERSION-CONFLICT`, `INT-NAME-CONFLICT`, `INT-STATE-INVALID` (Revoked) |
| DELETE | `/api-clients/{clientId}` | Manage | §6.1 | none | `204` (also on a repeat) | 403, 404 |
| POST | `/api-clients/{clientId}/rotate-secret` | Manage | §6.1 | `{ graceSeconds?: number }` | `200 RotateSecretResponse` | 400, 403, 404, 409 `INT-STATE-INVALID` |
| POST | `/api-clients/{clientId}/test` | Test | §6.1 | empty | `200 ApiClientTestResult` | 403, 404, 409 `INT-STATE-INVALID`, 429 + `Retry-After` |
| GET | `/environment-variables` | Read | §1.2, §6.2 | `page,pageSize,sort,type*,q` | `200 Paged<EnvironmentVariableDto>` | 400, 403 |
| POST | `/environment-variables` | Secret | §6.2 | `CreateEnvironmentVariableRequest` | `201 EnvironmentVariableDto` | 400 with `field`, 403, 409 `INT-NAME-CONFLICT` |
| PUT | `/environment-variables/{name}` | Secret | §6.2 | `UpdateEnvironmentVariableRequest` | `200 EnvironmentVariableDto` | 400, 403, 404 |
| DELETE | `/environment-variables/{name}` | Secret | §6.2 | none | `204` | 403, 404, 409 `INT-SECRET-REFERENCED` with `errors[i].details` |
| GET | `/settings` | Read | §1.4, SR-01 | none | `200 IntegrationSettingsDto` | 403 (012 hook; `404` is `{ supported: false }`) |

`*` = repeatable parameter serialised as repeated keys. `GET /environment-variables/{name}` exists (REQ §8.5) and is not used here. `401` triggers the shared session-expired flow; unsaved form data is not preserved (012 §8.2 rule 4), which is why a secret value is held only in a ref (see Secret handling).

### TypeScript models

Files `src/features/integrations/models/apiClients.models.ts` and `environmentVariables.models.ts`. Shared types come from 012 §9: `ApiError`, `ApiResponse<T>`, `Paged<T>`, `ListParams`, `EnvironmentVariableType` (six types plus the deferred `keyVaultReference`, which this package never offers and renders raw), `IntegrationSettingsDto`, `SecretMeta`. Nullability follows contract §1.2: members shown as `null` in the contract are nullable, every other member is non-null; the exception is marked (gap G-015-01).

```ts
export type ApiClientFlow = 'ClientCredentials' | 'AuthorizationCode';
export type ApiClientStatus = 'Active' | 'Revoked';

export interface ApiClientDto {
  clientId: string;                 // opaque, for example "bidp_7Qm2x9..."
  name: string;
  description: string | null;       // exception: a client created without a description (gap G-015-01)
  flow: ApiClientFlow;
  scopes: string[];                 // at least one
  tokenLifetimeSeconds: number;     // 300..86400, default 3600
  redirectUris: string[];           // 1..10 for AuthorizationCode, empty otherwise
  status: ApiClientStatus;
  secretFingerprint: string;        // "sha256:4a1d...c93b"
  version: number;
  createdAtUtc: string;
  lastUsedAtUtc: string | null;     // exception: a client never used (gap G-015-01)
  createdBy: string;                // stable user id, never displayed
}
export interface ApiClientCreatedDto extends ApiClientDto { clientSecret: string; tokenUrl: string; authorizeUrl?: string }
export interface CreateApiClientRequest {                       // contract SR-07
  name: string;                     // 1..80
  description?: string;             // 0..500
  flow: ApiClientFlow;
  scopes: string[];                 // >= 1 from the catalogue
  tokenLifetimeSeconds?: number;
  redirectUris?: string[];          // <= 10 entries of <= 2048 characters
}
export interface UpdateApiClientRequest extends CreateApiClientRequest { version: number }   // flow must equal the stored value
export interface RotateSecretRequest { graceSeconds?: number }                                  // 0..86400, default 0
export interface RotateSecretResponse { clientId: string; clientSecret: string; secretFingerprint: string; version: number; tokenUrl: string; authorizeUrl?: string }
export interface ApiClientTestResult { outcome: 'Passed' | 'Failed'; tokenIssued: boolean; expiresInSeconds?: number }
export interface ApiScopeDto { scope: string; label: string; description: string }
export interface ApiClientListParams { page: number; pageSize: number; sort: 'name:asc' | 'name:desc'; status?: ApiClientStatus; q?: string }

export interface ReferencedByDto { kind: 'source' | 'destination'; id: string; name: string }   // SR-15
export interface EnvironmentVariableDto {
  name: string;                     // ^[A-Z][A-Z0-9_]{2,63}$, immutable
  type: EnvironmentVariableType;
  description: string;
  fingerprint: string;              // "sha256:" + 4 hex + U+2026 + 4 hex
  referencedBy: ReferencedByDto[];
  createdAtUtc: string;
  updatedAtUtc: string;
}
export interface CreateEnvironmentVariableRequest { name: string; type: EnvironmentVariableType; value: string; description?: string }
export interface UpdateEnvironmentVariableRequest { value?: string; description?: string; overlapSeconds?: number }  // value present = rotate; overlapSeconds only with value
export interface EnvironmentVariableListParams { page: number; pageSize: number; sort: 'name:asc' | 'name:desc'; type?: EnvironmentVariableType[]; q?: string }
```

Client-only types:

```ts
export interface SecretPayload { secret: string; tokenUrl: string; authorizeUrl?: string }          // leaves the transport layer only through onSecret
export interface SecretReveal { kind: 'created' | 'rotated'; clientId: string; clientName: string; flow: ApiClientFlow;
  secret: string; tokenUrl: string; authorizeUrl?: string; graceSeconds: number }
// CreatedVariable, OpenCreateOptions, OpenRotateOptions, useVariableDialogs: defined by 012 §10.9 and implemented here.
```

Unknown enum values (ICC C-02): an unknown `flow`, `status`, `type`, `referencedBy.kind` or test `outcome` renders the raw value in a neutral pill or chip and never throws. Unknown response members are ignored. A response `value` or `clientSecret` on any list or detail read is dropped in the API function before the data reaches React Query (defence in depth for GAP-SEC-08).

### Component Inventory

Wrapper policy (`Syncfusion-Wrappers.md`): no raw Syncfusion control in feature code where a wrapper exists. Form controls come from `AppForm` primitives (TextBox, DropDownList, MultiSelect, Switch, and 012's `CheckboxField` and `RadioGroupField`); this package adds no primitive. `WriteOnlySecretInput` is 012's.

All files under `src/features/integrations/`.

| Component | Responsibility | Props | Kind |
|---|---|---|---|
| `pages/ApiClientsTab` | Tab panel; URL state, toolbar, table, drawer, dialogs, secret host | none | `AppPage` content, `AppToolbar` |
| `components/apiClients/ApiClientsToolbar` | Search, status filter, Create | `{ params; onChange; canManage; onCreate }` | `AppToolbar` + `AppForm` |
| `components/apiClients/ApiClientsTable` | Table and row actions | `{ rows; totalCount; params; wide; perms; onEdit; onRotate; onTest; onRevoke; ... }` | 012 `IntegrationsTable` + `ActionMenu` |
| `components/apiClients/ClientIdCell` | Monospace ID with Copy | `{ clientId; name }` | Custom |
| `components/apiClients/ScopeChips` | Scope chips with label tooltip | `{ scopes; catalog? }` | Custom (`span.pill p-n`) |
| `components/apiClients/ApiClientFormDrawer` | Create and edit | `{ mode; clientId?; onClose; onCreated(r: SecretReveal) }` | 012 `IntegrationDrawer` (`size="form"`) + `AppForm` |
| `components/apiClients/FlowChoice` | Flow radio (or fixed text) | `{ value; onChange; authorizationCodeEnabled; disabled }` | 012 `RadioGroupField` |
| `components/apiClients/ScopePicker` | Checkbox list from the catalogue | `{ value; onChange; scopes; error? }` | 012 `CheckboxField` |
| `components/apiClients/DurationField` | Number plus unit to seconds | `{ seconds; onChange; min; max; error? }` | `AppForm` |
| `components/apiClients/RedirectUriEditor` | Rows with add and remove | `{ value; onChange; errors; allowLocalhost }` | Custom + `AppForm` TextBox |
| `components/apiClients/RotateSecretDialog` | Grace period and confirm | `{ client; onClose; onRotated(r: SecretReveal) }` | `AppDialog` (`dialogSize="md"`) |
| `components/apiClients/ApiClientSecretHost` | Holds the one-time secret in local state, renders the 012 panel | `{ reveal: SecretReveal \| null; onDismiss }` | Custom + `OneTimeSecretPanel` |
| `components/apiClients/ApiClientTestDialog` | Runs the test, shows the outcome | `{ client; onClose }` | `AppDialog` (`dialogSize="md"`) |
| `components/apiClients/RevokeDialog` | Revoke confirmation | `{ client; onClose }` | 012 `ConfirmDialog` (`tone: 'destructive'`) |
| `pages/EnvironmentVariablesTab` | Tab panel; deep-link handler | none | `AppPage` content |
| `components/envVars/EnvVarsToolbar` | Search, type filter, Create | `{ params; onChange; canSecret; onCreate }` | `AppToolbar` + `AppForm` |
| `components/envVars/EnvVarsTable` | Table and row actions | `{ rows; totalCount; params; perms; ... }` | 012 `IntegrationsTable` |
| `components/envVars/MaskedValueCell` | Eight bullets plus fingerprint | `{ fingerprint }` | Custom |
| `components/envVars/ReferencedByChips` | Up to three chips, "+n more" | `{ items }` | Custom (`span.pill p-n`) |
| `components/envVars/VariableDialogs` (replaces the 012 placeholder module in place) | Exports `CreateVariableDialog` and `RotateVariableDialog`, rendered by the 012 provider | `OpenCreateOptions` / `OpenRotateOptions` (012 §10.9) | `AppDialog` (`dialogSize="md"`) + 012 `WriteOnlySecretInput` |
| `components/envVars/EditDescriptionDialog` | Description-only edit | `{ variable; onClose }` | `AppDialog` (`dialogSize="md"`) |
| `components/envVars/DeleteVariableDialog` | Confirm, then blocked mode | `{ variable; onClose }` | `ConfirmDialog` and `AppDialog` (blocked mode) |
| `components/envVars/CreateDeepLinkHandler` | Reads `create`, `type`, `name`, `returnTo`; writes `createdVariable` | none | Custom |

Pure utilities (`utils/`, unit-tested): `validateVariableName`, `validateSecretValue`, `validateRedirectUri`, `formatTokenLifetime`, `secondsFromUnit`, `graceLabel`, `isSafeReturnTo`, `buildCreatedReturnUrl`.

### Uses of CLIENTPKG-012 (no re-definition)

| 012 element | Used for | Delta or note |
|---|---|---|
| `integrationsHttp`, `IntegrationsApiError`, `detailsOf`, `isSecretReferencedDetails` | Every request; blocked-delete names | 30 000 ms JSON, 60 000 ms `…/test` (§8.2); names come from `details`, never `message` (§8.4) |
| `integrationsKeys.apiClients` and `.environmentVariables` (`all, lists, list, detail(id), scopes`; `options({ variableTypes, q })`), `invalidateAreaDetails`, `integrationsKeys.settings()`, `useIntegrationSettings()` | Data layer | §13.2, §13.3; there is no `details()` member |
| `useIntegrationPermissions`, `useListUrlState` | Gating and URL | §7.4, §7.5 |
| `IntegrationsTable`, `IntegrationDrawer`, `ActionMenu`, `ConfirmDialog`, `OneTimeSecretPanel`, `EmptyState`, `ErrorState`, `InlineBanner`, `ErrorReference`, `LoadingSkeleton`, `useIntegrationToast`, formatters | Layout and states | §10 |
| `WriteOnlySecretInput` (`id, label, kind, type, valueRef, onMeta, error?, disabled?`, `SecretMeta`) | Variable value entry | §10.10; its paste, clear, status-line and clipboard-blocked behaviour and copy are 012's; validation of the value by type is this package's (`validateSecretValue`) |
| `VariableDialogsProvider`, `useVariableDialogs`, `CreatedVariable`, `OpenCreateOptions`, `OpenRotateOptions` | Dialog-over-form | §10.9: the shell mounts one provider; `available` is false until this package ships real components or when the user lacks `canSecret` |
| `CredentialRolePicker` | Consumer of the dialogs, `createdVariable` reader | §11.7 |
| `CheckboxField`, `RadioGroupField` | Scopes, flow | §10.12 |
| Version-conflict banner, error summary, dirty guard (`useUnsavedChangesGuard`) | Drawers and dialogs | §11.8 to §11.10 |
| Canonical copy `canon.*` | Rate limit, forbidden, policy refusal, timeout, network | §7.8 Table 4, keys only below |
| Test-ID prefixes `int-apic-`, `int-envvar-`, `int-vardlg-` | Test IDs | §7.8 Table 3; shared sets `int-secret-*`, `int-wosecret-*`, `int-confirm-*`, `int-unsaved-*`, `int-drawer*`, `int-menu-*`, `int-table-*`, `int-state-*` are used as they are |

Deltas this package owns: it replaces the placeholder module `components/envVars/VariableDialogs` in place; it writes the `createdVariable` parameter that 012 reads; it owns the create-variable deep link of Table 1.

### Data Layer

Files: `api/apiClients.api.ts`, `api/environmentVariables.api.ts` (typed functions, no UI logic), `queries/apiClients.queries.ts`, `queries/environmentVariables.queries.ts`, `models/*`, `utils/*`.

#### Keys and hooks

Keys are the 012 `integrationsKeys.apiClients.*` and `integrationsKeys.environmentVariables.*` members (012 §13.2); this package adds no key. Mutation keys: `['integrations','api-clients','mutate', clientId?]` and `['integrations','environment-variables','mutate', name?]`.

| Hook | Key | `staleTime` | Refetch | Notes |
|---|---|---|---|---|
| `useApiClientsList(params)` | `apiClients.list(params)` | 15 s | on window focus | `keepPreviousData`, `pageSize` 25 |
| `useApiClient(clientId, enabled)` | `apiClients.detail(clientId)` | 0 | none | Edit drawer and conflict refetch (`GET /api-clients/{clientId}`) |
| `useApiScopes()` | `apiClients.scopes()` | 30 min | none | Drawers and chips |
| `useIntegrationSettings()` (012) | `integrationsKeys.settings()` | 60 s | on window focus | `authorizationCodeEnabled`, `allowLocalhostRedirects`; `{ supported: false }` is treated as both false |
| `useEnvironmentVariablesList(params)` | `environmentVariables.list(params)` | 15 s | on window focus | `keepPreviousData`, `pageSize` 25 |

Query defaults are 012 §13.1: `retry` is `isRetryable(error) && failureCount < 2`, delay `1000 * 2^failureCount` ms, `networkMode: 'always'`, queries pass `signal`, a caller abort is never shown, **no optimistic updates**. Timeouts are 30 000 ms (60 000 ms for `…/test`); expiry is `kind: 'timeout'`. A mutation that times out has an unknown outcome: copy says so and the recovery is "Refresh", which invalidates the area's lists.

#### Mutations and invalidation (012 rule: own-area lists, `setQueryData` on the detail, nothing else unless stated)

| Mutation | `gcTime` | On success | On error |
|---|---|---|---|
| `useCreateApiClient` | 0 | invalidate `apiClients.lists()`; the secret leaves through `onSecret` only | field errors to the form; `INT-NAME-CONFLICT` to Name |
| `useUpdateApiClient` | default | `setQueryData(detail)`; invalidate `lists()` | `INT-VERSION-CONFLICT` to the 012 banner (host refetches `detail(clientId)`) |
| `useRotateApiClientSecret` | 0 | `setQueryData(detail)` from the non-secret members; invalidate `lists()`; secret through `onSecret` | `INT-STATE-INVALID` inline |
| `useRevokeApiClient` | default | invalidate `lists()`; `setQueryData(detail)` with status `Revoked` when cached | `404` refetches the list |
| `useTestApiClient` | default | none (result held by the dialog) | `429` countdown |
| `useCreateEnvironmentVariable` | 0 | `setQueryData(detail(name))` with the returned DTO; invalidate `environmentVariables.lists()` and `options(*)` | field errors; `INT-NAME-CONFLICT` to Name |
| `useUpdateEnvironmentVariable` (rotate and description edit) | 0 | `setQueryData(detail(name))`; invalidate `lists()` and `options(*)`; **when a value was sent** also `invalidateAreaDetails` and `lists()` of `sources` and `destinations`, because credential fingerprints are part of connector DTOs (stated here as the 012 rule exception) | inline in the dialog |
| `useDeleteEnvironmentVariable` | default | invalidate `lists()` and `options(*)` | `INT-SECRET-REFERENCED` to blocked mode; invalidate `lists()` |

A mutation disables only the controls of its own row (`useIsMutating` with the mutation key) and sets `aria-busy="true"` on that row; a refetch never replaces the table with a skeleton when rows exist.

### Secret handling (GAP-SEC-08, UI-07, FR-015-11, FR-015-14)

These measures are exact and each is asserted by a test. They satisfy CLIENTPKG-012 §10.3 rule 6 and are stricter where noted.

**API client secret (create and rotate).**

1. The mutation variables carry a callback, not the secret: `mutate({ body, onSecret })` where `onSecret: (payload: SecretPayload) => void` (`secret`, `tokenUrl`, optional `authorizeUrl`) is created by `ApiClientSecretHost` and writes to its `useState<SecretReveal | null>`.
2. Inside `mutationFn` the raw response is a local variable. The function calls `onSecret({ secret: raw.clientSecret, tokenUrl: raw.tokenUrl, authorizeUrl: raw.authorizeUrl })` and returns a **sanitised** object: the DTO with `clientSecret` deleted (for rotate, `{ clientId, secretFingerprint, version }`). React Query therefore never receives the secret as `data`, and `variables` contain no secret.
3. The mutations also set `gcTime: 0` and the host calls `reset()` after `onSecret` has run (012 rule 6), as belt and braces.
4. No `onSuccess`, `onSettled`, `select` or `setQueryData` uses the secret. `setQueryData(detail)` is called with the sanitised object only.
5. The secret lives in exactly one place: the `useState` of `ApiClientSecretHost`, passed as the `secret` prop to `OneTimeSecretPanel`. On `onDismiss` the host sets the state to `null`, which unmounts the panel and removes the value from the DOM (unmount, never `display: none` or `hidden`).
6. No persistence: nothing writes the secret to `localStorage`, `sessionStorage`, `IndexedDB`, cookies, `window.name`, the URL, `history.state` (no `navigate(..., { state })` carries it), a query key, a Redux slice, a route param, `console.*` or any logger. The panel has no URL of its own.
7. The secret is not placed in any attribute (`value`, `title`, `aria-label`, `data-*` other than the `data-private="true"` marker of 012 §10.3) and never in a live region. Announcements say "Secret generated. Copy it before closing." only.
8. Leaving the page while the panel is open and unacknowledged uses the 012 §10.3 rule 5 blocker and `beforeunload`.
9. Errors: `IntegrationsApiError` carries only `kind`, `status`, `code`, `errors[]` messages, `correlationId` (012 §8.4); it never carries a request or response body. Nothing in this package passes a request body to a logger or error reporter. A test asserts the error object of a failed create has no `body` and no `clientSecret`.
10. Known limits, stated so they are not mistaken for gaps in the measure: JavaScript strings cannot be zeroed, so after dismissal the value may remain in memory until garbage collected; the client does not clear the clipboard.

**Environment-variable value (create and rotate).**

1. The value is never held in React state, a form library store, a query key, a URL or the DOM. It is held in `valueRef: MutableRefObject<string>` owned by the dialog.
2. The mutation variables carry `{ name, getValue: () => valueRef.current, description, overlapSeconds }`; `mutationFn` reads `getValue()` while building the request. `variables` therefore never contain the value, and `gcTime` is 0.
3. `valueRef.current` is set to `''` on: Clear (012 control), successful submit, failed submit (the user must paste again; 012 §10.10 rule 7 "cleared by the owner after submit success and failure"), Cancel, Esc, dialog close and unmount. The owner dialog performs the clearing, the 012 control clears on unmount.
4. The response is the `EnvironmentVariableDto` (contract §6.2); a `value` member, if ever present, is dropped in the API function.
5. The metadata shown while editing (`SecretMeta`: character count, line count, detected format) is derived from the value on paste and holds no part of it.
6. The control is not an `input` or `textarea` holding the value (012 §10.10 `WriteOnlySecretInput`), so the browser cannot autofill, store or restore it, password managers do not capture it, and no DOM snapshot, serialiser or accessibility tree contains it.

### Screens: API clients

Layout type: Administration Layout; page type: Management Page. Regions inside the tab panel, top to bottom: toolbar, optional partial-state banner, table (the 012 `IntegrationsTable` with its paging control), footnote.

Toolbar: search (`q`, 300 ms debounce, `aria-label="Search API clients"`), Status segmented control (All, Active, Revoked; a `radiogroup` of three buttons, default All), and the single primary action "Create API client" at the right (`canManage`). Footnote below the table when any Revoked row exists: "Revoked clients are listed for 90 days and then removed." (contract §6.1).

Table (`IntegrationsTable`, caption "API clients"):

| Column | Content | Notes |
|---|---|---|
| Name | `name` (bold) and `description` as a second line, one line with `title` | Sortable (`name:asc` default, `name:desc`); contract §1.2 also allows `createdAtUtc`, but only Name is offered (012 §10.7) |
| Client ID | `clientId` in monospace and a Copy icon button (`aria-label="Copy client ID {name}"`) | Copy feedback "Copied" for 2 s in the polite region |
| Flow | "Client credentials" or "Authorization code" (`humanizeEnum`) | |
| Scopes | `ScopeChips`: scope code in monospace, tooltip with the catalogue `label`; at most 3 chips then "+n" | Unknown to the catalogue: the raw code |
| Token lifetime | `formatTokenLifetime(seconds)`: `5 min`, `1 h`, `90 min`, `24 h` | Hidden below 1280 px |
| Created | `formatDateTime(createdAtUtc)` | Hidden below 1280 px |
| Last used | `formatRelative(lastUsedAtUtc)` with absolute `title`, or "Never" | |
| Status | Pill: Active `p-ok`; Revoked `p-n`; unknown value neutral with the raw text | |
| Actions | Button "Edit" (`canManage`) and `ActionMenu` "More actions for {name}": Rotate secret (`canManage`), Test (`canTest`), Revoke (`canManage`, destructive) | Revoked rows: no Edit and no menu; an em dash with `aria-label="No actions available"` |

A Revoked row is muted (an existing muted foreground token, no new colour) and its name is followed by the visually hidden text "Revoked". `formatTokenLifetime(s)`: `s % 3600 === 0` gives `{s/3600} h`; else `s % 60 === 0` gives `{s/60} min`; else `{s} s`.

#### Create and edit drawer

`IntegrationDrawer` (`size="form"`), title "Create API client" or "Edit {name}". Footer: "Create API client" or "Save changes" (primary) and "Cancel". Edit loads `GET /api-clients/{clientId}` (loading skeleton, then the form). Fields in order:

| Field | Control | Required | Default | Validation | Error text | Shown |
|---|---|---|---|---|---|---|
| Name | TextBox | yes | empty | trimmed 1..80 | "Name is required." / "Name must be 80 characters or fewer." (012 form copy) | under the field |
| Description | TextBox multiline | no | empty | 0..500 | "Description must be 500 characters or fewer." | under the field |
| Flow | `FlowChoice` (`RadioGroupField`): "Client credentials: for server-to-server calls with no signed-in user." and, only when `authorizationCodeEnabled`, "Authorization code: for an application that acts for a signed-in user. PKCE is always required." | yes | `ClientCredentials` | one offered value | "Choose a flow." | under the group |
| Flow when Authorization code is not enabled | Client credentials shown as fixed text with the note "Authorization code clients aren't available yet. Ask your administrator to enable them." | | | | | |
| (edit) Flow | read-only text "The flow can't be changed after the client is created."; sent unchanged in `PUT` | | | | | |
| (edit) Client ID | read-only monospace with Copy | | | | | |
| Scopes | `ScopePicker` (`CheckboxField` per catalogue entry: label as name, `scope` in monospace and `description` as supporting text) | yes | none selected | at least one | "Choose at least one scope." | under the group |
| Token lifetime | `DurationField`: number plus unit (Minutes, Hours); supporting text "= {n} seconds" | yes | 1 Hours (3 600 s) | integer seconds 300..86 400 | "Token lifetime must be between 5 minutes and 24 hours." | under the field |
| Redirect URIs | `RedirectUriEditor`, only when the flow is `AuthorizationCode` | yes for that flow | one empty row | below | per row | under each row |
| (edit) Secret fingerprint | "Fingerprint sha256:4a1d…c93b" and "The secret can't be shown again. Rotate it to get a new one." | | | | | |

`validateRedirectUri(uri, allowLocalhost)` mirrors contract §6.1 (the server is the authority): `new URL(uri)` must parse, else "Enter a full URL, for example https://app.example.com/callback."; a `*` gives "Wildcards aren't allowed."; more than 2 048 characters gives "Redirect URIs can be at most 2048 characters."; protocol `https:` is accepted; protocol `http:` is accepted only when the hostname is exactly `localhost` **and** `allowLocalhost` (the `allowLocalhostRedirects` setting from `GET /integrations/settings`, false when unsupported); otherwise "Redirect URIs must use https://." (for `http://localhost` with the setting off: "http://localhost isn't allowed for your tenant."); a duplicate (exact match) gives "This redirect URI is already listed."; an empty row on submit gives "Enter a redirect URI or remove this row." At least one valid row is required ("Add at least one redirect URI."). At most 10 rows: "Add redirect URI" is disabled at 10 with the hint "You can add up to 10 redirect URIs." Rows are added with "Add redirect URI" (focus moves to the new row) and removed with a Remove button (`aria-label="Remove redirect URI {n}"`); the last row cannot be removed while the flow is `AuthorizationCode` (disabled with "At least one redirect URI is required."). Server errors `redirectUris[n]` attach to row `n`, `scopes[n]` to the scope picker (message verbatim), `flow` (including the policy refusal `canon.policyRefusal`) to the flow control, `tokenLifetimeSeconds`, `name`, `description` to those fields; anything else goes to the 012 error summary.

Create sends `CreateApiClientRequest`; on `201` the drawer closes, `onSecret` has already delivered the secret to `ApiClientSecretHost`, which opens the panel. Edit sends `UpdateApiClientRequest` with `version` and `flow`; success shows the toast "API client "{name}" saved." Conflict handling, dirty guard and error summary are 012 §11.8 to §11.10 verbatim (banner title "This API client was changed by someone else"); the refetch is `GET /api-clients/{clientId}`. `409 INT-STATE-INVALID` (the client was revoked meanwhile) shows "This client is revoked and can't be changed."

#### One-time secret panel (create)

012 `OneTimeSecretPanel` with `title` "Client secret for "{name}"", `label` "Client secret", `revealByDefault={false}`, `warning` "This is the only time the secret is shown. Store it in your secret manager now. If you lose it, rotate it to get a new one.", `acknowledgeLabel` "I have copied the client secret and understand it can't be shown again.", and `extra`: a definition list with Client ID (monospace, Copy), Token URL `tokenUrl` (monospace, Copy) and, when the response carries it, Authorization URL `authorizeUrl` (monospace, Copy). Both URLs are the values the API returned (contract §6.1), not derived by the client. Mask, reveal, copy, acknowledgement, Esc confirmation and blockers are 012 §10.3. On dismiss: toast "API client "{name}" created." and focus moves to the new row's Edit button if it is on the current page, otherwise to the table caption.

#### Rotate secret dialog

`AppDialog` (`dialogSize="md"`), title "Rotate secret for "{name}"". Body: "A new secret is generated and shown once. The current secret stops working after the grace period." Field "Keep the old secret valid for": a select with None (0), 5 minutes (300), 15 minutes (900), 1 hour (3 600), 6 hours (21 600), 24 hours (86 400) and "Custom..." which reveals an integer input "Seconds" (0 to 86 400; error "Enter a whole number of seconds from 0 to 86400."); default None. Footer: "Rotate secret" (destructive tone when the grace is 0, otherwise primary) and "Cancel". The body is `{ graceSeconds }` (always sent, including 0). On success the dialog closes and `ApiClientSecretHost` opens the panel: `title` "New client secret for "{name}"", Client ID and URLs in `extra`, and "The previous secret stays valid for {grace}." when `graceSeconds > 0` (`graceLabel`), otherwise "The previous secret no longer works." Toast after dismissal: "Secret rotated for "{name}". New fingerprint {fingerprint}." A revoked client answers `409 INT-STATE-INVALID`: "This client is revoked and can't be rotated."

#### Revoke

012 `ConfirmDialog`, `tone: 'destructive'`, `resourceName` = client name, title "Revoke "{name}"?", body "All unexpired tokens for this client stop working within 60 seconds. A revoked client can't be reactivated. Client ID: {clientId}.", confirm "Revoke client". `onConfirm` sends `DELETE`; a rejection is shown inside the dialog (012 §10.2). A repeated `DELETE` answers `204` (contract §6.1), so confirming again after a timeout is safe. Success: toast "API client "{name}" revoked." and focus to the table caption.

#### Test

`ApiClientTestDialog` runs on open: "Running test..." with an indeterminate bar (`role="status"`). `Passed`: pill "Passed" `p-ok` and "The stored credential obtained a token." plus "It is valid for {formatTokenLifetime(expiresInSeconds)}." when `expiresInSeconds` is present. `Failed`: pill "Failed" `p-bad` and "The stored credential couldn't obtain a token. Rotate the secret if it was lost or changed." (The server test issues a token internally without verifying the secret and discards it, contract §6.1; no token is shown or stored.) `429`: `canon.rateLimited.title` and `canon.rateLimited.text` with a disabled "Test again" button showing the countdown (`canon.rateLimited.buttonWaiting`). A revoked client answers `409 INT-STATE-INVALID`: "This client is revoked and can't be tested."

### Screens: Environment variables

Toolbar: search (`q`, `aria-label="Search environment variables"`), Type multiselect (the six types; repeatable `type` parameter), primary "Create variable" (`canSecret`). Without `canSecret` an `InlineBanner tone=info` above the table reads "Only tenant administrators can create, rotate or delete environment variables. You can view names, types and fingerprints."

Table (`IntegrationsTable`, caption "Environment variables"):

| Column | Content |
|---|---|
| Name | `name` in monospace; the only sortable column (`name:asc` default, `name:desc`) |
| Type | Label: Secret, Connection string, Private key, Password, Token, JSON key (unknown value: raw text) |
| Value | `MaskedValueCell`: `<span aria-hidden="true">••••••••</span>` (always exactly eight bullets, never length-dependent), the visually hidden text "Value hidden.", then the `fingerprint` exactly as received (`sha256:4a1d…c93b`) in monospace |
| Description | two lines with `title`; empty shows an em dash |
| Referenced by | `ReferencedByChips`: up to three chips (`span.pill p-n`) reading `{name}` with the visually hidden prefix "Destination:" or "Source:" and a `title`; more than three show a button "+{n} more" (`aria-expanded`); none shows an em dash |
| Updated | `formatRelative(updatedAtUtc)` with absolute `title` (hidden below 1280 px) |
| Actions | Buttons "Rotate", "Edit description" and "Delete" (`canSecret`; Delete is a destructive text button) |

Type hints used in the dialogs: Secret "A shared secret, for example an HMAC signing key."; Connection string "Key=value pairs, for example Server=db.example.com;Database=idp."; Private key "A PEM or OpenSSH private key."; Password "A password."; Token "A bearer or API token."; JSON key "A JSON service-account key."

#### Create variable dialog

Rendered by `CreateVariableDialog` (the 012 provider opens it for `openCreate` from the Environment variables tab, from a credential picker over any form, or from the deep link). `AppDialog` (`dialogSize="md"`), title "Create variable". `openCreate` requires `allowedTypes` (012 §10.9); the tab passes all six types. Fields:

| Field | Control | Required | Default | Validation | Error text |
|---|---|---|---|---|---|
| Name | TextBox, monospace, `autocomplete="off"`, `spellcheck=false`; **not transformed** while typing (the contract rejects lower-case names) | yes | `suggestedName` upper-cased when given, else empty | `^[A-Z][A-Z0-9_]{2,63}$`; not starting `BOLDIDP_` | See below |
| Type | DropDownList | yes | first of `allowedTypes` | in `allowedTypes` | "Choose a type." |
| Value | 012 `WriteOnlySecretInput` (`kind` `single` for `secret`, `password`, `token`, `connectionString`; `multi` for `privateKey`, `jsonKey`) | yes | empty | 1..8 192 UTF-16 code units (`value.length`), format per type | See below |
| Description | TextBox multiline | no | empty | 0..500 | "Description must be 500 characters or fewer." |

Name errors, evaluated in order, shown after blur or the first invalid change: empty "Name is required."; lower-case letters present "Names must be capital letters. Use A to Z, digits and underscores."; first character not `A–Z` "Name must start with a capital letter."; length outside 3..64 "Name must be 3 to 64 characters."; a character outside `A–Z`, `0–9`, `_` "Use only capital letters, digits and underscores."; starts with `BOLDIDP_` "Names starting with BOLDIDP_ are reserved."; server `INT-NAME-CONFLICT` "A variable named {name} already exists." Helper: "Connectors refer to the variable by this name. It can't be changed later."

When `allowedTypes` has one entry the Type control is read-only text with the hint "This connector accepts only {type label} variables."; with several, only those are listed.

Value errors by type (`validateSecretValue`, fixed messages that never echo the value or a parser message):

| Type | Rule | Message |
|---|---|---|
| any | empty | "Paste a value." |
| any | longer than 8 192 UTF-16 code units | "The value is too long. The limit is 8192 characters." |
| `secret`, `password`, `token`, `connectionString` | contains a line break after the 012 normalisation | "This value contains line breaks. Paste a single-line value." |
| `connectionString` | contains no `=` | "A connection string needs at least one key=value pair, for example Server=db.example.com;Database=idp." |
| `privateKey` | does not start with `-----BEGIN ` or has no matching `-----END ` line | "This doesn't look like a PEM or OpenSSH private key. It must start with -----BEGIN and end with -----END." |
| `privateKey` | begins `-----BEGIN PUBLIC KEY` or `-----BEGIN CERTIFICATE` | "This is a public key or certificate. Paste the private key." |
| `jsonKey` | `JSON.parse` throws or the result is not an object | "This isn't a valid JSON object." |

The server is the authority (it parses PEM, OpenSSH and JSON, contract §2.4). Footer: "Create variable" (primary, disabled until Name, Type and Value are valid and not pending) and "Cancel". Success: the dialog closes, toast "Variable {name} created." (no value), `onCreated({ name, type, fingerprint })` is called with the returned DTO's members, and focus returns to the opener (in the table, to the new row's Rotate button when visible). Closing with a dirty Name, Description or pasted value uses the 012 guard copy ("Discard unsaved changes?" / "Your new variable hasn't been saved."). When the dialog was opened over another form, its own Cancel does not trigger that form's unsaved-changes guard (012 §10.9) and focus returns to the control that opened it.

The pasting, Clear button, status line ("No value pasted.", "Value set: {n} characters", ...), clipboard-blocked message and the masking are the 012 `WriteOnlySecretInput` (§10.10); this package passes `error` and clears `valueRef` as stated in Secret handling.

#### Rotate variable dialog

Rendered by `RotateVariableDialog` for `openRotate({ name, context?, onRotated, onCancel })` and by the table's Rotate action. `AppDialog` (`dialogSize="md"`), title "Rotate {name}". Read-only summary: Name, Type, "Current fingerprint {fingerprint}", and, when `referencedBy` is non-empty, "Used by {names}. They pick up the new value on their next use; you don't need to re-save them." (contract §6.2, CFG-04). Fields: Value (`WriteOnlySecretInput`, same rules for the variable's type, required); "Keep the previous value valid for" (select None (0), 5 minutes (300), 15 minutes (900), 1 hour (3 600), 6 hours (21 600), 24 hours (86 400), Custom...; helper "Use this when the receiver verifies with the secret, for example a webhook signature, so both values are accepted while you update it." default None; custom seconds 0 to 86 400, error "Enter a whole number of seconds from 0 to 86400."); Description (prefilled, 0..500). Footer "Rotate value" and "Cancel". Request `PUT` with `{ value, overlapSeconds, description }` (`overlapSeconds` only together with `value`, contract §6.2). `context="webhook-signing"` adds above the form: "Deliveries, including retries, are signed with the new secret from the next attempt. Update the secret in your receiver at the same time." and preselects "1 hour" for the overlap. Success: dialog closes, toast "Variable {name} rotated. New fingerprint {fingerprint}.", `onRotated({ name, fingerprint })`, list refetch. `404`: "This variable no longer exists."

#### Edit description

`EditDescriptionDialog` (`dialogSize="md"`), title "Edit description for {name}": one textarea (0..500), buttons "Save description" and "Cancel". Request `PUT { description }` with **no `value`** (contract §6.2: value absent = description-only edit; no rotation, no fingerprint change). Success: toast "Description saved for {name}."

#### Delete variable

`DeleteVariableDialog`:

- **Confirm mode** (the row's `referencedBy` is empty): `ConfirmDialog` destructive, `resourceName` = `name`, title "Delete {name}?", body "This permanently deletes the variable and its value. This can't be undone.", confirm "Delete variable". `onConfirm` sends `DELETE`. On `409 INT-SECRET-REFERENCED` the confirm dialog closes (the rejection is handled, not shown inside it), the lists are invalidated and **blocked mode** opens with the connectors read by `detailsOf(error, 'INT-SECRET-REFERENCED', isSecretReferencedDetails)`; if that array is empty the blocked dialog shows the 012 §14.3 text for the code ("This variable is in use" / "Used by {names}. Remove it from those connections first.") with no names.
- **Blocked mode** (the row has `referencedBy`, or after the 409): `AppDialog` with title "Can't delete {name}", lead "{name} is still used by these connectors:", one list item per connector "{Kind label}: {name}" (`kind` `source` or `destination`; an unknown kind shows the raw value), and "Remove the variable from these connectors (Edit, then Credentials), then delete it." Single button "Close". No delete request is sent in blocked mode. Names are never parsed from `message`.
- Success: toast "Variable {name} deleted." and focus to the table caption.

#### Deep link and return-to-form

Two variants; the first keeps the connector form intact and is preferred. Both are 012 behaviours consumed here.

**Variant 1: dialog over the form (no navigation).** The 012 `CredentialRolePicker` calls `useVariableDialogs().openCreate({ allowedTypes: role.variableTypes, suggestedName, onCreated })` when `available` (the shell mounts one `VariableDialogsProvider`; `available` is true once this package replaces the placeholder module and the user holds `canSecret`). The dialog opens as a nested modal above the `IntegrationDrawer` (012 §10.5); the drawer and its values stay mounted and untouched; focus returns to the "Create variable" control. The picker selects `v.name` for that role.

**Variant 2: deep link `create=1`** (the 012 picker's new-tab link when the provider is not available, and any external link). `CreateDeepLinkHandler` on `?tab=environment-variables`:

1. Requires `canSecret`; otherwise shows the read-only note and removes the parameters.
2. Reads `type` (accepted only if one of the six values), `name` (upper-cased, truncated to 64 characters, validated by the dialog), `returnTo`.
3. `isSafeReturnTo(url)`: true only when the string starts with `/integrations`, the next character is end-of-string, `?` or `#`, it contains no `//`, no `\`, no control character, and `new URL(url, location.origin).origin === location.origin`. An unsafe value is ignored.
4. Calls `openCreate({ allowedTypes: [type] or all six, suggestedName: name, ... })`.
5. On success: if `returnTo` is safe, navigate with `replace` to `buildCreatedReturnUrl(returnTo, name)` (the same URL with `createdVariable=<name>` set; the 012 picker reads it once and removes it); toast "Variable {name} created." Otherwise stay, show `InlineBanner tone=success` "Variable {name} created. Return to your other tab and refresh the variable list, or continue here." with "Dismiss", and remove `create`, `type`, `name`, `returnTo` from the URL.
6. On Cancel or close: if `returnTo` is safe, navigate with `replace` to it unchanged; else remove the parameters and stay.
7. Form state in the page that sent the user away is not preserved by this variant (012 §8.2: no draft storage of connector data); this is why variant 1 is preferred and why the 012 link opens in a new tab.

### Security Model

- Authorisation is server-enforced; hidden controls are a convenience (contract §1.4). `403 INT-FORBIDDEN` is handled on every mutation and never retried. `Integration.Secret` also requires the tenant-administrator role on the server (TEN-05); the client shows the controls only to users who hold the claim and the tenant-administrator role (contract §1.4, INT-D12) and treats a `403` as authoritative. An operator-gated refusal (for example `flow = AuthorizationCode` while disabled) is a `400` with `canon.policyRefusal` shown verbatim on the field, with no workaround offered (SR-20).
- Tenant isolation: no tenant id is sent. `404` for another tenant's record is rendered as not found (contract C-08).
- Secrets: see Secret handling. In addition: the client never expects `value`, `clientSecret` outside create and rotate, `token`, or `url` in any list or detail read, and drops them if present (contract X-01 mirror).
- Server strings (`message`, `errors[].message`, variable and client names, descriptions, referencing connector names) are rendered as text only; no `dangerouslySetInnerHTML`; links carry `rel="noopener noreferrer"`.
- `returnTo` is validated by `isSafeReturnTo` (same origin, path under `/integrations`) to prevent open redirects; `name` and `type` are validated before use; `createdVariable` is a variable name only.
- Never logged, stored client-side or placed in URLs, analytics or error reports: secret values, client secrets, pasted values, `SecretMeta` beyond counts, request bodies of the secret-bearing routes. The only persisted state this package writes is the list filters in the URL.
- No new runtime dependency is added. Every input control is a 012 primitive.

### Validation Rules

Collected for traceability (details in the screens):

- API client: name 1..80; description 0..500; flow one of two; at least one scope from the catalogue; token lifetime 300..86 400 seconds; redirect URIs per `validateRedirectUri` (https, exact, no wildcard, `http://localhost` only when the setting allows it, 1 to 10 entries of at most 2 048 characters for `AuthorizationCode`); `graceSeconds` integer 0..86 400.
- Environment variable: name `^[A-Z][A-Z0-9_]{2,63}$` and not `BOLDIDP_`-prefixed; type one of six; value 1..8 192 UTF-16 code units with the per-type format check; description 0..500; `overlapSeconds` integer 0..86 400 and only with a value.
- Filters: `status` in `Active | Revoked`; `type` in the six values; `pageSize` fixed at 25; `page` positive integer.
- URL parameters: `create` only the literal `1`; `type` in the six values; `name` and `returnTo` as in the deep link rules; unknown values are dropped.

### Audit Requirements

The client writes no audit records; the server does (contract §9). The client sends the requests that produce them and tests assert the requests. Every request has `X-Correlation-Id`; every error shows `Reference: <id>` (012 §8.5).

| UI action | Request | Server audit action (contract §9.2) |
|---|---|---|
| Create API client | `POST /api-clients` | `integration.apiclient.created` |
| Edit API client | `PUT` | `integration.apiclient.updated` |
| Rotate secret | `POST …/rotate-secret` | `integration.apiclient.secret-rotated` (`valueChanged: true`, no secret) |
| Revoke | `DELETE` | `integration.apiclient.revoked` |
| Test | `POST …/test` | `integration.apiclient.test` |
| Create variable | `POST /environment-variables` | `integration.envvar.created` |
| Rotate variable | `PUT` with `value` (and `overlapSeconds`) | `integration.envvar.rotated` |
| Edit description | `PUT` without `value` | not named in the contract §9.2 catalogue (gap G-015-03) |
| Delete variable | `DELETE` | `integration.envvar.deleted` |

### Accessibility

Target WCAG 2.1 AA. The behaviours below are asserted with role, name and keyboard tests (Testing Library) and a named human review step.

- **Structure.** Tab content starts at heading level 2 ("API clients" / "Environment variables"). Tables are `IntegrationsTable` with a caption, column headers, `aria-sort` on Name, `aria-busy` while refetching. Revoked rows carry visually hidden "Revoked". Status and type are always text.
- **Names.** Row buttons start with their visible label: "Edit {name}", "Rotate {name}" (variables), "Delete {name}"; the menu button is "More actions for {name}" (012 §10.6). The paste control (012 `WriteOnlySecretInput`) is labelled "Value" with `aria-describedby` for helper, status and error. Chips have the kind prefix as hidden text. The Copy buttons are "Copy client ID {name}".
- **Dialogs and drawer.** `role="dialog"` (`alertdialog` for the destructive `ConfirmDialog`), `aria-modal`, `aria-labelledby`, `aria-describedby`. Initial focus: first invalid or first field in forms (the Name field), Cancel in destructive confirmations, the heading in blocked mode and test results. Focus returns to the opener; when the opener is gone (a deleted row, a revoked client's actions) focus goes to the table caption. A dialog opened over a form drawer returns focus to the control that opened it.
- **Secret panel.** 012 §10.3 governs (focus trap, Esc confirmation, `aria-pressed` reveal). This package adds: the polite region announces "Secret generated. Copy it before closing." once on open, and never the secret.
- **Write-only input.** Roles, names and announcements are the 012 control's (§10.10); this package supplies the label, error and the clearing behaviour.
- **Redirect URI editor.** Each row has a label "Redirect URI {n}"; errors are associated by `aria-describedby`; Add and Remove announce "Redirect URI added. {n} rows." and "Redirect URI removed. {n} rows."
- **Keyboard map.**

| Context | Keys | Result |
|---|---|---|
| Anywhere | Tab / Shift+Tab | Visual order |
| Status segmented control | ArrowLeft / ArrowRight | Moves and selects; Home / End first / last |
| Table row buttons, menu | Enter / Space; menu per 012 §10.6 | Activate / open |
| Dialog, drawer | Esc | Closes; a dirty form asks first (012 §11.10); the secret panel asks until acknowledged (012 §10.3) |
| Write-only input | Ctrl+V / Cmd+V | Pastes; typing does nothing |
| Redirect URI row | Enter in a row | Adds a row after it; does not submit |
| "+{n} more" chips | Enter / Space | Expands |

- **Live regions.** One polite region per tab: "Loaded {n} API clients.", "Loaded {n} variables.", "Copied.", "Value set: …", "Value cleared.", "Test passed." / "Test failed.", "Secret generated. Copy it before closing."; mutation errors `role="alert"`.
- **Reduced motion.** No animation under `prefers-reduced-motion: reduce`; the 2-second "Copied" state is text only.

### Responsive behaviour

Supported width is 1024 px and above (UI-10). Neither tab uses a card grid.

| Viewport | API clients table | Environment variables table | Drawers and dialogs |
|---|---|---|---|
| ≥ 1280 px | All columns | All columns | Form drawer 480 px; dialogs `md` 480 px |
| 1024 to 1279 px | Token lifetime and Created hidden (shown in the Edit drawer) | Updated hidden | Form drawer 440 px |
| 768 to 1023 px (not a supported target, must not break) | As 1024 px; Last used hidden | As 1024 px | Drawer 100 %; dialogs 100 % minus 32 px (012 Table 2) |
| < 768 px | The table scrolls horizontally inside its own container; the page never scrolls horizontally | Same | Drawer 100 %; dialogs 100 % minus 32 px |

The toolbar wraps to two rows below 1280 px. Column visibility comes from a `useMediaQuery('(min-width: 1280px)')` hook that tests can mock. Long `clientId` and names ellipsise with `title`.

### State Matrix

Texts are exact (keys in the Copy table). `Reference: {id}` is the response `correlationId`. `n/a` rows say why.

#### API clients tab

| State | Trigger | Visible text | Recovery |
|---|---|---|---|
| loading | first load, no data | 5 skeleton rows, `aria-busy`; `role="status"` "Loading API clients…" | none |
| empty (none) | `totalCount = 0`, no filters | "No API clients yet" / "Create an API client so partner systems can submit documents through the REST API." (without Manage: "No API clients have been created. A tenant administrator can create one.") | Button "Create API client" (Manage) |
| empty (filtered) | `totalCount = 0`, filters active | "No API clients match your filters." | Button "Clear filters" |
| error | non-timeout failure | "Couldn't load API clients" / "Something went wrong." + `Reference: {id}` | Button "Try again" |
| success | rows | table | — |
| partial | refetch error with rows present | `InlineBanner` "Couldn't refresh. Showing the last loaded data." | Button "Retry" |
| partial | settings unavailable or `authorizationCodeEnabled` false (drawer) | only Client credentials is offered with "Authorization code clients aren't available yet. Ask your administrator to enable them." | none |
| partial | scope catalogue failed | chips show raw scope codes; in the drawer the picker shows "Scopes couldn't be loaded." | Button "Retry" |
| forbidden | `403` | "You don't have permission to view this." / "Ask an administrator for the Integration.Read permission." | none |
| timeout | `kind: 'timeout'` | "This is taking longer than expected" / "The server hasn't answered yet." | Button "Try again" |

#### API client drawer (create and edit)

| State | Visible text | Recovery |
|---|---|---|
| loading (edit) | skeleton form; "Loading API client…" | none |
| loading (scopes) | picker shows "Loading scopes…" | none |
| empty (no scopes returned) | "No scopes are available. Contact your administrator." and Create disabled | none |
| error (load) | "Couldn't load this API client." + `Reference: {id}`; `404`: "This API client doesn't exist or was deleted." | "Try again" / "Close" |
| error (save) | 012 error summary "There is a problem" with field errors | edit and resubmit |
| success | create: closes, secret panel opens; edit: closes, toast "API client "{name}" saved." | — |
| partial | version conflict banner (012 §11.9, "This API client was changed by someone else") | "Load latest values" / "Save my changes anyway" |
| forbidden | banner `canon.forbidden.mutation` "You don't have permission to do this." and Save hidden | "Close" |
| revoked (`409 INT-STATE-INVALID`) | banner "This client is revoked and can't be changed." | "Close" |
| timeout | banner "We could not confirm that the change was saved. Refresh to check, then try again." | Button "Refresh" |

#### Secret panel host, rotate, revoke, test

| Surface | State | Visible text | Recovery |
|---|---|---|---|
| Rotate dialog | loading | button "Rotating…", dialog not dismissible | none |
| Rotate dialog | error | inline banner with mapped message and `Reference: {id}` | edit and retry |
| Rotate dialog | success | closes; secret panel opens | — |
| Rotate dialog | forbidden / timeout / not found | "You don't have permission to do this." / "We could not confirm that the secret was rotated. Refresh to check before rotating again." / "This API client no longer exists." | "Close" / "Refresh" / "Close" |
| Rotate dialog | revoked (`409 INT-STATE-INVALID`) | "This client is revoked and can't be rotated." | "Close" |
| Secret panel | n/a loading and error | the value is present when it opens; copy failure force-reveals (012 §10.3) | manual copy |
| Revoke | loading / error / success | "Working…" / banner inside the dialog / closes, toast | "Cancel" re-enabled on error |
| Revoke | forbidden / timeout / not found | "You don't have permission to do this." / "We could not confirm that the client was revoked. Refresh to check." / "This API client no longer exists." | "Close" / "Refresh" / "Close" |
| Test | loading | "Running test…" | none |
| Test | success / failed | Passed / Failed texts | "Close", "Test again" |
| Test | forbidden / timeout / rate-limited / revoked | `canon.forbidden.mutation` / `canon.timeout.title` and `canon.timeout.text` / `canon.rateLimited.title`, `canon.rateLimited.text` and the countdown / "This client is revoked and can't be tested." | "Close" / "Test again" / wait / "Close" |

#### Environment variables tab

| State | Trigger | Visible text | Recovery |
|---|---|---|---|
| loading | first load | 5 skeleton rows; "Loading variables…" | none |
| empty (none) | `totalCount = 0` | "No environment variables yet" / "Store the secrets your connectors need. Values are write-only: you can't read them back." (without Secret: "No environment variables have been created. A tenant administrator can create them.") | Button "Create variable" (Secret) |
| empty (filtered) | filters active | "No variables match your filters." | Button "Clear filters" |
| error | failure | "Couldn't load environment variables" / "Something went wrong." + `Reference: {id}` | "Try again" |
| success | rows | table | — |
| partial | refetch error with rows | banner "Couldn't refresh. Showing the last loaded data." | "Retry" |
| forbidden | `403` | "You don't have permission to view this." / "Ask an administrator for the Integration.Read permission." | none |
| timeout | `kind: 'timeout'` | "This is taking longer than expected" / "The server hasn't answered yet." | "Try again" |
| read-only note | no `canSecret` | banner "Only tenant administrators can create, rotate or delete environment variables. You can view names, types and fingerprints." | none |

#### Variable dialogs

| Surface | State | Visible text | Recovery |
|---|---|---|---|
| Create | loading | button "Creating…", fields disabled, value control disabled | none |
| Create | empty | n/a (empty form) | — |
| Create | error | field errors; unfielded: banner with mapped message and `Reference: {id}`; the value control is cleared and the status line reads "No value pasted." | paste again, resubmit |
| Create | success | closes; toast "Variable {name} created."; `onCreated` | — |
| Create | partial | clipboard blocked: "Your browser blocked clipboard access. Click the field and press Ctrl+V (Cmd+V on Mac)." | paste with the keyboard |
| Create | forbidden | banner "You don't have permission to do this." | "Close" |
| Create | timeout | "We could not confirm that the variable was created. Refresh the list to check before creating it again." | "Refresh" |
| Rotate | loading / error / success | as Create; success toast "Variable {name} rotated. New fingerprint {fingerprint}." | |
| Rotate | forbidden / timeout / not found | "You don't have permission to do this." / "We could not confirm that the variable was rotated. Refresh to check." / "This variable no longer exists." | "Close" / "Refresh" / "Close" |
| Delete confirm | loading / error / success | "Working…" / banner / closes, toast "Variable {name} deleted." | |
| Delete blocked | n/a states | title "Can't delete {name}" with the connectors from `errors[i].details` (or the 012 text without names when `details` is missing) | "Close" |
| Edit description | loading / error / success | "Saving..." / banner with mapped message and `Reference: {id}` / closes, toast "Description saved for {name}." | "Close" |
| Edit description | forbidden / timeout / not found | `canon.forbidden.mutation` / "We could not confirm that the description was saved. Refresh to check." / "This variable no longer exists." | "Close" / "Refresh" / "Close" |
| Delete | forbidden / timeout / not found | "You don't have permission to do this." / "We could not confirm that the variable was deleted. Refresh to check." / "This variable no longer exists." | "Close" / "Refresh" / "Close" |
| Deep link | invalid `type` / `returnTo` | ignored silently | — |
| Deep link | no `canSecret` | the read-only note; parameters removed | none |

### Copy table

Keys are under `integrations.apiClients.*` and `integrations.envVars.*` (written `ac.` and `ev.` below), in `copy.ts` (012 §18). `{x}` are placeholders. Canonical strings of CLIENTPKG-012 §7.8 Table 4 (`canon.rateLimited.*`, `canon.forbidden.*`, `canon.policyRefusal`, `canon.timeout.*`, `canon.network.*`) are used by key and never restated; the generic error texts (`validation`, `not-found`, `INT-STATE-INVALID`, `INT-SECRET-REFERENCED`) are 012 §14.3 unless a row here is more specific; the `WriteOnlySecretInput` texts (paste, clear, status line, clipboard blocked) are 012 §10.10. Quotation marks and apostrophes are straight.

| Key | Text |
|---|---|
| `ac.tab.title` | API clients |
| `ac.search.label` / `ac.search.placeholder` | Search API clients / Search by name |
| `ac.filter.status` / `.all` / `.active` / `.revoked` | Status / All / Active / Revoked |
| `ac.filter.clear` | Clear filters |
| `ac.create` | Create API client |
| `ac.table.caption` | API clients |
| `ac.col.name` / `.clientId` / `.flow` / `.scopes` / `.lifetime` / `.created` / `.lastUsed` / `.status` / `.actions` | Name / Client ID / Flow / Scopes / Token lifetime / Created / Last used / Status / Actions |
| `ac.flow.ClientCredentials` / `.AuthorizationCode` | Client credentials / Authorization code |
| `ac.status.Active` / `.Revoked` | Active / Revoked |
| `ac.lastUsed.never` | Never |
| `ac.lifetime.min` / `.hour` / `.sec` | {n} min / {n} h / {n} s |
| `ac.scopes.more` | +{n} |
| `ac.copyId` / `ac.copyId.aria` / `ac.copied` | Copy / Copy client ID {name} / Copied |
| `ac.noActions` | No actions available |
| `ac.footnote` | Revoked clients are listed for 90 days and then removed. |
| `ac.action.edit` / `.rotate` / `.test` / `.revoke` | Edit / Rotate secret / Test / Revoke |
| `ac.action.edit.aria` / `.more.aria` | Edit {name} / More actions for {name} |
| `ac.state.loading` | Loading API clients… |
| `ac.state.empty.title` / `.body` / `.bodyReadOnly` | No API clients yet / Create an API client so partner systems can submit documents through the REST API. / No API clients have been created. A tenant administrator can create one. |
| `ac.state.filtered` | No API clients match your filters. |
| `ac.state.error.title` / `.body` | Couldn't load API clients / Something went wrong. |
| `ac.state.partial` | Couldn't refresh. Showing the last loaded data. |
| `ac.state.notFound` | This API client doesn't exist or was deleted. |
| `ac.form.title.create` / `.edit` | Create API client / Edit {name} |
| `ac.form.submit.create` / `.edit` | Create API client / Save changes |
| `ac.form.loading` | Loading API client… |
| `ac.form.name` / `.description` | Name / Description |
| `ac.form.flow` | Flow |
| `ac.form.flow.immutable` | The flow can't be changed after the client is created. |
| `ac.form.flow.error` | Choose a flow. |
| `ac.form.clientId` | Client ID |
| `ac.form.scopes` / `.loading` / `.error` / `.empty` / `.required` | Scopes / Loading scopes… / Scopes couldn't be loaded. / No scopes are available. Contact your administrator. / Choose at least one scope. |
| `ac.form.lifetime` / `.unitMin` / `.unitHour` / `.seconds` / `.error` | Token lifetime / Minutes / Hours / = {n} seconds / Token lifetime must be between 5 minutes and 24 hours. |
| `ac.form.redirect` / `.add` / `.remove.aria` / `.row.aria` | Redirect URIs / Add redirect URI / Remove redirect URI {n} / Redirect URI {n} |
| `ac.form.redirect.lastRow` | At least one redirect URI is required. |
| `ac.form.redirect.empty` | Enter a redirect URI or remove this row. |
| `ac.form.redirect.wildcard` | Wildcards aren't allowed. |
| `ac.form.fingerprint` / `.note` | Fingerprint {fingerprint} / The secret can't be shown again. Rotate it to get a new one. |
| `ac.form.conflict.noun` | API client |
| `ac.form.refresh` | Refresh |
| `ac.secret.title.create` | Client secret for "{name}" |
| `ac.secret.title.rotate` | New client secret for "{name}" |
| `ac.secret.label` | Client secret |
| `ac.secret.warning` | This is the only time the secret is shown. Store it in your secret manager now. If you lose it, rotate it to get a new one. |
| `ac.secret.ack` | I have copied the client secret and understand it can't be shown again. |
| `ac.secret.graceNone` | The previous secret no longer works. |
| `ac.toast.created` | API client "{name}" created. |
| `ac.toast.createdNoSecret` | API client "{name}" created. It has no client secret. |
| `ac.toast.saved` | API client "{name}" saved. |
| `ac.toast.rotated` | Secret rotated for "{name}". New fingerprint {fingerprint}. |
| `ac.toast.revoked` | API client "{name}" revoked. |
| `ac.rotate.title` | Rotate secret for "{name}" |
| `ac.rotate.body` | A new secret is generated and shown once. The current secret stops working after the grace period. |
| `ac.rotate.grace` | Keep the old secret valid for |
| `ac.rotate.grace.0` / `.300` / `.900` / `.3600` / `.21600` / `.86400` / `.custom` | None / 5 minutes / 15 minutes / 1 hour / 6 hours / 24 hours / Custom… |
| `ac.rotate.seconds` / `.error` | Seconds / Enter a whole number of seconds from 0 to 86400. |
| `ac.rotate.confirm` / `.pending` | Rotate secret / Rotating… |
| `ac.rotate.revoked` | This client is revoked and can't be rotated. |
| `ac.rotate.timeout` | We could not confirm that the secret was rotated. Refresh to check before rotating again. |
| `ac.revoke.title` | Revoke "{name}"? |
| `ac.revoke.body` | All unexpired tokens for this client stop working within 60 seconds. A revoked client can't be reactivated. Client ID: {clientId}. |
| `ac.revoke.confirm` | Revoke client |
| `ac.revoke.timeout` | We could not confirm that the client was revoked. Refresh to check. |
| `ac.test.running` | Running test… |
| `ac.test.passed` / `.failed` | Passed / Failed |
| `ac.test.passedText` | The stored credential obtained a token. |
| `ac.test.valid` | It is valid for {duration}. |
| `ac.test.failedText` | The stored credential couldn't obtain a token. Rotate the secret if it was lost or changed. |
| `ac.test.issued` | Token issued: {yesNo} |
| `ac.test.again` | Test again |
| `ev.tab.title` | Environment variables |
| `ev.search.label` / `.placeholder` | Search environment variables / Search by name |
| `ev.filter.type` / `.all` | Type / All types |
| `ev.type.secret` / `.connectionString` / `.privateKey` / `.password` / `.token` / `.jsonKey` | Secret / Connection string / Private key / Password / Token / JSON key |
| `ev.hint.secret` | A shared secret, for example an HMAC signing key. |
| `ev.hint.connectionString` | Key=value pairs, for example Server=db.example.com;Database=idp. |
| `ev.hint.privateKey` / `.password` / `.token` / `.jsonKey` | A PEM or OpenSSH private key. / A password. / A bearer or API token. / A JSON service-account key. |
| `ev.create` | Create variable |
| `ev.note.readOnly` | Only tenant administrators can create, rotate or delete environment variables. You can view names, types and fingerprints. |
| `ev.table.caption` | Environment variables |
| `ev.col.name` / `.type` / `.value` / `.description` / `.referencedBy` / `.updated` / `.actions` | Name / Type / Value / Description / Referenced by / Updated / Actions |
| `ev.value.hidden` | Value hidden. |
| `ev.ref.destination` / `.source` | Destination / Source |
| `ev.ref.more` / `.less` | +{n} more / Show fewer |
| `ev.state.loading` | Loading variables… |
| `ev.state.empty.title` / `.body` / `.bodyReadOnly` | No environment variables yet / Store the secrets your connectors need. Values are write-only: you can't read them back. / No environment variables have been created. A tenant administrator can create them. |
| `ev.state.filtered` | No variables match your filters. |
| `ev.state.error.title` / `.body` | Couldn't load environment variables / Something went wrong. |
| `ev.create.title` | Create variable |
| `ev.field.name` / `.type` / `.value` / `.description` | Name / Type / Value / Description |
| `ev.name.help` | Connectors refer to the variable by this name. It can't be changed later. |
| `ev.name.required` | Name is required. |
| `ev.name.length` | Name must be 3 to 64 characters. |
| `ev.name.reserved` | Names starting with BOLDIDP_ are reserved. |
| `ev.name.conflict` | A variable named {name} already exists. |
| `ev.type.error` | Choose a type. |
| `ev.type.locked` | This connector accepts only {type} variables. |
| `ev.desc.error` | Description must be 500 characters or fewer. |
| `ev.value.tooLong` | The value is too long. The limit is 8192 characters. |
| `ev.value.lines` | This value contains line breaks. Paste a single-line value. |
| `ev.value.connString` | A connection string needs at least one key=value pair, for example Server=db.example.com;Database=idp. |
| `ev.value.privateKey` | This doesn't look like a PEM or OpenSSH private key. It must start with -----BEGIN and end with -----END. |
| `ev.value.publicKey` | This is a public key or certificate. Paste the private key. |
| `ev.value.json` | This isn't a valid JSON object. |
| `ev.create.submit` / `.pending` | Create variable / Creating… |
| `ev.create.timeout` | We could not confirm that the variable was created. Refresh the list to check before creating it again. |
| `ev.toast.created` | Variable {name} created. |
| `ev.toast.deleted` | Variable {name} deleted. |
| `ev.rotate.title` | Rotate {name} |
| `ev.rotate.current` | Current fingerprint {fingerprint} |
| `ev.rotate.notFound` | This variable no longer exists. |
| `ev.rotate.timeout` | We could not confirm that the variable was rotated. Refresh to check. |
| `ev.delete.title` | Delete {name}? |
| `ev.delete.body` | This permanently deletes the variable and its value. This can't be undone. |
| `ev.delete.confirm` | Delete variable |
| `ev.delete.timeout` | We could not confirm that the variable was deleted. Refresh to check. |
| `ev.blocked.title` | Can't delete {name} |
| `ev.blocked.lead` | {name} is still used by these connectors: |
| `ev.blocked.item` | {kind}: {name} |
| `ev.blocked.help` | Remove the variable from these connectors (Edit, then Credentials), then delete it. |
| `ev.deeplink.dismiss` | Dismiss |
| `ac.form.flow.cc` | Client credentials: for server-to-server calls with no signed-in user. |
| `ac.form.flow.ac` | Authorization code: for an application that acts for a signed-in user. PKCE is always required. |
| `ac.form.flow.acDisabled` | Authorization code clients aren't available yet. Ask your administrator to enable them. |
| `ac.form.redirect.min` | Add at least one redirect URI. |
| `ac.form.redirect.max` | You can add up to 10 redirect URIs. |
| `ac.form.redirect.long` | Redirect URIs can be at most 2048 characters. |
| `ac.form.redirect.url` | Enter a full URL, for example https://app.example.com/callback. |
| `ac.form.redirect.https` | Redirect URIs must use https://. |
| `ac.form.redirect.localhost` | http://localhost isn't allowed for your tenant. |
| `ac.form.redirect.dup` | This redirect URI is already listed. |
| `ac.form.redirect.added` / `.removed` | Redirect URI added. {n} rows. / Redirect URI removed. {n} rows. |
| `ac.form.revoked` | This client is revoked and can't be changed. |
| `ac.form.timeout` | We could not confirm that the change was saved. Refresh to check, then try again. |
| `ac.secret.url.token` / `.authorize` / `.clientId` | Token URL / Authorization URL / Client ID |
| `ac.secret.announce` | Secret generated. Copy it before closing. |
| `ac.secret.graceKept` | The previous secret stays valid for {grace}. |
| `ac.test.revoked` | This client is revoked and can't be tested. |
| `ev.action.rotate` / `.editDescription` / `.delete` | Rotate / Edit description / Delete |
| `ev.name.lower` | Names must be capital letters. Use A to Z, digits and underscores. |
| `ev.name.start` | Name must start with a capital letter. |
| `ev.name.chars` | Use only capital letters, digits and underscores. |
| `ev.value.required` | Paste a value. |
| `ev.rotate.usedBy` | Used by {names}. They pick up the new value on their next use; you don't need to re-save them. |
| `ev.rotate.overlap` | Keep the previous value valid for |
| `ev.rotate.overlap.help` | Use this when the receiver verifies with the secret, for example a webhook signature, so both values are accepted while you update it. |
| `ev.rotate.overlap.none` / `.300` / `.900` / `.3600` / `.21600` / `.86400` / `.custom` | None / 5 minutes / 15 minutes / 1 hour / 6 hours / 24 hours / Custom... |
| `ev.rotate.overlap.error` | Enter a whole number of seconds from 0 to 86400. |
| `ev.rotate.webhook` | Deliveries, including retries, are signed with the new secret from the next attempt. Update the secret in your receiver at the same time. |
| `ev.rotate.submit` / `.pending` | Rotate value / Rotating... |
| `ev.toast.rotated` | Variable {name} rotated. New fingerprint {fingerprint}. |
| `ev.editDesc.title` / `.submit` | Edit description for {name} / Save description |
| `ev.editDesc.toast` | Description saved for {name}. |
| `ev.editDesc.timeout` | We could not confirm that the description was saved. Refresh to check. |
| `ev.deeplink.created` | Variable {name} created. Return to your other tab and refresh the variable list, or continue here. |
| `common.close` / `.cancel` / `.refresh` / `.retry` | Close / Cancel / Refresh / Try again |
| `error.notFoundClient` | This API client no longer exists. |

### Test IDs

Prefixes and convention are CLIENTPKG-012 §7.8 Table 3 (`int-apic-` API clients tab, `int-envvar-` environment variables tab, `int-vardlg-` create and rotate variable dialogs). IDs are declared in `types/testIds.ts` only. Shared elements keep their 012 ids: `int-secret-*` (one-time panel), `int-wosecret-<id>`, `int-wosecret-status-<id>`, `int-wosecret-paste-<id>`, `int-wosecret-clear-<id>`, `int-wosecret-error-<id>` (write-only input; the `id` prop this package passes is `value`), `int-confirm-*`, `int-unsaved-*`, `int-drawer*`, `int-menu-*`, `int-table-*`, `int-state-*`, `int-pill`, `int-toast-*`, `int-form-checkbox-<id>`, `int-form-radio-<name>[-<value>]`. This package adds only the ids below; children of a repeated parent carry the parent id first (`<id>` is the `clientId` or the variable `name` lower-cased).

| Surface | `data-testid` |
|---|---|
| API clients tab | `int-apic-panel`, `int-apic-heading`, `int-apic-search`, `int-apic-filter-status`, `int-apic-clear`, `int-apic-create`, `int-apic-footnote`, `int-apic-banner-partial` (table is `int-table-api-clients`) |
| Row | `int-apic-name-<id>`, `int-apic-clientid-<id>`, `int-apic-copy-<id>`, `int-apic-flow-<id>`, `int-apic-scopes-<id>`, `int-apic-lifetime-<id>`, `int-apic-created-<id>`, `int-apic-lastused-<id>`, `int-apic-status-<id>`, `int-apic-edit-<id>`; menu items use `int-menu-item-<action>-<id>` with actions `rotate`, `test`, `revoke` |
| Drawer | `int-apic-form-name`, `int-apic-form-description`, `int-apic-form-flow` (radio set `int-form-radio-flow`), `int-apic-form-flow-note`, `int-apic-form-flow-readonly`, `int-apic-form-clientid`, `int-apic-form-scopes`, `int-apic-form-scopes-error`, `int-apic-form-lifetime`, `int-apic-form-lifetime-unit`, `int-apic-form-lifetime-seconds`, `int-apic-form-redirect-<index>`, `int-apic-form-redirect-add`, `int-apic-form-redirect-remove-<index>`, `int-apic-form-redirect-error-<index>`, `int-apic-form-fingerprint`, `int-apic-form-revoked` (submit, cancel, conflict and summary are the 012 `int-form-*` ids) |
| Secret extras | `int-apic-secret-clientid`, `int-apic-secret-tokenurl`, `int-apic-secret-authorizeurl`, `int-apic-secret-grace` |
| Rotate, test | `int-apic-rotate-dialog`, `int-apic-rotate-grace`, `int-apic-rotate-custom`, `int-apic-rotate-error`, `int-apic-rotate-confirm`, `int-apic-rotate-cancel`, `int-apic-test-dialog`, `int-apic-test-result`, `int-apic-test-again`, `int-apic-test-countdown`, `int-apic-test-close` (revoke uses `int-confirm-*`) |
| Environment variables tab | `int-envvar-panel`, `int-envvar-heading`, `int-envvar-search`, `int-envvar-filter-type`, `int-envvar-clear`, `int-envvar-create`, `int-envvar-note-readonly`, `int-envvar-banner-partial`, `int-envvar-banner-created` (table is `int-table-environment-variables`) |
| Row | `int-envvar-type-<id>`, `int-envvar-value-<id>`, `int-envvar-fingerprint-<id>`, `int-envvar-description-<id>`, `int-envvar-refs-<id>`, `int-envvar-refs-more-<id>`, `int-envvar-updated-<id>`, `int-envvar-rotate-<id>`, `int-envvar-editdesc-<id>`, `int-envvar-delete-<id>` |
| Create dialog | `int-vardlg-create`, `int-vardlg-create-name`, `int-vardlg-create-type`, `int-vardlg-create-type-locked`, `int-vardlg-create-description`, `int-vardlg-create-submit`, `int-vardlg-create-cancel`, `int-vardlg-create-error` (the value control is `int-wosecret-value`) |
| Rotate dialog | `int-vardlg-rotate`, `int-vardlg-rotate-fingerprint`, `int-vardlg-rotate-usedby`, `int-vardlg-rotate-webhook-note`, `int-vardlg-rotate-overlap`, `int-vardlg-rotate-overlap-custom`, `int-vardlg-rotate-description`, `int-vardlg-rotate-submit`, `int-vardlg-rotate-cancel` |
| Edit description, delete | `int-vardlg-editdesc`, `int-vardlg-editdesc-text`, `int-vardlg-editdesc-submit`, `int-envvar-blocked`, `int-envvar-blocked-item-<index>`, `int-envvar-blocked-close` (confirm mode uses `int-confirm-*`) |

### Test Plan

Tooling is what the repository has: `vitest`, Testing Library, jsdom and `msw` (ICC §0). Layout, colour and screen-reader checks are the named human review steps HR-015-01 to HR-015-04 and are never recorded as passed by a test. Suite IDs use the prefixes below; acceptance criteria use `AC-015-nn` and no test is named with that form (012 §7.8 Table 3). Every test lists the acceptance criteria it proves. MSW fixtures are copied from contract examples.

#### Unit (`vitest`, no DOM)

| ID | Proves | Covers |
|---|---|---|
| EU-01 | `validateVariableName`: accepts `ERP_WEBHOOK_SIGNING_SECRET`, `ABC`; rejects `AB`, `a_b`, `1ABC`, 65 characters, `ABC-D`, `BOLDIDP_X`, with the specified message in the specified order (lower-case has its own message) | AC-015-15 |
| EU-02 | `validateSecretValue` per type: every row of the value-rules table with the exact message; 8 192 UTF-16 code units pass and 8 193 fail (a surrogate pair counts as two); messages never contain any part of the input (sentinel) | AC-015-15 |
| EU-03 | `validateRedirectUri`: https accepted; `http://localhost` and `http://localhost:3000/cb` accepted only with `allowLocalhost`; `http://example.com`, `ftp://x`, `https://*.example.com`, `not a url`, a 2 049-character URL rejected with the specified message; duplicates flagged | AC-015-05 |
| EU-04 | `formatTokenLifetime`: 300 gives `5 min`, 3 600 gives `1 h`, 5 400 gives `90 min`, 86 400 gives `24 h`, 301 gives `301 s` | AC-015-02 |
| EU-05 | `secondsFromUnit`, the 300..86 400 range check, `graceLabel` for 0, 300, 3 600, 86 400 | AC-015-05, AC-015-11 |
| EU-06 | `isSafeReturnTo`: accepts `/integrations?tab=destinations`; rejects `https://evil.example`, `//evil.example`, `/integrations//x`, `/integrationsX`, `/\evil`, a control character, `javascript:alert(1)`; `buildCreatedReturnUrl` appends and replaces `createdVariable` | AC-015-18 |

#### Component (`vitest` + Testing Library + MSW)

| ID | Proves | Covers |
|---|---|---|
| EC-01 | API clients table: all columns, copy button writes the Client ID and announces "Copied", scope chips with tooltip labels, lifetime formatting, "Never" for null `lastUsedAtUtc`, status pills for Active, Revoked and an unknown value | AC-015-02 |
| EC-02 | Revoked row is muted, shows hidden "Revoked", has no Edit or menu and the "No actions available" label; the footnote appears only when a Revoked row exists | AC-015-02 |
| EC-03 | Permission subsets (ICC U-05): Read-only hides Create, Edit, menu; Manage without Test hides Test; Test-only shows only Test; variables without Secret hide Create, Rotate, Edit description, Delete and show the note | AC-015-03 |
| EC-04 | Tab state matrix: every row of "API clients tab" and "Environment variables tab" renders its exact text and recovery control | AC-015-04, AC-015-23 |
| EC-05 | Create drawer: defaults (Client credentials, 1 hour); scopes from the catalogue; required validations with exact copy; redirect rows only for Authorization code, 1 to 10 rows, last row not removable, per-row errors, server `redirectUris[n]` on row `n`, `scopes[n]` on the picker | AC-015-05 |
| EC-06 | Flow gating: with `authorizationCodeEnabled: false` or `{ supported: false }` only Client credentials is offered with the note; with `true` both are offered; an existing Authorization-code client shows its flow read-only on edit | AC-015-05 |
| EC-07 | Create sends exactly `CreateApiClientRequest` members; `201` closes the drawer and opens the secret panel with the `tokenUrl` and `authorizeUrl` of the response; `409 INT-NAME-CONFLICT` on Name; a policy refusal on `flow` shown verbatim; input kept | AC-015-05, AC-015-07 |
| EC-08 | Edit loads `GET /api-clients/{clientId}`, sends `version` and `flow`, flow read-only, fingerprint shown; the conflict banner is the 012 one with "Load latest values" (confirmation) and "Save my changes anyway" (refetched `version`); revoked `409` message; dirty guard | AC-015-06 |
| EC-09 | Secret panel after create: masked by default, Client ID and URLs in `extra`, Done disabled until acknowledged, Esc before acknowledgement asks; announcement text contains no secret | AC-015-07 |
| EC-10 | Secret absence (ICC X-04, FR-015-11): after acknowledging and dismissing, `document.body.innerHTML` and `textContent` lack the sentinel secret; the query cache and mutation cache JSON contain no sentinel; `localStorage`, `sessionStorage`, `history.state` and `location.href` lack it; a console spy recorded nothing containing it; while open the secret is in no attribute and no live region | AC-015-08 |
| EC-11 | Mutation shape: `mutationFn` returns an object without `clientSecret`; `variables` contain a function, not the secret; `gcTime` is 0; the mutation cache is empty after the flow | AC-015-09 |
| EC-12 | Failed create: the thrown `IntegrationsApiError` has no body and no secret; the error UI shows `Reference: <id>` | AC-015-10 |
| EC-13 | Rotate dialog: default None; presets and Custom; range error; body `{ graceSeconds }` always present including 0; panel shows the grace line or "no longer works"; revoked `409` message; secret absence as in EC-10 | AC-015-11 |
| EC-14 | Revoke: confirmation names the client; Cancel sends nothing (ICC U-04); confirm sends `DELETE`; a repeated `204` is a success; the row becomes Revoked; failure shows inside the dialog | AC-015-12 |
| EC-15 | Test dialog: running, Passed with and without `expiresInSeconds`, Failed, `429` canonical countdown, canonical timeout, revoked `409`; never shows a token | AC-015-13 |
| EC-16 | Variables table: the masked value is exactly eight bullets for every row, fingerprint shown as received, hidden "Value hidden." text, referenced-by chips with kind prefix, "+n more" expands, em dash when none; the type filter sends repeated `type` | AC-015-14 |
| EC-17 | Create variable dialog: name validation in order (lower-case is not transformed), type locking from `allowedTypes`, suggested name upper-cased, description limit, submit disabled until valid, body exactly `{ name, type, value, description? }`, `409 INT-NAME-CONFLICT` on Name; success uses the returned `EnvironmentVariableDto` | AC-015-15 |
| EC-18 | Write-only value (the 012 control inside the dialog): the sentinel is absent from `innerHTML` before and after submit; the value is cleared on success, on failure, on Cancel, on Esc and on unmount (a resubmit without pasting is blocked with "Paste a value."); mutation `variables` hold `getValue`, not the value; the mutation cache is empty after settle | AC-015-16 |
| EC-19 | Rotate variable: current fingerprint and used-by text; webhook note and 1-hour overlap preselected only with `context="webhook-signing"`; body `{ value, overlapSeconds, description }`; `overlapSeconds` never sent without `value`; success toast with the new fingerprint; `404` message | AC-015-17 |
| EC-20 | Edit description sends `PUT { description }` with no `value` and no `overlapSeconds`; no fingerprint change; toast | AC-015-17 |
| EC-21 | Delete: confirm names the variable; Cancel sends nothing; a row with `referencedBy` opens blocked mode without a request; otherwise `DELETE`, and `409 INT-SECRET-REFERENCED` closes the confirm and opens blocked mode listing the `errors[i].details` names (the message text is never used); missing `details` shows the 012 text without names | AC-015-12, AC-015-17 |
| EC-22 | Deep link: `?create=1&type=privateKey&name=my_key` opens Create with the type locked and the name upper-cased; invalid `type` ignored; unsafe `returnTo` ignored; safe `returnTo` navigates with `replace` and `createdVariable` after success and unchanged on Cancel; without `returnTo` the success banner shows and the parameters are removed; without Secret nothing opens | AC-015-18 |
| EC-23 | `useVariableDialogs()`: `available` is true with `canSecret` once the placeholder module is replaced; `openCreate` from inside an open `IntegrationDrawer` keeps the drawer mounted with its values, traps focus in the dialog, returns focus to the opener, calls `onCreated` with `{ name, type, fingerprint }` and `onCancel` on Cancel; `openRotate` likewise | AC-015-19, AC-015-20 |
| EC-24 | Unknown enum values (`flow`, `status`, `type`, `referencedBy.kind`, test `outcome`) render neutral fallbacks without throwing (ICC C-02) | AC-015-21 |
| EC-25 | Unknown response members are ignored; a response `value` or `clientSecret` on a list or detail read is dropped before reaching the cache | AC-015-14, AC-015-21 |

#### Route (`vitest`)

| ID | Proves | Covers |
|---|---|---|
| ER-01 | `?tab=api-clients` and `?tab=environment-variables` render inside the shell; without Read the forbidden state shows | AC-015-03 |
| ER-02 | URL state: `status`, `q`, `type` (repeatable), `page` round-trip; defaults omitted; filter change resets `page`; no drawer or dialog parameter exists; `create=1` and its companions are removed on close with `replace` | AC-015-01, AC-015-18 |

#### API contract (`msw`, one test per function; ICC C-01)

| ID | Proves | Covers |
|---|---|---|
| EM-01 | Each function sends the contract method and path, `Authorization: Bearer`, `X-Correlation-Id`, encodes identifiers and parses the fixture; list query strings carry `page`, `pageSize=25`, `sort=name:asc`, repeated `type` and set filters only | AC-015-01 |
| EM-02 | Create, update, rotate, test and variable bodies contain exactly the specified members; `PUT` api-client includes `version` and `flow`; no `tenantId`; no unknown keys | AC-015-05, AC-015-11, AC-015-15 |
| EM-03 | Status handling: `201`, `200`, `204` (including a repeated revoke), `400` with `errors[]` and `field`, `401`, `403`, `404`, `409` with each of `INT-NAME-CONFLICT`, `INT-VERSION-CONFLICT`, `INT-STATE-INVALID`, `INT-SECRET-REFERENCED` (with `details`), `429` with `Retry-After` | AC-015-23 |
| EM-04 | Timeouts raise `kind: 'timeout'` at 30 s and 60 s (fake timers); an unmount aborts a pending read with no UI | AC-015-23 |
| EM-05 | Invalidation matrix: after each mutation exactly the listed keys are invalidated; a variable rotation with a value also invalidates connector detail and list keys | AC-015-22 |
| EM-06 | Secret-bearing routes: no request or response body appears in any log, error object, cache or storage for create and rotate (API client) and create and rotate (variable) | AC-015-08, AC-015-10 |

#### Accessibility (Testing Library)

| ID | Proves | Covers |
|---|---|---|
| EA-01 | Roles and names: table caption and headers, `aria-sort`, button names, dialog and alertdialog roles, labels on every control, chips' hidden prefixes, segmented control as `radiogroup` | AC-015-24 |
| EA-02 | Keyboard: arrow keys in the status control; Enter adds a redirect row; Esc behaviours (clean, dirty, unacknowledged secret); Tab order and trap in dialogs and drawer | AC-015-24 |
| EA-03 | Focus: initial focus per surface; return to opener; fallback to the table caption; dialog over drawer returns to the opening control | AC-015-24 |
| EA-04 | Live regions: every announcement of the Accessibility section; the secret is never announced; errors use `role="alert"` | AC-015-24 |
| EA-05 | Colour is never the only signal; invalid controls have `aria-invalid` and an associated message | AC-015-24 |

#### Named human review steps (never recorded as passed by a test)

| ID | Step | Evidence |
|---|---|---|
| HR-015-01 | At 1280 px and 1024 px, light and dark, both tabs, the drawer, the dialogs, the secret panel (fake value) and the blocked-delete dialog show no page-level horizontal scrolling; layout at 768 px and 375 px as specified | Screenshots on the PR, viewport recorded |
| HR-015-02 | Light and dark appearance matches the reference prototype; no new hex literal in `git diff` (command output recorded) | Screenshots and command output |
| HR-015-03 | Screen-reader pass (VoiceOver or NVDA) of the API clients table, the create drawer, the secret panel and the paste-only value control | Reviewer name and notes in the task card |
| HR-015-04 | In a real browser, paste into the value control by keyboard, context menu and the Paste button, and confirm that typing, dropping and dragging do nothing | Notes in the task card |

### Acceptance Criteria

Each criterion is proved by the listed test or command (TF-02). `NOT RUN` is recorded, never `PASS`, when a suite cannot execute.

| ID | Criterion | Proof |
|---|---|---|
| AC-015-01 | The list requests carry `page`, `pageSize=25`, `sort=name:asc`, set filters (repeated `type`) and URL-encoded identifiers; the URL carries only the listed parameters | EM-01, ER-02 |
| AC-015-02 | The API clients table shows every specified column and formatting; revoked rows have no actions | EC-01, EC-02, EU-04 |
| AC-015-03 | Control visibility equals the permission matrix for each permission subset; routes show forbidden without Read | EC-03, ER-01 |
| AC-015-04 | Every row of every state matrix table renders its exact text and recovery control | EC-04, EC-15, EC-21 |
| AC-015-05 | Create sends exactly the specified members; flow, scopes, lifetime and redirect URIs are validated as specified; Authorization code is offered only when enabled | EC-05, EC-06, EC-07, EU-03, EU-05, EM-02 |
| AC-015-06 | Edit sends `version` and `flow`, makes the flow read-only, and a stale version keeps the user's edits with the two 012 choices | EC-08 |
| AC-015-07 | The client secret is shown once after create and after rotate with acknowledgement required, with the returned URLs | EC-07, EC-09, EC-13 |
| AC-015-08 | After dismissal the secret is absent from the DOM, query cache, mutation cache, `localStorage`, `sessionStorage`, `history.state`, URL and console | EC-10, EM-06 |
| AC-015-09 | The secret never appears in React Query `data` or `variables`, and the mutation cache is empty after the flow | EC-11 |
| AC-015-10 | A failed secret-bearing request exposes no body or secret in the error object or any log | EC-12, EM-06 |
| AC-015-11 | Rotate sends `graceSeconds` (default 0, 0..86 400) and the panel states the grace outcome | EC-13, EU-05, EM-02 |
| AC-015-12 | Revoke and Delete require a confirmation naming the resource and send nothing on cancel; a repeated revoke is a success | EC-14, EC-21 |
| AC-015-13 | Test shows the outcome and never a token | EC-15 |
| AC-015-14 | The variables table shows exactly eight bullets and the fingerprint, never a value, plus referenced-by chips | EC-16, EC-25 |
| AC-015-15 | Variable name and per-type value validation match the contract and never echo the value | EU-01, EU-02, EC-17, EM-02 |
| AC-015-16 | The value is entered by paste only, never rendered, and cleared on every exit path | EC-18 |
| AC-015-17 | Variable rotation sends `{ value, overlapSeconds, description }`; description-only edit sends no `value`; deletion is blocked with the referencing connectors named from `errors[i].details` | EC-19, EC-20, EC-21 |
| AC-015-18 | The deep link honours `create`, `type`, `name` and a validated `returnTo` and writes `createdVariable` as specified | EU-06, EC-22, ER-02 |
| AC-015-19 | The dialog-over-form variant keeps the form mounted and returns the created name and focus | EC-23 |
| AC-015-20 | The 012 placeholder module is replaced and `available` becomes true only for users holding `canSecret` | EC-23 |
| AC-015-21 | Unknown enum values and unexpected response members never crash | EC-24, EC-25 |
| AC-015-22 | Every mutation invalidates exactly the keys of the invalidation table | EM-05 |
| AC-015-23 | Timeouts, network and rate-limit responses produce the canonical states and the unknown-outcome copy for mutations | EM-03, EM-04, EC-04 |
| AC-015-24 | Accessibility behaviours of the Accessibility section hold | EA-01 to EA-05 |
| AC-015-25 | `tsc -b && vite build` succeeds; `vitest run` passes with counts recorded | commands (ICC U-12, U-13) |
| AC-015-26 | No new `#rrggbb` literal, no `any`, no `@ts-ignore`, no `console` in production paths | HR-015-02 command output, `tsc -b`, repository search recorded (ICC U-08, U-11) |

### Traceability

| Requirement | Functional requirement | Tests |
|---|---|---|
| REQ §9.2 API clients tab; contract §6.1, SR-07 | FR-015-01 to 10 | EC-01 to EC-15, EU-03 to EU-05 |
| REQ §9.2 secret shown once; UI-07; GAP-SEC-08; ICC X-04 | FR-015-03, 08, 11 | EC-09 to EC-13, EM-06 |
| REQ §9.2 Environment variables tab; contract §6.2, §8.5 | FR-015-12 to 17 | EC-16 to EC-21, EU-01, EU-02 |
| CFG-02, CFG-06 (write-only) | FR-015-13, 14 | EC-18, EC-25 |
| Contract §1.3 version conflict | FR-015-07 | EC-08 |
| UI-09 confirmations | FR-015-09, 16 | EC-14, EC-21 |
| CLIENTPKG-012 §10.9, §11.7 dialog-over-form and deep link | FR-015-18, 19 | EU-06, EC-22, EC-23 |
| UI-01 to UI-10 | all | EC-*, EA-*, HR-015-* |
| ICC C-01, C-02, U-01 to U-13, X-04 | all | EM-01 to EM-06, EC-24, EC-10, EA-*, commands |

### Follow-On Readiness

- **Public clients:** if the contract later adds a confidential or public choice, add a switch to `FlowChoice`; the secret host needs only what the response carries.
- **Authorization code:** the flow option is already gated by `authorizationCodeEnabled`; enabling it server-side needs no client change.
- **`keyVaultReference` variables** (deferred, contract §2.4): when accepted, add the type to the Create dialog list with its hint and copy; the table already renders an unknown type with its raw text.
- **API client usage and token inspection:** none planned; the detail key leaves room for a usage panel.

### Definition of Done

- [ ] CLIENTPKG-012 is merged or its names are confirmed at the Context Gate; the placeholder module `components/envVars/VariableDialogs` has been replaced in place
- [ ] Context Gate recorded `CONTEXT READY`; the real `Integration.*` claim constants, the tenant-administrator role claim, the API origin accessor and the clipboard helper were confirmed and recorded in the task card
- [ ] Every acceptance criterion above is evidenced by real command output in the task card Evidence table (TF-08); anything that could not run is `NOT RUN`
- [ ] `tsc -b && vite build` and `vitest run` outputs and counts recorded
- [ ] State matrix: one test per row (ICC U-01); every copy key used; no hard-coded user-visible string in the diff; canonical keys used, not restated
- [ ] Secret handling measures 1 to 10 (API client) and 1 to 6 (variable) each have the named test and pass; the sentinel-secret scan (EC-10, EM-06) output is attached
- [ ] `openspec/uiux/Screen-Catalog.md`, the Integrations spec leaf and architecture notes updated where this package changes them
- [ ] Each open gap below has a decision row in `.agent/DECISIONS-REQUIRED.md` (ICC §6) and the shipped behaviour matches the "Ships with" text
- [ ] Human review steps HR-015-01 to HR-015-04 attached to the PR
- [ ] Branch `IDP-<ID>`, commit `<ID>: <summary>`, PR title `Feature(<ID>):`, PR body per the confirmed template; one task per PR (T-404 and T-405 may be separate PRs)

### Contract gaps found

Re-baselined against contract v1.0 as amended. Resolved items are listed once; only open items need a decision.

**Resolved by the contract (no action)**

| Former gap | Resolved by |
|---|---|
| Missing `POST` and `PUT /api-clients` bodies; `flow` in `PUT` | SR-07, §6.1 (`PUT` includes `flow`) |
| Public versus confidential clients | SR-07 (all Phase 1 clients are confidential); `AuthorizationCode` gated by `authorizationCodeEnabled` (SR-01, SR-07) |
| Scope minimum and unknown scope; redirect URI limits; `AllowLocalhostRedirects` visibility | §6.1 (at least one scope, `400` on `scopes[n]`, at most 10 URIs of at most 2 048 characters); `allowLocalhostRedirects` on `GET /settings` (SR-01) |
| No `GET /api-clients/{clientId}` | §6.1 |
| `PUT`, `rotate-secret`, `test` on Revoked; repeated `DELETE` | §6.1 (`409 INT-STATE-INVALID`; second `DELETE` is `204`) |
| Token and authorization URLs | §6.1 (`tokenUrl`, `authorizeUrl` in create and rotate responses) |
| Description-only edit; overlap; description length; character counting | §6.2 (`value` optional, `overlapSeconds`, 0..500, UTF-16 code units) |
| Create and rotate response shape | §6.2 (`EnvironmentVariableDto`) |
| `INT-SECRET-REFERENCED` entry format; `referencedBy.kind` values | C-04 and §6.2 (`details { kind, id, name }`), SR-15 |
| Lower-case names | §6.2 (`400`) |
| Sort fields and repeatable `type` filter | §1.2, §6.2 |
| Nullability rule | §1.2 |
| Secret input control, dialog provider, `createdVariable` | CLIENTPKG-012 §10.9, §10.10, §11.7 |
| Tenant-administrator claim | §1.4 (role claim confirmed at the Context Gate, INT-D12) |

**Still open**

| ID | Gap | Proposed resolution | Ships with |
|---|---|---|---|
| G-015-01 | Nullability of `ApiClientDto.description` and `lastUsedAtUtc`: the example shows non-null values but a client created without a description, or never used, cannot have them | Mark both nullable in §6.1 | Typed nullable; the UI shows an em dash and "Never" |
| G-015-02 | Whether rotating an environment variable changes `requiresTest` or `state` of the connectors that reference it (CFG-04 says no re-save) | State that rotation never changes either | Assumed unchanged; connector keys are invalidated only to refresh fingerprints |
| G-015-03 | Contract §9.2 names no audit action for a description-only environment-variable edit | Add `integration.envvar.updated` | Request sent as specified |
| G-015-04 | `overlapSeconds` is specified on the variable `PUT` without saying whether it applies to every type or only to signing secrets | State that it applies to any type | Offered for every type with an explanatory helper; the server decides |
| G-015-05 | The rotate response gives no time at which the old API-client secret expires, so the client can show only the duration of `graceSeconds` | Return `previousSecretExpiresAtUtc` | Duration only ("stays valid for 1 hour") |

