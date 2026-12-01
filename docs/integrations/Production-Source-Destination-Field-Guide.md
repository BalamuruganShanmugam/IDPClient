# Production source and destination field guide

- **Document ID:** REQ-INTEGRATIONS-001-FIELD-GUIDE
- **Status:** Production reference for Phase 1 connection forms
- **Parent:** [Integrations-Connector-Config-Schemas.md](Integrations-Connector-Config-Schemas.md), [Integrations-API-Contract.md](Integrations-API-Contract.md)
- **Audience:** operators filling a source or destination, and engineers wiring the form

This document answers two questions for every connector: how comparable IDP products ingest and export documents, and exactly which values a production operator must fill in Bold IDP.

Normative field names, validation, and disabled Phase 1 modes remain in the connector schema. This guide is the operator-facing fill sheet.

## 1. How competitors do sources and destinations

### 1.1 ABBYY Vantage

ABBYY Vantage treats ingestion and export as skill inputs and outputs around a document skill, not as a single "Sources tab" product.

| Pattern | What the operator configures | What the network team is asked for |
|---|---|---|
| Manual / API input | A skill is called with a file (portal upload or REST transaction) | Nothing beyond the Vantage endpoint itself |
| Email input skill | Mailbox address, folder, poll interval, allowed attachments | Mailbox access and often a connector credential |
| SharePoint / cloud storage input | Site or library, folder, app registration or connector account | Graph or storage permissions, firewall to Microsoft 365 |
| Export skill | Target system (SharePoint, file share, database, REST, email) plus a field map | Target credentials and outbound allow-list |
| Human review | Low-confidence documents stop in a review station before export | None |

Production shape: **capture anywhere → classify/extract → review exceptions → export mapped fields**. Cloud connectors are prebuilt; the operator still supplies tenant, site, folder, and a secret. File upload and the skill REST API are the paths that do not need a storage-network change.

### 1.2 UiPath IXP / Document Understanding

UiPath splits the same job across the platform rather than one connector screen.

| Pattern | What the operator configures | What the network team is asked for |
|---|---|---|
| Build upload | Drag-and-drop sample files into the project | None |
| Storage bucket | Orchestrator bucket name and a robot asset | Bucket already reachable by the robot |
| Integration Service connector | Connection (OAuth or API key) to Drive, SharePoint, Outlook, Box, Dropbox | Customer admin consent |
| Queue / robot trigger | A process reads a folder, mailbox, or API and creates Document Understanding transactions | Whatever the robot host can already reach |
| Action Center | Human validation before the process continues | None |
| Export | The same robot writes to a queue, Data Service, SQL, SharePoint, or an HTTP request | Outbound access from the robot, not from the IDP UI |

Production shape: **connector or robot collects the file → digitize/classify/extract → Action Center for exceptions → robot or webhook delivers the result**. The simplest production trial is always a manual upload plus an HTTP callback the operator controls.

### 1.3 What Bold IDP should match

| Competitor idea | Bold IDP equivalent | Phase 1 trial without a network change |
|---|---|---|
| Portal / sample upload | `web-upload` source + `POST /api/v1/documents/upload` | Yes — use this |
| Watched mailbox / drive | Email, SharePoint, OneDrive, Google Drive, SFTP, blob, S3 | No — app registration or firewall |
| Robot-reachable folder | `shared-folder` / `network-drive` | Only if the API process can already see the path |
| Export skill / HTTP request | Local webhook inbox, then external `webhook` | Local inbox: yes. External URL: outbound allow-list |
| Action Center | Review queue already in the product | Yes |

## 2. Rules for every connection form

1. Secrets are never typed into configuration JSON. The form stores an **environment variable name**. The server reads the value.
2. `accountType=Personal`, `authMode=Delegated`, and other deferred modes are shown disabled and rejected with `400`.
3. A connection test must not download document content and must not send business data.
4. Every ingested file records `sourceConnectorId`, `sourceExternalId`, `sourceExternalVersion`, and `sourceLocation`.
5. A repeated content hash in the same tenant is a duplicate, not a second document.
6. Destinations receive mapped fields only. Unmapped extracted fields are not sent.

## 3. Sources — what to fill

### 3.1 Web upload (`web-upload`) — trial source

No credential. No firewall change. Built-in source is provisioned for the tenant.

