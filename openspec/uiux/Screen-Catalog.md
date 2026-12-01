# Bold IDP
# Screen Catalog
# UI/UX Screen Inventory

Version: 1.0  
Status: Draft Baseline  
Scope: Bold IDP client repository

---

# 1. Purpose

This document defines the complete screen inventory for the Bold IDP client application.

It is the authoritative screen scope reference for AI-generated UI implementation.

---

# 2. Reference UI Module Structure

The reference UI is organized around the following top-level module groups and submodules:

## 2.1 Work

- Home Dashboard
- Documents
	- Upload
	- Repository
- Processing
	- OCR Viewer
	- Classification
	- Extraction Viewer
	- Processing Status
- Review
	- Review Queue
	- Review Workbench

## 2.2 Connect

- Integrations

## 2.3 Operate

- Monitor
- Analytics

## 2.4 Administration

- Administration Shell
- Users
- Schemas
- AI and LLM
- Roles
- Subscription and usage
- Security log
- IP restrictions
- Data retention

## 2.5 Auth

- Login
- Session Expired

## 2.6 Public

- Mobile Upload (unauthenticated, outside the application shell; token-scoped)

---

# 3. Screen Catalog

| Screen ID | Screen Name | Primary Route Group | Module / Submodule | Experience Type | Primary Permission |
|---|---|---|---|---|---|
| SCR-001 | Login | Auth | Login | Authentication | Public |
| SCR-002 | Session Expired | Auth | Session Expired | Recovery | Public |
| SCR-003 | Home Dashboard | Work | Dashboard | Overview | dashboard.view |
| SCR-004 | Upload | Work | Documents / Upload | Intake | documents.upload |
| SCR-005 | Documents Repository | Work | Documents / Repository | Management | documents.view |
| SCR-006 | OCR Viewer | Work | Processing / OCR Viewer | Workbench | ocr.view |
| SCR-007 | Classification Viewer | Work | Processing / Classification | Decision Support | classification.view |
| SCR-008 | Extraction Viewer | Work | Processing / Extraction Viewer | Workbench | extraction.view |
| SCR-009 | Processing Status | Work | Processing / Status | Monitoring | processing.view |
| SCR-010 | Review Queue | Work | Review / Queue | Queue Management | review.work |
| SCR-011 | Review Workbench | Work | Review / Workbench | Workbench | review.work |
| SCR-012 | Analytics | Operate | Analytics | Insight | analytics.view |
| SCR-013 | Integrations | Connect | Integrations | Administration | Integration.Read to view; Integration.Manage, Integration.Test and Integration.Secret gate the actions (see docs/integrations/Integrations-API-Contract.md section 1.4); the former key `integrations.manage` maps to Integration.Manage |
| SCR-014 | Monitor | Operate | Monitor | Monitoring | monitor.view |
| SCR-015 | Administration | Administration | Administration Shell | Administration Shell | admin.view |
| SCR-016 | User Management | Administration | Users | Administration | users.manage |
| SCR-017 | Tenant Management | Administration | Tenants | Administration | tenants.manage |
| SCR-018 | Security and Audit | Administration | Security / Audit | Administration | security.view |
| SCR-019 | Settings | Administration | Settings | Configuration | settings.manage |
| SCR-020 | Mobile Upload | Public | Mobile Upload | Intake | Public (single-use token in the link) |

---

# 4. Scope Rules

- every implemented screen must appear in this catalog
- every catalog entry must map to a route and permission rule
- workbench screens must use the approved workbench layout
- preview and extraction screens must preserve the document-centric pattern
- administration screens must preserve the tabbed shell pattern used in the reference UI
- auth screens must remain mock-data only in the current client repository
- SCR-020 is the one public screen; it is not an auth screen and uses the real token-scoped upload route (CLIENTPKG-016)
- SCR-013 is specified by `docs/integrations/` and CLIENTPKG-012 to CLIENTPKG-015; the Integrations tabs are SCR-013 sub-views, not separate catalogue entries

---

# 5. Acceptance Criteria

- AI can infer the full application scope from this catalog
- screen naming remains stable across prompts and implementation
- missing screens are treated as specification defects
- module and submodule naming stays aligned with the reference UI shell and page structure