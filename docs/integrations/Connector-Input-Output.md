# Connector input and output

- **Document ID:** REQ-INTEGRATIONS-001-IO
- **Status:** Operator reference for the Integrations tabs
- **Parent:** [Production-Source-Destination-Field-Guide.md](Production-Source-Destination-Field-Guide.md)

Every source and destination card opens a configuration dialog. The dialog stores the values you type and the network-team request as a placeholder. It does not call Microsoft, Google, SAP, Salesforce, S3, or a database. Only **Web upload** and **Local webhook inbox** move a document today.

Secrets are stored as an environment-variable **name**. The dialog never asks for the secret value.

A saved placeholder returns HTTP 201 and a connector id. Status stays `Draft` until the network item is done and a later connector build performs the real call.

## Sources

| Card | What you type | Network-team placeholder | Result you get now | Result after the network item is done |
|---|---|---|---|---|
| Web upload | Nothing. The button opens the upload page. | None | A document id in Documents. File stays in document storage. | Same |
| Batch upload | Batch label, max files, file types | None | Saved source id. Upload of the batch is the same document-upload API. | One document id per accepted file |
| Mobile upload link | Lifetime minutes, max uses, public host | Public host must be reachable by phones | Saved source id and the host you asked to publish | A time-limited link. Each use returns a document id |
| Email inbox | Mailbox, folder, secret variable name, provider host | Outbound HTTPS or IMAP to that host, plus mailbox permission | Saved source id. No mail is read | Each new attachment becomes a document. The same message is not imported twice |
| SharePoint | Tenant id, client id, secret variable name, site URL, drive id, folder | Outbound HTTPS to `login.microsoftonline.com` and `graph.microsoft.com`. Admin consent `Sites.Read.All` | Saved source id. No files are downloaded | New or changed files become documents. A delta cursor is kept |
| OneDrive | Tenant id, client id, secret variable name, drive id, folder. Business application only | Same Graph hosts. Admin consent `Files.Read.All` | The existing OneDrive dialog can fetch when the secret env var is set. Otherwise the card only saves the request | Files copied into document storage and listed in Documents |
| Google Drive | Folder id, impersonated user, secret variable name | Outbound HTTPS to `oauth2.googleapis.com` and `www.googleapis.com`. Domain-wide delegation | Saved source id. No files are downloaded | New files in the folder become documents |
| Dropbox | App key, folder path, refresh-token variable name | Outbound HTTPS to `api.dropboxapi.com` and `content.dropboxapi.com` | Saved source id | New files under the path become documents |
| Watched folder | Folder path, file types | UNC path needs SMB if the API host cannot already see it | Saved source id. The path is not polled yet | New files become documents and can move to an archive folder |
| Network drive | UNC path, username, password variable name | SMB from the API host to the file server | Saved source id | New files on the share become documents |
| SFTP | Host, port, username, remote path, host-key fingerprint, private-key variable | Outbound TCP 22 or the vendor port | Saved source id. No SSH connection is opened | New remote files become documents. A changed host key is rejected |
| Azure Blob | Account URL, container, prefix, secret variable name | Outbound HTTPS to `*.blob.core.windows.net` | Saved source id | New blobs under the prefix become documents |
| Amazon S3 | Bucket, region, prefix, access-key and secret-key variable names | Outbound HTTPS to the regional S3 endpoint | Saved source id | New objects under the prefix become documents |
| Salesforce files | Instance URL, client id, object, secret variable name | Outbound HTTPS to the Salesforce host | Saved source id | New files on that object become documents |
| REST inbound | Partner name, allowed caller, inbound-key variable name | Partner must reach the public API host | Saved source id. The partner cannot post yet | A valid POST returns a document id. A bad key is rejected |
| Inbound webhook | Callback path, signing-secret variable name | Partner must reach that public callback | Saved source id. The callback is not published | A notification with a matching HMAC is accepted. A bad signature is rejected |

## Destinations

| Card | What you type | Network-team placeholder | Result you get now | Result after the network item is done |
|---|---|---|---|---|
| Local webhook inbox | Optional event types. Optional document id | None | Test `Success`. A JSON file under `App_Data/webhook-inbox/{destinationId}/{deliveryId}.json`. No outbound call. The PDF is not copied | Same |
| REST webhook | Receiver URL, event types, signing-secret variable name | Outbound HTTPS to the receiver | Saved destination id. Status stays pending. No POST is sent | HMAC-signed JSON POST. Receiver `2xx` means delivered. Any other result is failed |
| SharePoint | Tenant, client id, site, drive, folder, secret variable name | Graph write permission `Sites.ReadWrite.All` | Saved destination id. No file is uploaded | Graph item id and web URL of the uploaded file |
| SAP | Host, system id, client, archive object, password variable name | TCP to the SAP gateway | Saved destination id. No RFC/HTTP call | SAP archive or document id, or the SAP error text |
| Amazon S3 | Bucket, region, prefix, secret-key variable name | Regional S3 endpoint | Saved destination id. No object is written | Object key and version id |
| Salesforce | Instance URL, object, secret variable name | HTTPS to the Salesforce instance | Saved destination id | Salesforce content id |
| Dynamics | Environment URL, entity, secret variable name | HTTPS to the Dynamics host and Entra login | Saved destination id | Annotation id |
| SQL database | Connection-string variable name, table, column map, host | TCP to the database port | Saved destination id. No SQL is executed | Inserted row key. Unmapped file bytes are not written |
| Data lake | Provider, container or bucket, prefix, format, secret variable name | HTTPS to the object store | Saved destination id | Object path of the JSON payload |
| Analytics platform | Ingest URL, dataset, field map, API-key variable name | HTTPS to the vendor ingest host | Saved destination id. No vendor call | Vendor batch id. File bytes are not sent |

## Local inbox JSON

```json
{
  "eventType": "document.approved",
  "documentId": "the-id-you-pasted",
  "destinationId": "the-destination-id",
  "data": { "source": "web-upload" }
}
```

Read it back with `GET /api/v1/integrations/destinations/{id}/inbox`.

## What is intentionally not done

Saving a SharePoint, email, SFTP, SAP, SQL, or external webhook card does not open a socket and does not prove the network path. The saved `networkTeamRequest` text is the ticket the network team fulfills. Delivery of those types returns a not-implemented result until that connector is built.
