# WP-S005R-05 New Schema Dialog

# Name

New Schema Dialog Enhancement

# Objective

Implement the enhanced Create Schema Package Dialog with simplified creation modes and improved user experience while maintaining existing catalog integration.

# Specification Coverage

Sections 8, 9, 10, 11, 12, 13, 14 of the S-005R specification covering:
- New Schema Button Behavior
- Create Schema Package Dialog
- Creation Modes (Blank Schema and Duplicate Existing Package)
- Blank Schema Creation
- Package Details Fields
- Validation Rules
- Server Behavior
- Navigation After Creation

# Existing Components Impacted

- SchemaCreationDialog.tsx
- SchemaCatalogGrid.tsx (button behavior)
- SchemaCatalogLandingPage.tsx

# Existing Routes Impacted

- /admin/schemas (Schema Catalog Page)

# Existing Services Impacted

- schemaCreationApi.ts
- schemaCatalogApi.ts

# Existing State Management Impacted

- Schema catalog query state
- Dialog open/close state
- Form validation state

# Existing Syncfusion React Components Impacted

- DialogComponent
- TextBoxComponent
- DropDownListComponent
- ButtonComponent
- FormValidator

# UI Layout Requirements

- Dialog size: Width 900-1000px, Height 650-700px
- Two creation modes: Blank Schema and Duplicate Existing Package
- Blank Schema Card with description
- Package Details form with:
  - Package Name (required, 3-100 characters, unique, regex validation)
  - Description (max 500 characters)
  - Document Category (required)
  - Business Area (required)
  - Tags (maximum 20 tags)
- Visual indication of files that will be created
- Clear navigation to Package Designer after creation

# UI Behavior Requirements

- New Schema button opens Create Schema Package Dialog
- Two-tab interface for creation modes
- Real-time validation as user types
- Visual feedback for validation errors
- Auto-focus on Package Name field
- Clear indication of required fields
- Responsive layout within dialog constraints
- Immediate navigation to Package Designer after successful creation

# User Interaction Flow

1. User clicks "New Schema" button in Schema Catalog
2. Create Schema Package Dialog opens
3. User selects creation mode (Blank Schema or Duplicate Existing Package)
4. If Blank Schema:
   - User fills Package Details form
   - System validates inputs in real-time
   - User clicks "Create" button
   - System creates blank package with all required files
   - User is navigated to Package Designer
5. If Duplicate Existing Package:
   - User selects existing package
   - User fills Package Details form
   - System validates inputs in real-time
   - User selects artifacts to copy
   - User clicks "Create" button
   - System duplicates package with selected artifacts
   - User is navigated to Package Designer

# Validation Rules

- Package Name:
  - Required field
  - 3-100 characters
  - Unique across all packages
  - Regex: ^[A-Za-z0-9 _-]{3,100}$
- Description:
  - Maximum 500 characters
- Tags:
  - Maximum 20 tags
- Document Category:
  - Required field
- Business Area:
  - Required field

# Error Handling Requirements

- Display validation errors inline with form fields
- Show server-side validation errors in dedicated area
- Prevent form submission when validation fails
- Handle network errors gracefully with user-friendly messages
- Maintain form state when errors occur
- Provide clear error recovery paths

# API Dependencies

- POST /api/schema-packages (for Blank Schema creation)
- GET /api/schema-packages (for Duplicate package listing)
- POST /api/schema-packages/{id}/duplicate (for Duplicate functionality)

# Acceptance Criteria

- New Schema button opens Create Schema Package Dialog
- Dialog displays two creation modes as tabs
- Blank Schema mode allows creation of empty package with all required files
- Duplicate Existing Package mode allows copying of existing packages
- Form validation works correctly for all required fields
- Package Name uniqueness is enforced
- User is navigated to Package Designer after successful creation
- All existing catalog functionality remains intact
- Dialog meets specified size requirements

# Dependencies

- Server-side API implementation for package creation
- Server-side API implementation for package duplication
- Existing Schema Catalog Grid implementation

# Risks

- Conflicts with existing New Schema implementation
- Performance issues with large package lists in Duplicate mode
- Validation complexity with cross-field dependencies
- Navigation issues between dialog and Package Designer

# Out Of Scope

- Template Library functionality (removed per specification)
- AI Generate From Sample functionality
- Advanced package configuration beyond specified fields
- Lifecycle status management (deferred per specification)