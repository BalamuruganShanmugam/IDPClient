# WP-S005R-06 Duplicate Dialog

# Name

Duplicate Package Dialog Implementation

# Objective

Implement the Duplicate Package Dialog to enable users to create variations of existing schema packages with selective artifact copying.

# Specification Coverage

Sections 19, 20, 21 of the S-005R specification covering:
- Duplicate Action
- Duplicate Dialog
- Duplicate Result

# Existing Components Impacted

- DuplicatePackageDialog.tsx (new component)
- SchemaCatalogGrid.tsx (action menu)
- SchemaCatalogLandingPage.tsx

# Existing Routes Impacted

- /admin/schemas (Schema Catalog Page)

# Existing Services Impacted

- schemaCatalogApi.ts
- schemaDuplicationApi.ts (new service)

# Existing State Management Impacted

- Schema catalog selection state
- Dialog open/close state
- Form validation state
- Artifact selection state

# Existing Syncfusion React Components Impacted

- DialogComponent
- TextBoxComponent
- DropDownListComponent
- CheckBoxComponent
- ButtonComponent
- FormValidator

# UI Layout Requirements

- Dialog integrated with Schema Catalog action menu
- Package Name field (required)
- Description field
- Artifact selection checkboxes:
  - Copy Schema
  - Copy Classifier
  - Copy Mapping
  - Copy Validation
  - Copy Documentation
  - Copy Test Assets
- Default selection: All artifacts selected
- Clear visual hierarchy with appropriate spacing
- Responsive layout within dialog constraints

# UI Behavior Requirements

- Duplicate action in catalog grid row menu opens dialog
- Pre-populate form with source package name as suggestion
- Real-time validation as user types
- Visual feedback for validation errors
- Auto-focus on Package Name field
- Clear indication of required fields
- Checkbox group for artifact selection
- Default selection of all artifacts
- Responsive layout within dialog constraints

# User Interaction Flow

1. User selects "Duplicate" from package action menu in Schema Catalog Grid
2. Duplicate Package Dialog opens with source package pre-selected
3. User fills Package Name (required)
4. User optionally fills Description
5. User reviews artifact selection checkboxes (all selected by default)
6. User modifies artifact selections as needed
7. User clicks "Create" button
8. System validates inputs
9. System creates new package with copied artifacts
10. User is navigated to new package in Package Designer

# Validation Rules

- Package Name:
  - Required field
  - 3-100 characters
  - Unique across all packages
  - Regex: ^[A-Za-z0-9 _-]{3,100}$
- Description:
  - Maximum 500 characters

# Error Handling Requirements

- Display validation errors inline with form fields
- Show server-side validation errors in dedicated area
- Prevent form submission when validation fails
- Handle network errors gracefully with user-friendly messages
- Maintain form state when errors occur
- Provide clear error recovery paths
- Handle cases where source package is unavailable

# API Dependencies

- GET /api/schema-packages (to populate source package list)
- POST /api/schema-packages/{id}/duplicate (for duplication functionality)

# Acceptance Criteria

- Duplicate action appears in package action menu
- Duplicate dialog opens with correct source package context
- Package Name field is required and validated
- All artifact selection checkboxes are present
- Default selection includes all artifacts
- User can deselect artifacts as needed
- Form validation works correctly
- New package is created with selected artifacts only
- User is navigated to new package in Package Designer
- Original package remains unchanged

# Dependencies

- Server-side API implementation for package duplication
- Existing Schema Catalog Grid implementation
- Package Designer implementation

# Risks

- Performance issues with large artifact sizes
- Complexity of selective artifact copying
- Validation of artifact dependencies
- Navigation issues between dialog and Package Designer

# Out Of Scope

- Bulk duplication functionality
- Cross-package artifact merging
- Advanced artifact transformation during duplication
- Template-based duplication workflows