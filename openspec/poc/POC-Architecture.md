# Bold IDP POC Architecture

## Frontend Stack

- React
- TypeScript
- Redux Toolkit
- React Router
- React Hook Form
- Zod
- Syncfusion Components

## Mock Service Layer

- Authentication Service
- Upload Service
- OCR Service
- Extraction Service
- Processing Status Service
- Dashboard Service

## Data Source

- Mock JSON files
- Local fixtures
- In-memory state for prototype flows

## Architecture Principles

- Keep pages route-oriented and thin
- Use service abstractions for data access
- Keep mock data isolated from future server contracts
- Preserve tenant-aware and role-aware UI behavior
- Keep the POC replaceable with bold-idp-server APIs later

## Future Transition

Replace mock services with bold-idp-server APIs without changing the primary frontend flow or page structure.
