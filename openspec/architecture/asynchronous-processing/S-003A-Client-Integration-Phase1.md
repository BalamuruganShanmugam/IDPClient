# S-003A Client Integration - Phase 1 (High Priority)
## Enterprise IDP Asynchronous Processing Client Integration

---

# Objective

Integrate the client application with the newly implemented S-003A Asynchronous Processing architecture.

The client must become lifecycle-aware and support documents moving through processing stages before becoming available for review.

This implementation ensures that all user-facing modules correctly reflect the asynchronous document processing lifecycle.

---

# Business Context

## Previous Workflow

```text
Upload
↓
Classification
↓
Extraction
↓
Upload Completes
↓
Open Review Workspace
```

Users could immediately access the Review Workspace after upload.

---

## New Asynchronous Workflow

```text
Upload
↓
Queued
↓
Classification Processing
↓
Extraction Processing
↓
ReviewRequired
↓
Open Review Workspace
```

Documents are no longer immediately available for review.

The client must support this lifecycle.

---

# Scope

This phase introduces:

```text
Upload Status Awareness

Repository Status Display

Status Polling

Lifecycle Validation

Processing Experience

Review Activation
```

---

# Out of Scope

Do NOT implement:

```text
Review Workflow

Approval

Rejection

Field Validation

Review Queue

Audit History

Schema Designer

Rules Engine

Decision Engine
```

These belong to later phases.

---

# Lifecycle Model

## Supported Business States

```text
Queued

Processing

ReviewRequired

Approved

Completed

Failed
```

---

## Supported Processing Stages

```text
Queued

ClassificationProcessing

ExtractionProcessing

ExtractionCompleted
```

---

# Processing Progress Mapping

Use backend values whenever available.

Default mapping:

```text
Queued                     0%

ClassificationProcessing  50%

ExtractionProcessing      75%

ReviewRequired           100%
```

---

# Phase 1 Architecture

```text
Upload
↓
Upload Success Screen

↓

Repository
↓
Status Tracking
↓
Progress Tracking

↓

Review Workspace
↓
Lifecycle Validation
↓
Processing Screen

↓

ReviewRequired

↓

Workspace Activation
```

---

# Step 1 - Upload Success State

## Objective

Replace the synchronous upload completion experience with an asynchronous processing experience.

---

# Components

```text
Upload Success Screen

Processing Started Message

Upload Response Handling
```

---

# Required Behavior

Current:

```text
Upload Success
↓
Open Review
```

New:

```text
Upload Success
↓
Show Queued Status
↓
Navigate To Repository
```

---

# Upload Success Message

Display:

```text
Document uploaded successfully.

Processing started in the background.
```

---

# Upload Summary

Display:

```text
Document Name

Status

Current Stage

Progress
```

Example:

```text
InsuranceClaim.pdf

Queued

Queued

0%
```

---

# Upload Response Contract

Support:

```json
{
    "documentId": "a6ddab0d-7cb8-4fe5-bccc-66160d3a82d5",
    "status": "Queued",
    "documentStatus": "Queued",
    "currentStage": "Queued",
    "progress": 0
}
```

---

# Navigation Rules

Do NOT:

```text
Automatically Open Review Workspace
```

Preferred:

```text
Navigate To Repository
```

or

```text
Stay On Upload Success Screen
```

---

# Acceptance Criteria

✅ Upload success state implemented

✅ Async upload response supported

✅ Processing-started message displayed

✅ No automatic review navigation

---

# Step 2 - Create Document Status Models

## Objective

Create shared lifecycle models used throughout the application.

---

# Components

```text
DocumentStatusDto

ProcessingStatusDto

LifecycleState
```

---

# DocumentStatusDto

Purpose:

```text
Document Lifecycle Tracking
```

Properties:

```text
DocumentId

Status

CurrentStage

Progress

LastUpdatedUtc
```

---

# ProcessingStatusDto

Purpose:

```text
Background Processing Tracking
```

Properties:

```text
JobId

DocumentId

Status

CurrentStage

Progress

CreatedAtUtc

LastUpdatedUtc
```

---

# LifecycleState

Supported values:

```text
Queued

Processing

ReviewRequired

Approved

Completed

Failed
```

---

# Acceptance Criteria

✅ Shared DTOs created

