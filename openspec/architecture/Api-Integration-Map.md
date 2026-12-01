# Bold IDP
# API Integration Map
# Client-to-Server Web API Contract Overview

Version: 1.0  
Status: Draft Baseline  
Repository: bold-idp  
Purpose: Define the base URL convention and the client-side Web API route structure used by the Bold IDP frontend service layer.

---

# 1. Purpose

This specification defines the shared API integration pattern for the client application.

The frontend shall call backend APIs only through the service layer and shall use a single configurable domain base URL for all environment-specific requests.

---

# 2. Base URL Convention

The client shall resolve the external API domain from environment variables in this order:

1. VITE_BOLD_IDP_API_BASE_URL
2. VITE_BOLD_IDP_SERVER_URL
3. https://localhost:56432/ as the local development default when no environment override is present

The resolved value shall be treated as the domain base URL and the service layer shall append the versioned API path prefix.

## Example

- Base domain: https://localhost:56432/
- API prefix: /api/v1
- Final request URL example: https://localhost:56432/api/v1/documents/upload

---

# 3. Shared Route Structure

All client actions shall use the following versioned route family:

- /api/v1/auth/*
- /api/v1/tenants/*
- /api/v1/documents/*
- /api/v1/processing/*
- /api/v1/review/*
- /api/v1/analytics/*
- /api/v1/monitor/*
- /api/v1/admin/*

The frontend must not place fetch calls directly inside pages when a service abstraction exists.

---

# 4. Action Mapping

## 4.1 Authentication Actions

| Action | Method | Path |
|---|---|---|
| Login | POST | /api/v1/auth/login |
| Logout | POST | /api/v1/auth/logout |
| Session restore | GET | /api/v1/auth/session |
| Forgot password | POST | /api/v1/auth/forgot-password |
| Reset password | POST | /api/v1/auth/reset-password |

## 4.2 Tenant Actions

| Action | Method | Path |
|---|---|---|
| Current tenant | GET | /api/v1/tenants/current |
| Tenant detail | GET | /api/v1/tenants/{tenantId} |
| Tenant dashboard | GET | /api/v1/tenants/dashboard |

## 4.3 Document Actions

| Action | Method | Path |
|---|---|---|
| Repository list | GET | /api/v1/documents |
| Upload document | POST | /api/v1/documents/upload |
| Document detail | GET | /api/v1/documents/{documentId} |
| Repository view | GET | /api/v1/documents/repository |
| Recent documents | GET | /api/v1/documents/recent |

## 4.4 Processing Actions

| Action | Method | Path |
|---|---|---|
| OCR view | GET | /api/v1/processing/ocr |
| Extraction view | GET | /api/v1/processing/extraction |
| Processing stages | GET | /api/v1/processing/stages |

## 4.5 Review Actions

| Action | Method | Path |
|---|---|---|
| Review queue | GET | /api/v1/review/queue |
| Review workbench | GET | /api/v1/review/workbench |
| Review approvals | POST | /api/v1/review/approvals |

## 4.6 Analytics and Admin Actions

| Action | Method | Path |
|---|---|---|
| Analytics summary (Home and Analytics KPIs, `range=7d\|30d`) | GET | /api/v1/analytics/summary |
| Analytics time series (`metric=documents\|stp\|throughput\|queue\|duration`, `range=6h\|7d\|30d`, `interval=hour\|day`) | GET | /api/v1/analytics/timeseries |
| Most corrected fields (`range`, `top`) | GET | /api/v1/analytics/corrections |
| Documents by source (`range`) | GET | /api/v1/analytics/sources |
| Pipeline right now | GET | /api/v1/monitor/pipeline |
| Monitor overview per schema | GET | /api/v1/monitor/overview |
| Error log (`q`, `level`, `schema`, `from`, `to`, `page`, `pageSize`; `format=csv`) | GET | /api/v1/monitor/errors |
| Monitor transactions (`stage`, `schema`, `status`, `from`, `to`) | GET | /api/v1/documents |
| Admin summary | GET | /api/v1/admin/summary |
| Admin health | GET | /api/v1/admin/health |

---

# 5. Client Behavior Rules

- Pages shall call service functions, not fetch directly.
- Service functions shall use the shared API client wrapper.
- The upload flow shall always issue the multipart upload request before any local fallback path is used.
- The upload multipart payload shall include the required Document file field expected by the server contract.
- The upload multipart payload shall include TenantId and UserId using the authenticated client identity model, even in mock mode.
- When the API is not configured, the client may use mock data for local development.
- When the API is configured, the service layer shall prefer the external API response and synchronize client cache state where required.

---

# 6. Related Specifications

- openspec/architecture/Architecture-Principles.md
- openspec/architecture/Api-Mock-Contract-List.md
- openspec/catalogs/Phase-1-Module-Catalog.md
- openspec/workpackages/phase1/WP-101-Phase-1-Module-Implementation-Roadmap.md
- openspec/workpackages/phase1/WP-102-Upload-Module.md
