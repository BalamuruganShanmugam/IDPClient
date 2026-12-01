# WP-S005R-13 Schema Catalog Grid Enhancements

# Name

Schema Catalog Grid Enhanced Experience

# Objective

Enhance the Schema Catalog Grid to align with enterprise-grade package management while maintaining existing layout and improving action workflows.

# Specification Coverage

Sections 3, 5, 6, 7, 16, 22, 23 of the S-005R specification covering:
- Current Catalog Layout
- Package Grid
- Source Column
- Enabled Column
- Catalog Actions
- Export Action
- Delete Action

# Existing Components Impacted

- SchemaCatalogGrid.tsx
- SchemaCatalogLandingPage.tsx
- PackageMetadataPanel.tsx

# Existing Routes Impacted

- /admin/schemas (Schema Catalog Page)

# Existing Services Impacted

- schemaCatalogApi.ts
- schemaPackageApi.ts

# Existing State Management Impacted

- Schema catalog grid state
- Package selection state
- Action menu state

# Existing Syncfusion React Components Impacted

- GridComponent
- ButtonComponent
- DropDownListComponent
- SwitchComponent

# UI Layout Requirements

- Maintain existing Schema Catalog page structure
- Grid columns remain: Document Type, Source, Version, Fields, Rules, Enabled, Actions
- Header with "Schema Catalog" title and action buttons
- Action menu with Edit, Duplicate, Export, Delete options
- Source column differentiation for package ownership
- Enabled toggle for active status

# UI Behavior Requirements

- New Schema button opens Create Schema Package Dialog
- Import Package button remains unchanged
- Grid displays all schema packages with metadata
- Source column shows package ownership (Prebuilt, Custom, Imported)
- Enabled toggle allows activation/deactivation of packages
- Action menu provides package-specific operations
- Edit action opens Package Designer directly
- Duplicate action opens Duplicate Package Dialog
- Export action downloads package ZIP
- Delete action removes custom packages only
- System packages cannot be deleted
- Responsive layout for all screen sizes

# User Interaction Flow

1. User navigates to Schema Catalog page
2. User views grid of schema packages with metadata
3. User can:
   - Click New Schema button to open Create Schema Package Dialog
   - Click Import Package button to import packages
   - Toggle Enabled status for packages
   - Select actions from package-specific menu:
     * Edit - Opens Package Designer directly
     * Duplicate - Opens Duplicate Package Dialog
     * Export - Downloads package ZIP
     * Delete - Removes custom packages (system packages disabled)
4. User interacts with grid to manage schema packages

# Validation Rules

- System packages cannot be deleted
- Enabled status can be toggled for all packages
- Export functionality available for all packages
- Duplicate functionality available for all packages
- Edit functionality available for all packages

# Error Handling Requirements

- Display action errors in user-friendly notifications
- Handle network errors gracefully with retry options
- Prevent deletion of system packages with clear messaging
- Maintain grid state during API operations
- Provide clear error recovery paths

# API Dependencies

- GET /api/schema-packages
- POST /api/schema-packages/{id}/enable
- POST /api/schema-packages/{id}/disable
- DELETE /api/schema-packages/{id}
- GET /api/schema-packages/{id}/export

# Acceptance Criteria

- Schema Catalog maintains existing page structure
- Grid displays Document Type, Source, Version, Fields, Rules, Enabled, Actions columns
- Source column differentiates package ownership
- Enabled toggle functions correctly
- Action menu contains Edit, Duplicate, Export, Delete options
- Edit action opens Package Designer directly
- Duplicate action opens Duplicate Package Dialog
- Export action downloads package ZIP
- Delete action removes custom packages only
- System packages cannot be deleted
- New Schema button opens Create Schema Package Dialog
- Import Package button functions correctly
- All existing catalog functionality remains intact

# Dependencies

- Server-side API implementation for package management
- New Schema Dialog implementation (WP-S005R-05)
- Duplicate Dialog implementation (WP-S005R-06)
- Package Designer implementation

# Risks

- Performance issues with large package catalogs
- Complexity of action menu state management
- Source column data accuracy
- Delete protection for system packages

# Out Of Scope

- Redesign of catalog page layout
- Addition of new grid columns beyond specification
- Advanced filtering/searching capabilities
- Bulk package operations
- Package sharing/collaboration features