| Field | Required | Example | Where the value comes from |
|---|---|---|---|
| `maxFilesPerRequest` | No (default 20) | `20` | Operator choice, 1–50 |
| `maxFileSizeMb` | No (default 50) | `50` | Operator choice, 1–100 |
| `fileTypes` | No | `pdf, docx, png, jpg, jpeg` | Platform whitelist |

**Try it:** upload a PDF in Documents, or `POST /api/v1/documents/upload` with form field `document`.

### 3.2 Batch upload (`batch-upload`)

| Field | Required | Example | Source of the value |
|---|---|---|---|
| `maxFilesPerRequest` | No | `50` | Operator |
| `maxFileSizeMb` | No | `50` | Operator |
| `fileTypes` | No | `pdf,docx` | Operator |
| `archiveAfterUpload` | No | `true` | Operator |
| `batchLabel` | No | `AP-2026-04` | Operator |

No secret. Same session as web upload. Network team: none.

### 3.3 Mobile upload (`mobile-upload`)

| Field | Required | Example | Source of the value |
|---|---|---|---|
| `linkTtlMinutes` | No | `60` | Operator |
| `maxUses` | No | `1` | Operator |
| `fileTypes` | No | `pdf,jpg,jpeg,png` | Operator |
| `maxFileSizeMb` | No | `25` | Operator |

No long-lived secret. The platform issues a scoped upload token. Network team: the public upload host must already be reachable by phones; no new firewall rule if the app URL already is.

### 3.4 SharePoint (`sharepoint`)

| Field | Required | Example | Source of the value |
|---|---|---|---|
| `directoryTenantId` | Yes | tenant GUID or `contoso.onmicrosoft.com` | Entra → Overview |
| `clientId` | Yes | app registration GUID | Entra → App registrations → Overview |
| `secretVariableName` | Yes | `SHAREPOINT_CLIENT_SECRET` | Env var holding the client secret value |
| `siteUrl` or site id | Yes | `https://contoso.sharepoint.com/sites/ap` | SharePoint site URL |
| `driveId` or library | Yes | Graph drive id | `GET /sites/{id}/drives` → `id` |
| `folderPath` | Yes* | `/Invoices` | Library folder |
| `authMode` | No | `Application` | Phase 1 only |
| `includeSubfolders` | No | `false` | Operator |
| `fileTypes` | No | `pdf,docx` | Operator |
| `scheduleMinutes` | No | `15` | Operator |

Network team: outbound HTTPS to `login.microsoftonline.com` and `graph.microsoft.com`. Admin: application permission `Sites.Read.All` (or `Files.Read.All`) and admin consent.

### 3.5 OneDrive (`onedrive`)

| Field | Required | Example | Source of the value |
|---|---|---|---|
| `directoryTenantId` | Yes | tenant GUID | Entra → Overview |
| `clientId` | Yes | app GUID | App registration |
| `secretVariableName` / `credentialPath` | Yes | `ONEDRIVE_CLIENT_SECRET` | Env var **name**, not the secret |
| `driveId` | Yes | `b!…` | `GET /users/{upn}/drive` → `id` |
| `accountType` | No | `Business` | Personal is rejected |
| `authMode` | No | `Application` | Delegated is rejected |
| `folderPath` | Yes* when not an external share | `/Invoices` | Folder in that drive |
| `folderItemId` | Yes* when `externalShare=true` | Graph item id | Sharing invitation |
| `externalShare` | No | `false` | Operator |
| `includeSubfolders`, `maxDepth`, `fileTypes`, `fileNameFilter`, `maxFileSizeMb`, `scheduleMinutes`, `maxItemsPerRun` | No | see schema defaults | Operator |

Setup steps: [OneDrive-Phase1-Connection-Setup.md](OneDrive-Phase1-Connection-Setup.md).

### 3.6 Google Drive (`google-drive`)

| Field | Required | Example | Source of the value |
|---|---|---|---|
| `secretVariableName` | Yes | `GDRIVE_SA_JSON` | Env var containing the service-account JSON |
| `folderId` | Yes | Drive folder id from the folder URL | Google Drive URL `folders/{id}` |
| `impersonateUser` | Yes* | `ap@contoso.com` | Workspace user the service account impersonates |
| `fileTypes` | No | `pdf,docx` | Operator |
| `scheduleMinutes` | No | `15` | Operator |

