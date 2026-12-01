# CLIENTPKG-016 Public Mobile Upload Page

## Enterprise Work Package

### 1. Status

Draft Baseline

- New screen: SCR-020 Mobile Upload (public). Route `/m/upload/:linkId`.
- Task coverage: client side of server task T-109 (public upload route) and connector task T-203 (mobile upload); acceptance of REQ-INTEGRATIONS-001 `SRC-M01` to `SRC-M06` from the browser side.
- Normative inputs: `docs/integrations/Integrations-API-Contract.md` §6.3, §8.7 (public routes), §8.10, §10.3, §11 (GAP-SEC-02, GAP-SEC-08); `docs/integrations/REQ-INTEGRATIONS-001-Requirements.md` §5.2.4, §8.6; `openspec/uiux/Screen-Catalog.md`, `Design-Tokens.md`, `UI-Standards.md`, `Page-Layouts.md` (Standalone Layout).
- Relationship to CLIENTPKG-012/013: this page **shares no code** with them (isolation is a requirement, §7.6). The link it consumes is issued by CLIENTPKG-013 §7.10. The Screen Catalog edit that created SCR-020 and the exemption sentence **is already merged** (`openspec/uiux/Screen-Catalog.md` rows SCR-013 and SCR-020 and the Scope Rules line); nothing remains to edit there. The only remaining documentation edit in the family is the `/integrations` row of `Navigation-Specification.md` (CLIENTPKG-012 §7.7), which this page does not need.
- Contract revision: this revision follows the amended contract §8.7 (error codes `LINK_INVALID`, `LINK_EXPIRED`, `LINK_REVOKED`, `LINK_EXHAUSTED`, `FILE_TOO_LARGE`, `UNSUPPORTED_FILE_TYPE`, `FILE_REJECTED`, `RATE_LIMITED`; `422` body `{ error: 'FILE_REJECTED', reason }`; `Idempotency-Key`; CORS allow-list; `remainingUses` after the upload; `GET` counts toward the rate limit) and §8.10 (a Disabled `mobile-upload` source answers `410 LINK_REVOKED`).
- Tooling reality: `tsc -b`, `vite build`, `vitest`, Testing Library, `jsdom`, `msw` only. There is no linter, accessibility rule engine or browser runner (Implementation Completeness Contract §4). Criteria needing them are named human review steps (§21.5), never passes.
- Repository rule: written without reading `src/**`. Names marked "to be confirmed at the Context Gate" are confirmed there (`python .agent/tools/harness.py context start feature --task <T-id>`); the behaviour requirement next to each is fixed.
- **Screen Catalog exemption (explicit).** Screen Catalog §4 says "auth screens must remain mock-data only in the current client repository". SCR-020 is **not an auth screen** and is **exempt from that rule** (the Screen Catalog already records this exemption, see AC-016-22): it talks to the real public routes `POST|GET /api/v1/integrations/upload-links/{linkId}/upload`. It has no login, no session and no user identity. No mock data may stand in for it in production code; tests use MSW.

### 2. Objective

Give a supplier or field agent, who has no account, a single-purpose page that opens from an issued link or QR code on a phone, confirms the link is usable, lets them take a photo or pick a file, shows a preview, uploads it with visible progress, and ends with a clear success screen carrying an opaque reference id. The page must leak nothing about the tenant, never keep the link token anywhere it can be read after load, work on a 360 px phone with large touch targets, and fail clearly for every link state.

### 3. Scope

#### Included
- Route `/m/upload/:linkId` outside the app shell and outside authentication, with a minimal Standalone-style layout
- Token capture from the URL fragment `#t=<token>`, immediate removal from the address bar, in-memory-only retention, header `X-BoldIdp-Upload-Token`
- Link status check on load and screens for Active, Expired, Revoked, Exhausted, Invalid, rate-limited and unreachable
- Camera capture and file picker driven by the status response's `allowedContentTypes`
- Client-side pre-checks (type, size, empty), preview, upload with progress, cancel, retry, uncertain-outcome handling
- Success screen with the opaque `referenceId`
- Offline, timeout, `429` with `Retry-After`, and server-error handling
- Public-page security expectations (headers, no analytics, no logging of the token), accessibility, 360 px layout, 44 px targets
- Copy, test IDs, tests, acceptance criteria, contract gaps

#### Excluded
- Issuing, listing or revoking links (CLIENTPKG-013)
- Any authenticated feature, the app shell, navigation, branding, tenant or supplier names (the API returns none)
- Multi-file selection in one request (the route accepts one `file`; several uploads happen one after another while uses remain)
- Image editing, cropping, rotation, scanning enhancement, EXIF stripping
- PDF preview rendering (a file card is shown instead)
- Localization beyond English (copy is structured for later translation, §16)
- Server-side headers and hosting configuration (stated as an expectation, §7.8; verified by a named review step)
- Offline queueing or background upload (a failed upload is retried by the user)

### 4. Business Requirements

#### User Story 1
As a supplier, I want to open the link I was sent on my phone and send a document in a few taps, without creating an account.

#### User Story 2
As a supplier, I want to be told clearly when a link has expired, been withdrawn, or has no uses left, and what to do next.

#### User Story 3
As a supplier on a poor connection, I want to see progress and retry without choosing the file again, with the guarantee that a retry after a lost response never sends my document twice.

#### User Story 4
As a security reviewer, I want the link token to be absent from the address bar, browser history, logs, analytics, referrers and the DOM, and the page to reveal no tenant data.

### 5. Functional Requirements

FR-016-01. Route `/m/upload/:linkId` renders the page with no app shell, no sidebar, no header navigation, no authentication check and no call to any authenticated route.
FR-016-02. On first render the page reads the token from `location.hash` (`#t=<token>`), stores it in module memory, and calls `history.replaceState` to remove the fragment before any network request is made.
FR-016-03. The page never writes the token to storage, cookies, the DOM, console, error text, the URL, `history.state`, a React state or context value, or any request other than the `X-BoldIdp-Upload-Token` header of the two upload-link routes.
FR-016-04. A missing or malformed token, or a `linkId` that is not a GUID, shows the Invalid screen without a network request.
FR-016-05. With a well-formed token the page calls `GET /api/v1/integrations/upload-links/{linkId}/upload` once and renders the screen for the result: Active (ready), Expired, Revoked, Exhausted, Invalid, rate-limited or unreachable (mapping in §8).
FR-016-06. In the Active state the page offers `Take photo` (only when an `image/*` type is allowed) and `Choose a file`, both limited by the allowed content types from the status response.
FR-016-07. After a file is chosen the page validates type, size (`maxFileSizeMb`) and non-empty, shows a preview (image) or a file card (other types), and offers `Send document` and `Choose a different file`.
FR-016-08. `Send document` posts `multipart/form-data` field `file` to `POST …/upload` with the token header and an `Idempotency-Key` header (a client-generated GUID per file attempt), showing determinate progress and a `Cancel` action until the last byte is sent.
FR-016-09. `201 { accepted, remainingUses, referenceId }` shows the success screen with the `referenceId`, a copy button, and, when `remainingUses > 0`, `Send another document`.
FR-016-10. Every error status of contract §8.7 (`401`, `409`, `410`, `413`, `415`, `422`, `429`) is recognised by its documented `error` code and every transport failure shows the exact message of §14 and the exact recovery action.
FR-016-11. A retry after a lost response (network error, timeout, stall or `5xx`) reuses the same `Idempotency-Key`, so the server returns the original `201` body without creating a second document or consuming a second use; a different file or `Send another document` uses a new key (§7.5).
FR-016-12. The page shows no tenant name, supplier name, logo or product navigation, and contains no link that leaves the page.
FR-016-13. All touch targets are at least 44 × 44 CSS px; the page works without horizontal scrolling at 360 px width, in portrait and landscape, light and dark.
FR-016-14. The page meets WCAG 2.1 AA (labels, focus management, live regions, contrast, reduced motion).
FR-016-15. No analytics, error-reporting or session-replay script runs on this route; no request is made to any origin except the API origin; no third-party font, script or image is loaded.
FR-016-16. The feature code under `src/features/mobile-upload` imports nothing from `features/integrations`, `services/apiClient`, `services/apiRoutes`, the Redux store, TanStack Query, or any Syncfusion package.

### 6. Business Rules

- A link permits upload only (SRC-M02); the page therefore has no read, list or delete capability.
- The server decides everything (expiry, uses, size, type, rate limits, malware, duplicates); client checks are advisory and exist only to save a round trip.
- Each accepted upload consumes one use; `remainingUses` from the server is authoritative.
- A link has one lifetime: Expired, Revoked and Exhausted are terminal; the page never offers a way to extend or reissue.

### 7. Client Contract

#### 7.1 Route

| Item | Value |
|---|---|
| Route | `/m/upload/:linkId`, lazy-loaded chunk `mobile-upload` |
| Screen | SCR-020 Mobile Upload (public) |
| Protected | No. Not wrapped by any auth guard, auth bootstrap, tenant bootstrap, shell layout or provider that performs a request or redirects unauthenticated users. If the root route's providers do, the route is hoisted above them (**to be confirmed at the Context Gate**) |
| Layout | Standalone Layout (Page-Layouts §2.5): single column, no shell regions |
| Route params | `linkId`, validated as a GUID `^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$`; otherwise the Invalid screen |
| Query string | Ignored; never read; never written |
| Fragment | `#t=<token>` read once and removed (§7.3) |
| Navigation in/out | Opened only from an issued link or QR code. The page contains no navigation links. Browser Back leaves the page (the fragment-free URL stays in history; reopening it without the original link yields the Invalid screen, §7.3) |
| Nav and Screen Catalog | Not in any menu. SCR-020 and its exemption sentence are already in the Screen Catalog; the Navigation Specification sentence about public routes is added by CLIENTPKG-012 §7.7 |

