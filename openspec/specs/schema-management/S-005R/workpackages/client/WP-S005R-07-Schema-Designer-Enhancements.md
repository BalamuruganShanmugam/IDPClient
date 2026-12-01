# WP-S005R-07 Schema Designer Enhancements

# Name

Schema Designer Enhanced Editing Experience

# Objective

Enhance the Schema Designer to provide a complete editing experience with improved validation, dirty state tracking, and enterprise-grade UX.

# Specification Coverage

Sections 15, 24, 25, 32, 33, 35 of the S-005R specification covering:
- Package Designer
- Schema Tab
- Validation Framework
- Validation Result Model
- Mandatory Enterprise UX
- Remove Open Designer Action

# Existing Components Impacted

- SchemaPackageEditor.tsx
- SchemaPackageWorkspacePage.tsx
- SchemaFieldEditor.tsx
- SchemaEditor.tsx
- PackageMetadataPanel.tsx

# Existing Routes Impacted

- /admin/schemas/:id/edit (Package Designer)

# Existing Services Impacted

- schemaArtifactApi.ts
- schemaValidationApi.ts
- schemaPackageApi.ts

# Existing State Management Impacted

- Schema package state
- Dirty state tracking
- Validation state
- Field editing state
- Auto-save state

# Existing Syncfusion React Components Impacted

- TabComponent
- GridComponent
- TextBoxComponent
- DropDownListComponent
- ButtonComponent
- FormValidator
- ToolbarComponent

# UI Layout Requirements

- Single unified Package Designer experience
- Tabbed interface for Schema, Classifier, Mapping, Validation, Test Assets, Documentation
- Schema tab with field grid and add field functionality
- Header with package name, version, and enabled status
- Clear visual indication of dirty state
- Validation error display areas
- Auto-save indicator
- Responsive layout for all editor sections

# UI Behavior Requirements

- Edit action directly opens Package Designer (removing Open Designer)
- Schema tab shows "No Fields Configured" when empty with [Add Field] button
- Add Field dialog with all required fields
- Real-time validation as user edits
- Visual feedback for validation errors
- Dirty state tracking for all artifacts
- Unsaved changes warning when navigating away
- Auto-save indicator during save operations
- Permission-based UI element enabling/disabling
- Global error handling for API failures

# User Interaction Flow

1. User selects "Edit" from package action menu in Schema Catalog
2. Package Designer opens with package metadata in header
3. User navigates between tabs to edit different artifacts
4. In Schema tab:
   - User clicks [Add Field] to open Add Field dialog
   - User fills field details (Name, Display Name, Type, Required, Description)
   - User clicks "Add" to add field to schema
   - User can edit/delete existing fields in grid
5. User makes changes across all tabs as needed
6. System tracks dirty state for each artifact
7. System performs real-time validation
8. System auto-saves changes periodically
9. User navigates away or closes tab
10. System warns if unsaved changes exist

# Validation Rules

Schema Validation:
- No duplicate fields
- Required field names
- Valid field types
- Consistent field naming

Classifier Validation:
- At least one rule required

Mapping Validation:
- Target field must exist in schema
- Source field must exist in document

Validation Rules Validation:
- Referenced fields must exist in schema

Test Assets Validation:
- Minimum one file recommended
- Three files suggested for comprehensive testing

# Error Handling Requirements

- Display validation errors inline with form fields
- Show server-side validation errors in dedicated areas per tab
- Prevent saving when critical validation fails
- Handle network errors gracefully with user-friendly messages
- Maintain editor state when errors occur
- Provide clear error recovery paths
- Warn user of unsaved changes before navigation
- Handle permission-based access restrictions

# API Dependencies

- GET /api/schema-packages/{id}/schema
- PUT /api/schema-packages/{id}/schema
- POST /api/schema-packages/{id}/validate
- GET /api/schema-packages/{id} (for metadata)

# Acceptance Criteria

- Edit action opens Package Designer directly
- Open Designer action is removed from UI
- Schema tab allows adding/editing/deleting fields
- Add Field dialog contains all required fields
- Field types include String, Number, Currency, Date, Boolean, Address, Array, Object, Table
- Dirty state tracking works for all artifacts
- Unsaved changes warning appears when appropriate
- Real-time validation works correctly
- Auto-save indicator displays during saves
- Permission-based UI elements work correctly
- Global error handling catches and displays API errors
- All existing designer functionality remains intact

# Dependencies

- Server-side API implementation for schema editing
- Server-side validation framework
- Existing Package Designer implementation
- Schema Catalog Grid implementation

# Risks

- Complexity of cross-artifact validation
- Performance issues with large schemas
- State synchronization between tabs
- Conflict resolution with auto-save functionality

# Out Of Scope

- Advanced schema visualization tools
- Schema versioning workflows
- Collaborative editing features
- AI-assisted schema generation
- External schema import/export beyond ZIP format