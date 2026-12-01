# CLIENTPKG-012 Integrations Foundation and Shell

## Enterprise Work Package

### 1. Status

Draft Baseline

- Task coverage: T-401 (Integrations page shell and tabs) plus the client prerequisites shared by CLIENTPKG-013, 014, 015 and 016.
- Normative inputs: `docs/integrations/Integrations-API-Contract.md` (REQ-INTEGRATIONS-001-API, "the contract"), `docs/integrations/REQ-INTEGRATIONS-001-Requirements.md` §5, §7, §8, §9, §11.10, `docs/integrations/Integrations-Connector-Config-Schemas.md` (field definitions; referenced, never duplicated here).
- Where this file and the contract differ, the contract wins and the difference is recorded in "Contract gaps found" (§25). The contract was amended after the first draft of this package (paging and sortable fields, `ApiError.details`, schema keywords, upload policy, settings, document types, public upload error codes); this revision follows the amended contract.
- Tooling in the client repository today (`package.json`): `tsc -b` (the only static gate), `vite build`, `vitest`, Testing Library (`@testing-library/react`, `user-event`, `jest-dom`), `jsdom`, `msw`, `react-router-dom` 6, `@tanstack/react-query` 5, `react-hook-form`, `zod`, React 18.3 and Syncfusion EJ2 packages. There is **no linter, no accessibility test library, no browser-automation runner and no QR library** (Implementation Completeness Contract §4, TD-01 to TD-05). Every criterion that would need one is a named human review step, never a pass.
- Repository rule: this document was written without reading `src/**`. Every code name marked "to be confirmed at the Context Gate" MUST be confirmed by running the Context Gate (`python .agent/tools/harness.py context start feature --task <T-id>`) before the implementer opens `src/**`. The behaviour requirement next to each such name is fixed; only the name is open.

### 2. Objective

Replace the `UnderDevelopment` placeholder at `/integrations` with the real Integrations screen (SCR-013): page chrome, the four-tab bar, permission gating, and every piece that CLIENTPKG-013 (Sources), 014 (Destinations), 015 (API clients and Environment variables) and 016 (public Mobile upload page, which shares only conventions, not code) would otherwise each reinvent: the API client layer, envelope and error handling, the schema-driven connector form, status pill, confirmation dialog, one-time secret panel, connector picker, table, card grid, empty/loading/error primitives, toasts, the central copy table, query-key factories and the test conventions.

After this package a developer building any tab writes only that tab's data hooks, cards/tables and copy. No tab package may add a second form renderer, a second error mapper, a second confirm dialog or a second secret display.

### 3. Scope