✅ Lifecycle model standardized

✅ Reusable across Repository and Review Workspace

---

# Step 3 - Create Status API Services

## Objective

Centralize lifecycle API communication.

---

# Components

```text
DocumentStatusService

ProcessingStatusService
```

---

# DocumentStatusService

Endpoint:

```http
GET /api/v1/documents/{documentId}/status
```

Responsibilities:

```text
Retrieve Document Status

Retrieve Current Stage

Retrieve Progress
```

---

# ProcessingStatusService

Endpoint:

```http
GET /api/v1/processing/jobs/{jobId}/progress
```

Responsibilities:

```text
Retrieve Job Status

Retrieve Processing Progress

Retrieve Stage Information
```

---

# Acceptance Criteria

✅ Services created

✅ API integration centralized

✅ Shared service layer established

---

# Step 4 - Create Status Query Hooks

## Objective

Provide reusable lifecycle-aware React Query hooks.

---

# Components

```text
useDocumentStatusQuery

useProcessingStatusQuery
```

---

# Requirements

Support:

```text
Polling

Caching

Manual Refresh

Error Handling

State Synchronization
```

---

# Polling Interval

Default:

```text
5000ms
```

---

# Query States

Support:

```text
Loading

Success

Error

Refreshing
```

---

# Acceptance Criteria

✅ Query hooks implemented

✅ Polling supported

✅ React Query integration completed

---

# Step 5 - Repository Status Display Integration

## Objective

Make Repository lifecycle-aware.

---

# Components

```text
Status Badges

Processing Indicators
```

---

# Supported Statuses

```text
Queued

Processing

ReviewRequired

Approved

Completed

Failed
```

---

# Badge Colors

Queued:

```text
Gray
```

---

Processing:

```text
Blue
```

---

Needs Review:

```text
Orange
```

---

Approved:

```text
Green
```

---

Completed:

```text
Green
```

---

Failed:

```text
Red
```

---

# Acceptance Criteria

✅ Repository displays document status

✅ Status badges implemented

✅ Lifecycle visibility established

---

# Step 6 - Repository Progress Display

## Objective

Visualize processing lifecycle progression.

---

# Components

```text
Progress Percentage

Stage Rendering
```

---

# Supported Stages

```text
Queued

ClassificationProcessing

ExtractionProcessing

ExtractionCompleted
```

---

# Sample Rendering

```text
Processing

Classification Processing

50%
```

---

```text
Processing

Extraction Processing

75%
```

---

```text
Needs Review

Extraction Completed

100%
```

---

# Backend Alignment Rule

Always use:

```text
currentStage
```

returned by backend.

Do not hardcode stage names.

---

# Acceptance Criteria

✅ Progress percentage rendered

✅ Current stage rendered

✅ Backend-driven stage display implemented

---

# Step 7 - Repository Auto Refresh

## Objective

Keep Repository synchronized with server-side processing.

---

# Components

```text
Polling

Synchronization
```

---

# Refresh Rules

Poll every:

```text
5 Seconds
```

while status:

```text
Queued

Processing
```

---

# Stop Polling

When status becomes:

```text
ReviewRequired

Approved

Completed

Failed
```

---

# Acceptance Criteria

✅ Polling implemented

✅ Repository automatically updates

✅ No manual refresh required

---

# Step 8 - Review Button Lifecycle Control

## Objective

Prevent users from entering review before processing completes.

---

# Components

```text
Enable/Disable Logic
```

---

# Disable Review

For:

```text
Queued

Processing
```

---

# Enable Review

For:

```text
ReviewRequired
```

only.

---

# User Feedback

Display:

```text
Document is still processing.
```

when review is unavailable.

---

# Acceptance Criteria

✅ Review button disabled while processing

✅ Review button enabled when review-ready

---

# Step 9 - Review Workspace Lifecycle Validation

## Objective

Prevent invalid workspace access.

---

# Components

```text
Access Control

Lifecycle Verification
```

---

# Allowed

```text
ReviewRequired
```

---

# Blocked

```text
Queued

Processing

Failed
```

---

# Validation Flow

```text
Open Workspace
↓
Check Status
↓
Allow Access OR Show Processing Screen
```

---

# Acceptance Criteria

✅ Status validation implemented