Network team: outbound HTTPS to `oauth2.googleapis.com` and `www.googleapis.com`. Admin: domain-wide delegation for the Drive read scope. OAuth authorization-code mode is deferred.

### 3.7 Shared folder (`shared-folder`)

| Field | Required | Example | Source of the value |
|---|---|---|---|
| `folderPath` | Yes | `/var/idp/inbox` or `\\files\ap\inbox` | Path the **API process** can read |
| `includeSubfolders` | No | `false` | Operator |
| `fileTypes` | No | `pdf,docx,png,jpg,jpeg` | Operator |
| `scheduleMinutes` | No | `5` | Operator |
| `moveToArchive` | No | `true` | Operator |

No extra credential when the service identity can already read the path. If the path is a UNC share the host cannot see, this is a network-team item — do not use it for the first production trial.

### 3.8 Network drive (`network-drive`)

| Field | Required | Example | Source of the value |
|---|---|---|---|
| `uncPath` | Yes | `\\fileserver\share\inbox` | Storage team |
| `authMode` | No | `Integrated` | Use explicit credentials only if the service account cannot access the share |
| `username` | Yes* | `CONTOSO\idp-svc` | Identity team |
| `secretVariableName` | Yes* | `NETWORK_DRIVE_PASSWORD` | Env var name |
| `fileTypes`, `scheduleMinutes` | No | defaults | Operator |

Network team: SMB from the API host to the file server, plus a service account. Not a zero-permission trial.

### 3.9 SFTP (`sftp`)

| Field | Required | Example | Source of the value |
|---|---|---|---|
| `host` | Yes | `sftp.vendor.com` | Vendor |
| `port` | No | `22` | Vendor |
| `username` | Yes | `idp-pull` | Vendor |
| `privateKeyVariableName` | Yes (default mode) | `SFTP_PRIVATE_KEY` | Env var containing the PEM key |
| `hostKeyFingerprint` | Yes | `SHA256:…` | First connection, pinned |
| `remotePath` | Yes | `/outbound/invoices` | Vendor |
| `fileTypes`, `scheduleMinutes` | No | defaults | Operator |

Network team: outbound TCP 22 (or the vendor port) and a firewall rule. Not a zero-permission trial.

### 3.10 Azure Blob (`azure-blob`)

| Field | Required | Example | Source of the value |
|---|---|---|---|
| `accountUrl` | Yes | `https://apdocs.blob.core.windows.net` | Azure portal |
| `container` | Yes | `inbound` | Storage account |
| `prefix` | No | `invoices/` | Operator |
| `authMode` | No | `ManagedIdentity` | Prefer this in Azure |
| `secretVariableName` | Yes* for service principal | `AZURE_BLOB_SECRET` | Env var name |

Network team: outbound HTTPS to `*.blob.core.windows.net` unless the app already runs in that Azure network.

### 3.11 Amazon S3 (`amazon-s3`)

| Field | Required | Example | Source of the value |
|---|---|---|---|
| `bucket` | Yes | `contoso-idp-inbound` | AWS console |
| `region` | Yes | `us-east-1` | Bucket region |
| `prefix` | No | `inbox/` | Operator |
| `authMode` | No | `IamRole` | Prefer a role on the host |
| `accessKeyVariableName` | Yes* for access-key mode | `AWS_ACCESS_KEY_ID` | Env var name |
| `secretKeyVariableName` | Yes* | `AWS_SECRET_ACCESS_KEY` | Env var name |

Network team: outbound HTTPS to the regional S3 endpoint.

## 4. Destinations — what to fill

### 4.1 Local webhook inbox — trial destination

No credential. No outbound call. No firewall change.

The server writes the delivery envelope as JSON under the API content root:

`App_Data/webhook-inbox/{destinationId}/{deliveryId}.json`

| Field | Required | Example | Notes |
|---|---|---|---|
| Destination name | Yes | `Local trial inbox` | Any unique name |
| Destination type | Yes | `RESTWebhook` | Enum value on the current API |
| Auth method | Yes | `None` | |
| Credential reference | Yes | `EnvironmentVariable` | No secret is read |
| Credential path | No | empty | |
| Delivery mode | Yes | `Manual` | Not `Push` — that value is not in the API enum |
| `mode` | Yes | `local-inbox` | Selects the local writer |
| `eventTypes` | No | `["document.approved"]` | |

