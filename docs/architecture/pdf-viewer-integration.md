# PDF Viewer Integration

## Purpose

Describe the shared Syncfusion PDF viewer pattern used by the document viewer and review workspace.

## Viewer Mode

The PDF viewer runs in read-only mode.

Enabled features:

- Toolbar
- Zoom and magnification controls
- Page navigation
- Search
- Thumbnails
- Print
- Bookmarks

Disabled features:

- Annotation authoring
- Form designer tools
- Signature authoring tools

## Data Source

The viewer should resolve its document source from:

1. `viewerContext.documentUrl`
2. `viewerContext.previewUrl`
3. `viewerContext.documentId` as a fallback identifier for future URL resolution

Source URLs must be served through the platform API with the same tenant and authorization checks as the workspace payload, or be short-lived URLs scoped to the requesting user and document.

For non-PDF originals (DOCX, PNG, JPG, JPEG) the server supplies a PDF rendition in `viewerContext.previewUrl`, and the viewer loads `previewUrl` in preference to `documentUrl` for those formats.

## Service Configuration

- The client uses Syncfusion PDF viewer service and resource URLs from environment configuration when available; the service must be platform-hosted inside the tenant-isolated boundary
- The viewer surface should fail gracefully when the document source is missing

## Behavior

- Viewer state is preserved when the extraction panel updates
- The viewer remains mounted as long as the workspace is visible
- The viewer area should maintain a stable minimum height to avoid layout shift

## Future Compatibility

The integration leaves room for:

- Highlight services (source-area highlighting; needs page coordinates in the field DTO)
- Document annotations in later phases
- Page-aware review workflows