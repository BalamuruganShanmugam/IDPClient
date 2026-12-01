# Viewer metadata placement decision

Chosen option: Metadata sidebar.

Reasoning:
- It preserves the document canvas as the primary surface.
- It avoids crowding the existing viewer header and toolbar.
- It scales better for future metadata fields.
- It keeps metadata additive and separate from navigation and annotation behavior.

Impacted components:
- `src/features/review-workspace/components/EnterpriseReviewWorkspacePage.tsx`
- `src/features/review-workspace/components/DocumentViewerPanel.tsx` (shared viewer shell)
- `src/features/review-workspace/test/pages/EnterpriseReviewWorkspacePage.test.tsx`
