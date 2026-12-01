# Classification Lifecycle

## Overview

The classification viewer is the first business-visible screen in the document processing flow that exposes the output of the classification service.

## Lifecycle inputs

The viewer must consume the WP-007 lifecycle model:
- `DocumentStatus`
- `CurrentStage`
- `Progress`

These values are used to explain where the document currently sits in the enterprise workflow.

## Expected classification stages

The classification screen should tolerate the lifecycle states used during classification processing, including:
- `ClassificationProcessing`
- `ClassificationCompleted`

## Navigation model

- The classification viewer is reached from the status view, not from repository rows.
- Status pages can open the classification viewer.
- The classification viewer can route the user back to the repository or status view.

## Design guidance

- Keep classification-specific behavior isolated from extraction and review work packages.
- Show lifecycle data before business actions so reviewers can understand the document state.
- Use the same contract vocabulary across repository, status, and classification screens.
