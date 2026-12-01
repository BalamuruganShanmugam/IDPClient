# WP-S005R-10 Validation Experience

# Name

Validation Editor Enhanced Experience

# Objective

Enhance the Validation Editor within the Package Designer to provide improved validation rule management and comprehensive validation framework integration.

# Specification Coverage

Sections 28, 32, 33 of the S-005R specification covering:
- Validation Tab
- Validation Rules
- Validation Framework
- Validation Result Model

# Existing Components Impacted

- ValidationEditor.tsx
- SchemaPackageEditor.tsx
- SchemaPackageWorkspacePage.tsx

# Existing Routes Impacted

- /admin/schemas/:id/edit (Package Designer)

# Existing Services Impacted

- schemaArtifactApi.ts
- schemaValidationApi.ts

# Existing State Management Impacted

- Validation rule state
- Dirty state tracking
- Validation result state

# Existing Syncfusion React Components Impacted

- GridComponent
- ButtonComponent
- DropDownListComponent
- TextBoxComponent
- FormValidator

# UI Layout Requirements

- Validation tab within Package Designer
- "No Validation Rules" message when empty with [Add Rule] button
- Grid display for existing validation rules
- Add Rule dialog with rule configuration
- Validation result display area
- Clear visual hierarchy with appropriate spacing

# UI Behavior Requirements

- Validation tab shows "No Validation Rules" when empty with [Add Rule] button
- Add Rule dialog with rule configuration
- Real-time validation as user edits
- Visual feedback for validation errors
- Dirty state tracking for validation changes
- Validation result display with errors and warnings
- Responsive layout within tab constraints

# User Interaction Flow

1. User navigates to Validation tab in Package Designer
2. If no rules exist, user sees "No Validation Rules" message with [Add Rule] button
3. User clicks [Add Rule] to open Add Rule dialog
4. User configures validation rule
5. User clicks "Add" to add rule to validation set
6. User can edit/delete existing rules in grid
7. System tracks dirty state for validation rules
8. User triggers manual validation
9. System displays validation results with errors and warnings
10. User addresses validation issues

# Validation Rules

Validation Rule Validation:
- Referenced field must exist in schema
- Rule configuration must be valid for rule type
- No duplicate rules for same field/condition

Schema Validation:
- Referenced fields exist

Classifier Validation:
- At least one rule required

Mapping Validation:
- Target fields exist in schema
- Source fields exist in document

Validation Rules Validation:
- Referenced fields exist in schema

Test Assets Validation:
- Minimum one file recommended
- Three files suggested for comprehensive testing

# Error Handling Requirements

- Display validation errors inline with form fields
- Show server-side validation errors in dedicated areas
- Prevent saving when critical validation fails
- Handle network errors gracefully with user-friendly messages
- Maintain editor state when errors occur
- Provide clear error recovery paths
- Warn user of unsaved changes before navigation

# API Dependencies

- GET /api/schema-packages/{id}/validation
- PUT /api/schema-packages/{id}/validation
- POST /api/schema-packages/{id}/validate

# Acceptance Criteria

- Validation tab displays within Package Designer
- "No Validation Rules" message appears when no rules exist
- [Add Rule] button opens Add Rule dialog
- Add Rule dialog contains rule configuration fields
- User can add/edit/delete validation rules
- Manual validation trigger executes server validation
- Validation results display errors and warnings
- Referenced field validation against schema fields
- Dirty state tracking works for validation changes
- Real-time validation works correctly
- All existing validation functionality remains intact

# Dependencies

- Server-side API implementation for validation editing
- Server-side validation framework
- Package Designer implementation
- Schema Designer Enhancements (WP-S005R-07)

# Risks

- Complexity of cross-artifact validation
- Performance issues with comprehensive validation
- State synchronization with other artifacts

# Out Of Scope

- Advanced validation visualization tools
- Validation rule versioning workflows
- Collaborative validation editing features
- AI-assisted validation generation
- External validation import/export