#### 7.2 Page structure

```text
<main class="mu-page">
  <header>  h1 (state title)                          // no logo, no tenant name, no navigation
  <section> state content (one of the screens in 7.4)
  <footer>  "Sent over a secure connection."           // static, no links
  <div role="status" aria-live="polite">               // single live region
</main>
```

Document-level (set on mount, restored on unmount): `<title>Document upload</title>`, `<meta name="robots" content="noindex, nofollow">`, `<meta name="referrer" content="no-referrer">`, `document.documentElement.dataset.theme` set from `prefers-color-scheme` (the page reads no stored theme preference, writes no storage, and follows system changes while open).

Width: `max-width: 480px`, centred, horizontal padding 16 px plus `env(safe-area-inset-left/right)`, vertical padding 16 px plus `env(safe-area-inset-top/bottom)`. Content uses the spacing scale 8/12/16/24/32 and existing tokens only (UI-03); no new hex values. Font: the application's primary font stack; body 16 px, `h1` 24 px, `h2` 20 px (`rem`-based so text scales to 200 %).

#### 7.3 Token handling (normative)

Module `tokenStore.ts` (no React, no storage):

```ts
captureToken(linkId: string): void   // idempotent; see rules
getToken(linkId: string): string | null
clearToken(): void
```

Rules:
1. `captureToken` runs synchronously during the first render of the page component (lazy initialiser), before any effect and before any request. It reads `new URLSearchParams(location.hash.slice(1)).get('t')`.
2. A token is accepted only if it matches `^[A-Za-z0-9_-]{32,128}$` (base64url; the contract fixes 256 bits, which is 43 characters, and the wider range avoids a false Invalid if the server encoding differs, GAP-016-09).
3. If a valid token is found it is stored in a module-level variable together with the `linkId` (`{ linkId, token }`), and `history.replaceState(history.state, '', location.pathname + location.search)` removes the fragment. This must run even if validation of the token fails (a malformed fragment is still removed).
4. Idempotent under React StrictMode double invocation and re-renders: if the fragment is already gone, the stored value is kept; a second capture never overwrites with `null`.
5. `getToken(linkId)` returns the token only when the stored `linkId` equals the route's `linkId`.
6. The stored token is cleared by `clearToken()` on every terminal blocked state (Invalid, Expired, Revoked, Exhausted) and on `pagehide`. It is never copied into React state, props, context, a ref that is rendered, a closure that outlives the API module, or a global (`window.*`).
7. A page reload therefore has no token: the Invalid screen explains `Open the full link you were sent` (§16). This is intentional and documented, not a defect.
8. `Authorization` is never sent. The token travels only in the `X-BoldIdp-Upload-Token` request header (contract §6.3, §8.7); a token in a query string or path is forbidden.

#### 7.4 Screens

| Screen | Trigger | Content |
|---|---|---|
| Checking | Initial, while the status request runs | Spinner, `Checking your link…` |
| Ready (Active) | `200` with `status = Active` and `remainingUses > 0` | Sub-states in 7.5 |
| Invalid | Bad `linkId`, missing or malformed token, `401` (`LINK_INVALID`), `404` | `This link isn't valid` |
| Expired | `410` with `error = LINK_EXPIRED` | `This link has expired` |
| Revoked | `410` with `error = LINK_REVOKED` (also what a Disabled `mobile-upload` source answers, contract §8.10) | `This link was withdrawn` |
| Inactive | `410` with any other or missing `error` (defensive; not a contract value) | `This link is no longer active` |
| Exhausted | `409` (`LINK_EXHAUSTED`), or `200` with `remainingUses = 0` | `This link has been used up` |
| Rate limited | `429` (`RATE_LIMITED`) on the status check | `Too many attempts` with countdown |
| Unreachable | Network error, timeout, `5xx`, or an unreadable `200` body on the status check | `Can't reach the service` |

#### 7.5 Ready screen sub-states

```text
pick --(file chosen, valid)--> review --(Send)--> uploading --(201)--> success
  ^   \--(file invalid)--> pick (inline error)         |  \--(error)--> failed --(Try again, same Idempotency-Key)--> uploading
  |                                                     |  (cancel) --> review
  +--------(Choose a different file: new Idempotency-Key)--+
success --(Send another document, remainingUses > 0)--> pick
```

**Idempotency-Key.** When the user presses `Send document` for a freshly chosen file the page generates `attemptKey = crypto.randomUUID()` (a GUID) and stores it in the reducer step together with the file. Every retry of that same file (`Try again` after a network error, timeout, stall, `5xx` or `429`) sends the **same** key. Choosing a different file, taking a new photo or `Send another document` generates a new key. The server (contract §8.7) answers a repeat of the same key for the same link within 24 hours with the original `201` body and does not decrement `remainingUses` or create a second document, so a retry after a lost response is safe. The key is not secret; it is sent as the header `Idempotency-Key` and is not logged.