**Try it:** create the destination, `POST /api/v1/integrations/destinations/{id}/test-connection`, then `POST /api/v1/integrations/destinations/{id}/deliver` with one or more document ids. Open the JSON file or `GET /api/v1/integrations/destinations/{id}/inbox`.

### 4.2 REST API (`rest-api`)

| Field | Required | Example | Source of the value |
|---|---|---|---|
| `url` | Yes | `https://erp.example.com/idp/documents` | Target system owner |
| `method` | No | `POST` | Target contract |
| `authMode` | Yes | `None` or `Bearer` or `ApiKey` or `Basic` or `OAuthClientCredentials` | Target |
| `tokenVariableName` / API key variable | Yes* | `ERP_BEARER_TOKEN` | Env var name |
| `timeoutSeconds` | No | `30` | Operator |
| `documentTypes` | No | `["Invoice"]` | Empty = all types |
| `mapping` | Yes for data-bearing events | `{ "invoiceNumber": "fields.invoiceNumber" }` | Target field names |

Network team: outbound HTTPS to that host. Use the local inbox instead when you only need to prove delivery.

### 4.3 Webhook (`webhook`)

| Field | Required | Example | Source of the value |
|---|---|---|---|
| `url` | Yes | `https://erp.example.com/idp/webhook` | Receiver owner |
| `secretVariableName` | Yes | `WEBHOOK_SIGNING_SECRET` | Env var; receiver verifies HMAC |
| `eventTypes` | No | `document.approved` | Operator |
| `timeoutSeconds` | No | `30` | Operator |
| `allowInsecureHttp` | No | `false` | Admin override only, with a reason |
| `mapping` | No | `{}` | Required when the event carries extracted data |

Signature: `X-BoldIdp-Signature: v1=hex(HMAC-SHA256(secret, timestamp + "." + rawBody))`.

Network team: outbound HTTPS to the receiver. Not required for the local inbox trial.

### 4.4 SQL database (`sql-database`)

| Field | Required | Example | Source of the value |
|---|---|---|---|
| `connectionStringVariableName` | Yes | `IDP_SQL_CONNECTION` | Env var name |
| `table` | Yes | `idp.ApprovedDocuments` | DBA |
| `mapping` | Yes | column map | DBA + process owner |
| `dryRun` | No | `true` for the first test | Operator |

Network team: TCP to the database port from the API host. Not a zero-permission trial.

### 4.5 Data lake (`data-lake`)

| Field | Required | Example | Source of the value |
|---|---|---|---|
| `provider` | Yes | `s3` or `azure-blob` | Platform team |
| `containerOrBucket` | Yes | `idp-approved` | Storage team |
| `prefix` | No | `approved/` | Operator |
| `format` | No | `json` | Operator |
| credential role | Yes* | IAM role preferred | Cloud admin |

Network team: outbound HTTPS to the object store.

### 4.6 Analytics platform (`analytics-platform`)

| Field | Required | Example | Source of the value |
|---|---|---|---|
| `endpoint` | Yes | vendor ingest URL | Vendor |
| `secretVariableName` | Yes | `ANALYTICS_API_KEY` | Env var name |
| `dataset` | Yes | `idp_documents` | Vendor |
| `mapping` | Yes | field map | Operator |

Network team: outbound HTTPS to the vendor.

## 5. Production trial that needs no network-team ticket

Use only these two:

1. **Source — web upload.** Leave limits at the defaults. Upload a PDF from the Documents page or the upload API. Confirm the document appears in the inbox.
2. **Destination — local webhook inbox.** Create a `RESTWebhook` destination with `{"mode":"local-inbox"}`, auth `None`, empty credential path. Run test connection (must succeed). Deliver one uploaded document id. Confirm a JSON envelope exists in the inbox.

Do not use SharePoint, OneDrive, Google Drive, SFTP, S3, Azure Blob, SQL, or an external webhook URL for this trial. Each of those needs either an app consent, a secret, or an outbound firewall rule.

## 6. Acceptance for the trial pair

| Check | Pass |
|---|---|
| Upload of a PDF under 50 MB | Document id returned and listed |
| Upload of `.exe` or empty file | Rejected, no document stored |
| Same file uploaded twice | Second call reported as duplicate |
| Local inbox test connection | `Success`, inbox directory writable |
| Manual delivery of that document id | One JSON file, `eventType=document.approved`, file name and document id present, no file bytes in the payload |
| External URL left blank | No outbound HTTP call |