✅ Processing documents blocked from review

✅ Failed documents handled gracefully

---

# Step 10 - Review Workspace Processing Screen

## Objective

Provide processing-aware user experience.

---

# Component

```text
ProcessingStateView
```

---

# Queued Screen

```text
Document Processing

Current Status:
Queued

Progress:
0%
```

---

# Classification Screen

```text
Classification Processing

Progress:
50%
```

---

# Extraction Screen

```text
Extraction Processing

Progress:
75%
```

---

# Failed Screen

```text
Processing Failed

Please contact administrator.
```

---

# Rendering Rules

While processing:

Do NOT render:

```text
PDF Viewer

Extraction Data

Highlight Navigation
```

---

# Acceptance Criteria

✅ Processing screen implemented

✅ Lifecycle-aware rendering implemented

✅ Processing states displayed correctly

---

# Step 11 - ReviewRequired Activation

## Objective

Automatically activate review experience once processing completes.

---

# Component

```text
Review Ready Transition
```

---

# Trigger

```text
Status = ReviewRequired

CurrentStage = ExtractionCompleted

Progress = 100
```

---

# Transition Behavior

Hide:

```text
ProcessingStateView
```

Show:

```text
PDF Viewer

Extraction Panel

Highlight Navigation

Review Workspace
```

---

# Refresh Requirements

No manual page refresh required.

Polling automatically activates review state.

---

# Acceptance Criteria

✅ Automatic activation implemented

✅ Review workspace loads automatically

✅ No browser refresh required

---

# Folder Structure

Suggested additions:

```text
src

├── features
│
│   ├── document-status
│   │
│   ├── processing
│   │
│   ├── repository
│   │
│   └── review-workspace
│
├── services
│
│   ├── DocumentStatusService.ts
│   └── ProcessingStatusService.ts
│
├── hooks
│
│   ├── useDocumentStatusQuery.ts
│   └── useProcessingStatusQuery.ts
│
└── models
    ├── DocumentStatusDto.ts
    ├── ProcessingStatusDto.ts
    └── LifecycleState.ts
```

---

# Architecture Constraints

Do NOT modify:

```text
PDF Viewer Initialization

ResourceLoaded Workflow

DocumentViewerService

Highlight Navigation

Document Content API

Extraction Rendering Components

Field Card Components
```

Only lifecycle-related integration should be introduced.

---

# Testing Requirements

## Upload Flow

```text
Upload
↓
Queued
```

Expected:

✅ Upload success state shown

---

## Repository Flow

```text
Queued
↓
Classification Processing
↓
Extraction Processing
↓
Needs Review
```

Expected:

✅ Automatic updates displayed

---

## Review Workspace

### Queued

Expected:

✅ Processing state displayed

---

### Processing

Expected:

✅ Processing screen displayed

---

### ReviewRequired

Expected:

✅ PDF Viewer displayed

✅ Extraction Panel displayed

✅ Highlight navigation available

---

# Acceptance Criteria

✅ Upload success state implemented

✅ Status models implemented

✅ API services implemented

✅ Query hooks implemented

✅ Repository status badges implemented

✅ Repository progress display implemented

✅ Repository polling implemented

✅ Review button lifecycle control implemented

✅ Review workspace validation implemented

✅ Processing screen implemented

✅ Automatic review activation implemented

✅ Existing PDF viewer behavior preserved

✅ Existing extraction rendering preserved

✅ Existing highlight navigation preserved

✅ Ready for S-003B Schema Foundation

✅ Ready for S-004 Review Workflow

---

# Definition Of Done

```text
Upload Document
↓
Queued

Repository
↓
Queued
↓
Classification Processing
↓
Extraction Processing

↓

Needs Review

↓

Open Review Workspace

↓

PDF Viewer Loads

↓

Extraction Fields Render

↓

Ready For Human Review
```

---

# Expected Outcome

At completion of Phase 1:

✅ Client fully supports asynchronous document processing

✅ Repository is lifecycle-aware

✅ Review Workspace is lifecycle-aware

✅ Processing visibility implemented

✅ Automatic review activation implemented

✅ Upload timeout workflow completed end-to-end

✅ Enterprise-grade asynchronous processing experience established

✅ Platform ready for Schema Foundation, Decision Engine, and Review Workflow implementation