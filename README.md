# Bold IDP

Bold IDP is an enterprise Intelligent Document Processing (IDP) platform that enables organizations to automate document-centric business processes using AI-powered document understanding, workflow automation, validation, review, and analytics.

## Overview

Bold IDP provides a modern web-based experience for managing document processing operations across multiple tenants, business units, and departments.

The platform enables users to:

- Upload and manage documents
- Review extracted data
- Validate document information
- Manage approval workflows
- Monitor processing operations
- Configure tenants and users
- View analytics and reports
- Manage platform administration

## Key Features

### Platform Foundation

- Authentication & SSO
- User Management
- Role-Based Access Control (RBAC)
- Tenant Management
- Organization Management
- Audit & Compliance
- Notification Center
- Administration Portal
- Configuration Center

### Core IDP

- Document Ingestion
- OCR Processing
- Document Classification
- Data Extraction
- Validation Engine
- Human Review Workbench
- Workflow Management
- Business Approvals
- Enterprise Integrations
- Analytics & Reporting

## User Roles

### Platform Administration

- Platform Administrator
- Platform Operations
- Platform Support

### Customer Administration

- Tenant Administrator
- Business Administrator

### Business Users

- Processor
- Reviewer
- Approver
- Auditor
- Viewer

## Product Architecture

```text
bold-idp
    │
    ├── Authentication
    ├── Tenant Management
    ├── User Management
    ├── Administration
    ├── Document Processing
    ├── Review Workbench
    ├── Workflow Management
    ├── Analytics
    └── Configuration
```

## Supported Browsers

- Microsoft Edge
- Google Chrome
- Mozilla Firefox
- Safari

## Deployment Model

- Multi-Tenant SaaS
- Private Cloud
- Enterprise Deployment

## Related Repositories

- bold-idp-server
- bold-idp-ai (Future)
- bold-idp-connectors (Future)

## Roadmap

### Phase 0

- Platform Foundation
- Identity & Security
- Tenant Management
- Administration Services

### Phase 1

- Core Intelligent Document Processing
- Workflows
- Integrations
- Reporting

### Future Releases

- AI Copilot
- Conversational Document Search
- Contract Intelligence
- Industry Solution Packs

## Tests and code coverage

### Where the tests are

There is no separate test folder: each test sits next to the file it tests, named `*.test.ts` or `*.test.tsx`
(for example `src/models/failureMapping.ts` and `src/models/failureMapping.test.ts`). Most tests are in
`src/features/review-workspace`, `src/features/schema-management`, `src/modules/integrations`, `src/modules/document-repository`
and `src/services`.

`src/test/setup.ts` is not a test: it is the shared setup that runs before every test (set in `vite.config.ts`).
Tests run with [Vitest](https://vitest.dev) in a `jsdom` browser environment.

### Run the tests

```bash
npm run test:run      # run all tests once
npm test              # watch mode: re-runs tests when files change
npm run local-test    # type check, lint and tests, as before a commit
```

### Code coverage

Coverage uses `@vitest/coverage-v8` (same version as `vitest`). If it is not installed:

```bash
npm install -D @vitest/coverage-v8@2.1.8
```

Run:

```bash
npx vitest run --coverage --coverage.reporter=text --coverage.reporter=html --coverage.reportOnFailure --coverage.include=src/** --coverage.exclude=src/test/** --coverage.exclude=**/*.test.*
```

- The `text` report prints a coverage table in the terminal; the `html` report is written to `coverage/index.html`.
- `--coverage.reportOnFailure` writes the report even when some tests fail (Vitest skips it otherwise).
- The `include` / `exclude` options count only application code, not tests or test setup.
- `coverage/` is generated output; do not commit it.

## License

Copyright © Syncfusion Inc.
All rights reserved.