**pick**
- `h1` `Send a document`. Info list (no tenant data): `You can send up to {maxFileSizeMb} MB.` `Accepted: {types}.` the expiry line (below) and `You can send {remainingUses} more document(s) with this link.`
- Buttons (full width, min height 48 px, 12 px apart): `Take photo` (shown only when the allowed types include an `image/*` type; hidden file input with `accept` = the allowed image types joined by commas and `capture="environment"`), `Choose a file` (hidden file input with `accept` = all allowed content types joined by commas). `accept` lists exact MIME types, never the `image/*` wildcard, so iOS converts camera and library images to an allowed format (GAP-016-07). The visible control is a `<button>` that calls `input.click()`; the inputs carry `tabIndex=-1` and `aria-hidden="true"`.
- After picking, `input.value` is reset so the same file can be chosen again.
- **Expiry line (exact format).** `Expires {date} at {time}.` where `{date}` = `new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone }).format(expiresAt)` and `{time}` = `new Intl.DateTimeFormat(locale, { timeStyle: 'short', timeZone }).format(expiresAt)`; `locale` is `navigator.language` and `timeZone` is left undefined (the viewer's local zone) in production. The function is `formatExpiryLine(iso, locale, timeZone)` so a test passes `'en-US'` and `'UTC'` and compares with the string produced by the **same two `Intl.DateTimeFormat` calls** (not a hard-coded literal, because ICU versions differ in the space character before AM/PM). Example in `en-US`, UTC: `Expires Nov 5, 2026 at 10:00 AM.` When fewer than 5 minutes remain the line is replaced by `Expires in {n} minutes.` (`Expires in 1 minute.` for one), re-evaluated every 30 s; no automatic screen change at expiry (the server decides, GAP-016-09).

**review**
- `h1` `Check your document`. Preview: for `image/*` an `<img>` from `URL.createObjectURL(file)` with `alt="Preview of the selected photo"`, `max-height: 50dvh` (fallback `50vh`), `object-fit: contain`; on `error` or for non-images, a file card with an icon, the file name (wrapped, never truncated to nothing) and `formatBytes(size)`.
- Buttons: `Send document` (primary, 48 px), `Choose a different file` (secondary). The object URL is revoked on change, success and unmount.

**uploading**
- `h1` `Sending…`. Determinate bar while bytes are sent: `role="progressbar"` `aria-valuemin=0` `aria-valuemax=100` `aria-valuenow={percent}` `aria-label="Upload progress"`, text `{percent}%`. After 100 % and before the response: indeterminate bar, text `Finishing…`.
- `Cancel` (secondary) is enabled until the last byte is sent, then disabled. Cancel aborts the request and returns to **review** with the live message `Upload cancelled.` (the next `Send document` for the same file reuses the same `attemptKey`: the aborted request may or may not have reached the server, and the key makes the resend safe).

**success**
- `h1` `Document sent`. Text `Thank you. Your document has been received.` Reference block: `Reference: {referenceId}` (monospace) with a `Copy reference` button (announces `Reference copied.`). Text `Keep this reference if you need to ask about your document.` Remaining line from the `201` body's `remainingUses`, which is the value **after** this upload (contract §8.7): `You can send {n} more document(s) with this link.` or `This link has no uses left.` Button `Send another document` only when `remainingUses > 0` (returns to **pick** with the status values updated from the `201` body; no extra status request).
- A replayed `201` (same `Idempotency-Key`) renders exactly the same success screen with the original `referenceId` and `remainingUses`.
- The page offers nothing else: no link, no `Close` (the user closes the tab).

**failed** (HTTP and transport errors, messages in §14.2) shows an alert, keeps the selected file and its `attemptKey`, and offers `Try again` and `Choose a different file` unless the error is terminal (in which case the matching blocked screen replaces it) or not retryable with the same file (`413`, `415`, `422`: only `Choose a different file`).

#### 7.6 Isolation rules

- Feature folder `src/features/mobile-upload/{api,components,models,pages,hooks}` plus `copy.ts`, `mobileUpload.css`.
- Allowed imports: `react`, `react-dom`, the router's `useParams`, the one configuration constant that holds the API base URL (name **to be confirmed at the Context Gate**), and files inside this folder. Forbidden: `@syncfusion/*`, `@tanstack/*`, `services/apiClient`, `services/apiRoutes`, `features/integrations/**`, the Redux store or auth slice, any analytics or logging module, any shell layout component.
- Enforcement: a Vitest import-graph test (`importGraph.test`, §21.1) that reads the folder's files from disk and fails on any forbidden specifier, direct or transitive within `src/`. (No linter is installed, so no lint rule is claimed; `tsc -b` is the only other static gate.)
- The public upload endpoints are built locally by `buildUploadUrl(linkId)`; they are intentionally absent from `apiRoutes.integrations` (012 §8.1).
- Rationale: a public, token-scoped page must not inherit bearer attachment, session-expired redirects, cached query data or the large authenticated bundle.

#### 7.7 Route-level behaviour

- The route component wraps the page in an error boundary that renders the Unreachable screen variant `Something went wrong` (§16) and logs nothing (no `console.error` with error objects, which could embed URLs).
- `Cache`: all requests use `cache: 'no-store'`; `credentials: 'omit'`; `referrerPolicy: 'no-referrer'`; `redirect: 'error'`.
- The page registers no `beforeunload` handler.

#### 7.8 Hosting and security-header expectations (infrastructure)

Not implementable in client code; recorded so deployment can be verified (named review step, §21.5, and GAP-016-06). For responses under `/m/upload/*` (the SPA HTML) and for the public API routes:

| Header | Value | Where |
|---|---|---|
| `Referrer-Policy` | `no-referrer` | SPA host, `/m/upload/*` |
| `Cache-Control` | `no-store` | SPA host `/m/upload/*` HTML; API public routes (contract §8.7) |
| `X-Content-Type-Options` | `nosniff` | both |
| `Content-Security-Policy` | `default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' blob:; connect-src 'self' <api-origin>; frame-ancestors 'none'; base-uri 'none'; form-action 'none'` | SPA host `/m/upload/*` |
| `X-Frame-Options` | `DENY` | SPA host `/m/upload/*` |
| `Permissions-Policy` | `camera=(self), microphone=(), geolocation=()` | SPA host `/m/upload/*` |
| CORS | `Access-Control-Allow-Origin` the tenant's application origin only; `Access-Control-Allow-Headers` includes `X-BoldIdp-Upload-Token` and `Idempotency-Key` (contract §8.7); `Access-Control-Expose-Headers` includes `Retry-After` and `X-Correlation-Id` (contract C-11) | API public routes |

### 8. API Contract

Base: `/api/v1/integrations/upload-links/{linkId}/upload` (contract §8.7). These routes are anonymous (no bearer) and **do not** return the `ApiResponse<T>` envelope. Every response carries `Cache-Control: no-store`. Every error response carries `{ "error": "<code>" }` with `<code>` one of `LINK_INVALID`, `LINK_EXPIRED`, `LINK_REVOKED`, `LINK_EXHAUSTED`, `FILE_TOO_LARGE`, `UNSUPPORTED_FILE_TYPE`, `FILE_REJECTED`, `RATE_LIMITED` (the last with `Retry-After`).

| Method | Route | Headers | Body | Success |
|---|---|---|---|---|
| GET | `…/upload` | `X-BoldIdp-Upload-Token` | none | `200 { status: "Active", expiresAtUtc, remainingUses, maxFileSizeMb, allowedContentTypes }` |
| POST | `…/upload` | `X-BoldIdp-Upload-Token`, `Idempotency-Key` | `multipart/form-data`, one field `file` | `201 { accepted: true, remainingUses, referenceId }` (`remainingUses` is the value after this upload) |

Limits that shape the client: 10 requests per minute per link and 60 per minute per IP, and the `GET` counts toward the per-link limit (contract §8.7). The page makes one `GET` per load and one more only when the user presses `Try again` on the Unreachable or Rate-limited screen, so a normal session uses 2 to 3 requests per link per minute.

Status and error mapping (the single table implemented by `mapStatusResponse` and `mapUploadResponse`; the HTTP status decides, the `error` code refines `410`, and for `422` the `reason`):

| HTTP | `error` body | GET (status check) result | POST (upload) result |
|---|---|---|---|
| `200` | n/a | Active when `remainingUses > 0`, Exhausted when `remainingUses = 0`; a body failing validation (§18) is Unreachable (unexpected) | n/a |
| `201` | n/a | n/a | Success |
| `401` | `LINK_INVALID` | Invalid screen | Invalid screen (token cleared) |
| `404` | any | Invalid screen | Invalid screen |
| `409` | `LINK_EXHAUSTED` | Exhausted screen | Exhausted screen |
| `410` | `LINK_EXPIRED` | Expired screen | Expired screen |
| `410` | `LINK_REVOKED` | Revoked screen | Revoked screen |
| `410` | any other or missing | Inactive screen (defensive) | Inactive screen |
| `413` | `FILE_TOO_LARGE` | Unreachable (unexpected) | **failed**: file too large message with the limit |
| `415` | `UNSUPPORTED_FILE_TYPE` | Unreachable (unexpected) | **failed**: type message with the accepted list |
| `422` | `FILE_REJECTED` with `reason` | Unreachable (unexpected) | **failed**: sentence for `reason` in §16.4; `reason` is one of `UNSUPPORTED_FILE_TYPE`, `EMPTY_FILE`, `CORRUPT_FILE`, `MALWARE_DETECTED`, or `null` (a duplicate-content rejection, which deliberately reveals nothing, GAP-SEC-18); `null` or any unrecognised value shows the generic rejected sentence |
| `429` | `RATE_LIMITED` | Rate-limited screen with countdown | **failed**: rate-limit message with countdown |
| `5xx` | any | Unreachable (server) | **failed**: server message (retry with the same `Idempotency-Key`) |
| network error / timeout / stall | none | Unreachable (network or timeout) | **failed**: network or timeout message (retry with the same `Idempotency-Key`) |

`Retry-After` (integer seconds or HTTP-date) is read from the response (the application origin's CORS exposes it, contract C-11); when it cannot be read the countdown is 60 seconds (the limits are per minute). Response bodies are parsed defensively: non-JSON or unknown members are ignored; only the documented members are read.

Request details: header name exactly `X-BoldIdp-Upload-Token`; on the `POST` only, header `Idempotency-Key` with a client-generated GUID per file attempt (§7.5); no `Authorization`; no cookies (`credentials: 'omit'`; for `XMLHttpRequest`, `withCredentials = false`); no `X-Correlation-Id` (public responses carry no correlation id to show); no other custom headers. CORS allows `X-BoldIdp-Upload-Token` and `Idempotency-Key` for the application origin (contract §8.7), so both requests are preflighted by the browser. Timeouts: `GET` 15 000 ms; `POST` no total timeout, but a stall timer aborts after 60 000 ms without a progress event (`kind: timeout`).

### 9. TypeScript Models

```ts
export interface LinkStatusDto {
  status: 'Active';
  expiresAtUtc: string;
  remainingUses: number;
  maxFileSizeMb: number;
  allowedContentTypes: string[];
}
export interface UploadAcceptedDto { accepted: true; remainingUses: number; referenceId: string }
export type RejectReason = 'UNSUPPORTED_FILE_TYPE' | 'EMPTY_FILE' | 'CORRUPT_FILE' | 'MALWARE_DETECTED';
export interface PublicErrorDto { error?: string; reason?: string | null }

export type BlockedReason = 'invalid' | 'expired' | 'revoked' | 'exhausted' | 'inactive';
export type TransportKind = 'network' | 'timeout' | 'server' | 'unexpected';

export type StatusResult =
  | { type: 'active'; link: LinkStatusDto }
  | { type: 'blocked'; reason: BlockedReason }
  | { type: 'rate-limited'; retryAfterSeconds: number }
  | { type: 'unreachable'; kind: TransportKind };

export type UploadResult =
  | { type: 'accepted'; remainingUses: number; referenceId: string | null }   // null when the id fails validation (§17.6)
  | { type: 'blocked'; reason: BlockedReason }
  | { type: 'too-large' }                                                     // 413
  | { type: 'unsupported-type' }                                              // 415
  | { type: 'rejected'; reason: RejectReason | null }                         // 422; null = duplicate or unrecognised
  | { type: 'rate-limited'; retryAfterSeconds: number }
  | { type: 'transport'; kind: TransportKind };

export type Phase =
  | { name: 'checking' }
  | { name: 'unreachable'; kind: TransportKind }
  | { name: 'rate-limited'; until: number }
  | { name: 'blocked'; reason: BlockedReason }
  | { name: 'ready'; link: LinkStatusDto; step: ReadyStep };

export type ReadyStep =
  | { name: 'pick'; error?: PickError }
  | { name: 'review'; file: File; attemptKey: string | null }
  | { name: 'uploading'; file: File; attemptKey: string; percent: number; sending: boolean }
  | { name: 'failed'; file: File; attemptKey: string; failure: UploadFailure }
  | { name: 'success'; referenceId: string | null; remainingUses: number };
export type PickError = 'type' | 'size' | 'empty';
export type UploadFailure =
  | { kind: 'too-large' } | { kind: 'type' } | { kind: 'rejected'; reason: RejectReason | null }
  | { kind: 'rate-limited'; until: number } | { kind: 'transport'; transport: TransportKind };
```

The token is not part of any model. `attemptKey` is a GUID generated by an injected `newAttemptKey()` (default `crypto.randomUUID`) when `SEND` is dispatched for a selection whose `attemptKey` is `null`; it is kept across cancel and retry and reset to `null` whenever a different file is chosen. `File` objects live only inside the reducer state while the page is open.

### 10. Component Inventory

No Syncfusion control and no shared wrapper is used on this page (the wrapper policy governs authenticated feature screens; a public minimal page deliberately avoids the Syncfusion bundle, §7.6). Controls are native HTML elements styled with `mobileUpload.css` and existing tokens.

| Component | Responsibility | Props |
|---|---|---|
| `MobileUploadPage` | Route component: params, token capture, document metadata, reducer, screen switch, error boundary | none |
| `useMobileUpload` | Reducer and effects: status check, pick, upload with `Idempotency-Key`, countdowns | `linkId` |
| `CheckingScreen` | Spinner and text | none |
| `BlockedScreen` | Invalid, Expired, Revoked, Inactive, Exhausted | `reason` |
| `RateLimitedScreen` | Countdown and retry | `until`, `onRetry` |
| `UnreachableScreen` | Network, timeout, server, unexpected | `kind`, `onRetry` |
| `PickStep` | Info list, `Take photo`, `Choose a file`, inline pick error | `link`, `error`, `onPick`, `online` |
| `ReviewStep` | Preview or file card, `Send document`, `Choose a different file` | `file`, `onSend`, `onChange` |
| `FilePreview` | Object-URL image or file card, revokes URL | `file` |
| `UploadingStep` | Progress bar, `Cancel` | `percent`, `sending`, `onCancel` |
| `FailedStep` | Alert, `Try again`, `Choose a different file` | `failure`, `onRetry`, `onChange` |
| `SuccessStep` | Reference, copy, remaining line, `Send another document` | `referenceId`, `remainingUses`, `onAnother` |
| `ReferenceCopy` | `Reference: {id}` and copy button with live announcement | `id` |
| `ProgressBar` | Native `role=progressbar` element | `percent`, `indeterminate` |
| `OfflineNotice` | `navigator.onLine` banner | none |
| `ExpiryLine` | `Expires {date} at {time}.` line via `formatExpiryLine`, soon-expiring variant, 30 s refresh | `expiresAtUtc` |

API modules (`api/`): `uploadLinkApi.ts` exports `checkLink(linkId, signal)` and `uploadFile({ linkId, file, idempotencyKey, onProgress, signal })` (XHR for progress); `tokenStore.ts`; `mapStatusResponse.ts`; `mapUploadResponse.ts`; `contentTypes.ts` (MIME to label, extension fallback map for an empty `file.type`: `pdf` to `application/pdf`, `png` to `image/png`, `jpg` and `jpeg` to `image/jpeg`; extensions compared lower-case without a leading dot); `formatExpiryLine.ts`; `newAttemptKey.ts`.

### 11. Forms and Input Handling

The page has no text form. The only input is the file choice.

| Rule | Behaviour |
|---|---|
| Inputs | Two hidden `<input type="file">` elements (camera and library), each triggered by a visible `<button>`; neither is `multiple`; `capture="environment"` only on the camera input |
| `accept` | Exact `allowedContentTypes` from the status response (camera input: only its `image/*` members), comma-joined; never `image/*` |
| Pick validation (advisory, order fixed) | 1. Empty: `file.size = 0` gives `empty`. 2. Size: `file.size > maxFileSizeMb × 1 048 576` gives `size`. 3. Type: effective type = `file.type`, or when empty the type from the extension map in `contentTypes.ts`; not in `allowedContentTypes` gives `type`. First failure wins |
| Error placement | Inline `role="alert"` paragraph directly under the two buttons on the **pick** step; the invalid file is discarded and no preview is shown; focus stays on the button that opened the picker |
| Dirty state | None. A chosen file is not "saved work"; there is no unsaved-changes prompt and no `beforeunload` handler |
| Reset | After every pick and on `Choose a different file`, the input's `value` is cleared |
| Multiple files | Not supported; choosing again replaces the selection |
| Server authority | A file passing the checks may still be rejected (`413`, `415`, `422`); a file failing them is never sent |

### 12. Data Layer

The page does **not** use TanStack Query, the shared `apiClient` or any store. Reasons: query cache and refetch-on-focus would silently consume the 10 requests per minute per link rate limit (the `GET` counts toward it, contract §8.7), retain data in a cache, and drag the authenticated client into a public bundle. State is a `useReducer` state machine in `useMobileUpload`.

| Request | When | Method | Cache | Retry | Abort | Timeout |
|---|---|---|---|---|---|---|
| Status check | Once on mount when `linkId` and token are valid; once on `Try again` from Unreachable or Rate-limited | `GET` via `fetch` | `no-store`, nothing retained beyond reducer state | None automatic; user action only | `AbortController`, aborted on unmount and when a newer check starts | 15 000 ms |
| Upload | On `Send document` and `Try again` (same `Idempotency-Key` for the same file) | `POST` via `XMLHttpRequest` | none | None automatic; user action only; a retry after a lost response is safe because of the `Idempotency-Key` | `xhr.abort()` on `Cancel` and on unmount | No total timeout; 60 000 ms stall timer reset on each progress event |

- No polling, no background refetch, no focus refetch, no optimistic update, no invalidation (nothing is cached).
- Timers: a 1 s interval for the rate-limit countdown (cleared when it reaches 0 or on unmount); a 30 s interval for the expiry line (only in Ready; cleared on leaving it). All timers are cleared on unmount.
- Progress: `xhr.upload.onprogress` drives `percent = Math.round(loaded / total * 100)` clamped to 0..99 until the upload completes, then `sending: false` (indeterminate, shown as `Finishing…`); `100` is only shown with `Finishing…`.
- Concurrency: at most one request in flight; `Send document` and the retry buttons are disabled while one is pending.
- Reducer events: `STATUS_RESULT`, `PICK`, `PICK_ERROR`, `SEND`, `PROGRESS`, `UPLOAD_RESULT`, `CANCEL`, `ANOTHER`, `RETRY_STATUS`, `TICK`. The reducer is pure and unit-tested; effects live in the hook.
- **Idempotency-Key lifecycle:** `PICK` sets `attemptKey = null`; `SEND` sets it to `newAttemptKey()` when null and keeps it otherwise; `CANCEL` and a retryable failure keep it; `ANOTHER` returns to `pick` (no key). The same value is the `Idempotency-Key` header of every request for that attempt.
- On every transition to a blocked screen, `clearToken()` runs and any `File` in state is dropped.

### 13. Accessibility

Target WCAG 2.1 AA on a phone with VoiceOver and TalkBack.

| Area | Requirement |
|---|---|
| Landmarks and headings | One `main`; one `h1` per screen (its text is the screen title in §16); `h2` only for the Reference block title if present; page language from the document `lang` |
| Focus management | On every screen change, focus moves to the new `h1` (`tabIndex=-1`) except: after a pick error focus stays on the opener button; after `Choose a different file` or `Send another document` focus moves to the first button of **pick**; after a failure focus moves to the alert heading (`tabIndex=-1`). Focus is never lost to `body` |
| Labels | Every button has a visible text label; the camera and file buttons describe the action (`Take photo`, `Choose a file`); no icon-only buttons; the copy button text is `Copy reference` |
| Live regions | One polite `div[role=status]` announces: `Selected {name}, {size}.`, `Upload cancelled.`, `Reference copied.`, progress milestones at 25, 50, 75 and 100 % (`Uploading, {n} percent.`), and the rate-limit countdown only at start and end (not every second). Errors use `role="alert"` once per occurrence |
| Progress | Native-semantics progress bar (`role=progressbar`, min, max, now, label); indeterminate omits `aria-valuenow` |
| File input | Hidden inputs are `aria-hidden` and `tabIndex=-1`; keyboard and switch users operate the buttons; no drag-and-drop anywhere |
| Preview | `alt="Preview of the selected photo"`; the file name and size are real text next to it, so the preview is not the only carrier |
| Colour and contrast | Text and controls 4.5:1 (3:1 for large text and UI boundaries) in light and dark using existing tokens; error and success are always text, never colour alone. No contrast tool is installed, so this is the named human review step HR-02 (§21.5) |
| Targets | 44 × 44 CSS px minimum; 8 px minimum gap between targets; primary button 48 px |
| Zoom and reflow | Usable at 200 % text zoom and 320 px reflow width without horizontal scroll |
| Motion | Spinner and bar animation removed under `prefers-reduced-motion` (the bar still updates its value) |
| Keyboard map (external keyboard, tablet) | `Tab`/`Shift+Tab` in DOM order; `Enter`/`Space` activate buttons; no other shortcuts |

### 14. State Matrix

#### 14.1 Screens

Every row gives the exact visible text and the exact recovery action. There is no `Reference: <correlation id>` on this page (public responses carry none); the only reference shown is the success `referenceId`. Forbidden is covered by the Invalid and Inactive screens (the public API never returns `403`; `401` means an invalid token).

| Screen / component | State | Visible text (title / body) | Recovery action |
|---|---|---|---|
| Page | Loading | `Checking your link…` | none |
| Page | Invalid (bad link id, missing or malformed token, `401`, `404`) | `This link isn't valid` / `Open the full link or scan the QR code you were sent. If it still doesn't work, ask the sender for a new link.` | None in page. No retry button (a retry cannot succeed without the token) |
| Page | Expired | `This link has expired` / `Ask the sender for a new link.` | none |
| Page | Revoked | `This link was withdrawn` / `The sender has turned this link off. Ask them for a new one.` | none |
| Page | Inactive (`410`, unknown code) | `This link is no longer active` / `Ask the sender for a new link.` | none |
| Page | Exhausted | `This link has been used up` / `It has no uses left. Ask the sender for a new link if you need to send more.` | none |
| Page | Rate limited | `Too many attempts` / `Please wait {n} seconds and try again.` | Button `Try again in {n} s`, disabled until 0, then `Try again` (repeats the status check) |
| Page | Unreachable, network | `Can't reach the service` / `Check your connection and try again.` | `Try again` (repeats the status check) |
| Page | Unreachable, timeout | `This is taking too long` / `The service didn't answer in time. Try again.` | `Try again` |
| Page | Unreachable, server or unexpected | `Something went wrong` / `That didn't work on our side. Try again in a moment.` | `Try again` |
| Page | Render error (boundary) | `Something went wrong` / `Please reopen the link you were sent.` | none |
| Page | Offline while Ready | Banner `You're offline. You can choose a file now and send it when you're back online.` (`role=status`) | Banner clears on the `online` event |
| Ready / pick | Empty (initial) | `Send a document` / info list, `Take photo`, `Choose a file` | Choose |
| Ready / pick | Pick error type | `That file type isn't accepted. Accepted: {types}.` | Choose another file |
| Ready / pick | Pick error size | `That file is larger than {n} MB. Choose a smaller file or take the photo at a lower resolution.` | Choose another file |
| Ready / pick | Pick error empty | `That file is empty. Choose another file.` | Choose another file |
| Ready / review | Success (file valid) | `Check your document` / preview or file card, name, size | `Send document`, `Choose a different file` |
| Ready / review | Preview not renderable | File card instead of image | same |
| Ready / uploading | Partial (bytes sent) | `Sending…` / `{percent}%` | `Cancel` |
| Ready / uploading | Server processing | `Sending…` / `Finishing…` | none (`Cancel` disabled) |
| Ready / uploading | Cancelled | Live message `Upload cancelled.`; returns to review | `Send document` |
| Ready / success | Success | `Document sent` / `Thank you. Your document has been received.` `Reference: {referenceId}` `Keep this reference if you need to ask about your document.` and the remaining line | `Copy reference`, `Send another document` (when uses remain) |
| Ready / success | Success, reference unusable (the `referenceId` fails the §17.6 check) | `Document received` / `Your document was received. We couldn't confirm the reference.` and the remaining line | `Send another document` (when uses remain) |
| Ready / failed | Failure | `The document wasn't sent` / message per §14.2 | per §14.2 |

#### 14.2 Upload failures (step `failed`)

| Cause | Message | Actions |
|---|---|---|
| `413` (`FILE_TOO_LARGE`) | `This file is larger than {n} MB. Choose a smaller file or take the photo at a lower resolution.` | `Choose a different file` |
| `415` (`UNSUPPORTED_FILE_TYPE`) | `This file type isn't accepted. Accepted: {types}.` | `Choose a different file` |
| `422` (`FILE_REJECTED`) with `reason` `UNSUPPORTED_FILE_TYPE`, `EMPTY_FILE`, `CORRUPT_FILE` or `MALWARE_DETECTED` | The sentence for the reason in §16.4 | `Choose a different file` |
| `422` with `reason: null` (duplicate content) or an unrecognised reason | The generic sentence `This file couldn't be accepted. Check it and try again.` | `Choose a different file` |
| `429` (`RATE_LIMITED`) | `Too many attempts. Please wait {n} seconds and try again.` | `Try again in {n} s` (disabled until 0), `Choose a different file` |
| Network error | `Can't reach the service. Check your connection and try again.` | `Try again` (same `Idempotency-Key`), `Choose a different file` |
| Timeout or stall | `This is taking too long. Try again.` | `Try again` (same `Idempotency-Key`), `Choose a different file` |
| `5xx` | `Something went wrong on our side. Try again in a moment.` | `Try again` (same `Idempotency-Key`), `Choose a different file` |
| `401`, `404`, `409`, `410` | Replaced by the matching blocked screen (§14.1) | per screen |

A retry after a lost response reuses the same `Idempotency-Key`, so if the first request actually succeeded the server returns the original `201` body and the page shows the normal success screen with the original reference; no document is created twice and no extra use is consumed.

### 15. Responsive Behaviour

| Viewport | Behaviour |
|---|---|
| 360 × 640 portrait (required baseline) | Single column, 16 px gutters, no horizontal scroll, all buttons full width, primary 48 px, 12 px between buttons, preview `max-height: 50dvh`; whole **pick** and **review** content reachable without horizontal scrolling |
| 320 px | Best effort: no horizontal overflow (long file names wrap with `overflow-wrap: anywhere`) |
| Landscape phones | Layout unchanged; preview `max-height: 60dvh`; buttons stay full width of the 480 px column |
| ≥ 768 px (tablet, desktop) | Column stays `max-width: 480px`, centred; same controls; hover styles never required |
| 200 % text zoom | Reflows; no clipped text; no truncated button labels |
| Notches | Safe-area insets added to padding (`env(safe-area-inset-*)`) |
| Dark and light | From `prefers-color-scheme`; both use existing tokens only |

The 1024 px rule (UI-10) of the authenticated Integrations screen does not apply to this page; the equivalent requirement is the 360 px baseline above.

### 16. Copy

All strings are in `src/features/mobile-upload/copy.ts` as a typed object (`mobileUploadCopy`), separate from the Integrations copy table (the public bundle must not import it). English only; ASCII apostrophe and quotation mark; `…` is U+2026; tokens `{n}`, `{types}`, `{name}`, `{size}`, `{percent}`, `{id}` replaced by a local `format()` helper. Types are labelled by `typeLabel(mime)`: `application/pdf` is `PDF`, `image/png` is `PNG`, `image/jpeg` is `JPEG`, any other `type/subtype` is the upper-cased subtype; joined with `, `.

#### 16.1 Screens

| Key | Text |
|---|---|
| `mu.docTitle` | `Document upload` |
| `mu.footer` | `Sent over a secure connection.` |
| `mu.checking` | `Checking your link…` |
| `mu.invalid.title` / `text` | `This link isn't valid` / `Open the full link or scan the QR code you were sent. If it still doesn't work, ask the sender for a new link.` |
| `mu.expired.title` / `text` | `This link has expired` / `Ask the sender for a new link.` |
| `mu.revoked.title` / `text` | `This link was withdrawn` / `The sender has turned this link off. Ask them for a new one.` |
| `mu.inactive.title` / `text` | `This link is no longer active` / `Ask the sender for a new link.` |
| `mu.exhausted.title` / `text` | `This link has been used up` / `It has no uses left. Ask the sender for a new link if you need to send more.` |
| `mu.rate.title` / `text` | `Too many attempts` / `Please wait {n} seconds and try again.` |
| `mu.rate.waiting` / `retry` | `Try again in {n} s` / `Try again` |
| `mu.unreachable.network.title` / `text` | `Can't reach the service` / `Check your connection and try again.` |
| `mu.unreachable.timeout.title` / `text` | `This is taking too long` / `The service didn't answer in time. Try again.` |
| `mu.unreachable.server.title` / `text` | `Something went wrong` / `That didn't work on our side. Try again in a moment.` |
| `mu.boundary.title` / `text` | `Something went wrong` / `Please reopen the link you were sent.` |
| `mu.offline` | `You're offline. You can choose a file now and send it when you're back online.` |

#### 16.2 Pick, review, upload

| Key | Text |
|---|---|
| `mu.pick.title` | `Send a document` |
| `mu.pick.maxSize` | `You can send up to {n} MB.` |
| `mu.pick.accepted` | `Accepted: {types}.` |
| `mu.pick.usesOne` / `usesMany` | `You can send 1 more document with this link.` / `You can send {n} more documents with this link.` |
| `mu.pick.expires` | `Expires {date} at {time}.` (`{date}` and `{time}` produced by `formatExpiryLine`, §7.5) |
| `mu.pick.expiresSoon` | `Expires in {n} minutes.` / `Expires in 1 minute.` |
| `mu.pick.camera` | `Take photo` |
| `mu.pick.file` | `Choose a file` |
| `mu.pick.errorType` | `That file type isn't accepted. Accepted: {types}.` |
| `mu.pick.errorSize` | `That file is larger than {n} MB. Choose a smaller file or take the photo at a lower resolution.` |
| `mu.pick.errorEmpty` | `That file is empty. Choose another file.` |
| `mu.review.title` | `Check your document` |
| `mu.review.send` | `Send document` |
| `mu.review.change` | `Choose a different file` |
| `mu.review.alt` | `Preview of the selected photo` |
| `mu.review.selected` | `Selected {name}, {size}.` (live region) |
| `mu.upload.title` | `Sending…` |
| `mu.upload.percent` | `{percent}%` |
| `mu.upload.finishing` | `Finishing…` |
| `mu.upload.progressLabel` | `Upload progress` |
| `mu.upload.announce` | `Uploading, {n} percent.` (live region) |
| `mu.upload.cancel` | `Cancel` |
| `mu.upload.cancelled` | `Upload cancelled.` (live region) |

#### 16.3 Success and failure

| Key | Text |
|---|---|
| `mu.success.title` | `Document sent` |
| `mu.success.text` | `Thank you. Your document has been received.` |
| `mu.success.reference` | `Reference: {id}` |
| `mu.success.keep` | `Keep this reference if you need to ask about your document.` |
| `mu.success.copy` / `copied` | `Copy reference` / `Reference copied.` |
| `mu.success.usesLeftOne` / `usesLeftMany` / `usesLeftNone` | `You can send 1 more document with this link.` / `You can send {n} more documents with this link.` / `This link has no uses left.` |
| `mu.success.another` | `Send another document` |
| `mu.received.title` / `text` | `Document received` / `Your document was received. We couldn't confirm the reference.` |
| `mu.failed.title` | `The document wasn't sent` |
| `mu.failed.tooLarge` | `This file is larger than {n} MB. Choose a smaller file or take the photo at a lower resolution.` |
| `mu.failed.type` | `This file type isn't accepted. Accepted: {types}.` |
| `mu.failed.rate` | `Too many attempts. Please wait {n} seconds and try again.` |
| `mu.failed.network` | `Can't reach the service. Check your connection and try again.` |
| `mu.failed.timeout` | `This is taking too long. Try again.` |
| `mu.failed.server` | `Something went wrong on our side. Try again in a moment.` |
| `mu.failed.retry` | `Try again` |

#### 16.4 Rejection reasons (`422` with `error: "FILE_REJECTED"`, second person, public page only)

| `reason` | Sentence |
|---|---|
| `UNSUPPORTED_FILE_TYPE` | `This file type isn't accepted.` |
| `EMPTY_FILE` | `This file is empty.` |
| `CORRUPT_FILE` | `This file is damaged. Try taking the photo again or choose another file.` |
| `MALWARE_DETECTED` | `This file was blocked by a security check.` |
| `null` (duplicate content; the server deliberately reveals nothing) or any other value | `This file couldn't be accepted. Check it and try again.` |

### 17. Security Model

1. **Token confidentiality (GAP-SEC-02, GAP-SEC-08).** The token appears only in the fragment of the incoming URL and the `X-BoldIdp-Upload-Token` request header. It is removed from the address bar by `history.replaceState` before the first request, kept only in a module variable, cleared on blocked states and `pagehide`, and never placed in state, props, DOM, storage, cookies, console, errors, request URL or body, `history.state`, `window.*`, or telemetry. Browsers do not send fragments to servers, so it cannot reach server logs or `Referer`; `referrer` is set to `no-referrer` regardless.
2. **No tenant data.** The page renders only what the public API returns (status, expiry, remaining uses, size limit, allowed types, reference id). It has no tenant name, supplier name, branding, user, route into the app, or link out.
3. **Anonymous and upload-only.** No bearer, no cookie, no session, no authenticated route is called (FR-016-01, FR-016-16). A stray `Authorization` header is a test failure.
4. **No third parties.** No analytics, tag manager, error reporter, session replay, font, script or image from another origin; `connect-src` is the API origin only (§7.8). If a global analytics or error-reporting bootstrap exists in `index.html` or `main`, it is disabled for `/m/upload/*` (**to be confirmed at the Context Gate**); the import-graph test (§21.1) and a network assertion (§21.2) guard it.
5. **No sensitive logging.** The page never logs the token, file name, file size, reference id or any server body. The error boundary logs nothing. Dev warnings contain no values.
6. **Output encoding.** Server-provided strings are not rendered: the page displays only its own copy, the `referenceId` as text (never as HTML), and the file name as text. `referenceId` is validated `^[A-Za-z0-9_-]{1,64}$` before display; anything else shows `Document received` without a reference.
7. **File handling.** Files stay in memory; object URLs are revoked; no `File` content is read, hashed or sent anywhere except the one POST. Client type/size checks are advisory; the server performs content sniffing and malware scanning (GAP-SEC-05).
8. **Clickjacking and framing.** The page is not frameable by expectation (`frame-ancestors 'none'`, §7.8). It never frames content.
9. **Phishing resistance.** The page shows no sender or organisation name because it cannot know one safely; this is a deliberate trade-off recorded for Product (a supplier cannot verify who the link is from beyond the message they received it in).
10. **Rate limits.** The client's calls are minimal (§8) and never auto-retry, so it cannot amplify load or trip the per-IP limit on its own.

### 18. Validation Rules

- `linkId`: GUID pattern (§7.1) before any request.
- Token: `^[A-Za-z0-9_-]{32,128}$` (§7.3).
- File: empty, size, type rules and their order in §11; limits from the status response, not from constants. `Idempotency-Key`: a lower-case GUID (`crypto.randomUUID()` output), one per file attempt.
- `GET` response: `status` equals `Active`, `expiresAtUtc` parseable, `remainingUses` a non-negative integer, `maxFileSizeMb` a positive number, `allowedContentTypes` a non-empty array of strings; anything else is Unreachable (unexpected).
- `201` response: `accepted === true`, `remainingUses` non-negative integer, `referenceId` matching §17.6; otherwise the success variant without a reference when `accepted === true`, else a transport `unexpected` failure (retry with the same `Idempotency-Key`).
- `Retry-After`: integer seconds (1 to 3600) or an HTTP-date; clamped to 1 to 300 s; default 60 s.

### 19. Audit Requirements

The server audits every request to these routes, accepted or not, with link id, IP, user agent and outcome (SRC-M05, contract §8.7). The client's obligations: send exactly one request per user action (a retry is a new user action and carries the same `Idempotency-Key`), never retry silently, make the token header the only credential, and not create any client-side record of the upload. The success `referenceId` is the user-facing handle an operator can use to find the document and its audit trail. No `X-Correlation-Id` is sent or shown (public responses return none).

### 20. Test IDs

Convention: `data-testid="mu-<element>[-<qualifier>]"`, lower-case kebab-case, declared once in `src/features/mobile-upload/testIds.ts`. The `mu-` prefix keeps them disjoint from the Integrations `int-` IDs.

| Area | IDs |
|---|---|
| Page | `mu-page`, `mu-title`, `mu-live-region`, `mu-offline`, `mu-footer` |
| Screens | `mu-checking`, `mu-blocked-invalid`, `mu-blocked-expired`, `mu-blocked-revoked`, `mu-blocked-inactive`, `mu-blocked-exhausted`, `mu-rate-limited`, `mu-rate-retry`, `mu-unreachable`, `mu-unreachable-retry`, `mu-boundary` |
| Pick | `mu-pick`, `mu-pick-info`, `mu-pick-max-size`, `mu-pick-accepted`, `mu-pick-uses`, `mu-pick-expiry`, `mu-pick-camera`, `mu-pick-file`, `mu-pick-camera-input`, `mu-pick-file-input`, `mu-pick-error` |
| Review | `mu-review`, `mu-review-preview`, `mu-review-image`, `mu-review-file-card`, `mu-review-file-name`, `mu-review-file-size`, `mu-review-send`, `mu-review-change` |
| Uploading | `mu-upload`, `mu-upload-progress`, `mu-upload-percent`, `mu-upload-finishing`, `mu-upload-cancel` |
| Success | `mu-success`, `mu-success-reference`, `mu-success-reference-copy`, `mu-success-uses`, `mu-success-another`, `mu-received` |
| Failed | `mu-failed`, `mu-failed-message`, `mu-failed-retry`, `mu-failed-change` |

### 21. Test Plan

**Tooling reality (Implementation Completeness Contract §4).** Available: `tsc -b`, `vite build`, `vitest`, Testing Library with `user-event` and `jest-dom`, `jsdom`, `msw`. Not available and never claimed: a linter, an accessibility rule engine, a visual-regression or browser-automation runner. Criteria needing them are the named human review steps of §21.5, recorded with evidence and never as passes. HTTP is mocked with `msw` (typed fixtures from §9). jsdom does not emit upload progress, so uploads use this feature's **own** `testing/fakeXhr.ts` (a copy of the pattern in CLIENTPKG-012 §8.7; this package imports nothing from `features/integrations`, not even test helpers) with `emitUploadProgress`, `respond`, `failNetwork`, `stall` and a record of the request headers and form entries. Files are created with a local `makeFile(name, sizeBytes, type)` that defines `size` without allocating bytes, and are chosen by dispatching `change` on the hidden `input[type=file]`. `NOT RUN` is never recorded as PASS.

Every suite states the acceptance criteria it proves (`AC-016-nn`, §22). `supplementary` suites prove none. Test IDs (`mu-*`, §20) never use the `AC-` form.

#### 21.1 Unit

| Suite | Behaviour proven | Proves |
|---|---|---|
| `tokenStore.test` | Captures `#t=`; strips the fragment with `replaceState` (history length unchanged); accepts 32 to 128 base64url characters, rejects others yet still strips; idempotent across two calls (StrictMode); `getToken` returns null for another `linkId`; `clearToken`; a fragment with extra params still yields `t` | AC-016-02, AC-016-04 |
| `linkId.test` | GUID accepted; malformed rejected | AC-016-04 |
| `mapStatusResponse.test` | Every row of the §8 GET column: `200` with `remainingUses > 0` and `= 0`, malformed `200` body, `401`, `404`, `409`, `410` with `LINK_EXPIRED`, `LINK_REVOKED` and any other code, `413`/`415`/`422` (unexpected), `429` with and without `Retry-After`, `5xx` | AC-016-05, AC-016-06 |
| `mapUploadResponse.test` | Every row of the §8 POST column including `422` with each of the four reasons, with `reason: null` and with an unrecognised reason; `201` with a bad `referenceId` | AC-016-11, AC-016-12 |
| `retryAfter.test` | Seconds, HTTP-date, clamp 1 to 300, default 60 | AC-016-13 |
| `pickValidation.test` | Order empty, size (exact limit passes, +1 byte fails), type; empty `file.type` falls back to the extension map (lower-case, no leading dot) | AC-016-08 |
| `reducer.test` | Every transition in §7.5; `attemptKey` is null after `PICK`, set once on `SEND`, kept on `CANCEL` and on a retryable failure, new after a different file and after `ANOTHER`; `success` takes `remainingUses` from the `201` | AC-016-09, AC-016-10, AC-016-11 |
| `newAttemptKey.test` | The default generator returns a lower-case GUID; two calls differ | AC-016-10 |
| `formatExpiryLine.test` | `formatExpiryLine(iso, 'en-US', 'UTC')` equals `Expires ${dateStyle medium} at ${timeStyle short}.` built with the same two `Intl.DateTimeFormat` calls; the soon-expiring variant for under 5 minutes, singular and plural; a different locale and zone | AC-016-07 |
| `typeLabel.test` | Labels for PDF, PNG, JPEG, other | supplementary |
| `copy.test` | Every key in §16 exists; tokens resolve; all five reason sentences present; no `confirm` key exists | AC-016-14 |
| `importGraph.test` | Reads the feature's files from disk and follows relative imports within `src/`: finds no `@syncfusion`, `@tanstack`, `services/apiClient`, `services/apiRoutes`, `features/integrations`, store or auth import | AC-016-16 |
| `sourceScans016.test` | Over `src/features/mobile-upload/` (excluding `*.test.*` and `testing/**`): (1) colour literals with the regular expression `#[0-9a-fA-F]{3,8}\b|\brgba?\s*\(|\bhsla?\s*\(` over `.css/.ts/.tsx`; (2) no `localStorage`, `sessionStorage`, `indexedDB`, `document.cookie`; (3) no `console.` call; (4) no `<a ` element; (5) no `dangerouslySetInnerHTML`; (6) no `data-testid="` literal outside `testIds.ts`. The colour diff command is `git diff <base>...HEAD -- src ':!src/styles/**' | grep -E '^\+[^+].*(#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\()'` and must print nothing | AC-016-17 |
| `touchTargetCss.test` | Reads `mobileUpload.css` as text and asserts the **declarations**: every `.mu-btn` rule has `min-height` of at least 44px, the primary 48px, stacked buttons `gap` of at least 8px. This proves the CSS says so, not the rendered layout (that is HR-16-01) | AC-016-18 |

#### 21.2 Component and route

| Suite | Behaviour proven | Proves |
|---|---|---|
| `MobileUploadPage.screens.test` | Each screen of §14.1 renders its exact title, text and recovery action (Checking, Invalid, Expired, Revoked, Inactive, Exhausted, Rate limited with countdown, Unreachable network, timeout and server, boundary); no `a` elements and no tenant data in any state; the offline banner appears on the `offline` event and clears on `online` | AC-016-06, AC-016-13, AC-016-15 |
| `MobileUploadPage.pick.test` | `Take photo` only when an `image/*` type is allowed; `accept` strings are exact MIME lists without `image/*`; the camera input has `capture="environment"`; the expiry line equals `formatExpiryLine` output; pick errors for type, size, empty; input value reset | AC-016-07, AC-016-08 |
| `MobileUploadPage.review.test` | Image preview with the exact `alt`; file card for PDF; object URL revoked on change and unmount; `Choose a different file` | AC-016-09 |
| `MobileUploadPage.upload.test` | Request is `multipart/form-data` with one `file` field; headers `X-BoldIdp-Upload-Token` and `Idempotency-Key` (a GUID) and no `Authorization`, no cookies, no query string; progress bar values via `FakeXhr`; `Finishing…` after the last byte; `Cancel` aborts and returns to review; `Cancel` disabled after the last byte | AC-016-09, AC-016-10 |
| `MobileUploadPage.retry.test` | After `failNetwork`, a stall and a `5xx`, `Try again` sends the **same** `Idempotency-Key`; a different file or `Send another document` sends a new one; when the retry gets the replayed `201` the normal success screen shows the original reference and `remainingUses` | AC-016-10 |
| `MobileUploadPage.success.test` | `Reference: {id}` and copy with announcement; remaining-line variants from the `201` `remainingUses`; `Send another document` only when uses remain and returns to pick without a status request; an invalid `referenceId` shows `Document received` | AC-016-11 |
| `MobileUploadPage.failures.test` | `413`, `415`, `422` (each of the four reasons, `null`, unrecognised), `429` with countdown, `5xx`, network, timeout, stall: exact §14.2 messages and actions; `401/409/410` mid-upload replace the page with the blocked screen | AC-016-12, AC-016-13 |
| `mobileUploadRoute.test` | The route renders without the app shell and with no auth provider or guard; before the first network request `location.hash` is empty and `history.replaceState` was called with a fragment-free URL (call order asserted); `history.length` unchanged; a reload without a fragment shows Invalid and makes no request; document title, `robots` and `referrer` metas set and restored on unmount; theme follows `matchMedia` and writes no storage | AC-016-01, AC-016-02 |
| `noLeak.test` | With a sentinel token: it appears in no DOM text or attribute, `localStorage`, `sessionStorage`, `document.cookie`, `console.*` call, thrown error message, `history.state`, `window` own property, request URL or request body; it appears exactly once per request, in the header | AC-016-03 |
| `noThirdParty.test` | Every `fetch` and XHR in a full happy-path run targets only the two upload-link URLs on the API origin; `navigator.sendBeacon` is never called; no `<script>`, `<link>` or `<img>` with a foreign origin is added | AC-016-16 |
| `a11y.mobileUpload.test` | Testing Library role and name queries on every screen and sub-state: one `h1`, buttons have text names, the progress bar has `aria-valuenow` (determinate) and none (indeterminate), `role=alert` for errors, one polite status region receiving the announcements of §13 in order; focus moves to the new `h1` or alert on every transition and never to `body`; the whole happy path is completable with `userEvent.keyboard` only | AC-016-19 |

#### 21.3 Contract / MSW-level API

| Suite | Behaviour proven | Proves |
|---|---|---|
| `uploadLink.contract.test` | `GET` and `POST` URLs equal `/api/v1/integrations/upload-links/{linkId}/upload`; success fixtures `satisfies` the §9 models; unknown response members ignored; `credentials` omitted; `Idempotency-Key` only on `POST` | AC-016-20 |
| `statusMatrix.contract.test` | MSW serves `200` (remaining 1 and 0), `401`, `404`, `409`, `410` (three codes), `429`, `500`, network error, delayed response; the screen matches §8 for each; exactly one `GET` per load | AC-016-05, AC-016-06 |
| `uploadMatrix.contract.test` | MSW serves `201`, `401`, `409`, `410`, `413`, `415`, `422` (each reason and `null`), `429`, `500`, aborted connection | AC-016-12 |

#### 21.4 Build and bundle check (recorded commands, not suites)

| Command | Expected |
|---|---|
| `npm run build` | Succeeds (`tsc -b && vite build`); counts and output recorded |
| `ls dist/assets` then `grep -l -E "ej2\|syncfusion\|tanstack" dist/assets/<mobile-upload chunk>.js` | The lazy `mobile-upload` chunk file exists (file name pattern confirmed at the Context Gate) and the `grep` prints nothing |

#### 21.5 Named human review steps (not automatable with the installed tools)

Each is performed by a person and recorded with the device or browser and screenshots attached to the pull request (TF-03). None is an acceptance criterion and none is ever recorded as passed by a test.

| ID | Step |
|---|---|
| HR-16-01 | On a real iPhone (Safari) and a real Android phone (Chrome), portrait and landscape, at 360 px width or the nearest device width: no horizontal scrolling on any screen, buttons comfortable to tap, `Take photo` opens the camera, a library photo is delivered as JPEG, the preview and success screens look correct |
| HR-16-02 | Light and dark (system setting): contrast of text, buttons and error states is acceptable; nothing relies on colour alone |
| HR-16-03 | VoiceOver (iOS) and TalkBack (Android) pass of pick, review, uploading, success and a blocked screen |
| HR-16-04 | Deployment headers: `curl -I` against the deployed `/m/upload/<guid>` and the public API route confirms the §7.8 headers; recorded `NOT RUN` where no deployment exists |
| HR-16-05 | End to end with a real server when available: issue a link in CLIENTPKG-013, open it on a phone, upload, confirm the document appears with `sourceKind = MobileUpload`; repeat a request with the same `Idempotency-Key` and confirm no second document and no second use; record `NOT RUN` if no server is available |

### 22. Acceptance Criteria

IDs use the form `AC-016-nn`; no test or test ID is named with that form. Each criterion is observable by the named suite, command or recorded output.

| ID | Criterion | Proof |
|---|---|---|
| AC-016-01 | `/m/upload/<guid>#t=<valid token>` renders without any app shell element and without any request to an authenticated route | `mobileUploadRoute.test`, `noThirdParty.test` |
| AC-016-02 | The fragment is removed from the address bar before the first request, `history.length` is unchanged, and a reload (no fragment) shows the Invalid screen with the exact text and makes no request | `mobileUploadRoute.test`, `tokenStore.test` |
| AC-016-03 | The token appears nowhere except the `X-BoldIdp-Upload-Token` request header (once per request) | `noLeak.test` |
| AC-016-04 | A malformed `linkId` or token shows the Invalid screen without a request | `linkId.test`, `tokenStore.test` |
| AC-016-05 | The status check is exactly one `GET` per load and maps every status and `error` code of §8 (`LINK_INVALID`, `LINK_EXPIRED`, `LINK_REVOKED`, `LINK_EXHAUSTED`, `RATE_LIMITED`) to the screen of §8 | `mapStatusResponse.test`, `statusMatrix.contract.test` |
| AC-016-06 | Invalid, Expired, Revoked, Inactive and Exhausted screens show the exact §14.1 text and no retry button; Rate limited and Unreachable show the exact text and `Try again` | `MobileUploadPage.screens.test`, `mapStatusResponse.test`, `statusMatrix.contract.test` |
| AC-016-07 | `Take photo` appears only when `allowedContentTypes` contains an `image/*` member; `accept` is the exact MIME list; the camera input has `capture="environment"`; the expiry line is `Expires {date} at {time}.` produced with `Intl.DateTimeFormat` options `{ dateStyle: 'medium' }` and `{ timeStyle: 'short' }`, and the under-5-minutes variant `Expires in {n} minutes.` | `MobileUploadPage.pick.test`, `formatExpiryLine.test` |
| AC-016-08 | Type, size and empty checks use the status response limits and show the exact messages in the fixed order | `pickValidation.test`, `MobileUploadPage.pick.test` |
| AC-016-09 | The upload request is multipart with one `file` field and carries `X-BoldIdp-Upload-Token` and `Idempotency-Key` (a GUID), no `Authorization`, no cookies, no query string; a determinate progress bar updates with the upload; `Cancel` aborts until the last byte | `MobileUploadPage.upload.test`, `MobileUploadPage.review.test`, `reducer.test` |
| AC-016-10 | A retry after a lost response (network error, stall, `5xx`, cancel then resend) reuses the same `Idempotency-Key`; a different file or `Send another document` uses a new one; a replayed `201` shows the normal success screen with the original reference | `MobileUploadPage.retry.test`, `MobileUploadPage.upload.test`, `reducer.test`, `newAttemptKey.test` |
| AC-016-11 | `201` shows `Document sent`, `Reference: {id}` with copy, and the remaining-uses line from the `201` `remainingUses`; `Send another document` appears only when uses remain; an unusable `referenceId` shows `Document received` | `MobileUploadPage.success.test`, `mapUploadResponse.test`, `reducer.test` |
| AC-016-12 | Each of `413`, `415`, `422` (reasons `UNSUPPORTED_FILE_TYPE`, `EMPTY_FILE`, `CORRUPT_FILE`, `MALWARE_DETECTED`, `null`, unrecognised), `429`, `5xx`, network and timeout shows its exact §14.2 message and actions; `401`, `409`, `410` mid-upload show the matching blocked screen | `MobileUploadPage.failures.test`, `mapUploadResponse.test`, `uploadMatrix.contract.test` |
| AC-016-13 | The rate-limit countdown starts from `Retry-After` (default 60 s) and re-enables `Try again` at 0 | `MobileUploadPage.screens.test`, `MobileUploadPage.failures.test`, `retryAfter.test` |
| AC-016-14 | `mobileUploadCopy` contains every key of §16 (and no confirming-step key) and the five rejection sentences | `copy.test` |
| AC-016-15 | Offline shows the offline banner on the `offline` event and removes it on `online` | `MobileUploadPage.screens.test` |
| AC-016-16 | The feature imports none of the forbidden modules and a full happy path contacts only the two upload-link URLs | `importGraph.test`, `noThirdParty.test` |
| AC-016-17 | The feature files contain no colour literal, storage API, `console.` call, anchor element or `dangerouslySetInnerHTML`; the colour diff command prints nothing | `sourceScans016.test`; the recorded diff command output |
| AC-016-18 | `mobileUpload.css` declares touch targets of at least 44 px (primary 48 px) and at least 8 px between stacked buttons | `touchTargetCss.test` (declarations only; rendered layout is HR-16-01) |
| AC-016-19 | Roles, accessible names, `aria-*` states, live-region announcements, focus transitions and keyboard-only completion are present as §13 states, as far as Testing Library can observe them | `a11y.mobileUpload.test` |
| AC-016-20 | Requests use the contract URLs and members; fixtures typed `satisfies` the §9 models; unknown response members are ignored; `Idempotency-Key` is sent only on `POST` | `uploadLink.contract.test` |
| AC-016-21 | `npm run build` and `vitest run` pass with counts recorded; the `mobile-upload` chunk contains no Syncfusion or TanStack code (the `grep` of §21.4 prints nothing); `python .agent/tools/harness.py gate run --lane inner` output is recorded | The recorded command outputs |
| AC-016-22 | The Screen Catalog already contains SCR-020 and the sentence stating that it is not an auth screen and uses the real token-scoped route: `grep -n "SCR-020" openspec/uiux/Screen-Catalog.md` prints the table row and the Scope Rules line | The recorded command output (no edit is needed in this package) |

### 23. Contract gaps found

After the contract amendment. **Resolved** items are closed by the amended contract; **Open** items remain.

| ID | Gap | Status and resolution applied | Confirm with |
|---|---|---|---|
| GAP-016-01 | `GET` behaviour for a non-active link | **Resolved by contract §8.7**: same error codes and statuses; `200` only for Active | n/a |
| GAP-016-02 | Public `error` values | **Resolved by contract §8.7** (`LINK_*`, `FILE_*`, `FILE_REJECTED`, `RATE_LIMITED`; `422` carries `reason`) | n/a |
| GAP-016-03 | No idempotency key; retry could consume a second use | **Resolved by contract §8.7** (`Idempotency-Key`); the former confirming step is removed | n/a |
| GAP-016-04 | CORS for the custom headers and `Retry-After` | **Resolved by contract §8.7 and C-11**; the 60 s default countdown remains a defensive fallback only | n/a |
| GAP-016-05 | Whether `GET` counts toward the rate limit | **Resolved by contract §8.7** (it does) | n/a |
| GAP-016-06 | The SPA host must apply different headers to `/m/upload/*` than to the rest of the app, which serve the same `index.html` | **Open.** Stated as an infrastructure expectation (§7.8) with human review step HR-16-04; propose a host-level path rule | Infrastructure |
| GAP-016-07 | `allowedContentTypes` could include types that iOS cameras produce natively (HEIC) and browsers cannot preview | **Mitigated.** `accept` lists exact MIME types so iOS converts to JPEG; the preview falls back to a file card; contract §8.1 states HEIC and TIFF are not accepted until the platform whitelist adds them; verified by HR-16-01 | Server |
| GAP-016-08 | The issued `url` origin comes from the server and may differ from the SPA origin | **Open.** The page works from whatever origin served it and never rebuilds the URL | Server / Infrastructure |
| GAP-016-09 | Token encoding and length, and exact expiry are not client-verifiable | **Open.** Client accepts `[A-Za-z0-9_-]{32,128}`; it never switches screens on its own clock; the server's `410` decides | Server |
| GAP-016-10 | `remainingUses` semantics in `201` | **Resolved by contract §8.7** (value after this upload) | n/a |
| GAP-016-11 | Whether an `Idempotency-Key` that is not a GUID is accepted | **Open.** The client always sends a lower-case GUID from `crypto.randomUUID()` | Server |

### 24. Definition of Done

- [ ] Every acceptance criterion `AC-016-01` to `AC-016-22` is met and evidenced by its named suite or recorded command output; every suite in §21 maps to a criterion or is marked supplementary
- [ ] The Context Gate reached `CONTEXT READY`; recorded: router param API, root providers and any auth or tenant bootstrap that must be bypassed or hoisted above, the API base-URL constant name, any global analytics or error reporting and how it is disabled for this route, the CSS entry points (whether `reference.css` is global), the lazy chunk file name for the §21.4 command
- [ ] The import-graph, no-leak and source-scan tests pass; no real token appears in source, fixtures or snapshots (fixtures use an obviously fake token such as 43 repeated `A`)
- [ ] Human review steps HR-16-01 to HR-16-05 are performed and recorded, or explicitly recorded as not done (never as passed)
- [ ] `npm run build` and `vitest run` pass with results recorded (TF-08); the §21.4 bundle command output is recorded
- [ ] No existing public contract changed; the Screen Catalog entry SCR-020 is already present
- [ ] Branch `IDP-<ID>`, commit `<ID>: <summary>`, PR title `Feature(<ID>): …`, PR body from `.agent/pr-templates/` as is

### 25. Follow-On Readiness

- CLIENTPKG-013's link panel already displays the URL this page consumes; end-to-end verification (issue a link, open it, upload, see the document in the repository with `sourceKind = MobileUpload`) is HR-16-05 once T-109 and CLIENTPKG-013 are merged.
- A later multi-file or document-scanning enhancement changes only `PickStep`, `ReviewStep` and `uploadFile`; the token, status, idempotency and blocked-screen logic are unaffected.
- Localization: `mobileUploadCopy` can be replaced by a translation resource keyed identically; `typeLabel` and `formatExpiryLine` already use `Intl`.
