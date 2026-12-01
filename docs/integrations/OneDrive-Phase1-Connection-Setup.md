# OneDrive Phase 1 Connection Setup

This guide explains how to fill in the OneDrive connection fields used by the Phase 1 app-only flow.

It is a companion to [Integrations-Connector-Config-Schemas.md](Integrations-Connector-Config-Schemas.md#75-onedrive-onedrive) and reflects the current server behavior:

- `accountType = Business` only
- `authMode = Application` only
- delegated and personal modes are rejected
- the client secret is read from a server environment variable named in `CredentialPath`

## Required values

| Field | What to enter | Where to get it |
|---|---|---|
| `directoryTenantId` | Microsoft Entra tenant ID, or the tenant primary domain | Microsoft Entra admin center → **Overview** |
| `clientId` | Application (client) ID of the app registration | Microsoft Entra admin center → **App registrations** → your app → **Overview** |
| `credentialPath` | Name of an environment variable that contains the client secret value | Your server environment, secret manager, or deployment pipeline |
| `driveId` | Microsoft Graph drive ID for the OneDrive or SharePoint document library | Microsoft Graph `drive.id` |

## Optional values

| Field | What to enter | Notes |
|---|---|---|
| `folderPath` | A path such as `/Shared Documents/Invoices` | Use when reading a folder inside the drive |
| `folderItemId` | A Graph folder item ID | Use for external-share scenarios when a folder item ID is available |
| `externalShare` | `false` for a normal drive, `true` for a shared folder from another tenant | Leave `false` unless you are configuring an external share |

## Phase 1 defaults

Use these values unless you have a specific reason to change them:

| Field | Value |
|---|---|
| `accountType` | `Business` |
| `authMode` | `Application` |
| `externalShare` | `false` |

## How to get each value

### 1) Tenant ID

Go to the Microsoft Entra admin center, open your tenant, and copy the **Tenant ID** from the Overview page.

If your setup uses a verified primary domain instead of the GUID, enter that domain in `directoryTenantId`.

### 2) Client ID

Create or open an app registration:

1. Microsoft Entra admin center
2. **App registrations**
3. Select the app you want to use
4. Copy **Application (client) ID**

That value goes into `clientId`.

### 3) Client secret

Create a client secret for the app registration:

1. **App registrations** → your app
2. **Certificates & secrets**
3. **New client secret**
4. Copy the **secret value** immediately

Do not paste the secret value into `credentialPath`.

Instead:

- store the secret value in the server environment as an environment variable
- put the environment variable name into `credentialPath`

Example:

- environment variable name: `ONEDRIVE_CLIENT_SECRET`
- `credentialPath`: `ONEDRIVE_CLIENT_SECRET`

### 4) Drive ID

The `driveId` is the Graph drive identifier for the storage location you want to read.

Common Graph lookups:

- User OneDrive for Business:
  - `GET /v1.0/users/{userPrincipalName}/drive`
- SharePoint document library:
  - `GET /v1.0/sites/{site-id}/drives`

The response includes an `id` field. That `id` is the `driveId`.

## Permissions

For the app-only Phase 1 flow, the app registration should have application permissions such as:

- `Files.Read.All`
- `Sites.Read.All`

Grant **admin consent** after adding the permissions.

## Example configuration

```json
{
  "directoryTenantId": "11111111-2222-3333-4444-555555555555",
  "clientId": "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
  "credentialPath": "ONEDRIVE_CLIENT_SECRET",
  "driveId": "b!xYz123exampleDriveId",
  "accountType": "Business",
  "authMode": "Application",
  "folderPath": "/Shared Documents/Invoices",
  "externalShare": false
}
```

## Quick checklist

- [ ] App registration exists
- [ ] Application permissions added
- [ ] Admin consent granted
- [ ] Client secret created and stored in an environment variable
- [ ] Tenant ID copied
- [ ] Client ID copied
- [ ] Drive ID copied from Microsoft Graph
- [ ] `accountType` set to `Business`
- [ ] `authMode` set to `Application`