#### Included
- Route `/integrations` (lazy-loaded), `?tab=` deep linking, page chrome, custom `.tabs` tab bar with keyboard navigation, tab content registry with a "not ready" state for tabs whose package is not merged yet
- Permission gating (route, nav entry, control visibility) per contract §1.4 (including the tenant-administrator role for secret controls) and the 403 handling rules
- `apiRoutes.integrations` endpoint group (all packages' routes, defined once here, including `sources.syncRun`, `uploadPolicy`, `settings`, `documentTypes`)
- Additive bearer authorization in the shared `apiClient` (UI-05), `integrationsHttp` helper, `ApiResponse<T>` parser, `IntegrationsApiError` mapping with typed `details`, correlation-id propagation and the "Reference: <id>" display
- Shared TypeScript models (envelope, paging, catalogue, schema subset, enumerations, health, test result, settings, upload policy, document types)
- `ConnectorForm` (schema-driven renderer) with its documented extension points (`fieldOverrides`, `afterFields`, `extraPayload`, `extraErrors`, `extraDirty`, `renderRoleActions`, `onValuesChange`, `onConfigDirtyChange`), `FieldRenderer`, `MappingEditor` (baseline with extension points), `CredentialRolePicker`, advanced disclosure, `showWhen` (fields and credential roles), server-error-to-field mapping, `version` conflict banner, dirty-state guard
- Shared primitives: `ConnectionStatusPill`, `ConfirmDialog`, `OneTimeSecretPanel`, `WriteOnlySecretInput`, `VariableDialogsProvider` and `useVariableDialogs()` (contract and shell mount; the dialog bodies are CLIENTPKG-015), `TestResultPanel`, `ConnectorPickerDialog`, `IntegrationDrawer` (named sizes, nested dialogs), `ActionMenu`, `IntegrationsTable`, `CardGrid`/`ConnectionCard` shell, `Pager`, `EmptyState`, `LoadingSkeleton`, `ErrorState`, `InlineBanner`, `ErrorReference`, toast host, and the `AppForm` primitives `checkbox` and `radio-group`
- `integrationsKeys` query-key factory (all areas, `detail(id)` only), shared hooks (`useConnectorCatalog`, `useEnvironmentVariableOptions`, `useIntegrationSettings`, `useUploadPolicy`, `useDocumentTypes`), query defaults, `normalizeParams`
- Central copy table `copy.ts` for shared strings, error strings, the ingestion reason-code and test-reason-code maps, and the canonical strings of §7.8
- The four single-owner convention tables of §7.8: URL state, drawer sizes, test-ID prefixes, canonical copy
- Formatters (bytes, date-time, relative time, duration), `SOURCE_KIND_LABELS`, `CONNECTOR_LABELS`, connector icon map
- Mock/dev permission supply for the four `Integration.*` claims
- Documentation updates required in `openspec/uiux`: the `/integrations` route-map row and public-route sentence in `Navigation-Specification.md`, and the wrapper-exception entries in the two Syncfusion documents (the Screen Catalog edit for SCR-013 and SCR-020 is already done)
- Test infrastructure for the feature (MSW handlers and typed fixtures, render helpers, `FakeXhr` and `makeFile` helpers reused by CLIENTPKG-013 and 016's test patterns, the `noColourLiterals` and import-scan tests)
- Light and dark theme compliance with existing tokens

#### Excluded
- Sources tab content, Batch upload panel, Mobile upload link panel (CLIENTPKG-013)
- Destinations tab content, deliveries, reconciliation summary (CLIENTPKG-014)
- API clients tab, Environment variables tab and the **bodies** of the Create/Rotate variable dialogs (CLIENTPKG-015; the routes, keys, provider contract and `WriteOnlySecretInput` are defined here, the screens are not)
- The public Mobile upload page `/m/upload/:linkId` (CLIENTPKG-016; it must not import any code from this package)
- Any server work, any change to `requestJson` default behaviour, any change to CLIENTPKG-006 / 011 screens (their source badge/filter amendment is a separate follow-on, see CLIENTPKG-013 §Repository dependency)
- Tab counts on the tab bar (contract §8.6 allows them; decision: not in Phase 1, to avoid four extra requests on load)
- Localization beyond English; the copy table is structured so a later translation resource can replace it (§18)
- A QR code for mobile links (TD-03, see CLIENTPKG-013)
- Any linter configuration, any accessibility test library, any visual-regression or browser-automation tool (TD-01, TD-04, TD-05)
- Deleting `src/modules/integrations/pages/IntegrationsPreview.tsx` (stays as an unreferenced visual reference; only the route binding is replaced)

### 4. Package Relationships and Dependencies

| Package | Owns | Consumes from CLIENTPKG-012 |
|---|---|---|
| 012 (this) | Everything in "Included" above | n/a |
| 013 Sources | Sources hooks/cards/drawers, batch upload, mobile link issuance | All shared components, keys, http, copy, `ConnectorForm`, `OneTimeSecretPanel`, `ConfirmDialog`, `TestResultPanel`, `FakeXhr` |
| 014 Destinations | Destination hooks/cards, deliveries, mapping UX (replaces the `MappingEditor` body in place), event-type and document-type field overrides | Same as 013, plus the `ConnectorForm` extension points, `useVariableDialogs()` |
| 015 API clients + Env vars | Tables, the bodies of the Create/Rotate/Edit variable dialogs, `?create=1` handling, `?createdVariable=` return flow | `IntegrationsTable`, `OneTimeSecretPanel`, `WriteOnlySecretInput` contract, `VariableDialogsProvider` contract, `ConfirmDialog`, keys, http, copy |
| 016 Mobile upload page | Public page, its own API helper, copy and tests | Nothing at runtime (isolation is a requirement); shares only the Screen Catalog entry SCR-020, the test-ID convention (prefix `mu-`) and the testing-helper pattern (it has its own copy of `FakeXhr`, see CLIENTPKG-016) |

Dependency graph and delivery order (each arrow means "must be merged first"):

```text
012 (foundation)
 ├─► 013 (Sources)
 ├─► 015 (API clients + Environment variables)
 └─► 014 (Destinations)   also requires 013 (patterns) and 015 (dialog bodies)
server T-109 ─► 016 (Mobile upload page; no runtime dependency on 012 to 015)
```

Stated precisely:
1. **012 first.** Nothing else starts before 012 is merged (016 may start in parallel because it shares no code).
2. **013 after 012.** 013 proves the shared form, test panel and one-time panel on real screens.
3. **014 depends on 013 and 015**: on 013 for the established patterns (card, test dialog, history drawer) and on 015 for the Create/Rotate variable dialog bodies that the signing-secret action and the credential picker open. Until 015 is merged, 012's `VariableDialogsProvider` reports `available: false` and the new-tab link and a "Rotate in Environment variables" link are used instead (§10.9).
4. **015 depends on 012 only** and may run in parallel with 013. It supplies the dialog bodies by replacing the placeholder module `components/envVars/VariableDialogs.tsx` that 012 ships.
5. **016 depends on server task T-109** and on 012 only for the Screen Catalog edit (§7.7). It has no runtime dependency on 012 to 015.

### 5. Business Requirements

#### User Story 1
As a tenant administrator, I want one Integrations screen with clearly separated areas for where documents come from and where results go, so that I can set up and operate connections without engineering help.

#### User Story 2
As an operator without management rights, I want to see the state of connections without seeing controls I cannot use, so that I am never offered an action that will fail.

#### User Story 3
As a support engineer, I want every error to show a reference id I can copy, so that I can find the matching server log entry.

#### User Story 4
As a security reviewer, I want no secret value, token or one-time link to survive in browser storage, the query cache or the DOM after it has been shown, so that the client cannot leak credentials.

### 6. Functional Requirements

FR-012-01. Route `/integrations` renders the Integrations page and replaces the `UnderDevelopment` binding for that path. The component is lazy-loaded.
FR-012-02. The page shows title `Integrations`, subtitle `Connect where documents come from and where results go.` and a tab bar `Sources` · `Destinations` · `API clients` · `Environment variables`, built with the existing custom `.tabs` pattern (`role="tablist"`, `aria-selected`), not Syncfusion `TabComponent` (UI-01).
FR-012-03. The active tab is stored in `?tab=` with the values `sources` (default), `destinations`, `api-clients`, `environment-variables`. An unknown value is replaced (history replace) by `sources`.
FR-012-04. Tab buttons are operable with ArrowLeft, ArrowRight, Home and End (roving tabindex, automatic activation). Tab panels use `role="tabpanel"` with `aria-labelledby`.
FR-012-05. The route and the navigation entry require `Integration.Read`. Without it the existing forbidden page renders and the navigation entry is absent (Navigation-Specification §5.6).
FR-012-06. Controls follow the visibility map in §7.5: hidden when the claim is missing, disabled only when the control explains a state (contract §1.4).
FR-012-07. Every API call in the feature goes through `integrationsHttp`, which attaches `Authorization: Bearer <token>`, sends `X-Correlation-Id`, parses the `ApiResponse<T>` envelope and throws `IntegrationsApiError` (§8).
FR-012-08. A `401` from any integrations call triggers the existing session-expired flow once; a `403` never does.
FR-012-09. Every error surface (inline banner, error state, toast, dialog error) shows `Reference: <correlationId>` with a copy button.
FR-012-10. `ConnectorForm` renders any catalogue entry from `configurationSchema`, `credentialRoles` and `defaults` using only the keyword subset of contract §3.1, with zero connector-specific code.
FR-012-11. `ConnectorForm` validates client-side what the schema says (mirroring), maps every server `errors[].field` to a field, summarizes all errors, and handles `409 INT-VERSION-CONFLICT` without discarding the user's edits.
FR-012-12. `ConnectionStatusPill` implements the contract §2.2 table and is the only place that table exists.
FR-012-13. `ConfirmDialog` names the affected resource in title or body for every destructive action (UI-09).
FR-012-14. `OneTimeSecretPanel` shows a secret or link once, offers copy, requires an acknowledgement, and holds the value only in component-local state that is cleared on dismiss, unmount and route change (GAP-SEC-08).
FR-012-15. `ConnectorPickerDialog` lists catalogue entries by category with search and returns the chosen `connectorId`.
FR-012-16. The page has defined loading, empty, error, forbidden and offline/timeout presentations for every shared component (§14).
FR-012-17. All user-visible strings come from `copy.ts` (§18); no component contains a string literal that a user can read.
FR-012-18. No colour literal is introduced anywhere in the feature (UI-03); light and dark both render from existing tokens (UI-08). The only exception is the QR code in CLIENTPKG-013, documented there.
FR-012-19. A tab whose package is not yet merged shows `TabNotReady` instead of crashing, so 012 ships alone.
FR-012-20. The documentation edits of §7.7 (Navigation Specification row and Syncfusion wrapper exceptions) are part of the pull request; the Screen Catalog already carries SCR-013 and SCR-020.
FR-012-21. `ConnectorForm` exposes the documented extension points (§10.8) so no package forks it; `MappingEditor` is replaceable in place.
FR-012-22. One shell-level `VariableDialogsProvider` lets any form open the Create/Rotate variable dialogs without navigating (§10.9); until CLIENTPKG-015 supplies the dialog bodies it reports `available = false` and consumers fall back.
FR-012-23. `WriteOnlySecretInput` is the only secret entry control; its DOM never holds the value (§10.10).
FR-012-24. `TestResultPanel` renders every test outcome for sources and destinations with one test-ID set (§10.11).
FR-012-25. Shared hooks exist for settings, upload policy and document types (§8.6, §13.3).
FR-012-26. The unsaved-changes guard works with a data router (`useBlocker`) and, when the router is not a data router, through `beforeunload` plus in-app prompts at the points this feature controls (§11.10).
FR-012-27. The four single-owner convention tables of §7.8 are the only definitions of URL state, drawer sizes, test-ID prefixes and canonical copy.

### 7. Client Contract

#### 7.1 Route and navigation

| Item | Value |
|---|---|
| Route | `/integrations` (authenticated, inside the Authenticated Layout, Management Layout per Page-Layouts §2.2) |
| Deep link | `/integrations?tab=<sources\|destinations\|api-clients\|environment-variables>` |
| Screen | SCR-013 Integrations, Connect group |
| Required permission | `Integration.Read` (contract §1.4). The Screen Catalog value `integrations.manage` is superseded, see §7.7 |
| Nav entry | `Integrations` in the Connect group, visible only with `Integration.Read`; active when pathname starts with `/integrations` |
| Route guard | Existing permission guard (`RequirePermission` per S-004R; name to be confirmed at the Context Gate) with the claim `Integration.Read`. Missing or empty permission set means forbidden, never an implicit grant |
| Route binding | Replace the `UnderDevelopment` element for `/integrations`. Do not delete `UnderDevelopment` or `IntegrationsPreview.tsx` |

Navigation flow:

```text
Sidebar > Connect > Integrations
 -> /integrations                       (tab=sources)
 -> /integrations?tab=destinations
 -> /integrations?tab=api-clients
 -> /integrations?tab=environment-variables
Sources card menu > "View documents"    -> /documents/repository?sourceConnectorId=<id>   (013, behind a flag)
Sync history item > document link       -> /documents/{documentId}                          (CLIENTPKG-011)
```

#### 7.2 Page chrome

Built with `AppPage` (title, subtitle, content region) and `AppToolbar` (tab-specific actions). Structure, top to bottom:

1. `h1` `Integrations`; subtitle paragraph `Connect where documents come from and where results go.`
2. Tab bar `div.tabs[role=tablist][aria-label="Integrations sections"]` with four `button[role=tab]` elements. Selected: `aria-selected="true"`, `tabIndex=0`, class `on` (existing pattern; exact active class name to be confirmed at the Context Gate); others `aria-selected="false"`, `tabIndex=-1`. Each tab has `id="int-tab-<id>"` and `aria-controls="int-panel-<id>"`.
3. A single visible tab panel `div[role=tabpanel][id=int-panel-<id>][aria-labelledby=int-tab-<id>][tabIndex=-1]`. Inactive panels are not mounted.
4. A page-level offline banner slot above the tab bar (§14.1).

The tab-specific toolbar and actions live inside each panel (013/014/015 own them). The page header carries no actions.

#### 7.3 Tab behaviour

| Tab | `?tab=` | Label | Content owner |
|---|---|---|---|
| Sources | `sources` | `Sources` | CLIENTPKG-013 |
| Destinations | `destinations` | `Destinations` | CLIENTPKG-014 |
| API clients | `api-clients` | `API clients` | CLIENTPKG-015 |
| Environment variables | `environment-variables` | `Environment variables` | CLIENTPKG-015 |

- Tab content is resolved from `tabRegistry: Record<TabId, React.LazyExoticComponent | null>`. `null` renders `TabNotReady` (§18 `shell.tabNotReady`).
- A tab click navigates with push (so Back returns to the previous tab). Query parameters of the previous tab (`q`, `kind`, `state`, `health`, `page`, `status`, `type`, `create`) are dropped; `tab` is the only parameter carried.
- Keyboard: ArrowRight/ArrowLeft move focus and activate the next/previous tab and wrap; Home/End jump to first/last; Tab leaves the tablist into the panel (panel `tabIndex=-1` is the programmatic focus target after activation by click or Enter, not a Tab stop). Activation is automatic on arrow (panels fetch lazily; TanStack Query aborts the superseded request).
- A form or dialog with unsaved changes blocks tab switching through the shared unsaved-changes guard (§11.10).

#### 7.4 URL state helpers (shared)

`useIntegrationsTab()` returns `[tab, setTab]`. `useListUrlState<T extends ListParams>(defaults)` reads/writes list parameters. Rules for every list in the feature: default values are omitted from the URL; changing any filter or search resets `page` to 1; `page` above the last page after a delete is clamped by a replace navigation to the last page (or 1 when empty); parameters are parsed defensively (non-numeric `page` becomes 1, repeatable parameters such as `kind` are arrays).

#### 7.5 Permission gating

The Screen Catalog names one permission; the contract §1.4 defines four claims, the existing upload permission and the tenant-administrator role. The client exposes one hook:

```ts
interface IntegrationPermissions {
  canRead: boolean;      // Integration.Read
  canManage: boolean;    // Integration.Manage
  canTest: boolean;      // Integration.Test
  canSecret: boolean;    // Integration.Secret AND the tenant-administrator role (contract 1.4, TEN-05, INT-D12)
  canUpload: boolean;    // the existing upload permission (name to be confirmed at the Context Gate)
}
declare function useIntegrationPermissions(): IntegrationPermissions;
```

The claim constants (`Integration.Read` etc.) and the tenant-administrator role constant live in one file, `features/integrations/types/permissions.ts`, as string constants. Their exact form in the client permission module is **to be confirmed at the Context Gate**; the table below is then updated, never the other way round. `canSecret` is true only when the user holds `Integration.Secret` **and** the tenant-administrator role (contract §1.4); a server `403` is still authoritative.

| UI element | Visible when | Otherwise |
|---|---|---|
| Route, nav entry, every tab, every list, the outbound kill-switch banner (CLIENTPKG-014) | `canRead` | Route renders the forbidden page; nav entry absent |
| `+ Add source`, `+ Add destination`, Edit, Enable, Disable, Delete, Sync now, Retry, Revoke, Issue link, Create/Edit API client, Rotate secret (API client) | `canManage` | Hidden |
| Test connection (source, destination, API client) | `canTest` | Hidden |
| Create, Rotate, Delete environment variable; `Create variable` in the credential picker; `Rotate secret` on a connector | `canSecret` | Hidden |
| Batch upload action | `canUpload` | Hidden |
| `Enable` when `requiresTest = true` | `canManage` | Visible but disabled with reason `Run a successful test first` (explains a state, allowed by contract §1.4). If the user lacks `canTest` the reason reads `Ask someone with test permission to run a test first` |
| `Delete` on an Enabled, user-defined connection | `canManage` | Visible but disabled with reason `Disable it before deleting` (canonical string, §7.8) |
| `Delete` on a built-in source (`isBuiltIn = true`) | n/a | Not rendered at all (contract SR-06: built-in sources cannot be deleted) |

Rules:
1. Hiding is presentation only. The server is the authority; the client never skips a request because of a permission it believes the user lacks other than to avoid rendering a control.
2. Mock/dev authentication supplies all four `Integration.*` claims and the tenant-administrator role, with the existing mechanism to narrow them for testing (S-004R §11). This is a prerequisite task inside this package.
3. A `403 INT-FORBIDDEN` from the server after the page rendered (permissions changed) shows the forbidden state for a read, or the canonical forbidden message (§7.8) for a mutation. The client does not retry and does not sign the user out.
4. A user holding `Integration.Secret` without the tenant-administrator role does not see secret controls. If the role claim turns out to be absent from the token at the Context Gate, the fallback is: show on the claim and treat `403` as authoritative with the message `You need the tenant administrator role to change environment variables.` (recorded as a Context Gate decision, ICC §6).

#### 7.6 Feature slice layout

```text
src/features/integrations/
  api/         integrationsHttp.ts  envelope.ts  errors.ts  upload.ts (XHR progress helper)
               catalog.api.ts  settings.api.ts  uploadPolicy.api.ts  documentTypes.api.ts  environmentVariables.api.ts (list only in 012)
               sources.api.ts (013)  destinations.api.ts (014)  apiClients.api.ts (015)  uploadLinks.api.ts (013)  batchUploads.api.ts (013)
  queries/     integrations.queries.ts   (integrationsKeys, query defaults, shared hooks)
               sources.queries.ts  destinations.queries.ts  apiClients.queries.ts
               environmentVariables.queries.ts  uploadLinks.queries.ts  batchUploads.queries.ts
  models/      common.ts  catalog.ts  schema.ts  health.ts  sourceKind.ts  testResult.ts  settings.ts  uploadPolicy.ts  documentTypes.ts
               (+ per-area DTO files from 013/014/015)
  pages/       IntegrationsPage.tsx  tabRegistry.ts
  components/  shell/ (IntegrationsTabs, TabNotReady, OfflineBanner)
               connector-form/ (ConnectorForm, FieldRenderer, MappingEditor, CredentialRolePicker, validate.ts, mapServerErrors.ts, isConfigDirty.ts)
               shared/ (ConnectionStatusPill, ConfirmDialog, OneTimeSecretPanel, WriteOnlySecretInput, TestResultPanel, ConnectorPickerDialog,
                        IntegrationDrawer, ActionMenu, IntegrationsTable, CardGrid, ConnectionCard, Pager, EmptyState, LoadingSkeleton,
                        ErrorState, InlineBanner, ErrorReference, ConnectorIcon, ToastHost, CheckboxField, RadioGroupField,
                        VariableDialogsProvider.tsx, useUnsavedChangesGuard.ts)
               envVars/VariableDialogs.tsx   (placeholder exporting { CreateVariableDialog: null, RotateVariableDialog: null }; CLIENTPKG-015 replaces it in place)
  types/       permissions.ts  testIds.ts
  copy.ts      constants.ts  formatters.ts  integrations.css
  testing/     handlers.ts  fixtures.ts  renderWithProviders.tsx  fakeXhr.ts  makeFile.ts  scanSources.ts
```

Rules: no file outside this folder imports from `features/integrations/components/**` except the route table (page) and, for the `SourceBadge` follow-on, `models/sourceKind.ts`. Query-key factory and hooks follow the existing `*.queries.ts` convention of sibling features (file naming and hook naming **to be confirmed at the Context Gate** against `features/review-workspace/queries`).

#### 7.7 Documentation updates required by this package

**Already done (no edit in this package).** `openspec/uiux/Screen-Catalog.md` already contains the revised SCR-013 permission text, the new SCR-020 row and the Scope Rules sentence that SCR-020 is not an auth screen and uses the real token-scoped route (CLIENTPKG-016). This package changes nothing in the Screen Catalog; AC-012-24 only verifies that the rows are present.

**Remaining edits, made in this pull request.**

`openspec/uiux/Navigation-Specification.md` §5 route map, add the row (it is absent today):

```text
| Integrations | /integrations | Integration.Read |
```

and add one sentence under §7 Navigation Rules: `Public token-scoped routes (for example /m/upload/:linkId) are outside the navigation hierarchy and never appear in any menu.`

`openspec/uiux/Syncfusion-Wrappers.md` and `openspec/uiux/Syncfusion-Component-Standards.md`: list as documented exceptions or additions the `AppForm` primitives `checkbox` and `radio-group`, `WriteOnlySecretInput` (no wrapper may render a secret), the `IntegrationDrawer` (until an `AppDrawer` wrapper exists) and the feature toast host (until an `AppToast` wrapper exists).

#### 7.8 Single-owner convention tables

These four tables are the only definitions in the Integrations client packages. Every other package refers to them and never restates them.

**Table 1: URL-state convention.** Only these URL parameters exist. Drawers, dialogs, panels and wizards are **never** in the URL; opening one does not change history, and closing returns focus to the opener.

| Parameter | Where | Values | Owner |
|---|---|---|---|
| `tab` | `/integrations` | `sources` (default), `destinations`, `api-clients`, `environment-variables`; unknown value replaced by `sources` | 012 |
| `page` | every list | positive integer; default 1 omitted | 012 helper `useListUrlState` |
| `q` | every list | search text | 012 helper |
| Sources list filters | `tab=sources` | `kind` (repeatable connectorId), `state` (`Enabled`, `Disabled`), `health` (`Healthy`, `Degraded`, `Failed`, `Unknown`) | 013 |
| Destinations list filters | `tab=destinations` | `kind`, `state`, `health` as for sources | 014 |
| Deliveries view | `tab=destinations&view=deliveries&destination=<destinationId>` | the only drill-down view that is a URL; delivery list parameters (`status` repeatable, `documentId`, `fromUtc`, `toUtc`, `page`) are named by 014 | 014 |
| API clients filters | `tab=api-clients` | `status`, `q`, `page` | 015 |
| Environment variable filters | `tab=environment-variables` | `type` (repeatable), `q`, `page` | 015 |
| Create-variable deep link | `tab=environment-variables` | `create=1`, `type=<EnvironmentVariableType>`, `name=<NAME>`, `returnTo=<same-origin /integrations path>` | 015 |
| Created-variable return | any tab with a connector form | `createdVariable=<NAME>`, read once on mount by `CredentialRolePicker`, then removed with `replace` | 012 (reads), 015 (writes) |

There is no `edit`, `new`, `drawer`, `dialog`, `source`, `run` or `batch` parameter. Switching tab drops every parameter except `tab`. Unknown parameters are ignored and preserved only by the deliveries view.

**Table 2: drawer and dialog sizes (named size tokens).** `IntegrationDrawer` takes `size: 'form' | 'wide'` (default `form`); `AppDialog` hosts take `dialogSize: 'sm' | 'md' | 'lg'`. Pixel values are CSS custom properties defined once in `integrations.css` (`--int-drawer-form`, `--int-drawer-wide`, `--int-dialog-sm`, `--int-dialog-md`, `--int-dialog-lg`) so no component hard-codes a width.

| Token | Viewport 1280 px and above | 1024 to 1279 px | Below 1024 px | Used for |
|---|---|---|---|---|
| drawer `form` | 480 px | 440 px | 100 % | Create/edit connection, issue link |
| drawer `wide` | 720 px | 640 px | 100 % | Sync history, batch upload, issued links, delivery detail |
| dialog `sm` | 440 px | 440 px | 100 % minus 32 px | `ConfirmDialog`, unsaved-changes prompt |
| dialog `md` | 480 px | 480 px | 100 % minus 32 px | `OneTimeSecretPanel`, test dialog, variable dialogs, insecure-HTTP dialog |
| dialog `lg` | 720 px | 640 px | 100 % minus 32 px | `ConnectorPickerDialog` |

**Table 3: test-ID prefixes.** Format `int-<area>-<element>[-<qualifier>][-<id>]`, lower-case ASCII kebab-case, declared only in `types/testIds.ts`. Child elements of a repeated parent carry the parent id before the child qualifier, for example `int-hist-run-<runId>-item-<index>`; a bare index is used only when the element is unique in the DOM. Acceptance criteria use the form `AC-<package>-<nn>` (for example `AC-012-07`); test suite names never use that form.

| Area prefix | Owner | Area prefix | Owner |
|---|---|---|---|
| `int-shell-` page, tabs | 012 | `int-dst-` destinations tab | 014 |
| `int-form-` connector form | 012 | `int-dstform-` destination drawer | 014 |
| `int-picker-` connector picker | 012 | `int-deliv-` deliveries view | 014 |
| `int-confirm-`, `int-unsaved-` | 012 | `int-apic-` API clients tab | 015 |
| `int-secret-`, `int-wosecret-` one-time panel, write-only input | 012 | `int-envvar-` environment variables tab | 015 |
| `int-test-` **the one id set for `TestResultPanel` and the test dialog** | 012 | `int-vardlg-` create/rotate variable dialogs | 015 |
| `int-pill`, `int-menu-`, `int-drawer-`, `int-table-`, `int-pager-`, `int-state-`, `int-toast-`, `int-live-region` | 012 | `mu-` public mobile upload page | 016 |
| `int-src-` sources tab and card | 013 | | |
| `int-srcform-` source drawer | 013 | | |
| `int-hist-` sync history | 013 | | |
| `int-batch-` batch upload | 013 | | |
| `int-link-` mobile upload links | 013 | | |

**Table 4: canonical copy strings** shared by every package (keys in `copy.ts`; other packages reference the key and never restate the text). Straight (ASCII) quotation marks and apostrophes only.

| Key | Text |
|---|---|
| `canon.rateLimited.title` | `Too many requests` |
| `canon.rateLimited.text` | `Try again in {n} seconds.` |
| `canon.rateLimited.button` / `canon.rateLimited.buttonWaiting` | `Try again` / `Try again in {n} s` |
| `canon.forbidden.mutation` | `You don't have permission to do this.` |
| `canon.forbidden.read` | `You don't have permission to view this.` |
| `canon.forbidden.hint` | `Ask an administrator for the {permission} permission.` |
| `canon.policyRefusal` | `Not permitted by your administrator's policy.` |
| `canon.timeout.title` | `This is taking longer than expected` |
| `canon.timeout.text` | `The server hasn't answered yet. Try again.` |
| `canon.network.title` | `Can't reach the server` |
| `canon.network.text` | `Check your connection and try again.` |
| `canon.deleteDisabled` | `Disable it before deleting` |
| `canon.enableDisabled` | `Run a successful test first` |
| `canon.enableDisabledNoTest` | `Ask someone with test permission to run a test first` |
| `canon.health.all` | `All health` |
| `canon.health.Healthy` | `Active` |
| `canon.health.Degraded` | `Degraded` |
| `canon.health.Failed` | `Error` |
| `canon.health.Unknown` | `Not yet checked` |
| `canon.state.all` / `canon.state.Enabled` / `canon.state.Disabled` | `All states` / `Enabled` / `Disabled` |

The health filter labels equal the status-pill labels of contract §2.2 (`Healthy` is labelled `Active`, `Failed` is labelled `Error`, `Unknown` is labelled `Not yet checked`); the query-string values are the contract `HealthStatus` values.

### 8. API Contract

All routes are under `/api/v1/integrations` (contract C-01). This package defines the full route group; the other packages consume it.

#### 8.1 `apiRoutes.integrations` (lower-camelCase group in `src/services/apiRoutes.ts`)

Route strings are relative to the API base URL the existing `apiRoutes` entries use (base handling **to be confirmed at the Context Gate**). Parameterised routes use the file's existing function convention.

```ts
integrations: {
  sources: {
    list: '/api/v1/integrations/sources',                  // GET, POST
    catalog: '/api/v1/integrations/sources/catalog',       // GET
    detail: (id) => `/api/v1/integrations/sources/${id}`,  // GET, PUT, DELETE
    test: (id) => `.../sources/${id}/test`,                // POST
    enable: (id) => `.../sources/${id}/enable`,            // POST
    disable: (id) => `.../sources/${id}/disable`,          // POST
    sync: (id) => `.../sources/${id}/sync`,                // POST
    syncRuns: (id) => `.../sources/${id}/sync-runs`,       // GET
    syncRun: (id, runId) => `.../sources/${id}/sync-runs/${runId}`,            // GET (contract 4.2, get by id)
    syncRunItems: (id, runId) => `.../sources/${id}/sync-runs/${runId}/items`, // GET
    health: (id) => `.../sources/${id}/health`,            // GET
  },
  destinations: { /* same shape without syncRuns/syncRun/syncRunItems/sync; plus deliver, deliveries, delivery, retryDelivery, reconciliation (014) */ },
  apiClients: { list, detail, rotateSecret, test, scopes },                    // 015
  environmentVariables: { list, detail },                                      // 012 (picker), 015
  uploadLinks: { list, detail },                                               // 013; POST on list, DELETE on detail
  batchUploads: { create, detail, report },                                    // 013
  uploadPolicy: '/api/v1/integrations/upload-policy',                          // GET (existing upload permission), 013
  settings: '/api/v1/integrations/settings',                                   // GET (Read); PUT (Manage + tenant admin, no Phase 1 UI)
  documentTypes: '/api/v1/integrations/document-types',                        // GET (Read), 014
  audit: { list, export },                                                     // reserved, no UI in Phase 1
}
```

The public upload-link routes (`POST|GET /integrations/upload-links/{linkId}/upload`) are deliberately **not** in this group; CLIENTPKG-016 builds them itself so the public page never imports the authenticated client surface.

#### 8.2 Bearer authorization in the shared `apiClient` (UI-05)

Context: the shared `requestJson` / `requestMultipart` in `src/services/apiClient.ts` currently attach no `Authorization` header, and the locked review architecture (S-004R Lock D08) marks `requestJson` as protected and unchanged (GAP-012-01). The addition is therefore **additive and opt-in**; the default behaviour of every existing caller is unchanged and the characterization tests for existing callers MUST pass untouched.

Required behaviour of the addition (an optional per-call option, for example `auth: 'bearer'`, default `'none'`; exact option name to be confirmed at the Context Gate):

1. When the option is `'bearer'` the helper reads the access token from the same accessor the review HTTP helper uses (S-004R prerequisite P3; accessor name to be confirmed at the Context Gate) at call time, not at module load, and sets `Authorization: Bearer <token>`.
2. If no token is available the helper does not send the request; it throws `IntegrationsApiError` with `kind: 'unauthenticated'` and triggers the session-expired flow (rule 4).
3. The header is attached only when the request URL resolves to the configured API origin. An absolute URL to any other origin never receives the header.
4. Response `401`: invoke the existing session-expired flow exactly once per burst (a module-level latch is reset when the flow completes; concurrent 401s do not navigate repeatedly), carrying the current route as the return target if the flow supports one. The request is not retried. Unsaved form data is not preserved (no draft storage of connector data; it may contain credential references).
5. Response `403` never invokes the session-expired flow.
6. The token is never logged, never placed in a URL, query string, cookie, storage key, error message, `IntegrationsApiError`, or test snapshot. The helper redacts the `Authorization` value in any debug output (`Bearer [redacted]`).
7. `X-Correlation-Id`: the helper sets it on every request with a fresh `crypto.randomUUID()` (contract C-10: echoed when well-formed). The id used is available to the caller as `error.requestCorrelationId` and `response.requestCorrelationId`.
8. `requestMultipart` addition: same option, same rules; progress reporting is not part of the shared helper (see §8.7).

`integrationsHttp` is the only module in the feature that calls the shared helper. Signature (illustrative):

```ts
interface HttpOptions { params?: ListParams; signal?: AbortSignal; timeoutMs?: number }
integrationsHttp.get<T>(path: string, o?: HttpOptions): Promise<T>        // unwraps ApiResponse<T>.data
integrationsHttp.post<T>(path: string, body?: unknown, o?: HttpOptions): Promise<T>
integrationsHttp.put<T>(path: string, body: unknown, o?: HttpOptions): Promise<T>
integrationsHttp.delete(path: string, o?: HttpOptions): Promise<void>       // 204
integrationsHttp.postMultipart<T>(path: string, form: FormData, o?: HttpOptions): Promise<T>
integrationsHttp.getBlob(path: string, o?: HttpOptions): Promise<{ blob: Blob; contentType: string }>
```

Defaults: JSON requests time out after 30 000 ms; `…/test` after 60 000 ms; the caller may override. Timeout and caller abort both use `AbortController`; a caller abort is `kind: 'aborted'` and is never shown to the user.

#### 8.3 Envelope parser

`unwrap<T>(response)`:
- `2xx` with a body: parse `{ succeeded, message, correlationId, data, errors }`. If `succeeded` is `false` on a `2xx`, treat as `kind: 'unexpected'`.
- `204`: resolves `undefined`.
- Unknown members in any response body are ignored (forward compatibility); missing optional members read as `undefined`.
- Non-JSON or non-envelope body on any status (a proxy HTML error page): `kind: 'unexpected'` for `5xx`, with `correlationId` read from the `X-Correlation-Id` response header when present.
- The two routes that do not return the envelope in this feature are the CSV report (`text/csv`, handled by `getBlob`) and the public upload-link routes (016, separate helper).

#### 8.4 `IntegrationsApiError` and status mapping

```ts
type ApiErrorKind =
  | 'validation' | 'unauthenticated' | 'forbidden' | 'not-found' | 'conflict'
  | 'rate-limited' | 'server' | 'network' | 'timeout' | 'aborted' | 'unexpected';

class IntegrationsApiError extends Error {
  kind: ApiErrorKind;
  status: number;                    // 0 for network/timeout/aborted
  code: string | null;               // errors[0].code, for example 'INT-VERSION-CONFLICT'
  errors: ApiError[];                // all of them, in order; each ApiError has a typed details member (below)
  correlationId: string | null;      // body, else response header, else requestCorrelationId
  requestCorrelationId: string;      // the id the client sent
  retryAfterSeconds: number | null;  // from Retry-After (integer seconds or HTTP-date), 429 and 503
}

// Typed access to ApiError.details (contract C-04). The client NEVER parses ApiError.message for data.
interface SyncInProgressDetails { syncRunId: string }                                    // INT-SYNC-IN-PROGRESS
interface SecretReferencedDetails { kind: 'source' | 'destination'; id: string; name: string } // INT-SECRET-REFERENCED, one entry per referencing connector
declare function detailsOf<T>(error: IntegrationsApiError, code: string, guard: (d: unknown) => d is T): T[];
```

`detailsOf` returns the `details` of every `errors[]` entry whose `code` matches and whose `details` passes the guard; a missing or malformed `details` yields an empty array and the caller falls back to the generic message of §14.3 (never to string parsing). Guards: `isSyncInProgressDetails` requires a GUID `syncRunId`; `isSecretReferencedDetails` requires `kind` in `source|destination`, a GUID `id` and a string `name`.

| HTTP / condition | `kind` | Code(s) |
|---|---|---|
| `400` | `validation` | `INT-VALIDATION` |
| `401` | `unauthenticated` | `INT-UNAUTHENTICATED` (session-expired flow, §8.2) |
| `403` | `forbidden` | `INT-FORBIDDEN` |
| `404` | `not-found` | `INT-NOT-FOUND` |
| `409` | `conflict` | `INT-NAME-CONFLICT`, `INT-VERSION-CONFLICT`, `INT-TEST-REQUIRED`, `INT-STATE-INVALID` (also: second `mobile-upload` source, deleting a built-in source, issuing a link while the `mobile-upload` source is Disabled, naming a Disabled source in an upload), `INT-SYNC-IN-PROGRESS`, `INT-SECRET-REFERENCED`, `INT-DOC-NOT-ELIGIBLE` |
| `429` | `rate-limited` | `INT-RATE-LIMITED` |
| `5xx` | `server` | none guaranteed |
| `fetch` rejects (TypeError) | `network` | none |
| timeout abort | `timeout` | none |
| caller abort | `aborted` | none |
| anything else | `unexpected` | none |

`isRetryable(error)` is `true` only for `network`, `timeout`, `server` (and `rate-limited` after the `Retry-After` delay when the user presses the retry action). Queries retry automatically at most twice with 1 s then 2 s backoff, and only when `isRetryable` and kind is not `rate-limited`; mutations never retry automatically.

#### 8.5 Correlation id display

`ErrorReference` shows `Reference: <correlationId>` in monospace with a button (`aria-label="Copy reference"`). The id shown is `error.correlationId` (server id). When the request never reached the server, the client-generated `requestCorrelationId` is shown instead so support can still search client logs. Copy uses the shared clipboard helper (§10, `OneTimeSecretPanel` copy behaviour) and announces `Reference copied.` in the polite live region.

#### 8.6 Shared read routes owned by this package

| Method | Route | Permission | Hook | Use |
|---|---|---|---|---|
| GET | `/integrations/sources/catalog` | `Integration.Read` | `useConnectorCatalog('sources')` | Picker, form schema, labels |
| GET | `/integrations/destinations/catalog` | `Integration.Read` | `useConnectorCatalog('destinations')` | Same for destinations |
| GET | `/integrations/environment-variables?pageSize=100&sort=name:asc[&type=<t>…][&q=]` | `Integration.Read` | `useEnvironmentVariableOptions` | `CredentialRolePicker` (§11.7); `type` is repeatable (contract §6.2), one key per role type |
| GET | `/integrations/settings` | `Integration.Read` | `useIntegrationSettings()` | Kill-switch state (014) and `authorizationCodeEnabled` (015); stale 60 s, refetch on window focus; a `404` resolves to `{ supported: false }` so a server without the route does not break the tab |
| GET | `/integrations/upload-policy` | existing upload permission | `useUploadPolicy()` | Batch upload pre-validation (013): the client pre-validates from this response, never from constants (contract §8.1); stale 10 min |
| GET | `/integrations/document-types` | `Integration.Read` | `useDocumentTypes()` | Mapping path suggestions and `documentTypes` options (014); stale 10 min |

`GET /integrations/settings` needs `Integration.Read` and returns `authorizationCodeEnabled` among its members (contract §1.4, SR-01). `PUT /integrations/settings` needs `Integration.Manage` **and** the tenant-administrator role and has **no UI in any Phase 1 package** (012 to 016); its route and key exist only so a later package can add a settings screen. No Phase 1 component calls it.

#### 8.7 Upload progress helper

`fetch` cannot report upload progress. `api/upload.ts` exports `uploadWithProgress({ url, form, onProgress, signal })` implemented with `XMLHttpRequest`, attaching the same bearer and correlation headers by calling the same token accessor and applying the same §8.2 rules 1 to 7 (including 401 handling), returning the parsed envelope or throwing `IntegrationsApiError`. If the shared `requestMultipart` already exposes progress (to be confirmed at the Context Gate), use it instead and delete this helper. Stall rule: no progress event for 60 s aborts with `kind: 'timeout'`.

**Test approach (shared helper).** jsdom does not emit upload progress or perform real XHR networking, and the Syncfusion Uploader's drag-and-drop cannot be simulated. `testing/fakeXhr.ts` (owned here, reused by CLIENTPKG-013) exports `installFakeXhr()`, returning a controller with `requests` (method, url, headers, `FormData` entries), and per request `emitUploadProgress(loaded, total)`, `uploadComplete()`, `respond(status, body, headers?)`, `failNetwork()`, `stall()` and `wasAborted`. `testing/makeFile.ts` exports `makeFile(name, sizeBytes, type)` which defines `size` without allocating the bytes. Tests choose files by dispatching `change` on the uploader's underlying `input[type=file]` (the wrapper's hidden input) with `makeFile` results. Drag-and-drop itself is **not** simulated; it is a named human review step (§23.6, HR-03).

### 9. TypeScript Models

All in `features/integrations/models`. Members and casing match the contract exactly (amended contract). Timestamps are ISO-8601 strings. Members shown as `null` in contract examples are nullable; every other member is non-null (contract §1.2).

```ts
// common.ts
export interface ApiError { code: string; message: string; field: string | null; details: Record<string, unknown> | null }   // contract C-04
export interface ApiResponse<T> { succeeded: boolean; message: string; correlationId: string; data: T | null; errors: ApiError[] }
export interface Paged<T> { items: T[]; page: number; pageSize: number; totalCount: number }
export type ListParams = Record<string, string | number | boolean | readonly string[] | undefined>;

// catalog.ts
export type ConnectorId =
  | 'web-upload' | 'batch-upload' | 'mobile-upload' | 'sharepoint' | 'onedrive' | 'google-drive'
  | 'shared-folder' | 'network-drive' | 'sftp' | 'azure-blob' | 'amazon-s3'
  | 'rest-api' | 'webhook' | 'sql-database' | 'data-lake' | 'analytics-platform';
export type Direction = 'Source' | 'Destination';
export type ConnectorCategory = 'UserChannel' | 'Storage' | 'Delivery';
export interface ConnectorCapabilities { pull: boolean; push: boolean; schedule: boolean; eventTrigger: boolean; dryRun: boolean }
export interface ShowWhen { field: string; equals: string | number | boolean }
export interface CredentialRole {
  name: string; label: string; required: boolean; variableTypes: EnvironmentVariableType[];
  showWhen?: ShowWhen;               // required means required while visible; a hidden role is absent from credentials
}
export interface CatalogEntry {
  connectorId: ConnectorId; direction: Direction; category: ConnectorCategory;
  displayName: string; description: string; schemaVersion: string; icon: string;
  capabilities: ConnectorCapabilities;
  configurationSchema: ConfigurationSchema;
  credentialRoles: CredentialRole[];
  defaults: Record<string, unknown>;   // mirrors schema defaults; where they differ the schema default wins (contract 3.1)
}

// schema.ts  (exactly the keyword subset of contract 3.1, amended)
export type SchemaType = 'string' | 'integer' | 'number' | 'boolean' | 'array' | 'object';
export type Widget = 'text' | 'textarea' | 'number' | 'toggle' | 'select' | 'multiselect' | 'mapping' | 'folderPath';
export interface XUi {
  label?: string; helpText?: string; placeholder?: string; group?: string; order?: number;
  widget?: Widget; showWhen?: ShowWhen; advanced?: boolean;
  disabledValues?: (string | number)[];   // enum values rendered disabled with the hint "Not available yet"
  enumLabels?: string[];                  // display labels, same order as enum
}
export interface ArrayItems { type: 'string' | 'integer' | 'number' | 'boolean'; enum?: (string | number)[]; pattern?: string; minLength?: number; maxLength?: number }
export interface SchemaProperty {
  type: SchemaType; enum?: (string | number)[]; default?: unknown;
  minimum?: number; maximum?: number; minLength?: number; maxLength?: number; pattern?: string;
  format?: 'uri' | 'hostname' | 'email';
  items?: ArrayItems; minItems?: number; maxItems?: number;   // arrays of scalars only
  'x-ui'?: XUi;
}
export interface ConfigurationSchema {
  type: 'object'; properties: Record<string, SchemaProperty>; required?: string[]; additionalProperties: false;
}

// health.ts
export type ConnectionState = 'Disabled' | 'Enabled';
export type HealthStatus = 'Unknown' | 'Healthy' | 'Degraded' | 'Failed' | 'Disabled';
export interface HealthLastError { code: string; summary: string; atUtc: string }
export interface Health { status: HealthStatus; lastCheckedAtUtc: string | null; lastSuccessAtUtc: string | null; lastError: HealthLastError | null }

// testResult.ts   (contract 4.2; shared by sources and destinations, rendered by TestResultPanel)
export type ReasonCode =
  | 'AUTH_FAILED' | 'PERMISSION_DENIED' | 'NOT_FOUND' | 'HOST_UNREACHABLE' | 'DNS_FAILED' | 'TLS_FAILED' | 'HOST_KEY_MISMATCH'
  | 'TIMEOUT' | 'CREDENTIAL_INVALID' | 'DEPENDENCY_UNAVAILABLE' | 'RATE_LIMITED_BY_TARGET' | 'TARGET_REJECTED'
  | 'REDIRECT_NOT_ALLOWED' | 'MAPPING_REQUIRED_MISSING' | 'MAPPING_COERCION_FAILED' | 'SCHEMA_MISMATCH' | 'EMPTY_FOLDER'
  | 'EGRESS_BLOCKED' | 'SCAN_UNAVAILABLE' | 'UNKNOWN';
export interface TestCheck { name: string; passed: boolean; reasonCode?: ReasonCode | null; message: string }
export interface TestResultDto {
  outcome: 'Passed' | 'Failed'; durationMs: number; checks: TestCheck[]; requiresTest: boolean;
  reason: ReasonCode | null; message: string | null;     // reason and message are present (null on Passed)
}

// settings.ts   (contract SR-01)
export interface EgressAllowEntry { host: string; ports: number[]; reason: string }
export interface IntegrationSettingsDto {
  outboundEnabled: boolean; allowLocalhostRedirects: boolean; egressAllowList: EgressAllowEntry[];
  version: number; authorizationCodeEnabled: boolean;
}
export type SettingsResult = { supported: true; settings: IntegrationSettingsDto } | { supported: false };

// uploadPolicy.ts   (contract 8.1)
export interface UploadPolicyDto {
  allowedExtensions: string[];            // lower-case, no leading dot, for example "pdf", "jpeg" (contract 8.1 and 12) allowedContentTypes: string[]; maxFileSizeMb: number;
  maxFilesPerRequest: { 'web-upload': number; 'batch-upload': number };
  archiveLimits: { maxEntries: number; maxExpandedMb: number; maxRatio: number };
}

// documentTypes.ts   (contract 7.4)
export interface DocumentTypeField { name: string; type: 'string' | 'number' | 'date' | 'boolean' | 'table'; columns?: string[] }
export interface DocumentTypeDto { documentType: string; fields: DocumentTypeField[] }

// sourceKind.ts  (documents and repository only, contract 2.1)
export type SourceTrust = 'Trusted' | 'Unrecognised';   // document read models only (contract 2.1, GAP-SEC-11); no Integrations UI uses it
export type SourceKind = 'WebUpload' | 'BatchUpload' | 'MobileUpload' | 'SharePoint' | 'OneDrive' | 'GoogleDrive'
  | 'SharedFolder' | 'NetworkDrive' | 'Sftp' | 'AzureBlob' | 'AmazonS3' | 'Unknown' | 'ApiClient';
export type EnvironmentVariableType = 'secret' | 'connectionString' | 'privateKey' | 'password' | 'token' | 'jsonKey' | 'keyVaultReference';
```

Unknown enum values (a state, status, outcome or reason the client has not seen) render a neutral fallback (`p-n` pill with the raw value humanized, or the generic sentence) and never throw (ICC C-02); this is tested for every enum rendered by a shared component.

Connector-level and area DTOs (`SourceSummaryDto`, `SourceDto`, `DestinationDto`, `ApiClientDto`, `EnvironmentVariableDto`, `UploadLinkDto`, `BatchUploadDto`, ...) are declared by the package that owns the screen, each matching its contract section exactly (including `isBuiltIn`, `currentSyncRunId`, `schedule.mode` of `Interval` or `Manual`).

`SOURCE_KIND_LABELS: Record<SourceKind, string>` (shared so the CLIENTPKG-006/011 source badge follow-on reuses it): `WebUpload` `Web upload`, `BatchUpload` `Batch upload`, `MobileUpload` `Mobile upload`, `SharePoint` `SharePoint`, `OneDrive` `OneDrive`, `GoogleDrive` `Google Drive`, `SharedFolder` `Shared folder`, `NetworkDrive` `Network drive`, `Sftp` `SFTP`, `AzureBlob` `Azure Blob Storage`, `AmazonS3` `Amazon S3`, `ApiClient` `API client`, `Unknown` `Unknown source`.
`CONNECTOR_LABELS: Record<ConnectorId, string>`: the same words for the 11 sources, plus `rest-api` `REST API`, `webhook` `Webhook`, `sql-database` `SQL database`, `data-lake` `Data lake`, `analytics-platform` `Analytics platform`. The catalogue `displayName` wins when loaded; the static map is the fallback when the catalogue query failed or is still loading.

### 10. Component Inventory

Wrapper policy (Syncfusion-Wrappers.md): feature code never renders a raw Syncfusion control where a wrapper exists. "Wrapper" below names the mandatory wrapper; "Custom" means no wrapper exists and a documented exception applies. Wrapper prop names are **to be confirmed at the Context Gate**; the behaviour listed is the requirement.

| Component | Responsibility | Key props | Built on |
|---|---|---|---|
| `IntegrationsPage` | Route component; reads `?tab=`, renders chrome, tabs, panel, offline banner | none | `AppPage` |
| `IntegrationsTabs` | Custom `.tabs` bar, roving tabindex, keyboard map | `tabs: {id,label}[]`, `active`, `onChange` | Custom (UI-01 mandates the custom pattern, not Syncfusion `TabComponent`) |
| `TabNotReady` | Placeholder for a tab whose package is not merged | `tabLabel` | Custom |
| `OfflineBanner` | `navigator.onLine === false` banner | none | Custom |
| `ConnectorForm` | Schema-driven form with extension points (§10.8) | `mode`, `entry`, `initial`, `state`, `requiresTest`, `submitting`, `serverErrors`, `onSubmit`, `onCancel`, `onDirtyChange`, `onConfigDirtyChange`, `onValuesChange`, `onVersionConflict`, `formKey`, `fieldOverrides`, `afterFields`, `extraPayload`, `extraErrors`, `extraDirty`, `renderRoleActions`, `mappingContext` | `AppForm` + Syncfusion inputs through the form wrapper's field primitives |
| `FieldRenderer` | One field from one `SchemaProperty`; also the component type of every `fieldOverrides` entry | `FieldRendererProps` (§10.8) | `AppForm` primitives: TextBox, NumericTextBox, Switch, DropDownList, MultiSelect |
| `MappingEditor` | Key/path rows, optional per-row rule; **replaced in place by CLIENTPKG-014** (same file, same required props) | `value`, `onChange`, `error`, `max=200`, `context?`, `serverErrors?` (§10.8) | `AppForm` primitives; rows are Custom |
| `CredentialRolePicker` | Variable-name select per credential role with `Create variable` control (dialog-over-form when `VariableDialogsProvider` reports `available`, else new-tab link) | `role`, `value`, `onChange`, `error`, `canCreate`, `actions?` | DropDownList via `AppForm` primitives |
| `ConnectionStatusPill` | Contract §2.2 derivation | `state`, `healthStatus` | Custom `span.pill` (existing CSS) |
| `ConfirmDialog` | Destructive/neutral confirmation naming the resource | §10.2 | `AppDialog` |
| `OneTimeSecretPanel` | One-time secret or link display | §10.3 | `AppDialog` (modal, dialog size `md`) |
| `WriteOnlySecretInput` | Paste-only secret entry whose DOM never holds the value (§10.10) | `id`, `label`, `kind`, `type`, `valueRef`, `onMeta`, `error?`, `disabled?` | Custom (documented exception: no wrapper may render a secret) |
| `VariableDialogsProvider` / `useVariableDialogs` | Context that opens the Create/Rotate variable dialogs over any form (§10.9) | `children` | Custom (bodies supplied by CLIENTPKG-015) |
| `TestResultPanel` | Presentational test result: banner, checks, duration, reason sentence (§10.11) | `result`, `error`, `running`, `retryAfter`, `actions` | Custom |
| `CheckboxField`, `RadioGroupField` | `AppForm` primitives added by this package (§10.12) | see §10.12 | `AppForm` primitives over Syncfusion CheckBox / RadioButton |
| `ConnectorPickerDialog` | Choose a connector type | `direction`, `entries`, `open`, `onSelect`, `onClose`, `loading`, `error` | `AppDialog` (dialog size `lg`) |
| `IntegrationDrawer` | Right-docked panel for edit, history, batch, links, delivery detail | `open`, `title`, `onClose`, `dirty`, `children`, `footer`, `size: 'form' | 'wide'` | `AppDialog` side-docked variant if the wrapper supports it, otherwise Custom (`role="dialog"`, GAP-012-08) |
| `ActionMenu` | Overflow menu on cards and rows | `label`, `items: {id,label,disabled?,reason?,tone?,onSelect}[]` | Custom |
| `IntegrationsTable` | Server-paged table | `columns`, `rows`, `rowKey`, `totalCount`, `page`, `pageSize`, `sort`, `onPageChange`, `onSortChange`, `loading`, `error`, `empty`, `caption` | `AppGrid` (server-side paging mode) |
| `CardGrid` | `div.grid.c3` with list semantics | `children`, `label` | Custom markup using existing `.grid .c3` |
| `ConnectionCard` | Card shell: icon, name, pill, detail, meta rows, footer actions | `titleId`, `icon`, `name`, `kindLabel`, `pill`, `detail`, `meta`, `footer` | `AppCard` |
| `Pager` | Prev/Next with range text | `page`, `pageSize`, `totalCount`, `onChange` | Custom |
| `EmptyState` | Title, text, optional action | `title`, `text`, `action?` | Custom |
| `LoadingSkeleton` | Skeleton cards or rows | `variant: 'cards'|'rows'|'form'`, `count` | Custom |
| `ErrorState` | Full-area error with Reference and Retry | `error`, `onRetry`, `variant` | Custom |
| `InlineBanner` | Info/warning/error/success strip | `tone`, `title?`, `children`, `reference?`, `actions?` | Custom |
| `ErrorReference` | `Reference: <id>` + copy | `id` | Custom |
| `ConnectorIcon` | Icon from catalogue `icon` string | `icon`, `size` | Custom inline SVG, `currentColor` (existing icon set if one exists, to be confirmed at the Context Gate) |
| `ToastHost` / `useIntegrationToast` | Success/error toasts | `show({tone,title,text?,reference?,action?})` | Syncfusion `ToastComponent` behind one feature-level host, documented exception: no `AppToast` wrapper exists (GAP-012-08). If a shared toast helper already exists, use it and skip the host |

Component-level contract details follow.

#### 10.1 `ConnectionStatusPill`

Pure. Input `state: ConnectionState`, `healthStatus: HealthStatus`. Output per contract §2.2:

| Condition | Visible text | Class | Extra |
|---|---|---|---|
| `state = Disabled` | `Disabled` | `pill p-n` | none |
| Enabled, `Healthy` | `Active` | `pill p-ok` | none |
| Enabled, `Unknown` | `Active` | `pill p-n` | Visually hidden text `Not yet checked` linked by `aria-describedby`; also `title="Not yet checked"` |
| Enabled, `Degraded` | `Degraded` | `pill p-warn` | none |
| Enabled, `Failed` | `Error` | `pill p-bad` | none |
| Enabled, `Disabled` (server inconsistency) | `Disabled` | `pill p-n` | logged once to the dev console only |

The label is always text; colour is never the only carrier.

#### 10.2 `ConfirmDialog`

```ts
interface ConfirmDialogProps {
  open: boolean;
  title: string;                       // names the resource, for example Delete "Finance SharePoint"?
  resourceName: string;                // rendered in bold in the body
  body: string;                        // consequence sentence(s)
  confirmLabel: string;                // verb-driven
  cancelLabel?: string;                // default "Cancel"
  tone: 'destructive' | 'neutral';
  onConfirm: () => Promise<void>;      // rejects with IntegrationsApiError to show the error in the dialog
  onClose: () => void;
}
```

- `role="alertdialog"` for `destructive`, `role="dialog"` for `neutral`; `aria-labelledby` the title, `aria-describedby` the body.
- Initial focus: the Cancel button (destructive) or the confirm button (neutral). Focus is trapped. Esc and the close button cancel, except while `onConfirm` is pending.
- While pending: the confirm button shows a spinner and the text `Working…`, both buttons are disabled, `aria-busy="true"` on the dialog.
- On rejection: the dialog stays open; an `InlineBanner tone=error` (`role="alert"`) shows the mapped message and `Reference: <id>`; the confirm button re-enables and keeps its label. The focus moves to the banner heading (`tabIndex=-1`).
- On resolve: the dialog closes and focus returns to the opener; if the opener no longer exists, focus goes to the tab panel.
- Destructive confirm uses the destructive button style (UI-Standards §3.3); the dialog never uses a primary style for a destructive action.

#### 10.3 `OneTimeSecretPanel`

```ts
interface OneTimeSecretPanelProps {
  open: boolean;
  title: string;                      // for example "Client secret for \"Supplier portal\""
  label: string;                      // for example "Client secret" or "Upload link"
  secret: string;                     // the value; held by the caller in useState, never in the query cache
  revealByDefault?: boolean;          // false for secrets, true for the mobile link URL
  extra?: React.ReactNode;            // QR code (013), expiry text, fingerprint
  warning: string;                    // consequence text, from copy
  acknowledgeLabel: string;
  onDismiss: () => void;              // caller sets its secret state to null
}
```

Behaviour (all testable):
1. The value is rendered in a read-only monospace element (`<code>` inside `div[role=group][aria-label=label]`), masked as `••••••••••••` until `Reveal` is pressed when `revealByDefault` is false. The masked string length is fixed (12 dots) and does not reveal the secret length. `Reveal` / `Hide` is a toggle button with `aria-pressed`.
2. `Copy` copies the real value regardless of mask state: `navigator.clipboard.writeText`; fallback to a temporary off-screen `textarea` and `document.execCommand('copy')`, removed immediately. Success announces `Copied to clipboard.` in a polite live region and changes the button text to `Copied` for 2 s. Failure announces `Copy failed. Select the text and copy it manually.` and force-reveals the value so it can be selected.
3. The `Done` button is disabled until the acknowledgement checkbox is checked.
4. Before acknowledgement, Esc, the close icon and the backdrop open a nested `ConfirmDialog` (neutral) `Close without copying?` / `You won't be able to see this again. You can rotate it later to get a new one.` with `Go back` (default focus) and `Close anyway`. After acknowledgement Esc closes directly.
5. Route changes, tab switches and browser back while open and unacknowledged use the navigation guard of §11.10 (router blocker when `ROUTER_SUPPORTS_BLOCKER`, otherwise the fallback) with the same nested confirmation. `beforeunload` is registered while open and unacknowledged.
6. The component keeps no copy of `secret` beyond props. On `onDismiss`, unmount or route change it clears its internal reveal state, and the caller sets its own state to `null`. Mutation hooks that return a secret MUST use `gcTime: 0`, MUST copy the value into local state in the `onSuccess` of `mutateAsync`, and MUST call `reset()` immediately after. The secret MUST NOT be passed to `setQueryData`, a query key, a Redux slice, `localStorage`, `sessionStorage`, `IndexedDB`, a cookie, `window.name`, `history.state`, console output or any log call.
7. The value element has no `name`, `id`, or `autocomplete` participation (it is not an `<input>`), and carries `data-private="true"` so any later analytics or session-replay integration can exclude it.
8. Test hook: after dismissal `document.body.textContent` does not contain the secret (AC-012-17, §23.2).

#### 10.4 `ConnectorPickerDialog`

- Title `Add source` or `Add destination` (from `direction`). Search input (`aria-label="Search connector types"`), client-side filter on `displayName` and `description`, case-insensitive, no debounce.
- Entries grouped by `category` with these group headings and order: `User channels` (`UserChannel`), `Storage` (`Storage`), `Delivery` (`Delivery`). Empty groups are not rendered.
- Each entry is a `button` tile inside a `ul`: icon, `displayName`, `description` (two-line clamp). `aria-label` `<displayName>: <description>`. Selecting calls `onSelect(connectorId)`.
- Tiles are a roving-tabindex grid navigable by arrow keys (Left/Right/Up/Down), Enter/Space selects. Initial focus is the search input.
- States are in §14.

#### 10.5 `IntegrationDrawer`

Right-docked, full height. Width is the named size token of §7.8 Table 2: `size="form"` (480 px at 1280 px and above, 440 px at 1024 to 1279 px, 100 % below 1024 px; default) or `size="wide"` (720, 640, 100 %). No component passes a pixel value.

- Modal: backdrop, focus trap. React 18 does not support the `inert` attribute, so the background is made unreachable by the **supported alternative**: while the drawer or any dialog is open, an effect sets `aria-hidden="true"` on the application root container and on any sibling of the portal root that is not the topmost modal (and restores the previous attribute values on close), and the focus trap keeps `Tab` and `Shift+Tab` inside the topmost modal. No `inert` attribute is used anywhere in the feature.
- `role="dialog"`, `aria-modal="true"`, `aria-labelledby` the title `h2`.
- Esc and the close icon call `onClose`; when `dirty`, `onClose` is intercepted by the unsaved-changes `ConfirmDialog` (§11.10).
- Initial focus: the first focusable control in the body, else the title. Focus returns to the opener.
- **Nested modals.** A `ConfirmDialog`, `OneTimeSecretPanel`, variable dialog or any other `AppDialog` may open from inside a drawer. Modals form a stack managed by one `ModalStack` context in `IntegrationDrawer`/`AppDialog` hosts: only the topmost modal traps focus and receives Esc; the drawer stays mounted and keeps its state (form values are untouched); closing the topmost modal returns focus to the control that opened it, or, if that control no longer exists, to the next modal's first focusable control. Dialogs are rendered as portals (siblings of the drawer), never children of its scroll region.
- The footer is sticky and holds the action buttons (one primary at most, UI-Standards §3.3).

#### 10.6 `ActionMenu`

`button[aria-haspopup="menu"][aria-expanded]` labelled `More actions for <resource name>`; the popup is `ul[role=menu]` with `li[role=menuitem]`. Keyboard: Enter/Space/ArrowDown opens and focuses the first enabled item; ArrowDown/ArrowUp move (wrap); Home/End; Esc closes and returns focus to the button; Tab closes; typeahead is not supported. A disabled item has `aria-disabled="true"`, stays focusable, shows its `reason` as secondary text in the item, and does nothing on activation. A `tone: 'destructive'` item uses the destructive text colour class.

#### 10.7 `IntegrationsTable`

Built on `AppGrid` in server-side paging mode. The table has a visible or visually hidden caption (`aria-label` from `caption`), sticky header, `pageSize` 25 by default, no client-side sort of partial data. Sorting is offered only for the default sort field of each table (contract §1.2 does not enumerate sortable fields, GAP-012-13); a column is sortable only if its owning package lists it as sortable. Loading shows 5 skeleton rows with the header visible. The empty state renders inside the table body region. Row actions use `ActionMenu` or inline buttons as the owning package specifies.

#### 10.8 `ConnectorForm` extension points and shared field contracts

The form is the single renderer for sources and destinations. Package-specific needs are met through these documented extension points; no package forks the form.

```ts
interface FieldErrorLike { field: string | null; message: string }
interface FieldRendererProps {
  name: string; schema: SchemaProperty; value: unknown; error?: string;
  onChange(value: unknown): void; onBlur(): void; required: boolean;
  context: { mode: 'create' | 'edit'; connectorId: ConnectorId; formValues: Record<string, unknown>; record?: unknown };
}
interface ConnectorFormExtensions {
  fieldOverrides?: Record<string, React.ComponentType<FieldRendererProps>>;   // keyed by property name
  afterFields?: React.ReactNode;                                               // inside the Advanced disclosure
  extraPayload?: () => Record<string, unknown>;                                // merged at submit
  extraErrors?: FieldErrorLike[];
  extraDirty?: boolean;
  renderRoleActions?: (role: CredentialRole, current: string | undefined) => React.ReactNode;
  onValuesChange?: (v: { name: string; description: string; configuration: Record<string, unknown>; credentials: Record<string, string> }) => void;
  onConfigDirtyChange?: (configDirty: boolean) => void;
  mappingContext?: MappingEditorContext;
}
interface MappingEditorContext { mode: 'create' | 'edit'; connectorId: ConnectorId; mappingVersion?: number; documentTypes: string[]; eventTypes: string[] }
interface MappingEditorProps { value: Record<string, unknown>; onChange(v: Record<string, unknown>): void; error?: string; max?: number; context?: MappingEditorContext; serverErrors?: ApiError[] }
```

| Extension point | Behaviour (all testable) |
|---|---|
| `fieldOverrides` | An override replaces the **control** of exactly the named property. The form still renders the label, required marker, help text, error placement (`aria-describedby`, `aria-invalid`), `showWhen` visibility, the client rules of §11.5 and the payload inclusion for that property. An override for a property absent from the schema is ignored. The override receives `context.formValues` so it can depend on other fields (for example event types filtered by connector) |
| `afterFields` | Rendered inside the Advanced disclosure region after the last advanced field. When the schema has no advanced field the disclosure is still rendered (collapsed, labelled `Advanced settings`) and holds only `afterFields`. The disclosure auto-expands when `extraErrors` is non-empty |
| `extraPayload` | Called once at submit; its keys are merged **at the top level of the request body**, beside `name`, `description`, `configuration`, `credentials`, never inside `configuration`. A key equal to any of those four is a programming error and fails a dev assertion. Used for `retryPolicy` |
| `extraErrors` | Entries appear in the error summary (§11.8) and, when `field` equals a rendered control's id, under that control. Entries whose `field` matches no control render only in the summary |
| `extraDirty` | ORed into the form's dirty state for `onDirtyChange` and the unsaved-changes guard |
| `renderRoleActions` | The returned node renders in the row of the matching `CredentialRolePicker`, after the select. `current` is the role's currently selected variable name or `undefined` |
| `onValuesChange` | Called after every user change and once on mount with the normalized visible values; the host uses it to react to selections (for example the signing-secret row). It never includes secret values (the form holds none) |
| `onConfigDirtyChange` and `isConfigDirty` | `isConfigDirty(initialPayload, currentPayload)` is a pure function that is true when the normalized visible `configuration` or `credentials` differ (name and description are ignored). `onConfigDirtyChange` reports transitions only. Hosts use it for the re-test warning (contract §2.2) |
| `mappingContext` | Passed unchanged as `context` to `MappingEditor`, together with `serverErrors` filtered to `field` starting with `configuration.mapping` |

`MappingEditor` ships here as the baseline (§11.6). CLIENTPKG-014 replaces its body **in place** (same file path, same required props, the optional props above). Without `context` the baseline behaves exactly as §11.6.

#### 10.9 `VariableDialogsProvider` and `useVariableDialogs`

```ts
interface CreatedVariable { name: string; type: EnvironmentVariableType; fingerprint: string }
interface OpenCreateOptions { allowedTypes: EnvironmentVariableType[]; suggestedName?: string; onCreated(v: CreatedVariable): void; onCancel?(): void }
interface OpenRotateOptions { name: string; context?: 'webhook-signing'; onRotated(v: { name: string; fingerprint: string }): void; onCancel?(): void }
declare function useVariableDialogs(): { available: boolean; openCreate(o: OpenCreateOptions): void; openRotate(o: OpenRotateOptions): void };
```

- **Single mount.** `IntegrationsPage` mounts one `VariableDialogsProvider` above all tab panels. Tab packages do not mount their own.
- **Bodies are CLIENTPKG-015's.** The provider lazily imports `components/envVars/VariableDialogs`, a placeholder module shipped by this package exporting `{ CreateVariableDialog: null, RotateVariableDialog: null }`. CLIENTPKG-015 replaces that file in place with real components. While either export is `null`, or when the user lacks `canSecret`, `available` is `false`; consumers then use the new-tab link (picker) or omit the action (rotate) and the Rotate action falls back to a link `Rotate in Environment variables` to `/integrations?tab=environment-variables`.
- The dialogs open as nested modals above a drawer (§10.5): the drawer and its form stay mounted with all values; the dialog is the only focus trap; Cancel calls `onCancel`; success calls `onCreated` / `onRotated`; focus returns to the opener. The dialogs' own cancel never triggers the host form's unsaved-changes guard.
- A created or rotated variable invalidates `integrationsKeys.environmentVariables.lists()` and `options(*)` (and 015 states the extra invalidations for connectors that reference a rotated variable).

#### 10.10 `WriteOnlySecretInput`

The only control through which a secret value enters the page (variable create/rotate in CLIENTPKG-015; no other package renders a secret input). It replaces `type="password"` because a password field still holds the value in the DOM.

```ts
interface SecretMeta { length: number; lines: number; format: 'PEM private key' | 'OpenSSH private key' | 'JSON object' | null }
interface WriteOnlySecretInputProps {
  id: string; label: string; kind: 'single' | 'multi'; type: EnvironmentVariableType;
  valueRef: React.MutableRefObject<string>;   // the real value lives only here
  onMeta(m: SecretMeta): void; error?: string; disabled?: boolean;
}
```

1. **Paste-only.** Single-line: `<input type="text" readOnly aria-readonly="true" autocomplete="off">` whose DOM `value` is always the constant `••••••••` when a value is held, else empty with the placeholder `Paste the value here (Ctrl+V or Cmd+V)`. Multi-line (`privateKey`, `jsonKey`): `<textarea readOnly rows="5">` whose DOM content is the constant mask repeated on `min(lines, 6)` lines when a value is held. No `name` attribute. The real value is only in `valueRef.current`.
2. `onPaste` reads `clipboardData.getData('text')`, calls `preventDefault()`, normalizes (single-line: remove one trailing `\r\n` or `\n`; multi-line: `\r\n` to `\n`, trailing blank lines removed, one final newline kept; no other trimming), replaces `valueRef.current`, recomputes `SecretMeta`, calls `onMeta`.
3. Typing, cut, drop and drag are blocked (`readOnly`; `onDrop` and `onDragOver` call `preventDefault`).
4. Button `Paste from clipboard` calls `navigator.clipboard.readText()` on the click gesture and feeds the same path. If it rejects or is missing the status line reads `Your browser blocked clipboard access. Click the field and press Ctrl+V (Cmd+V on Mac).` and focus moves to the control.
5. Button `Clear` (tertiary, hidden when empty) sets `valueRef.current = ''`, resets the mask and announces `Value cleared.`
6. Status line (`role="status"`, polite): empty `No value pasted.`; after a paste `Value set: {n} characters` (single-line) or `Value set: {n} characters, {m} lines` (multi-line), with the detected format appended for `privateKey` (`PEM private key` or `OpenSSH private key`) and `jsonKey` (`JSON object`). It never contains any part of the value.
7. The value is cleared on unmount and by the owner after submit success **and** failure. It is never echoed, logged, stored, placed in state, props of other components, a query key, or the query/mutation cache.
8. Validation of the value by type (`validateSecretValue`) belongs to the owning dialog (CLIENTPKG-015); this component only holds, masks and reports metadata.

#### 10.11 `TestResultPanel` (single owner, test-ID set `int-test-*`)

Presentational; used by CLIENTPKG-013 (sources) and 014 (destinations) inside a dialog or a drawer step.

```ts
interface TestResultPanelProps {
  resourceKind: 'source' | 'destination';
  running: boolean;                       // shows the progress state
  result?: TestResultDto;                 // present after a completed test (Passed or Failed)
  error?: IntegrationsApiError;           // transport or HTTP error (never an outcome of Failed)
  retryAfterSeconds?: number | null;      // for 429, drives the countdown
  actions: React.ReactNode;               // owner-supplied buttons
}
```

| State | Visible | Live region |
|---|---|---|
| `running` | Spinner and `Testing the connection…` | `role=status` |
| `result.outcome = Passed` | Success banner `Connection test passed`; `Completed in {duration}.`; the checks list; informational notes (below) | `role=status` |
| `result.outcome = Failed` | Error banner `Connection test failed`; the sentence `result.message` (if null, the sentence for `result.reason` from §18.6); the checks list ending at the failing check; hint `Edit the settings and test again.` | `role=alert` |
| `error.kind = rate-limited` | Warning banner with the canonical rate-limit title and text (§7.8 Table 4) and a countdown; the owner's `Test again` is disabled until 0 | `role=status` |
| other `error` | The mapped error of §14.3 with `Reference: <id>` and the owner's `Try again` | `role=alert` |

Checks are an ordered list (`ol`); each item shows an icon plus visible `Passed` or `Failed`, the `name` and the `message` (text only). A passed check carrying `reasonCode = EMPTY_FOLDER` shows the extra line `The location was reached but contains no supported files.` and does not change the banner (contract SR-12: informational, never fails a test). A failed test is a normal `200` result, never an HTTP error. Unknown `reasonCode` values use the generic sentence.

#### 10.12 `CheckboxField` and `RadioGroupField` (new `AppForm` primitives)

```ts
interface CheckboxFieldProps { id: string; label: string; checked: boolean; onChange(checked: boolean): void; description?: string; error?: string; disabled?: boolean }
interface RadioGroupFieldProps { name: string; legend: string; options: { value: string; label: string; description?: string; disabled?: boolean }[];
  value: string | undefined; onChange(value: string): void; error?: string; disabled?: boolean }
```

`CheckboxField` renders a native-semantics checkbox (Syncfusion CheckBox behind the form wrapper) with a bound label, optional description and error linked by `aria-describedby`. `RadioGroupField` renders `fieldset` + `legend` with `role="radiogroup"`; Arrow keys move and select, Tab enters and leaves the group; each option has a bound label and optional description; an error is linked from the group. Both are added to the `AppForm` primitives list and recorded in `Syncfusion-Wrappers.md` and `Syncfusion-Component-Standards.md` as part of §7.7.

#### 10.13 Amendments from CLIENTPKG-014 and CLIENTPKG-015 absorbed

CLIENTPKG-012 is the single owner of every shared primitive. The amendments requested at the end of CLIENTPKG-014 (A-1 to A-7) and CLIENTPKG-015 (B-1 to B-5) are decided as follows; 014 and 015 need only drop their fallbacks.

| ID | Request | Decision | Where |
|---|---|---|---|
| A-1 | `fieldOverrides` and `FieldRendererProps` | Accepted as requested | §10.8 |
| A-2 | `afterFields`, `extraPayload`, `extraErrors`, `extraDirty` | Accepted; `afterFields` lives inside the Advanced disclosure and the disclosure renders even without advanced fields | §10.8 |
| A-3 | `renderRoleActions` (and the `onValuesChange` it needs) | Accepted | §10.8, §11.7 |
| A-4 | `MappingEditor` replaced in place with `context` and `serverErrors` | Accepted; 012 ships the baseline, 014 replaces the body in the same file | §10.8, §11.6 |
| A-5 | `isConfigDirty` | Accepted as the pure function `isConfigDirty` plus `onConfigDirtyChange` | §10.8 |
| A-6 | Nested dialogs inside `IntegrationDrawer` | Accepted: modal stack, drawer stays mounted, topmost modal traps focus | §10.5 |
| A-7 / B-1 | Dialog-over-form variable creation through a provider | Accepted; **the shell mounts one provider** above all tabs (supersedes B-5 and 014's "DestinationsTab mounts it"); 012 owns the contract and a placeholder module that 015 replaces | §10.9, §11.7 |
| B-2 | Just-created names suppress `(not found)` | Accepted | §11.7 |
| B-3 | `createdVariable` return parameter | Accepted; read once on mount, removed with `replace` | §11.7, §7.8 Table 1 |
| B-4 | `type="password"` vs paste-only input | Accepted; `WriteOnlySecretInput` is owned here and §19 item 3 is reworded | §10.10, §19 |
| B-5 | Each tab mounts the provider | Declined in favour of one shell-level mount | §10.9 |
| (014) | `IntegrationDrawer width="wide"` | Replaced by the named size tokens `form` and `wide` | §7.8 Table 2, §10.5 |
| (014/015) | Query keys `details()` | Not provided: `detail(id)` only, plus `invalidateAreaDetails` | §13.2 |
| (014/015) | `checkbox` and `radio-group` primitives | Owned here (`autocomplete` and `date` primitives are used only by 014 and stay with it) | §10.12 |
| (014) | `TestResultPanel` generalised for destinations | Owned here with one test-ID set `int-test-*` | §10.11 |
| (014/015) | Settings key, upload policy, document types | `integrationsKeys.settings()`, `uploadPolicy()`, `documentTypes()` and their hooks | §8.6, §13.2 |

### 11. Forms

#### 11.1 Scope of the renderer

`ConnectorForm` renders: `name`, `description`, the schema-driven configuration fields, the credential-role pickers, and (in `edit`) the conflict and re-test banners. It does not call the API; the host (013/014 drawer) submits.

```ts
interface ConnectionFormPayload {
  name: string;                         // trimmed
  description?: string;                 // omitted when empty
  configuration: Record<string, unknown>;   // visible fields only
  credentials: Record<string, string>;      // role name -> variable name; optional unselected roles omitted
}
```

The host adds `kind` (and `version` for update) to form the contract §4.2 request body. No other member is ever sent (contract C-09).

#### 11.2 Initial values

1. `create`: for each property, initial value = the schema `default` if present (the schema `default` is authoritative; `entry.defaults` mirrors it and where they differ the schema `default` wins, contract §3.1), else `entry.defaults[prop]` if present, else empty (`''`, `undefined` for numbers, `false` for toggles that have no default, `[]` for arrays, `{}` for mappings).
2. `edit`: values come from `initial.configuration`; properties missing from it fall back as in create.
3. Fields hidden by `showWhen` still hold their value in form state (so toggling back restores it) but are neither validated nor included in the payload (the server rejects a supplied hidden field with `400`, Schemas R-2).
4. The client prefills visible defaults and sends them (the server also fills visible absent fields with their default, R-1, so both agree).

#### 11.3 Supported schema subset and widget mapping

The renderer implements exactly the contract §3.1 keywords (amended): `type`, `properties`, `required`, `additionalProperties: false`, `enum`, `default`, `minimum`, `maximum`, `minLength`, `maxLength`, `pattern`, `format`, `items` (`type`, `enum`, `pattern`, `minLength`, `maxLength`), `minItems`, `maxItems`, and the `x-ui` hints `label`, `helpText`, `placeholder`, `group`, `order`, `widget`, `showWhen`, `advanced`, `disabledValues`, `enumLabels`. Unknown keywords are ignored; in development builds a single `console.warn('Unsupported schema keyword', keyword, path)` is emitted (no values logged). Property order: ascending `x-ui.order`, ties and missing order keep declaration order.

| Schema | `x-ui.widget` (explicit or inferred) | Control | Value stored |
|---|---|---|---|
| `string` | `text` (inferred) | TextBox (`inputMode="url"` when `format: uri`, `inputMode="email"` for `email`, `autocomplete="off"`) | `string` |
| `string` | `textarea` | TextBox multiline, 4 rows, vertical resize | `string` |
| `string` | `folderPath` | TextBox, monospace; rejects any `..` path segment | `string` |
| `integer` | `number` (inferred) | NumericTextBox, 0 decimals, spin buttons, `min`/`max` from `minimum`/`maximum` | `number | undefined` |
| `number` | `number` (inferred) | NumericTextBox, up to 6 decimals | `number | undefined` |
| `boolean` | `toggle` (inferred) | Switch (`role="switch"`) with the label as the accessible name | `boolean` |
| any with `enum` | `select` (inferred) | DropDownList; option text is `x-ui.enumLabels[i]` when present, else `humanizeEnum(value)`; a value in `x-ui.disabledValues` renders disabled with the hint `Not available yet` and cannot be chosen | `string | number` |
| `array` with `items.enum` | `multiselect` (inferred) | MultiSelect over the items enum (labels and disabled values as for `select`) | `(string|number)[]` |
| `array` without `items.enum` | `textarea` (R-6) | Multiline TextBox, one value per line; blank lines ignored; leading/trailing spaces trimmed; split on `\n` after normalizing `\r\n`; the stored value is the array of non-empty lines (numbers parsed when `items.type` is `integer` or `number`) | `(string|number|boolean)[]` |
| `object` | `mapping` (inferred) | `MappingEditor` | `Record<string, string | MappingRule>` |
| other combination | none | `text` fallback with a dev warning | `string` |

`humanizeEnum('ClientCredentials')` returns `Client credentials`; `kebab-case`, `snake_case` and `UPPER` values are converted likewise (words lower-cased after the first); numbers are shown as is. It is only the fallback when `x-ui.enumLabels` is absent.

Presentation hints: `x-ui.label` (default: humanized property name), `x-ui.helpText` (rendered under the control, linked by `aria-describedby`), `x-ui.placeholder`, `x-ui.group` (fields with the same group render in one `fieldset` with a `legend`; group order by the smallest `x-ui.order` inside the group; ungrouped fields render first under the legend `Settings`).

#### 11.4 Conditional and advanced fields

- `x-ui.showWhen: { field, equals }` (also on a `credentialRoles[]` entry): the field or role renders only when the current value of `field` strictly equals `equals` (`equals` may be a string, number or boolean). A chain (A shows B, B shows C) is evaluated top-down: a field hidden because its controller is hidden is hidden. A name in `required` that has a `showWhen` is required only while visible (R-3); a credential role's `required` likewise means required while visible.
- A hidden credential role renders no picker and is **absent** from `credentials` in the payload (the server answers `400`, `field = credentials.<role>`, if a hidden role is supplied). Switching the controlling field to hide a role drops its selection from the payload but keeps it in form state so toggling back restores it.
- `x-ui.advanced: true`: the field renders inside one disclosure at the bottom of the form, a `button[aria-expanded][aria-controls]` labelled `Advanced settings` over a `div[role=region]`. Collapsed by default; expanded automatically when it contains a field with an error or a non-default value in `edit` mode. Advanced fields remain mounted while collapsed so validation and focus-first-error work (collapsed region uses `hidden`, which the error-summary link handler reverses by expanding first).

#### 11.5 Client-side validation (mirrors the schema)

| Rule | Condition | Message (copy key) |
|---|---|---|
| Required | property in `required`, visible, empty (`''`, `undefined`, `[]`) | `form.required` `<label> is required.` |
| minLength / maxLength | string length | `form.minLength` `<label> must be at least {n} characters.` / `form.maxLength` `<label> must be {n} characters or fewer.` |
| pattern | `new RegExp(pattern).test(value)` (if the pattern does not compile, skip; the server is authoritative) | `form.pattern` `<label> isn't in the expected format.` |
| minimum / maximum | number | `form.minimum` `<label> must be at least {n}.` / `form.maximum` `<label> must be at most {n}.` |
| integer | `type: integer` and value not integral | `form.integer` `<label> must be a whole number.` |
| enum | value not in enum | `form.enum` `Choose one of the listed options for <label>.` |
| format `uri` | `new URL(value)` throws | `form.uri` `Enter a full URL, for example https://example.com/path.` |
| format `hostname` | RFC 1123 label regex | `form.hostname` `Enter a host name, for example files.example.com.` |
| format `email` | `^[^\s@]+@[^\s@]+\.[^\s@]+$` | `form.email` `Enter a valid email address.` |
| array items | each item fails `items.enum`, `items.pattern`, `items.minLength` or `items.maxLength` | `form.itemInvalid` `Line {n} of <label> isn't valid.` |
| minItems / maxItems | item count | `form.minItems` `<label> needs at least {n} value(s).` / `form.maxItems` `<label> allows at most {n} value(s).` |
| disabled value | selected value is in `x-ui.disabledValues` (cannot normally happen; guards a stale saved value) | `form.disabledValue` `That option isn't available yet.` |
| folderPath | contains a `..` segment | `form.folderPath` `Path can't contain "..".` |
| Mapping | key empty or duplicate; path fails the shape rule (§11.6); more than 200 rows | `form.mappingKey`, `form.mappingPath`, `form.mappingMax` (§18) |
| `name` | trimmed length 1 to 80 | `form.nameRequired` `Name is required.` / `form.nameMax` `Name must be 80 characters or fewer.` |
| `description` | length 0 to 500 | `form.descriptionMax` `Description must be 500 characters or fewer.` |
| Credential role | `required` and nothing selected | `form.credentialRequired` `Choose a variable for <role label>.` |

The server remains the authority for everything else (uniqueness, reachability, SSRF allow-list, reserved names).

Timing: a field validates on blur (once touched) and on every change after its first error; the whole form validates on submit. Submit is never blocked by the client for a rule the schema does not state.

#### 11.6 `MappingEditor` (baseline)

Rows `Destination field` (key) and `Source path` (value) with `Add field` and per-row `Remove`. A row's `Advanced rule` disclosure edits `{ type, format, required, default, mask }` (contract §7.4): `type` select (`string|number|date|boolean`), `format` text (enabled when `type = date`), `required` switch, `default` text, `mask` switch. When any rule field is set the stored value is the rule object `{ path, ... }`; otherwise the plain path string. Key rule: `^[A-Za-z_][A-Za-z0-9_]*(\.[A-Za-z_][A-Za-z0-9_]*)*$` (contract §7.4). Path shape rule: `^(extraction\.[A-Za-z0-9_]+(\[\]\.[A-Za-z0-9_]+)?|document\.(documentId|fileName|documentType|receivedAtUtc|sourceKind|sourceExternalId)|approval\.(approvalVersion|approvedAtUtc|approvedBy))$` or `const:` followed by at least one character. Maximum 200 rows (`Add field` disabled at 200 with `You can map up to 200 fields.`). Server errors name the offending key as `configuration.mapping["<key>"]` (and `configuration.mapping["<key>"].path` for a rule's path; dotted keys are quoted the same way, contract §7.4) and are shown on that row. Document-field suggestions, scoping and preview are CLIENTPKG-014's replacement of this component (§10.8).

#### 11.7 `CredentialRolePicker`

One picker per **visible** `credentialRoles[]` entry (§11.4), rendered after the configuration fields under the legend `Credentials`.

- Options: `useEnvironmentVariableOptions({ variableTypes, q })` calls `GET environment-variables?pageSize=100&sort=name:asc&type=<t>` with one repeated `type` parameter per `role.variableTypes` entry (the filter is repeatable, contract §6.2). Each option shows `NAME` and, as secondary text, its type.
- If `totalCount > 100` the picker switches to remote search: debounced (250 ms) `q=<typed>` with the same page size and type filter, minimum 1 character.
- Placeholder `Select a variable`. Helper text: `Only variables of type {types} are listed.` where `{types}` is the humanized, comma-joined `variableTypes`.
- A refresh icon button `Refresh variable list` refetches. The query also refetches on window focus.
- **Create variable control** (only when `canSecret`):
  - When `useVariableDialogs().available` is true, the control is a button `Create variable` that calls `openCreate({ allowedTypes: role.variableTypes, suggestedName, onCreated: v => select(v.name) })`: a dialog over the form, nothing navigates, the form values are untouched, the created name is selected for that role and its error cleared, focus returns to the button.
  - Otherwise it is a link `<a href="/integrations?tab=environment-variables&create=1&type=<first variableType>&returnTo=<encoded current /integrations URL>" target="_blank" rel="noopener">Create variable</a>` (new tab so the unsaved form is not lost); CLIENTPKG-015 honours `create=1`, `type`, `name`, `returnTo` (§7.8 Table 1).
  - Without `canSecret` the control is replaced by the text `Ask a tenant administrator to create the variable.`
- **Just-created names.** `onCreated` adds the name to an in-memory set that suppresses the `(not found)` suffix until a list refetch includes it.
- **`createdVariable` return.** On mount the picker reads `createdVariable=<NAME>` from the URL once, preselects it for the first visible role whose `variableTypes` include that variable's type (when the role has no value yet), then removes the parameter with a `replace` navigation. The user can change the selection afterwards.
- In `edit`, the stored `variableName` is preselected. If it is absent from the loaded list (and not in the just-created set) the picker adds it as `NAME (not found)` and keeps it selected; the server decides if it is valid. Under the picker, the read-only helper `Fingerprint <fingerprint>` is shown when known.
- `renderRoleActions(role, current)` output renders after the select (for example `Rotate secret…`).
- If the variables query fails, the picker shows an inline error with `Retry` and the form remains usable for other fields.

#### 11.8 Error summary, placement and focus

- Every field error renders directly under its control, `role="alert"` is not used per field (screen readers receive it through `aria-describedby`, and the summary is the live region). The control has `aria-invalid="true"` and `aria-describedby` listing the helper text id and the error id.
- On submit with any error (client or server), an error summary renders at the top of the form: heading `There is a problem` (`h3`, `tabIndex=-1`, `role="alert"`), a count line `<n> field(s) need attention.` and a list of links, one per error, text = `<label>: <message>`. Focus moves to the summary. Activating a link moves focus to the control (expanding the Advanced region first when needed).
- Errors with `field = null`, or whose `field` maps to no rendered control, appear in the summary as plain list items without a link (and as `InlineBanner tone=error` above the summary for non-`INT-VALIDATION` codes).
- Server error field mapping (`mapServerErrors`): `name` and `description` map to those fields; `configuration.<k>` maps to property `<k>`; `configuration.mapping["<key>"]` (and `configuration.mapping["<key>"].path`) maps to the mapping row with that key (the key is parsed from the quoted segment; dotted keys are quoted); `credentials.<role>` maps to that role's picker; `files`, `version`, `kind` and anything else are form-level. `INT-NAME-CONFLICT` with `field = null` attaches to `name`. A server error is cleared when its field's value changes.
- Multiple errors for one field show the first under the control and all in the summary.
- **Operator-gated refusals (contract SR-20).** Configuration that needs an operator setting (private source hosts, mount roots, integrated identity, managed-identity or AWS accounts, `AuthorizationCode`) and is refused arrives as `400 INT-VALIDATION` with `field` = the offending member and the fixed message `Not permitted by your administrator's policy.` (`canon.policyRefusal`). It is an ordinary field error: shown under that field and in the summary, verbatim, with no extra detail, no retry and no suggestion of how to bypass it. The client never hides the control in anticipation of the policy.

#### 11.9 `version` conflict (contract §1.3)

On `409 INT-VERSION-CONFLICT` for an update the host calls `onVersionConflict(latest)` after refetching the record, and the form shows a non-destructive `InlineBanner tone=warning` above the fields, `role="alert"`:

- Title `This source was changed by someone else`. Text `Your edits are still here. Choose what to do.` (`{resource}` word follows the connection kind: `source`, `destination`, `API client`.)
- Button `Load latest values` (secondary): after a neutral `ConfirmDialog` (`Discard your edits?` / `Your unsaved edits will be replaced with the latest saved values.` / `Discard my edits` / `Keep my edits`) the form re-mounts with `formKey` changed and the latest record.
- Button `Save my changes anyway` (secondary): resubmits the user's payload with the refetched `version`. If it conflicts again the banner shows again.
- The banner is removed when the user edits any field after choosing neither (it stays until a choice is made or the drawer closes). The user's values are never overwritten without an explicit choice.

#### 11.10 Dirty state and the unsaved-changes prompt

`isDirty` = the normalized current payload (visible fields only, trimmed strings, empty omitted) is not deep-equal to the normalized initial payload. `onDirtyChange` reports transitions only.

Shared guard `useUnsavedChangesGuard(dirty)`:
1. Intercepts drawer/dialog close (Esc, close icon, backdrop, Cancel), in-app navigation and tab switching.
2. Registers `beforeunload` while dirty.
3. Shows `ConfirmDialog` neutral: title `Discard unsaved changes?`, body `Your changes to {name} haven't been saved.` (create: `Your new {kind label} hasn't been saved.`), buttons `Keep editing` (default focus, confirm action cancels the close) and `Discard changes`.
4. After a successful save the form reports not dirty before closing, so no prompt appears.

**Router capability and fallback.** `react-router-dom`'s `useBlocker` works only inside a data router (`createBrowserRouter` with `RouterProvider`). Whether the application uses a data router is **to be confirmed at the Context Gate** and recorded as the constant `ROUTER_SUPPORTS_BLOCKER`.
- `ROUTER_SUPPORTS_BLOCKER = true`: the guard uses `useBlocker(dirty)` for every in-app navigation (sidebar links, Back/Forward, programmatic navigation) and shows the prompt above.
- `ROUTER_SUPPORTS_BLOCKER = false` (fallback): in-app navigation through the application shell cannot be intercepted. The guard then provides (a) `beforeunload` for reload, close and external navigation, and (b) an in-app confirmation at the points this feature controls: the tab bar (`IntegrationsTabs` consults a `DirtyRegistry` before navigating and shows the same prompt), drawer and dialog close, and the connector-type change in CLIENTPKG-013. Sidebar and Back/Forward navigation away from `/integrations` are not guarded in this mode; this limitation is stated in the task evidence, not hidden.
The same guard and flag apply to the one-time secret panel (§10.3 rule 5).

### 12. Client Services and View Models

DTO to view model mapping is explicit so components never read raw contract members for derived text.

| Mapper (`features/integrations/api` or `models`) | Input | Output | Rule |
|---|---|---|---|
| `toPillModel` | `state`, `health.status` | `{ label, className, hint? }` | Contract 2.2 table (section 10.1); single implementation |
| `toConnectorLabel` | `ConnectorId`, catalogue map | string | Catalogue `displayName`, else `CONNECTOR_LABELS` |
| `toListParams` | URL search params | typed `ListParams` | Defaults omitted, invalid values dropped (section 7.4) |
| `toApiErrorViewModel` | `IntegrationsApiError` | `{ heading, text, action?, reference }` | Table in section 14.3; the only place that table is implemented |
| `toFieldErrors` | `ApiError[]`, schema | `{ byField, summary }` | Section 11.8 |
| `toPayload` | form state, schema | `ConnectionFormPayload` | Visible fields only (section 11.1) |
| `formatters` | bytes, ISO strings, ms | display strings | Section 18.7 |

Adapters: `integrationsHttp` is the single adapter over the shared `apiClient`; area `*.api.ts` files are thin functions (path, params, body, return type) with no UI logic. No component calls `fetch`, `XMLHttpRequest` or the shared `apiClient` directly.

### 13. Data Layer

#### 13.1 Defaults (`queries/integrations.queries.ts`)

| Setting | Value | Reason |
|---|---|---|
| `staleTime` (lists) | 15 000 ms | Cheap, frequently glanced at |
| `staleTime` (detail used by an edit form) | 0 | The form must start from the server's `version` |
| `staleTime` (catalogue) | 600 000 ms | Changes only on deploy |
| `gcTime` | 300 000 ms (default); mutations returning a secret use 0 | GAP-SEC-08 |
| `refetchOnWindowFocus` | true (lists, picker options), false (catalogue) | Pick up variables created in another tab |
| `networkMode` | `'always'` | A paused request would show a spinner forever when offline; the error surfaces instead |
| `retry` | `isRetryable(error) && failureCount < 2`, delay `1000 * 2^failureCount` ms | §8.4 |
| `placeholderData` (paged lists) | previous data (`keepPreviousData`) | No flash on page/filter change |
| Abort | Every `queryFn` receives TanStack's `signal` and passes it to `integrationsHttp`; superseded requests abort; `kind: 'aborted'` is never surfaced | |
| Optimistic updates | **No**, anywhere in the feature | State is server-controlled (health, `requiresTest`, `version`, validation); the cost of a wrong optimistic frame (an Active pill that is really Disabled) outweighs the saved latency |

#### 13.2 `integrationsKeys`

Naming rule: every area exposes `all()`, `lists()`, `list(params)` and `detail(id)`. There is **no** `details()` member; invalidating "every detail of an area" is done with `queryClient.invalidateQueries({ queryKey: [...integrationsKeys.<area>.all()], predicate: q => q.queryKey[2] === 'detail' })`, wrapped once in the helper `invalidateAreaDetails(queryClient, area)`.

```ts
const root = ['integrations'] as const;
export const integrationsKeys = {
  all: root,
  settings: () => [...root, 'settings'] as const,
  uploadPolicy: () => [...root, 'upload-policy'] as const,
  documentTypes: () => [...root, 'document-types'] as const,
  sources: {
    all: () => [...root, 'sources'] as const,
    catalog: () => [...root, 'sources', 'catalog'] as const,
    lists: () => [...root, 'sources', 'list'] as const,
    list: (p: ListParams) => [...root, 'sources', 'list', normalizeParams(p)] as const,
    detail: (id: string) => [...root, 'sources', 'detail', id] as const,
    health: (id: string) => [...root, 'sources', 'health', id] as const,
    syncRuns: (id: string, p: ListParams) => [...root, 'sources', 'sync-runs', id, normalizeParams(p)] as const,
    syncRun: (id: string, runId: string) => [...root, 'sources', 'sync-run', id, runId] as const,
    syncRunItems: (id: string, runId: string, p: ListParams) => [...root, 'sources', 'sync-run-items', id, runId, normalizeParams(p)] as const,
  },
  destinations: { /* all, catalog, lists, list, detail(id), health(id); plus deliveries(id,p), delivery(id,deliveryId), reconciliation(id,range) */ },
  apiClients: { all, lists, list: (p) => ..., detail: (clientId) => ..., scopes: () => ... },
  environmentVariables: { all, lists, list: (p) => ..., detail: (name) => ..., options: (opts: { variableTypes?: string[]; q?: string }) => ... },
  uploadLinks: { all, lists, list: (p) => ... },
  batchUploads: { detail: (batchId: string, p: ListParams) => [...root, 'batch-uploads', batchId, normalizeParams(p)] as const },
};
```

`normalizeParams` drops `undefined` and empty strings, sorts repeatable arrays, and sorts object keys, so equal filters produce equal keys. Mutations use `mutationKey: ['integrations', area, 'mutate', id?]`.

#### 13.3 Shared hooks and invalidation rule

| Hook | Query | Stale | Notes |
|---|---|---|---|
| `useConnectorCatalog(direction)` | `integrationsKeys.<direction>.catalog()` | 10 min | `select` also exposes `byId` map |
| `useEnvironmentVariableOptions({ variableTypes, q })` | `integrationsKeys.environmentVariables.options(...)` | 15 s | Server-side `type` filter (repeatable), see §11.7 |
| `useIntegrationSettings()` | `integrationsKeys.settings()` | 60 s | Refetch on window focus; `404` resolves to `{ supported: false }` |
| `useUploadPolicy()` | `integrationsKeys.uploadPolicy()` | 10 min | Existing upload permission |
| `useDocumentTypes()` | `integrationsKeys.documentTypes()` | 10 min | `Integration.Read` |

Invalidation rule for the whole feature (the owning packages list the per-mutation specifics): a mutation invalidates the list keys of its own area (`…lists()`), writes the returned record with `setQueryData` into `…detail(id)` when it returns one, and never invalidates another area unless the owning package states it. A secret-bearing mutation invalidates only `…lists()`.

### 14. State Matrix

Every row gives the exact visible text and the exact recovery action. `Reference: <id>` accompanies every error row. Strings are `copy.ts` keys (§18).

#### 14.1 Shell

| Component | State | Visible | Recovery |
|---|---|---|---|
| `IntegrationsPage` | Forbidden (no `Integration.Read`) | Existing forbidden page, text `You don't have access to Integrations.` / `Ask an administrator to grant the Integration.Read permission.` | Button `Go to dashboard` |
| `IntegrationsPage` | Offline (`navigator.onLine` false, `offline` event) | Banner (`role="status"`) `You're offline. Changes can't be saved until you reconnect.` Removed on `online` event | None needed; requests fail with the network message until back |
| `IntegrationsTabs` | Invalid `?tab=` | Silently shows Sources and replaces the URL | n/a |
| `TabNotReady` | Package not merged | Heading `{tab label} isn't available yet`, text `This section is being built and will appear here when it is ready.` | None |
| Tab panel lazy chunk | Loading | `LoadingSkeleton` variant `cards` for sources/destinations, `rows` otherwise, `aria-busy="true"` | n/a |
| Tab panel lazy chunk | Chunk load error | `ErrorState`: `This section couldn't be loaded.` | Button `Try again` (re-imports) |

#### 14.2 Shared components

| Component | Loading | Empty | Error | Success | Partial | Forbidden | Offline / timeout |
|---|---|---|---|---|---|---|---|
| `ConnectorPickerDialog` | 8 skeleton tiles, `aria-busy` | `No connector types are available.` + no action | Banner `Connector types couldn't be loaded.` + `Reference` | Tiles | Search with no match: `No connector types match "{query}".` + button `Clear search` | `You don't have permission to view connector types.` + `Close` | Network: `Can't reach the server. Check your connection and try again.` + `Try again`; timeout: `This is taking longer than expected. Try again.` + `Try again` |
| `ConnectorForm` | Skeleton form (`variant="form"`) while the catalogue/detail loads | n/a | Summary `There is a problem` + field errors; non-field server errors in `InlineBanner` | Host closes/switches step | Credential variable list failed: inline `Variables couldn't be loaded.` + `Retry`; rest of the form works | Host shows `You don't have permission to do this.` banner; submit hidden | Submit failure: banner with network/timeout message and `Try again` (resubmits, keeps values) |
| `CredentialRolePicker` | `Loading variables…` placeholder, disabled | Menu text `No variables of type {types} yet.` and the `Create variable` link or the ask-an-admin text | Inline `Variables couldn't be loaded.` + `Retry` | Options | Selected name not in list: `NAME (not found)` | Inline `You don't have permission to view variables.` | Same as `ErrorState` network/timeout strings, inline |
| `OneTimeSecretPanel` | n/a (value present) | n/a | Copy failure only (§10.3 rule 2) | `Copied to clipboard.` | n/a | n/a | n/a |
| `WriteOnlySecretInput` | n/a | `No value pasted.` | Clipboard blocked: `Your browser blocked clipboard access. Click the field and press Ctrl+V (Cmd+V on Mac).` | `Value set: {n} characters` | n/a | n/a | n/a |
| `VariableDialogsProvider` | n/a | n/a | `available = false` (placeholder module or no `canSecret`): the picker shows the new-tab link or the ask-an-admin text | `available = true`: dialog opens over the form | n/a | `canSecret` false: no control | n/a |
| `TestResultPanel` | `Testing the connection…` | n/a | Mapped error of §14.3 with Reference and `Try again` | `Connection test passed` | Passed with an `EMPTY_FOLDER` note: extra line `The location was reached but contains no supported files.` | `canon.forbidden.mutation` | Canonical network and timeout strings (§7.8 Table 4) |
| Settings / upload policy / document types hooks | n/a (non-visual) | n/a | Settings `404`: `{ supported: false }`, no banner; policy or document-type failure: the consuming screen shows its own `Try again` state | n/a | n/a | `403`: consumer hides the dependent feature and shows `canon.forbidden.read` | consumer's canonical timeout string |
| `ConfirmDialog` | Pending: `Working…` | n/a | Inline banner with mapped message + `Reference`; button re-enabled | Closes | n/a | `You don't have permission to do this.` in the banner | Network/timeout messages in the banner |
| `IntegrationsTable` | 5 skeleton rows | `EmptyState` supplied by the owner | `ErrorState` variant `table`: mapped message + `Retry` | Rows | Refetch error with rows present: `InlineBanner` above the table `Couldn't refresh. Showing the last loaded data.` + `Retry`; rows stay | `ErrorState` forbidden: `You don't have permission to view this.` | Same as above |
| `ErrorState` | n/a | n/a | n/a | n/a | n/a | Heading `You don't have permission to view this.` text `Ask an administrator for the {permission} permission.` no retry | Heading `Can't reach the server` text `Check your connection and try again.` button `Try again`; timeout heading `This is taking longer than expected` text `The server hasn't answered yet.` button `Try again` |

#### 14.3 Error message by kind (used by every surface when the owner states no more specific text)

| Kind / code | Heading | Text | Action |
|---|---|---|---|
| `validation` | `Some details need fixing` | list from `errors[]` | Fix and resubmit |
| `forbidden` | `canon.forbidden.mutation` (`You don't have permission to do this.`); for a failed read `canon.forbidden.read` (`You don't have permission to view this.`) | `canon.forbidden.hint` (`Ask an administrator for the {permission} permission.`) | none |
| `not-found` | `This item no longer exists` | `It may have been deleted by someone else.` | Button `Reload list` |
| `INT-NAME-CONFLICT` | n/a | `That name is already in use. Choose a different name.` (on the Name field) | Edit name |
| `INT-VERSION-CONFLICT` | §11.9 | §11.9 | §11.9 |
| `INT-TEST-REQUIRED` | `Test required` | `Run a successful test before enabling.` | Button `Test connection` |
| `INT-STATE-INVALID` | `Not allowed right now` | server `message` if present, else `This action isn't allowed in the current state.` Owners may state a more specific text for a known cause (second `mobile-upload` source, link issue while the mobile source is Disabled, an upload naming a Disabled source) | Button `Reload` (refetch the record) |
| `INT-SYNC-IN-PROGRESS` | `A sync is already running` | `Wait for it to finish, or open the history to follow it.` The run id is read from `errors[0].details.syncRunId` through `detailsOf`, never from `message` | Button `View history` |
| `INT-SECRET-REFERENCED` | `This variable is in use` | `Used by {names}. Remove it from those connections first.` Names come from `detailsOf(error, 'INT-SECRET-REFERENCED', isSecretReferencedDetails)` (one entry per referencing connector), never from `message` | none |
| `INT-RATE-LIMITED` | `canon.rateLimited.title` (`Too many requests`) | `canon.rateLimited.text` (`Try again in {n} seconds.`; `n` from `Retry-After`, default 10) | Button `canon.rateLimited.button` (`Try again`) disabled until `n` elapses, with the countdown label `canon.rateLimited.buttonWaiting` (`Try again in {n} s`) |
| `network` | `canon.network.title` (`Can't reach the server`) | `canon.network.text` (`Check your connection and try again.`) | Button `Try again` |
| `timeout` | `canon.timeout.title` (`This is taking longer than expected`) | `canon.timeout.text` (`The server hasn't answered yet. Try again.`) | Button `Try again` |
| `server` / `unexpected` | `Something went wrong on our side` | `Try again. If it keeps happening, share the reference below with support.` | Button `Try again` |

### 15. Accessibility

Target: WCAG 2.1 AA.

| Area | Requirement |
|---|---|
| Landmarks | One `main` (shell-provided), one `h1`; tab panel `h2` per tab is owned by each tab package; drawers and dialogs use `h2` titles |
| Tabs | `role=tablist/tab/tabpanel`, `aria-selected`, `aria-controls`, `aria-labelledby`, roving `tabIndex`; keys: ArrowLeft/Right/Home/End. Focus ring visible via existing focus token |
| Dialogs and drawers | `role=dialog` or `alertdialog`, `aria-modal`, labelled by title; focus trap on the topmost modal; initial focus per §10; Esc closes the topmost modal (unless pending or an acknowledgement is pending); focus returns to the opener, or to the tab panel when the opener was removed; the background is made unreachable with `aria-hidden` on the application root and non-topmost siblings plus the focus trap (React 18 has no supported `inert`, §10.5) |
| Forms | Labels bound with `for`/`id`; required via `aria-required="true"` and a visual `*` (`aria-hidden`); help and errors via `aria-describedby`; `aria-invalid`; error summary focus; no placeholder-as-label; grouped fields in `fieldset`/`legend` |
| Live regions | One page-level polite region `div[role=status][aria-live=polite]` for: list result counts (`24 sources`), `Copied to clipboard.`, `Reference copied.`, success toasts; assertive via `role=alert` only for errors (banners, error summary, error toasts). Region content is replaced, not appended |
| Pills | Always text; `Unknown` health adds visually hidden `Not yet checked` |
| Menus | §10.6 keyboard map; disabled items remain focusable and expose the reason |
| Tables | `caption` or `aria-label`; header cells `scope="col"`; sortable columns expose `aria-sort`; pager buttons labelled `Previous page` / `Next page`; range text `Showing {a} to {b} of {n}` |
| Colour | All text and pill contrast meets 4.5:1 using existing tokens in both themes. No contrast tool is installed (TD-01), so this is the named human review step HR-02 (§23.6), not an automated pass |
| Motion | No animation longer than 200 ms; `prefers-reduced-motion` removes skeleton shimmer and spinner easing |
| Touch/pointer | Minimum target 32 px tall on desktop controls (existing shell standard); no hover-only information (tooltips duplicate visible or sr-only text) |

Keyboard map summary: `Tab`/`Shift+Tab` order follows DOM order; `Esc` closes the topmost dialog/menu; `Enter`/`Space` activates buttons and tiles; arrows per component above. There are no custom global shortcuts.

### 16. Responsive Behaviour

| Viewport | Behaviour |
|---|---|
| ≥ 1280 px | Tab bar single row; toolbar single row; card grid per owner; drawer and dialog widths per §7.8 Table 2 |
| 1024 to 1279 px (UI-10 lower bound) | No horizontal scrolling of the card grid or page. The grid uses the existing `.grid.c3` markup with the feature override `.int-panel .grid.c3 { grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); }` so the column count drops (3 to 2) before a card gets narrower than 280 px. Toolbars wrap onto a second row (search first). Drawer and dialog widths come from the size tokens of §7.8 Table 2. Table columns marked `priority: low` by owners collapse into the row's `ActionMenu` details; the table never scrolls the page horizontally. **Verification is human review step HR-01** (jsdom cannot compute layout; no `scrollWidth` assertion is made) |
| 768 to 1023 px | Supported, not a stated target: grid 1 to 2 columns; drawers 100 % wide; tables scroll horizontally inside their own container (`overflow-x: auto`, `tabindex="0"`, `role="region"`, `aria-label` = table caption); tabs scroll horizontally inside the tab bar if they do not fit |
| < 768 px | Not a target for this screen (the repository has no mobile admin requirement); nothing may break: single column, toolbar stacks, dialogs full screen, tab bar scrolls. The public mobile upload page (CLIENTPKG-016) is the mobile surface |

### 17. Theming

- Use only tokens from `src/styles/reference.css` (`--accent`, `--ok`, `--warn`, `--bad`, `--panel`, `--line` and the text/muted/bg tokens it already defines; exact names to be confirmed at the Context Gate). New CSS lives in `integrations.css`, every colour as `var(--token)`, every class prefixed `int-`.
- Reuse `.card`, `.grid`, `.c3`, `.pill` (`p-ok`, `p-warn`, `p-bad`, `p-n`), `.tabs`.
- Dark mode is `:root[data-theme='dark']` token overrides (UI-08); no component reads the theme in JS.
- Syncfusion controls follow the Fluent 2 / Fluent 2 Dark baseline through the wrappers; no per-control colour overrides.
- **`noColourLiterals`, defined precisely.** (1) A Vitest test `noColourLiterals.test` reads every file under `src/features/integrations/` with extension `.css`, `.ts` or `.tsx`, excluding `*.test.*` and `testing/**`, and fails when any line matches the regular expression `#[0-9a-fA-F]{3,8}\b|\brgba?\s*\(|\bhsla?\s*\(` (comments included; the allow-list is empty). (2) The same pattern applied to the pull request diff must print nothing: `git diff <base>...HEAD -- src ':!src/styles/**' | grep -E '^\+[^+].*(#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\()'`; the command and its empty output are recorded in the task evidence (ICC U-08). Named CSS colours (`red`, `white`) are not machine-checked; they are covered by HR-02. Spacing uses the 4/8/12/16/24/32/40/48 scale (Design-Tokens §4).

### 18. Copy

All strings are exported from `copy.ts` as a typed object (`integrationsCopy`) so a translation resource can later replace it. Conventions: sentence case; ASCII apostrophe `'` and quotation mark `"`; the ellipsis `…` (U+2026); the middle dot ` · ` (U+00B7); `{name}`-style tokens are replaced by a `format()` helper; resource names are wrapped in straight double quotes in sentences.

#### 18.1 Shell

| Key | Text |
|---|---|
| `shell.title` | `Integrations` |
| `shell.subtitle` | `Connect where documents come from and where results go.` |
| `shell.tabsLabel` | `Integrations sections` |
| `shell.tab.sources` | `Sources` |
| `shell.tab.destinations` | `Destinations` |
| `shell.tab.apiClients` | `API clients` |
| `shell.tab.environmentVariables` | `Environment variables` |
| `shell.forbiddenTitle` | `You don't have access to Integrations.` |
| `shell.forbiddenText` | `Ask an administrator to grant the Integration.Read permission.` |
| `shell.goDashboard` | `Go to dashboard` |
| `shell.offline` | `You're offline. Changes can't be saved until you reconnect.` |
| `shell.tabNotReadyTitle` | `{tab} isn't available yet` |
| `shell.tabNotReadyText` | `This section is being built and will appear here when it is ready.` |
| `shell.chunkError` | `This section couldn't be loaded.` |

#### 18.2 Common actions and states

| Key | Text |
|---|---|
| `common.cancel` | `Cancel` |
| `common.close` | `Close` |
| `common.save` | `Save` |
| `common.saveChanges` | `Save changes` |
| `common.retry` | `Try again` |
| `common.working` | `Working…` |
| `common.loading` | `Loading…` |
| `common.prevPage` / `common.nextPage` | `Previous page` / `Next page` |
| `common.range` | `Showing {from} to {to} of {total}` |
| `common.copied` | `Copied to clipboard.` |
| `common.copy` / `common.copiedShort` | `Copy` / `Copied` |
| `common.copyFailed` | `Copy failed. Select the text and copy it manually.` |
| `common.reveal` / `common.hide` | `Reveal` / `Hide` |
| `common.reference` | `Reference: {id}` |
| `common.copyReference` | `Copy reference` |
| `common.referenceCopied` | `Reference copied.` |
| `common.clearSearch` | `Clear search` |
| `common.clearFilters` | `Clear filters` |
| `common.never` | `Never` |
| `common.notYetChecked` | `Not yet checked` |
| `common.moreActionsFor` | `More actions for {name}` |
| `common.noPermission` | `You don't have permission to do this.` |
| `common.noPermissionView` | `You don't have permission to view this.` |
| `common.needPermission` | `Ask an administrator for the {permission} permission.` |
| `common.secretNeedsAdmin` | `You need the tenant administrator role to change environment variables.` |

#### 18.3 Errors (headings and texts in §14.3) keys

`error.validation.title`, `error.notFound.title/text`, `error.nameConflict`, `error.testRequired.title/text`, `error.stateInvalid.title/text`, `error.syncInProgress.title/text`, `error.rateLimited.title/text`, `error.network.title/text`, `error.timeout.title/text`, `error.server.title/text` hold exactly the strings in §14.3.

#### 18.4 Form, picker, dialogs

| Key | Text |
|---|---|
| `form.summaryTitle` | `There is a problem` |
| `form.summaryCount` | `{n} field needs attention.` / `{n} fields need attention.` |
| `form.required`, `minLength`, `maxLength`, `pattern`, `minimum`, `maximum`, `integer`, `enum`, `uri`, `hostname`, `email`, `folderPath` | as in §11.5 |
| `form.itemInvalid`, `form.minItems`, `form.maxItems`, `form.disabledValue` | as in §11.5 |
| `form.notAvailableYet` | `Not available yet` |
| `form.nameLabel` | `Name` |
| `form.descriptionLabel` | `Description` |
| `form.nameRequired` / `form.nameMax` / `form.descriptionMax` | as in §11.5 |
| `form.settingsLegend` | `Settings` |
| `form.credentialsLegend` | `Credentials` |
| `form.advanced` | `Advanced settings` |
| `form.selectPlaceholder` | `Select an option` |
| `form.variablePlaceholder` | `Select a variable` |
| `form.variableTypesHelp` | `Only variables of type {types} are listed.` |
| `form.variablesLoading` | `Loading variables…` |
| `form.variablesEmpty` | `No variables of type {types} yet.` |
| `form.variablesError` | `Variables couldn't be loaded.` |
| `form.variablesNoPermission` | `You don't have permission to view variables.` |
| `form.refreshVariables` | `Refresh variable list` |
| `form.createVariable` | `Create variable` |
| `form.askAdminCreateVariable` | `Ask a tenant administrator to create the variable.` |
| `form.variableNotFound` | `{name} (not found)` |
| `form.fingerprint` | `Fingerprint {value}` |
| `form.mappingKey` | `Enter a unique destination field name.` |
| `form.mappingPath` | `Enter a path such as extraction.invoiceNumber or const:USD.` |
| `form.mappingMax` | `You can map up to 200 fields.` |
| `form.mappingAdd` / `form.mappingRemove` / `form.mappingRule` | `Add field` / `Remove` / `Advanced rule` |
| `form.conflictTitle` | `This {resource} was changed by someone else` |
| `form.conflictText` | `Your edits are still here. Choose what to do.` |
| `form.conflictLoad` | `Load latest values` |
| `form.conflictKeep` | `Save my changes anyway` |
| `form.conflictConfirmTitle` | `Discard your edits?` |
| `form.conflictConfirmBody` | `Your unsaved edits will be replaced with the latest saved values.` |
| `form.conflictConfirmYes` / `form.conflictConfirmNo` | `Discard my edits` / `Keep my edits` |
| `unsaved.title` | `Discard unsaved changes?` |
| `unsaved.bodyEdit` | `Your changes to {name} haven't been saved.` |
| `unsaved.bodyCreate` | `Your new {kind} hasn't been saved.` |
| `unsaved.keep` / `unsaved.discard` | `Keep editing` / `Discard changes` |
| `picker.titleSource` / `picker.titleDestination` | `Add source` / `Add destination` |
| `picker.search` | `Search connector types` |
| `picker.groupUserChannel` / `picker.groupStorage` / `picker.groupDelivery` | `User channels` / `Storage` / `Delivery` |
| `picker.empty` | `No connector types are available.` |
| `picker.noMatch` | `No connector types match "{query}".` |
| `picker.error` | `Connector types couldn't be loaded.` |
| `secret.closeConfirmTitle` | `Close without copying?` |
| `secret.closeConfirmBody` | `You won't be able to see this again. You can rotate it later to get a new one.` |
| `secret.closeConfirmGoBack` / `secret.closeConfirmAnyway` | `Go back` / `Close anyway` |
| `secret.done` | `Done` |
| `wosecret.placeholder` | `Paste the value here (Ctrl+V or Cmd+V)` |
| `wosecret.paste` / `wosecret.clear` | `Paste from clipboard` / `Clear` |
| `wosecret.cleared` | `Value cleared.` |
| `wosecret.none` | `No value pasted.` |
| `wosecret.set` / `wosecret.setLines` | `Value set: {n} characters` / `Value set: {n} characters, {m} lines` |
| `wosecret.blocked` | `Your browser blocked clipboard access. Click the field and press Ctrl+V (Cmd+V on Mac).` |
| `test.running` | `Testing the connection…` |
| `test.passed` / `test.failed` | `Connection test passed` / `Connection test failed` |
| `test.duration` | `Completed in {duration}.` |
| `test.hint` | `Edit the settings and test again.` |
| `test.checkPassed` / `test.checkFailed` | `Passed` / `Failed` |
| `test.emptyFolderNote` | `The location was reached but contains no supported files.` |
| `test.again` | `Test again` |
| `vardlg.rotateInstead` | `Rotate in Environment variables` |
| `status.disabled` / `status.active` / `status.degraded` / `status.error` | `Disabled` / `Active` / `Degraded` / `Error` |
| `menu.runTestFirst` / `menu.askForTest` / `menu.disableFirst` | Aliases of `canon.enableDisabled`, `canon.enableDisabledNoTest`, `canon.deleteDisabled` (§7.8 Table 4); the text exists once |

#### 18.5 Ingestion reason-code to sentence map (contract §10.3)

One table, owned here, used by sync item rows and batch item rows (013) and available to 014. Unmapped or `null` code on a non-successful item shows the generic sentence.

| Code | Sentence |
|---|---|
| `UNSUPPORTED_FILE_TYPE` | `This file type isn't supported.` |
| `FILE_TOO_LARGE` | `This file is larger than the size limit.` |
| `EMPTY_FILE` | `This file is empty.` |
| `CORRUPT_FILE` | `This file is damaged and can't be read.` |
| `MALWARE_DETECTED` | `This file was blocked by a security scan.` |
| `DUPLICATE` | `This file was already uploaded.` |
| `UNCHANGED` | `This file hasn't changed since the last sync.` |
| `NESTED_ARCHIVE` | `Archives inside archives aren't supported.` |
| `ARCHIVE_LIMIT_EXCEEDED` | `This archive is over the allowed size or file-count limit.` |
| `PATH_TRAVERSAL` | `This archive entry has an unsafe file path and was skipped.` |
| `DOWNLOAD_FAILED` | `The file couldn't be downloaded from the source.` |
| `PERMISSION_DENIED` | `The source didn't allow access to this file.` |
| `EGRESS_BLOCKED` | `The host isn't permitted by the egress policy.` |
| `SCAN_UNAVAILABLE` | `The security scan is unavailable, so this file couldn't be checked.` |
| `UNKNOWN` | `Could not process this file.` |
| (any other code) | `Could not process this file.` |

#### 18.6 Test-check and delivery reason codes (contract §10.2), used by 013 and 014

| Code | Sentence |
|---|---|
| `AUTH_FAILED` | `The credentials were rejected.` |
| `PERMISSION_DENIED` | `The credentials don't have the access this needs.` |
| `NOT_FOUND` | `The configured location wasn't found.` |
| `HOST_UNREACHABLE` | `The host couldn't be reached.` |
| `DNS_FAILED` | `The host name couldn't be resolved.` |
| `TLS_FAILED` | `A secure connection couldn't be established.` |
| `HOST_KEY_MISMATCH` | `The server's host key doesn't match the expected fingerprint.` |
| `TIMEOUT` | `The target didn't answer in time.` |
| `RATE_LIMITED_BY_TARGET` | `The target asked us to slow down.` |
| `TARGET_REJECTED` | `The target rejected the request.` |
| `REDIRECT_NOT_ALLOWED` | `The target tried to redirect the request, which isn't allowed.` |
| `MAPPING_REQUIRED_MISSING` | `A required mapped value was missing.` |
| `MAPPING_COERCION_FAILED` | `A mapped value couldn't be converted to the expected type.` |
| `SCHEMA_MISMATCH` | `The target's structure doesn't match the mapping.` |
| `EMPTY_FOLDER` | `The location was reached but contains no supported files.` |
| `CREDENTIAL_INVALID` | `The referenced variable is missing or can't be used.` |
| `DEPENDENCY_UNAVAILABLE` | `An internal service needed for this check is unavailable. Try again later.` |
| `EGRESS_BLOCKED` | `The host isn't permitted by the egress policy.` |
| `SCAN_UNAVAILABLE` | `The security scan is unavailable, so this file couldn't be checked.` |
| `UNKNOWN` / (other) | `The check failed for an unknown reason.` |

#### 18.7 Formatters

- `formatBytes(n)`: binary base, units `B`, `KB`, `MB`, `GB`, one decimal above `KB`, `1 MB = 1 048 576 bytes` (GAP-012-12); `0` is `0 B`.
- `formatDateTime(iso)`: `Intl.DateTimeFormat(userLocale, { dateStyle: 'medium', timeStyle: 'short' })` in the user's local time zone (contract C-05).
- `formatRelative(iso, now)`: `Intl.RelativeTimeFormat` (`numeric: 'auto'`) for differences under 7 days (`5 minutes ago`, `in 4 minutes`, `yesterday`), otherwise `formatDateTime`. Elements showing a relative time carry `title` and `<time dateTime>` with the absolute value.
- `formatDuration(ms)`: `812 ms`, `3.2 s`, `1 min 5 s`.

### 19. Security Model

1. Authentication: bearer token via the additive `apiClient` option (§8.2). Authorization is enforced by the server on every route (contract §1.4); the client hides controls but is never the authority.
2. Tenant isolation: the client never sends a tenant id; the server resolves it. A `404` for another tenant's id renders as not found (contract C-08); the client never reveals whether the id exists elsewhere.
3. GAP-SEC-08: no secret, client secret, link URL or token in `localStorage`, `sessionStorage`, `IndexedDB`, cookies, the query cache, Redux, `history.state`, logs, analytics or the DOM after the one-time panel is dismissed. Secret input fields never place the value in the DOM, are cleared on submit success or failure and on unmount, and are never echoed (UI-07). The only secret entry control is `WriteOnlySecretInput` (§10.10), a paste-only control whose DOM holds a constant mask; `type="password"` is not used because a password field still holds the value in the DOM. Applies to CLIENTPKG-015's create and rotate dialogs.
4. The client never renders a response member that the contract says is never returned (it does not expect `value`, `clientSecret` outside creation/rotation, `token`/`url` on list reads).
5. Server-provided strings (`message`, `summary`, `detail`, `errors[].message`) are rendered as text only and never parsed for data (typed `details` carries machine-readable context, contract C-04); `dangerouslySetInnerHTML` is forbidden in the feature, enforced by the `noDanger.test` source scan (no linter is installed).
6. External links use `rel="noopener noreferrer"`; the `Create variable` link uses `target="_blank"` with `rel="noopener"`.
7. No token, secret, document content or extracted value is written to the console or any error report. Dev-only warnings never include values.
8. The `Authorization` header is attached only to the configured API origin (§8.2 rule 3).
9. CSP and clickjacking headers are an infrastructure expectation for the SPA host (`frame-ancestors 'none'`); unchanged by this package.

### 20. Validation Rules

- Route param and query validation: `tab` in the four values; `page` positive integer (else 1); `pageSize` fixed per list (not user-editable) and never above 100.
- All form validation per §11.5; all request bodies contain only contract members (§11.1). A request-body shape test asserts exact key sets.
- Identifiers used in URLs are inserted with `encodeURIComponent`. Environment-variable names are upper-case and need no encoding (contract §8.5) but are still passed through it.
- The upload policy, settings and document-types responses are validated defensively (missing members read as absent, never throw).
- The catalogue is validated defensively: an entry with a missing `configurationSchema` or `credentialRoles` is skipped by the picker and logged once to the dev console; the rest render.

### 21. Audit Requirements

The client writes no audit events; the server audits every action (contract §9). Client obligations:

1. Send `X-Correlation-Id` on every request and show the server's `correlationId` in every error (§8.5), so an audit event can be found from a screenshot.
2. Never suppress or fabricate an outcome: a failed request is shown as failed; an uncertain one (timeout after send) is shown as `This is taking longer than expected` with a refresh, never as success.
3. The shared UI triggers these server audit actions (used by MSW handler assertions in the tab packages): create/update/delete/enable/disable/test/sync of connections, `integration.envvar.*`, `integration.apiclient.*`, `integration.uploadlink.*`, `integration.batch.submitted`.


### 22. Test IDs

Convention and prefix ownership: §7.8 Table 3 (the single table). Format `data-testid="int-<area>-<element>[-<qualifier>][-<id>]"`, lower-case kebab-case, ASCII; `<id>` is the full record id (GUID, `clientId`, or variable `name` lower-cased) when a list repeats an element; children of a repeated parent carry the parent id first. IDs are stable API for tests and never used for styling. They are declared once in `types/testIds.ts` (constants and builder functions) and imported by components and tests; `testIdLiterals.test` forbids a `data-testid` string literal in `.tsx` files other than through that module.

Package list (CLIENTPKG-012):

| Area | IDs |
|---|---|
| shell | `int-shell-page`, `int-shell-title`, `int-shell-subtitle`, `int-shell-tabs`, `int-shell-tab-sources`, `int-shell-tab-destinations`, `int-shell-tab-api-clients`, `int-shell-tab-environment-variables`, `int-shell-panel-<tabId>`, `int-shell-offline-banner`, `int-shell-tab-not-ready`, `int-shell-forbidden`, `int-shell-chunk-error` |
| form | `int-form`, `int-form-name`, `int-form-description`, `int-form-field-<property>`, `int-form-error-<property>`, `int-form-group-<group>`, `int-form-advanced-toggle`, `int-form-advanced-region`, `int-form-after-fields`, `int-form-summary`, `int-form-summary-link-<property>`, `int-form-extra-error-<field>`, `int-form-credential-<role>`, `int-form-credential-actions-<role>`, `int-form-credential-create-<role>` (button or link), `int-form-credential-refresh-<role>`, `int-form-credential-retry-<role>`, `int-form-mapping`, `int-form-mapping-row-<index>`, `int-form-mapping-key-<index>`, `int-form-mapping-path-<index>`, `int-form-mapping-add`, `int-form-mapping-remove-<index>`, `int-form-conflict-banner`, `int-form-conflict-load`, `int-form-conflict-keep`, `int-form-submit`, `int-form-cancel` |
| picker | `int-picker`, `int-picker-search`, `int-picker-group-<category>`, `int-picker-tile-<connectorId>`, `int-picker-empty`, `int-picker-error`, `int-picker-retry`, `int-picker-clear-search`, `int-picker-close` |
| confirm / unsaved | `int-confirm`, `int-confirm-title`, `int-confirm-body`, `int-confirm-error`, `int-confirm-confirm`, `int-confirm-cancel`, `int-unsaved`, `int-unsaved-keep`, `int-unsaved-discard` |
| secret | `int-secret`, `int-secret-value`, `int-secret-reveal`, `int-secret-copy`, `int-secret-ack`, `int-secret-done`, `int-secret-close-confirm`, `int-secret-extra` |
| write-only input | `int-wosecret-<id>` (control), `int-wosecret-status-<id>`, `int-wosecret-paste-<id>`, `int-wosecret-clear-<id>`, `int-wosecret-error-<id>` |
| test (one set, used by 013 and 014) | `int-test-dialog`, `int-test-panel`, `int-test-running`, `int-test-banner`, `int-test-message`, `int-test-duration`, `int-test-checks`, `int-test-check-<index>`, `int-test-check-note-<index>`, `int-test-reason`, `int-test-rate-wait`, `int-test-error`, `int-test-retry`, `int-test-again`, `int-test-cancel`, `int-test-enable`, `int-test-edit`, `int-test-close` |
| pill | `int-pill` (with `data-state`, `data-health`) |
| menu | `int-menu-trigger-<id>`, `int-menu-<id>`, `int-menu-item-<action>-<id>` |
| drawer | `int-drawer` (with `data-size`), `int-drawer-title`, `int-drawer-close`, `int-drawer-footer` |
| table | `int-table-<name>`, `int-table-row-<id>`, `int-table-empty-<name>`, `int-table-error-<name>`, `int-table-retry-<name>` |
| pager | `int-pager-<name>`, `int-pager-prev-<name>`, `int-pager-next-<name>`, `int-pager-range-<name>` |
| checkbox / radio | `int-form-checkbox-<id>`, `int-form-radio-<name>`, `int-form-radio-<name>-<value>` |
| state | `int-state-empty`, `int-state-loading`, `int-state-error`, `int-state-forbidden`, `int-state-retry`, `int-state-reference`, `int-state-reference-copy` |
| toast | `int-toast-<tone>` |
| live | `int-live-region` |

### 23. Test Plan

**Tooling reality (Implementation Completeness Contract §4).** Available: `tsc -b` (the only static gate), `vite build`, `vitest`, Testing Library with `user-event` and `jest-dom`, `jsdom`, `msw`. Not available and therefore never claimed: a linter, an accessibility rule engine (TD-01), a visual-regression or browser-automation runner (TD-04), a QR library (TD-03). Criteria that need them are **named human review steps** (§23.6), recorded with evidence and never as passes. Handlers mirror the contract DTOs exactly and fixtures are typed with `satisfies` against §9 so a model change breaks a fixture at compile time. `NOT RUN` is never recorded as PASS.

Every suite below states the acceptance criteria it proves (`AC-012-nn`, §24). A suite marked `supplementary` proves no acceptance criterion; it guards a detail and may be deleted without leaving a criterion unproven.

#### 23.1 Unit

| Suite | Behaviour proven | Proves |
|---|---|---|
| `statusPill.test` | The five rows of contract §2.2 give the exact label and class; `Unknown` health adds visually hidden `Not yet checked`; the extra server-inconsistency case (`Enabled` with `health.status = Disabled`) gives `Disabled`/`p-n`; an unknown value renders a neutral `p-n` pill without throwing | AC-012-15 |
| `envelope.test` | 2xx envelope unwrapped; `204` resolves; `succeeded:false` on 2xx throws `unexpected`; HTML 502 yields `unexpected` with the header correlation id; unknown members ignored | AC-012-05 |
| `errors.test` | Every row of §8.4; `Retry-After` integer and HTTP-date parsing; `isRetryable` matrix | AC-012-05 |
| `detailsOf.test` | `isSyncInProgressDetails` and `isSecretReferencedDetails` guards; a missing or malformed `details` yields an empty array and never a parse of `message` | AC-012-05 |
| `apiClientBearer.test` | Bearer attached only with the option; absent token throws `unauthenticated` without a request; foreign origin gets no header; `Bearer [redacted]` in debug output; default callers unchanged (characterization of their headers); one session-expired call for three concurrent 401s; none for 403 | AC-012-04 |
| `normalizeParams.test` | Equal filters produce equal keys; array order irrelevant; undefined and empty dropped | AC-012-22 |
| `integrationsKeys.test` | Every area exposes `all/lists/list/detail` (no `details`); `settings`, `uploadPolicy`, `documentTypes`, `syncRun` exist; `invalidateAreaDetails` invalidates only `detail` keys of the area | AC-012-22 |
| `validate.test` | One case per row of §11.5 including array item rules, `minItems/maxItems`, uncompilable `pattern` skipped, `showWhen` hidden field skipped, required with `showWhen` | AC-012-08 |
| `schemaDefaults.test` | Schema `default` beats `entry.defaults`; `enumLabels` and `disabledValues`; array without enum parses one value per line; hidden fields and hidden credential roles excluded from the payload; visible defaults included | AC-012-08, AC-012-09 |
| `mapServerErrors.test` | Each mapping rule of §11.8 including `configuration.mapping["a.b"]` and `["k"].path`, `credentials.<role>`, `INT-NAME-CONFLICT` with null field, and an `INT-VALIDATION` with the fixed message `Not permitted by your administrator's policy.` shown verbatim on its field | AC-012-10 |
| `isConfigDirty.test` | Name or description change is not config-dirty; configuration or credential change is; hidden fields ignored | AC-012-13 |
| `useUnsavedChangesGuard.test` | With `ROUTER_SUPPORTS_BLOCKER = true` the blocker prompts; with `false` the fallback registers `beforeunload`, the tab bar consults the registry and shows the prompt, and sidebar navigation is not blocked; prompt copy exact; no prompt after save | AC-012-12 |
| `normalizePastedValue.test` | Single-line trailing newline removed; multi-line `\r\n` normalised, trailing blank lines removed, final newline kept; no other trimming | AC-012-18 |
| `copy.test` | Every key in §7.8 Table 4 and §18 exists; both reason maps cover every code of contract §10.2 and §10.3 including `CREDENTIAL_INVALID`, `DEPENDENCY_UNAVAILABLE`, `EGRESS_BLOCKED`, `SCAN_UNAVAILABLE`; canonical strings appear in `copy.ts` exactly once; an unmapped code renders the generic sentence | AC-012-20 |
| `humanizeEnum.test` | `ClientCredentials`, `kebab-case`, `UPPER_SNAKE`, numbers | supplementary |
| `formatters.test` | `formatBytes` (1 MB = 1 048 576), `formatRelative`, `formatDuration` boundaries | supplementary |
| `sourceScans.test` | Reads the feature's files from disk (`testing/scanSources.ts`): (1) **noColourLiterals** with the §17 regular expression over `.css/.ts/.tsx` excluding `*.test.*` and `testing/**`; (2) no `dangerouslySetInnerHTML`; (3) no `data-testid="` literal outside `types/testIds.ts`; (4) no `inert` attribute; (5) no `console.` call outside `if (import.meta.env.DEV)` blocks; (6) no connector id string literal in `components/connector-form/**` | AC-012-07, AC-012-23 |

#### 23.2 Component

| Suite | Behaviour proven | Proves |
|---|---|---|
| `IntegrationsTabs.test` | Arrow keys move and activate; Home/End; wrap; `aria-selected`, roving `tabIndex`; click pushes `?tab=`; dirty registry blocks the switch with the prompt | AC-012-02, AC-012-12 |
| `ConnectorForm.test` | Renders every widget of §11.3 from a fixture schema; `showWhen` hide/show for fields and credential roles; advanced disclosure auto-expands on error; payload has exactly the contract keys and visible fields only; submit errors focus the summary; summary link focuses the control; `409 INT-VERSION-CONFLICT` keeps edits and shows both actions; dirty guard prompts on Esc, Cancel, tab switch and not after save | AC-012-08, AC-012-09, AC-012-10, AC-012-11, AC-012-12 |
| `ConnectorForm.allConnectors.test` | Iterates the 16 catalogue fixtures: renders, fills every required visible field and role, submits, and asserts the request body shape; a 17th fixture with a new `connectorId` renders with no code change | AC-012-07 |
| `ConnectorForm.extensions.test` | `fieldOverrides` replaces only the control (label, help, error, validation stay); `afterFields` renders in the Advanced region even with no advanced fields; `extraPayload` merges at the top level and a colliding key fails the dev assertion; `extraErrors` in the summary and under a matching control; `extraDirty` ORs into dirty; `renderRoleActions` renders after the select; `onValuesChange` and `onConfigDirtyChange` fire; `mappingContext` reaches `MappingEditor` | AC-012-13 |
| `MappingEditor.test` | Add/remove; duplicate and invalid key errors; path shape; 200 cap; rule object versus plain string output; quoted-key server errors land on the right row | AC-012-08, AC-012-10 |
| `CredentialRolePicker.test` | Repeated `type` query parameters; `totalCount > 100` switches to remote `q` search; hidden role absent; not-found option retained and suppressed after `onCreated`; `Create variable` opens the dialog over the form when the provider is available (form values intact, selection set, focus returns) and is an `rel=noopener` new-tab link with `returnTo` otherwise; hidden without `canSecret`; `createdVariable` read once and removed with `replace`; variables error retry | AC-012-14 |
| `VariableDialogs.test` | Placeholder module gives `available = false`; a stub module with components gives `available = true`; `openCreate` and `openRotate` callbacks; nested over an open `IntegrationDrawer` | AC-012-14, AC-012-21 |
| `ConfirmDialog.test` | Names the resource; destructive focus on Cancel; pending disables and shows `Working…`; rejection shows banner and Reference and keeps the dialog open; focus returns to the opener | AC-012-16 |
| `OneTimeSecretPanel.test` | Masked by default; reveal toggles; copy writes the real value; copy failure force-reveals; Done disabled until acknowledged; Esc before ack opens the nested confirm; after dismissal `document.body.textContent` lacks the secret; `Storage.prototype.setItem` spies, `document.cookie`, the query cache and the mutation cache never contain it; `console` spies never receive it | AC-012-17 |
| `WriteOnlySecretInput.test` | Paste sets `valueRef` and metadata; the DOM never contains the value (only the constant mask) at any step; typing, cut and drop are blocked; clipboard-blocked message; `Clear`; cleared on unmount | AC-012-18 |
| `TestResultPanel.test` | Running, Passed, Failed (stops at the failing check, message else reason sentence), `EMPTY_FOLDER` note, 429 countdown with canonical text, other error with Reference; unknown `reasonCode` generic sentence | AC-012-19 |
| `ConnectorPickerDialog.test` | Groups and order; search filter; no-match text; arrow-key tile navigation; initial focus on search; loading, empty, error | AC-012-26 |
| `IntegrationDrawer.test` | `data-size` for `form` and `wide`; background `aria-hidden` set and restored; only the topmost modal traps focus and receives Esc; drawer values survive a nested dialog; focus return and fallback; no `inert` attribute | AC-012-21 |
| `ErrorState.test` | Every kind of §14.3 renders exact heading, text and action; Reference copy works; canonical strings used | AC-012-06 |
| `SharedPrimitives.test` | `ActionMenu` keyboard map and disabled-with-reason; `IntegrationsTable` loading/empty/error/partial states, pager range text, `aria-sort`; `Pager`; `CheckboxField` and `RadioGroupField` semantics and keyboard; `OfflineBanner` on `offline`/`online` events | AC-012-27 |

#### 23.3 Route

| Suite | Behaviour proven | Proves |
|---|---|---|
| `integrationsRoute.test` | `/integrations` renders the page title and subtitle and not `UnderDevelopment`; invalid `?tab=` replaced by `sources`; each `?tab=` deep link selects the tab; missing `Integration.Read` renders forbidden and the nav entry is absent; lazy chunk failure shows `ErrorState`; a `null` registry entry shows `TabNotReady`; the shell mounts exactly one `VariableDialogsProvider` | AC-012-01, AC-012-02, AC-012-03 |
| `permissionsGating.test` | The table in §7.5 row by row (hidden versus disabled) for each claim combination including `Integration.Secret` without the tenant-administrator role and a built-in source | AC-012-03 |

#### 23.4 Contract / MSW-level API

| Suite | Behaviour proven | Proves |
|---|---|---|
| `catalog.contract.test` | Fixture catalogue entries for all 16 connectors parse into `CatalogEntry`; picker shows 11 sources and 5 destinations; a keyword outside the subset is ignored without crashing | AC-012-07, AC-012-26 |
| `envVarOptions.contract.test` | Request carries `pageSize=100&sort=name:asc` and one `type` per role type; remote `q` mode above 100 | AC-012-14 |
| `headers.contract.test` | Every request has `Authorization: Bearer` and `X-Correlation-Id` (UUID); a shown Reference equals the response `correlationId` | AC-012-04 |
| `errorMatrix.contract.test` | 400/401/403/404/409 (each code incl. `details`)/429/500/network/timeout from MSW produce the exact §14.3 surface | AC-012-05, AC-012-06 |
| `sharedHooks.contract.test` | `useIntegrationSettings` (200, and `404` resolves `{ supported: false }`), `useUploadPolicy`, `useDocumentTypes` request the contract routes and parse the contract bodies; fixtures `satisfies` §9 | AC-012-22 |
| `uploadWithProgress.test` | Uses `FakeXhr`: bearer and correlation headers attached; progress events surface; 60 s stall aborts with `timeout`; abort; `401` triggers the session flow once | AC-012-04, AC-012-28 |

#### 23.5 Accessibility (Testing Library; no rule engine)

| Suite | Behaviour proven | Proves |
|---|---|---|
| `a11y.roles.test` | Queries by role and accessible name: tablist/tab/tabpanel with `aria-selected` and `aria-controls`; dialog and alertdialog labelled by title; form fields have labels, `aria-required`, `aria-invalid`, `aria-describedby`; table headers and captions; live regions exist and receive `Copied to clipboard.` and `Reference copied.` | AC-012-29 |
| `a11y.focus.test` | Focus enters and returns for dialog, drawer, picker and secret panel; focus order of the form; focus never falls to `body`; error summary receives focus | AC-012-21, AC-012-29 |
| `a11y.keyboard.test` | Tabs, picker tiles, action menu, form, confirm dialog and secret panel are fully operable with `userEvent.keyboard` only | AC-012-29 |

#### 23.6 Named human review steps (not automatable with the installed tools)

Each step is performed by a person, recorded in the task evidence with the viewport or browser and screenshots attached to the pull request (TF-03). They are not acceptance criteria and are never recorded as passed by a test.

| ID | Step | Replaces |
|---|---|---|
| HR-01 | At 1280 px and at 1024 px, in light and dark, the Integrations page, a card grid and an open drawer show no horizontal scrolling of the page or card grid | Layout assertions (jsdom cannot compute layout) |
| HR-02 | Light and dark appearance of the shell, form with errors, picker, confirm dialog and secret panel (fake value) matches the reference prototype; text and pill contrast is acceptable; no named CSS colours were introduced | Visual regression (TD-04), contrast tooling (TD-01) |
| HR-03 | In a real browser, choose files for the Syncfusion uploader by drag-and-drop and by the file dialog (013 uses the same uploader) | Drag-and-drop in jsdom |
| HR-04 | A screen reader pass (VoiceOver or NVDA) of the tab bar, a form with an error summary, a drawer and the secret panel | Automated accessibility rules (TD-01) |
| HR-05 | Router capability: record whether the application router is a data router and therefore `ROUTER_SUPPORTS_BLOCKER`; if false, record the in-app navigation limitation | n/a |

### 24. Acceptance Criteria

Every criterion is observable by the named test or command. IDs use the form `AC-012-nn`; no test or suite is named with that form.

| ID | Criterion | Proof |
|---|---|---|
| AC-012-01 | `/integrations` renders the title `Integrations` and the subtitle `Connect where documents come from and where results go.`; the `UnderDevelopment` element is not rendered for that path; a tab whose registry entry is `null` shows `TabNotReady` | `integrationsRoute.test` |
| AC-012-02 | Four tabs with the exact labels render with `role=tab`, one `aria-selected="true"`; `?tab=destinations` selects Destinations; `?tab=bogus` is replaced by `?tab=sources`; Arrow, Home and End keys behave per §7.3 | `integrationsRoute.test`, `IntegrationsTabs.test` |
| AC-012-03 | Without `Integration.Read` the forbidden page renders and the nav entry is absent; control visibility matches §7.5 for each claim combination, including the tenant-administrator requirement for secret controls and no Delete for built-in sources | `integrationsRoute.test`, `permissionsGating.test` |
| AC-012-04 | Every request through `integrationsHttp` carries `Authorization: Bearer <token>` and `X-Correlation-Id`; existing `requestJson` callers produce unchanged headers; a 401 triggers the session-expired flow exactly once for concurrent calls; a 403 never does; a foreign origin never receives the header | `apiClientBearer.test`, `headers.contract.test`, `uploadWithProgress.test` |
| AC-012-05 | Every row of §8.4 maps to the stated `kind`; `details` is read only through `detailsOf` and never by parsing `message`; `Retry-After` is parsed | `envelope.test`, `errors.test`, `detailsOf.test`, `errorMatrix.contract.test` |
| AC-012-06 | Every error kind renders the §14.3 heading, text and action and shows `Reference: <id>` with a working copy button | `ErrorState.test`, `errorMatrix.contract.test` |
| AC-012-07 | `ConnectorForm` renders, fills and submits all 16 catalogue fixtures and a 17th unseen connector with no connector-specific code; no connector id literal exists in `components/connector-form/**` | `ConnectorForm.allConnectors.test`, `catalog.contract.test`, `sourceScans.test` |
| AC-012-08 | The form supports every keyword of §11.3: `showWhen` (fields and credential roles), advanced disclosure, `items`/`minItems`/`maxItems`, `enumLabels`, `disabledValues`, schema default beating catalogue defaults, array-without-enum as one value per line, mapping | `ConnectorForm.test`, `validate.test`, `schemaDefaults.test`, `MappingEditor.test` |
| AC-012-09 | The form payload keys are exactly `name`, optional `description`, `configuration`, `credentials` (plus host-added `kind`, `version`, and `extraPayload` keys at the top level); hidden fields and hidden roles are absent | `ConnectorForm.test`, `schemaDefaults.test` |
| AC-012-10 | Every server error with a `field` is shown under the mapped control and in the summary, including quoted mapping keys, `credentials.<role>` and the operator-policy refusal `Not permitted by your administrator's policy.` shown verbatim; others in the summary only; submit focuses the summary | `mapServerErrors.test`, `ConnectorForm.test`, `MappingEditor.test` |
| AC-012-11 | `409 INT-VERSION-CONFLICT` keeps the user's edits and offers `Load latest values` and `Save my changes anyway` | `ConnectorForm.test` |
| AC-012-12 | Closing a dirty form, switching tab or leaving prompts with the exact copy; saving removes the prompt; with `ROUTER_SUPPORTS_BLOCKER = false` the `beforeunload` and tab-switch fallback applies | `useUnsavedChangesGuard.test`, `ConnectorForm.test`, `IntegrationsTabs.test` |
| AC-012-13 | The extension points `fieldOverrides`, `afterFields`, `extraPayload`, `extraErrors`, `extraDirty`, `renderRoleActions`, `onValuesChange`, `onConfigDirtyChange`, `mappingContext` behave as §10.8 | `ConnectorForm.extensions.test`, `isConfigDirty.test` |
| AC-012-14 | `CredentialRolePicker` uses the server-side repeatable `type` filter, switches to `q` search above 100, hides hidden roles, opens the create dialog over the form when the provider is available and the new-tab link otherwise, and honours `createdVariable` and the just-created set | `CredentialRolePicker.test`, `VariableDialogs.test`, `envVarOptions.contract.test` |
| AC-012-15 | `ConnectionStatusPill` implements the 5 rows of contract §2.2; one additional row, `Enabled` with `health.status = Disabled` (server inconsistency, shown as `Disabled`/`p-n`), is an explicit extra that is not in the contract; unknown values render a neutral pill | `statusPill.test` |
| AC-012-16 | `ConfirmDialog` names the resource, focuses Cancel for destructive tone, disables while pending, shows server errors inline with a Reference and returns focus to the opener | `ConfirmDialog.test` |
| AC-012-17 | After `OneTimeSecretPanel` is dismissed the secret appears in no storage, cookie, query or mutation cache, console call or `document.body.textContent` | `OneTimeSecretPanel.test` |
| AC-012-18 | `WriteOnlySecretInput` never places the value in the DOM, accepts paste only, clears on unmount and reports metadata without any part of the value | `WriteOnlySecretInput.test`, `normalizePastedValue.test` |
| AC-012-19 | `TestResultPanel` renders running, passed, failed (with message or reason sentence, stopping at the failing check), the `EMPTY_FOLDER` note, the 429 countdown and other errors | `TestResultPanel.test` |
| AC-012-20 | `copy.ts` contains every key of §7.8 Table 4 and §18; both reason maps cover every code of contract §10.2 and §10.3 including `CREDENTIAL_INVALID`, `DEPENDENCY_UNAVAILABLE`, `EGRESS_BLOCKED`, `SCAN_UNAVAILABLE`; each canonical string is defined once | `copy.test` |
| AC-012-21 | `IntegrationDrawer` honours the size tokens, makes the background unreachable with `aria-hidden` and a focus trap (no `inert`), supports nested modals with only the topmost trapping focus, keeps drawer state, and restores focus | `IntegrationDrawer.test`, `VariableDialogs.test`, `a11y.focus.test` |
| AC-012-22 | `integrationsKeys` matches §13.2 (no `details()`), `normalizeParams` is stable, and the settings, upload-policy and document-types hooks request and parse the contract routes (`404` settings resolves `{ supported: false }`) | `integrationsKeys.test`, `normalizeParams.test`, `sharedHooks.contract.test` |
| AC-012-23 | The source scans pass: no colour literal (the §17 regular expression), no `dangerouslySetInnerHTML`, no `data-testid` literal outside `types/testIds.ts`, no `inert`, no unguarded `console.`; and the diff command of §17 prints nothing | `sourceScans.test`; the recorded output of the diff command |
| AC-012-24 | The documentation state of §7.7 holds: `grep -n "SCR-020" openspec/uiux/Screen-Catalog.md` prints the already-merged row (verification only, no edit), and after this pull request `grep -n "/integrations" openspec/uiux/Navigation-Specification.md` and `grep -n "radio-group" openspec/uiux/Syncfusion-Wrappers.md` each print a match | The three recorded command outputs |
| AC-012-25 | `tsc -b && vite build` succeeds and `vitest run` passes; counts are recorded; `python .agent/tools/harness.py gate run --lane inner` output is recorded | The recorded command outputs |
| AC-012-26 | `ConnectorPickerDialog` lists catalogue entries by category in the order of §10.4, filters by search, navigates tiles by arrow keys, and shows loading, empty, no-match and error states with the exact text | `ConnectorPickerDialog.test`, `catalog.contract.test` |
| AC-012-27 | `ActionMenu`, `IntegrationsTable`, `Pager`, `CheckboxField`, `RadioGroupField` and `OfflineBanner` behave as specified | `SharedPrimitives.test` |
| AC-012-28 | `uploadWithProgress` reports progress, applies the stall timeout and the bearer rules | `uploadWithProgress.test` |
| AC-012-29 | Roles, accessible names, `aria-*` states, live regions, focus order and keyboard operation are present as §15 states, as far as Testing Library can observe them | `a11y.roles.test`, `a11y.focus.test`, `a11y.keyboard.test` |

### 25. Contract gaps found

Status after the contract amendment: **Resolved** items are closed by the amended contract or by a decision in this package; **Open** items remain.

| ID | Gap | Status and resolution applied | Confirm with |
|---|---|---|---|
| GAP-012-01 | UI-05 asks for bearer authorization on the shared client, but S-004R Lock D08 marks `requestJson` protected and unchanged | **Open.** Additive opt-in option, default behaviour unchanged, characterization tests (§8.2) | Architecture, Context Gate |
| GAP-012-02 | Screen Catalog listed one permission `integrations.manage` | **Resolved**: the Screen Catalog was already updated (SCR-013, SCR-020); the hook maps claims | n/a |
| GAP-012-03 | Navigation Specification has no `/integrations` row | **Resolved in package** (§7.7) | n/a |
| GAP-012-04 | Schema subset lacked `items`, array limits | **Resolved by contract §3.1** (`items`, `minItems`, `maxItems`, `items.pattern`). Still open: the mapping `object` has no `maxProperties` or `additionalProperties` form in §3.1; the client uses the 200-row cap of contract §7.4 | Server contract owner |
| GAP-012-05 | `defaults` versus `default` precedence | **Resolved by contract §3.1** (schema default wins) | n/a |
| GAP-012-06 | No enum labels | **Resolved by contract §3.1** (`x-ui.enumLabels`, `x-ui.disabledValues`); `humanizeEnum` is the fallback only | n/a |
| GAP-012-07 | `type` filter singular, 100 variable cap | **Resolved by contract §6.2** (repeatable `type`); the `q` search above 100 remains | n/a |
| GAP-012-08 | No drawer or toast wrapper | **Open.** `IntegrationDrawer` and the toast host are documented exceptions (§7.7); propose `AppDrawer` and `AppToast` | Architecture |
| GAP-012-09 | `fetch` has no upload progress; unknown whether `requestMultipart` exposes it | **Open.** `uploadWithProgress` via XHR unless the shared helper already does (§8.7) | Context Gate |
| GAP-012-10 | CORS for `X-Correlation-Id` and `Retry-After` | **Resolved by contract C-11**; the client still falls back to the body `correlationId` and a 10 s retry delay | n/a |
| GAP-012-11 | Tenant-administrator role for `Integration.Secret` | **Resolved by contract §1.4**; the role constant is confirmed at the Context Gate (INT-D12), fallback in §7.5 rule 4 | Context Gate |
| GAP-012-12 | MB definition | **Resolved by contract C-11** (1 048 576 bytes) | n/a |
| GAP-012-13 | Sortable fields | **Resolved by contract §1.2**; user-sortable columns are still offered only where an owning package lists them | n/a |
| GAP-012-14 | Behaviour of `GET /integrations/settings` on a server that does not have it yet is unspecified | **Open.** `404` resolves `{ supported: false }` and the dependent UI is omitted | Server |
| GAP-012-15 | Whether the application router is a data router (needed for `useBlocker`) is unknown | **Open.** `ROUTER_SUPPORTS_BLOCKER` constant with a documented fallback (§11.10); HR-05 | Context Gate |
| GAP-012-16 | `useVariableDialogs` bodies belong to CLIENTPKG-015, which is delivered later | **Resolved in package**: placeholder module, `available = false` until 015 replaces it (§10.9) | n/a |

### 26. Definition of Done

- [ ] Every acceptance criterion `AC-012-01` to `AC-012-29` is met and evidenced by its named suite or recorded command output; every suite in §23 maps to a criterion or is marked supplementary
- [ ] The Context Gate reached `CONTEXT READY` and the table of "to be confirmed" names (permission constants and guard, tenant-administrator role constant, route table and nav config, token accessor, session-expired flow, `AppGrid/AppDialog/AppUploader/AppForm/AppToolbar/AppCard/AppPage` props, existing upload allowed-types source, toast infrastructure, icon set, data-router status for `useBlocker`, TanStack Query major version, repository documents query keys, `reference.css` token names and `.tabs` markup) is recorded in the task evidence
- [ ] Human review steps HR-01 to HR-05 are performed and recorded with screenshots, or explicitly recorded as not done (never as passed)
- [ ] No existing public contract changed; the `requestJson` default behaviour characterization tests pass unchanged
- [ ] `tsc -b && vite build` and `vitest run` pass; results recorded in the Evidence table (never predicted, TF-08)
- [ ] The §17 colour diff command prints nothing; the remaining documentation edits of §7.7 (Navigation Specification row, Syncfusion wrapper exceptions) are included
- [ ] No secret, token or one-time value appears in source, logs, fixtures or snapshots
- [ ] Branch `IDP-<ID>`, commit `<ID>: <summary>`, PR title `Feature(<ID>): …`, PR body from `.agent/pr-templates/` as is

### 27. Follow-On Readiness

- CLIENTPKG-013 can start as soon as this package is merged: it needs `integrationsKeys.sources`, `integrationsHttp`, `ConnectorForm`, `ConnectorPickerDialog`, `IntegrationDrawer`, `ActionMenu`, `OneTimeSecretPanel`, `ConfirmDialog`, `TestResultPanel`, `FakeXhr`, `useUploadPolicy`, the reason maps and `SOURCE_KIND_LABELS`.
- CLIENTPKG-015 can run in parallel with 013: it needs `IntegrationsTable`, `OneTimeSecretPanel`, `WriteOnlySecretInput`, the `VariableDialogsProvider` contract and the placeholder module it replaces, `ConfirmDialog`, `CheckboxField`, `RadioGroupField`, and must implement `?create=1&type=&name=&returnTo=` and `createdVariable` on the Environment variables tab (§7.8 Table 1).
- CLIENTPKG-014 follows 013 and 015 (§4) and uses the `ConnectorForm` extension points, `MappingEditor` in-place replacement, `useDocumentTypes`, `useIntegrationSettings` and `useVariableDialogs`.
- The CLIENTPKG-006 / 011 source badge and source filter amendment can consume `SOURCE_KIND_LABELS` and `models/sourceKind.ts` without importing any component from this feature.
- Adding a twelfth source or a sixth destination requires no change in this package (SRC-C09, NFR-11); `ConnectorForm.allConnectors.test` is the guard.
