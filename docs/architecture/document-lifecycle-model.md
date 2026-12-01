# Document Lifecycle Model

## Purpose

The client uses a shared lifecycle vocabulary to keep repository, workspace, and status views aligned.

## Core fields

- `documentStatus` describes the document's high-level lifecycle state.
- `currentStage` identifies the active workflow stage.
- `progress` gives a coarse completion indicator.
- `stages` provides a timeline view for the current record.

## Lifecycle states

- `Queued`
- `Processing`
- `Uploaded`
- `Review Required`
- `Completed`
- `Failed`

## Guidance

- Repository rows show only the business status defined in repository-status-mapping.md; lifecycle status and stage appear in status and workspace views.
- Workspace status panels should derive from the same lifecycle DTO used by the status screen.
- Placeholder routes must not introduce business logic before later work packages.
