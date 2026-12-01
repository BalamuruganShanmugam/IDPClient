# Mock Data Contract

## Authentication

```json
{
  "userId": "1",
  "userName": "Demo User",
  "role": "TenantAdmin",
  "tenantId": "demo",
  "tenantName": "Demo Tenant"
}
```

## OCR Result

```json
{
  "documentId": "INV001",
  "status": "Completed",
  "confidence": 95,
  "rawText": "..."
}
```

## Extraction Result

```json
{
  "documentId": "INV001",
  "vendorName": "Northwind",
  "invoiceNumber": "INV-1001",
  "invoiceDate": "2026-10-11",
  "totalAmount": 4500,
  "currency": "USD",
  "confidence": 96
}
```

## Processing Status

```json
{
  "documentId": "INV001",
  "currentStage": "Extraction",
  "status": "In Progress",
  "progress": 75
}
```

## Dashboard Summary

```json
{
  "recentDocuments": 5,
  "processingDocuments": 2,
  "completedDocuments": 18,
  "failedDocuments": 1
}
```
