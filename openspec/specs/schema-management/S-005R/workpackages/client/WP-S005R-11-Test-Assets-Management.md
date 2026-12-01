# WP-S005R-11 Test Assets Management

# Name

Test Assets Management Enhanced Experience

# Objective

Enhance the Test Assets Management within the Package Designer to provide improved test asset uploading, management, and validation.

# Specification Coverage

Section 29 of the S-005R specification covering:
- Test Assets Tab
- Upload Component
- Supported File Types
- Grid Display
- Validation Requirements

# Existing Components Impacted

- TestAssetsEditor.tsx
- SchemaPackageEditor.tsx
- SchemaPackageWorkspacePage.tsx

# Existing Routes Impacted

- /admin/schemas/:id/edit (Package Designer)

# Existing Services Impacted

- schemaArtifactApi.ts
- testAssetsApi.ts

# Existing State Management Impacted

- Test asset state
- Dirty state tracking
- Upload progress state

# Existing Syncfusion React Components Impacted

- GridComponent
- UploaderComponent
- ButtonComponent

# UI Layout Requirements

- Test Assets tab within Package Designer
- Upload component for file uploads
- Grid display for existing test assets with columns:
  - File Name
  - Type
  - Size
  - Uploaded Date
- Clear visual hierarchy with appropriate spacing
- Upload progress indicators

# UI Behavior Requirements

- Test Assets tab shows uploader component and asset grid
- Uploader supports drag-and-drop and file selection
- Supported file types: PDF, PNG, JPEG, TIFF, DOCX
- Grid displays existing test assets with metadata
- Real-time upload progress indicators
- Ability to delete existing test assets
- Dirty state tracking for asset changes
- Responsive layout within tab constraints

# User Interaction Flow

1. User navigates to Test Assets tab in Package Designer
2. User drags files to uploader or clicks to select files
3. System uploads files with progress indicators
4. Uploaded files appear in asset grid with metadata
5. User can delete existing test assets
6. System tracks dirty state for asset changes
7. User navigates away or saves changes

# Validation Rules

Test Assets Validation:
- Minimum one file recommended
- Three files suggested for comprehensive testing
- Supported file types only (PDF, PNG, JPEG, TIFF, DOCX)
- File size limits (as per server configuration)

# Error Handling Requirements

- Display upload errors inline with uploader
- Show server-side validation errors in dedicated areas
- Handle network errors gracefully with user-friendly messages
- Maintain editor state when errors occur
- Provide clear error recovery paths
- Warn user of unsaved changes before navigation
- Handle file type validation errors

# API Dependencies

- GET /api/schema-packages/{id}/test-assets
- POST /api/schema-packages/{id}/test-assets
- DELETE /api/schema-packages/{id}/test-assets/{assetId}

# Acceptance Criteria

- Test Assets tab displays within Package Designer
- Uploader component supports drag-and-drop and file selection
- Supported file types: PDF, PNG, JPEG, TIFF, DOCX
- Asset grid displays file name, type, size, and uploaded date
- Upload progress indicators display during file uploads
- User can delete existing test assets
- Minimum one file recommended for package validation
- Three files suggested for comprehensive testing
- Dirty state tracking works for asset changes
- All existing test asset functionality remains intact

# Dependencies

- Server-side API implementation for test asset management
- Package Designer implementation
- Schema Designer Enhancements (WP-S005R-07)

# Risks

- Performance issues with large file uploads
- Storage limitations for test assets
- File type validation complexity
- State synchronization with other artifacts

# Out Of Scope

- Advanced asset preview capabilities
- Asset versioning workflows
- Collaborative asset management features
- AI-assisted asset categorization
- External asset import/export