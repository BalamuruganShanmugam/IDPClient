# Document Classification Model

## Purpose

This model describes the server contract and client mapping used by the classification viewer.

## Contract

```ts
export interface DocumentClassificationDto {
  documentId: string;
  documentName: string;
  documentType: string;
  confidence: number;
  classificationModel: string;
  classificationVersion: string;
  classificationStatus: string;
  classifiedAt: string;
  allowOverride: boolean;
  candidateClasses: string[];
}
```

## Field guidance

- `documentId` identifies the document in the repository and lifecycle views.
- `documentName` is the visible document label.
- `documentType` is the detected type selected by the classification model.
- `confidence` is the classification score shown to business users.
- `classificationModel` names the model or pipeline used for the decision.
- `classificationVersion` identifies the deployed model revision.
- `classificationStatus` expresses the classification state.
- `classifiedAt` records when the decision was produced.
- `allowOverride` indicates whether the manual override pathway is available.
- `candidateClasses` contains the ranked or suggested type set.

## Client behavior

- The classification viewer should show the detected type and confidence prominently.
- Candidate classes should be shown as a structured list or grid.
- The override section should be present even if the endpoint is not yet enabled.
- Real API data must be used; no mock result generation is permitted.
