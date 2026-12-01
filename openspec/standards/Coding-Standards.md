# Bold IDP
# Coding Standards
# Client Repository Standards

Version: 1.1  
Status: Approved Baseline  
Repository: bold-idp  
Purpose: Define coding conventions, naming standards, file organization, implementation patterns, testing conventions, Git rules, and AI code generation rules for the Bold IDP client application.

---

# 1. Purpose

This document defines the coding standards for all frontend development within Bold IDP.

These standards apply to:

- human-written code
- AI-generated code
- new features
- enhancements
- refactoring
- bug fixes

The objective is to ensure:

- consistent code quality
- maintainability
- readability
- scalability
- predictable AI-generated output

This document works with:

- openspec/architecture/Architecture-Principles.md
- openspec/standards/Development-Standards.md
- openspec/vision/Product-Vision.md
- openspec/phase0/Phase-0-Platform-Foundation.md
- openspec/phase1/Phase-1-Core-IDP.md
- openspec/standards/AI-Generation-Rules.md

---

# 2. General Principles

## CS-001 Readability First

Code must be easier to understand than to write.

Avoid:

- clever implementations
- complex nesting
- hidden side effects

Prefer:

- explicit naming
- small functions
- clear separation of concerns

## CS-002 Single Responsibility

Each component, hook, service, utility, and module should have one responsibility.

## CS-003 Reusability

Reusable functionality should be placed in the most appropriate shared location without creating a dumping ground.

Preferred shared locations:

- shared/components/
- shared/hooks/
- services/
- shared/utils/

Avoid duplication.

## CS-004 Type Safety

TypeScript types are mandatory.

Avoid weakening types with unsafe shortcuts.

Prefer:

- interface
- type
- enum only when the domain is truly discrete and stable

---

# 3. Language Standards

## 3.1 Mandatory Language

- TypeScript

## 3.2 Allowed File Extensions

- .ts
- .tsx

## 3.3 Forbidden File Extensions for Application Code

- .js
- .jsx

## 3.4 TypeScript Rules

- use TypeScript for all application code
- prefer explicit types for public interfaces, props, state, service contracts, and API models
- avoid any unless no safe alternative exists and the usage is documented
- prefer union types, generics, and discriminated unions over loosely typed objects
- use type inference where it improves clarity and does not reduce safety
- do not suppress type errors without a documented reason
- do not weaken types to make code compile
- use readonly where data should not be mutated
- keep shared domain and UI types in dedicated type files when reused

---

# 4. React Standards

## 4.1 Functional Components Only

Use function components only.

Allowed:

- function ComponentName() {}
- const ComponentName = () => {}

Forbidden:

- class components

## 4.2 Component Design

- keep components small and focused on one responsibility
- prefer composition over deeply nested conditional logic
- split reusable UI into shared components
- keep page components thin and route-oriented
- render semantic HTML where possible
- interactive components must support keyboard and accessibility behavior

## 4.3 Component Boundaries

- components must not call backend services directly when a service layer exists
- components must not contain unrelated business logic
- components must receive typed props
- components should not own cross-feature application state

## 4.4 Hooks Standards

- keep custom hooks focused and reusable
- name hooks with the use prefix
- hooks should not hide business logic that belongs in modules or services
- hooks should avoid side effects unless the purpose is explicit

## 4.5 Component Length Guidance

- target under 300 lines per component
- review any component over 500 lines for extraction or simplification

---

# 5. Redux Standards

## 5.1 State Ownership

- use Redux Toolkit for shared application state
- keep Redux slices aligned to business capabilities or shared application concerns
- do not use Redux for ephemeral UI state that belongs in a component

## 5.2 Slice Standards

- slice names must be descriptive and domain-aligned
- actions should describe state changes clearly
- reducers should remain pure
- selectors should be defined for state reads instead of reaching into store shape directly

## 5.3 Async Standards

- use typed thunks or documented async abstractions for side effects
- keep API calls out of reducers
- centralize loading and error state handling where practical
- avoid storing duplicate remote data unless required by the UX

## 5.4 Store Structure

- keep store setup centralized
- use predictable slice registration
- keep middleware and persistence behavior documented and intentional

---

# 6. Naming Conventions

## 6.1 General Naming

- use descriptive names that reflect intent
- prefer business terminology over technical placeholders
- avoid abbreviations unless they are widely understood in the domain
- use consistent singular or plural forms based on the thing being modeled

## 6.2 React Naming

- component names use PascalCase
- hooks use camelCase and start with use
- constants use SCREAMING_SNAKE_CASE when they are true constants
- helper functions use clear verb-based names

## 6.3 Redux Naming

- slices use feature-aligned names
- actions should describe outcomes or state transitions
- selectors should be named by the data they return
- thunks should clearly describe the operation they perform

## 6.4 API Naming

- API functions should describe the server operation or business action
- request and response types should be named after the resource or operation
- avoid inconsistent naming between UI, service, and API layers
- keep endpoint-specific names inside services, not in presentation components

## 6.5 Folder Naming

- folders should use lowercase kebab-case or stable lowercase feature names consistently across the repository
- folders should represent a single purpose
- do not use vague folder names such as temp, stuff, misc, or new
- feature folders should match the business concept they contain

---

# 7. File Naming Standards

## 7.1 Pages

Use route-level page names that end in Page.

Examples:

- LoginPage.tsx
- UserManagementPage.tsx
- TenantDashboardPage.tsx
- DocumentReviewPage.tsx

## 7.2 Components

Use PascalCase component file names.

Examples:

- UserGrid.tsx
- TenantSelector.tsx
- ReviewPanel.tsx

## 7.3 Dialogs

Use the Dialog suffix.

Examples:

- UserInviteDialog.tsx
- TenantCreateDialog.tsx

## 7.4 Hooks

Use the use prefix.

Examples:

- useAuth.ts
- useTenant.ts
- useDocumentSearch.ts

## 7.5 Services

Use descriptive capability-based names.

Examples:

- auth.service.ts
- tenant.service.ts
- workflow.service.ts

## 7.6 Store Files

Use the slice suffix.

Examples:

- authSlice.ts
- userSlice.ts
- tenantSlice.ts

---

# 8. API Standards

## 8.1 No Direct API Calls in Pages

Forbidden in pages and presentation components:

- axios.get(...)
- fetch(...)

All API calls must go through the services layer or an approved data abstraction.

## 8.2 Service Naming

- service files should reflect the capability they support
- service functions should use verbs for actions and nouns for fetch operations
- keep API client wrappers separate from UI helpers

## 8.3 Contract Naming

- request models should describe what the client sends
- response models should describe what the client receives
- shared DTOs should be named clearly and versioned only when needed
- do not expose transport details in UI-facing model names unless required

## 8.4 Endpoint Naming in Code

- endpoint constants should be centralized where appropriate
- do not hardcode URLs inside components
- keep environment-specific base URLs outside business code

---

# 9. Routing Standards

- routes must be defined in the routing layer, not scattered through components
- every route should support authorization checks where required
- routes should support lazy loading when practical
- breadcrumbs, if used, should be derived from route metadata or a route-aware source
- route-level code should remain thin and delegate work to modules and services

---

# 10. Forms Standards

- use React Hook Form for form state management
- use Zod for schema validation and typed form contracts
- keep validation rules close to the schema and consistent across equivalent fields
- forms should show clear validation feedback and preserve user input where practical
- reusable field controls should be placed in shared or module-level form component areas
- form submissions must handle success, failure, unauthorized, timeout, and network failure states where relevant

---

# 11. UI Component Standards

## 11.1 Preferred Controls

- Syncfusion Grid
- Syncfusion TreeGrid
- Syncfusion Dialog
- Syncfusion Scheduler
- Syncfusion Form Controls

Prefer platform controls over custom controls when the control already exists and satisfies the requirement.

## 11.2 Component Discipline

- do not create custom controls to replace a supported Syncfusion control without a clear reason
- keep presentation logic separate from data retrieval
- keep reusable visuals in shared components

---

# 12. Security Standards

## 12.1 Forbidden

Never store:

- passwords
- secrets
- API keys
- tokens in localStorage

## 12.2 Required

Authentication must follow the approved client auth flow.

Authorization must be enforced through route, service, and data boundaries, not UI hiding alone.

## 12.3 Security Rules

- do not inline credentials or secrets in source files
- do not bypass security checks for convenience
- do not weaken authorization to simplify testing or demos
- treat tenant separation as a hard boundary

---

# 13. Logging Standards

- use centralized logging where available
- log at appropriate levels only
- avoid console.log in production code
- do not log secrets, tokens, or personal data
- make operational logs useful without exposing sensitive internal details

Allowed in production code only through approved logging utilities:

- logger.info()
- logger.warn()
- logger.error()

---

# 14. Error Handling Standards

- every API call should support success, failure, unauthorized, timeout, and network failure paths
- user-facing errors should be actionable and clear
- avoid exposing raw server internals in the UI
- use consistent empty, loading, and error states
- do not swallow errors silently

---

# 15. Localization Standards

- no hardcoded UI strings in reusable or user-facing components
- use localized keys for labels, messages, titles, and notifications
- keep translation keys stable and meaningful
- do not duplicate text literals across components when a shared localization key is appropriate

---

# 16. Accessibility Standards

- components must support keyboard navigation
- components must support screen reader semantics
- focus management must be deliberate
- labels must be accessible and programmatically associated
- target WCAG 2.1 AA behavior for supported UI flows

---

# 17. Testing Standards

## 17.1 Required Coverage

- services
- hooks
- utilities
- shared components
- complex forms
- business components

## 17.2 Test Naming

Test names should describe behavior, not implementation details.

Examples:

- auth.service.spec.ts
- tenant-grid.spec.tsx

## 17.3 Test Rules

- tests should verify meaningful behavior
- avoid brittle assertions against incidental markup when a user-visible assertion is possible
- add regression tests for bugs and high-risk changes when practical
- keep helper test files clearly marked as utilities

---

# 18. Import Standards

## 18.1 Import Order

1. React imports
2. Third-party imports
3. Project imports
4. Type-only imports

## 18.2 Import Rules

- use a consistent alias strategy when configured by the repository
- keep imports sorted and grouped
- use type-only imports when the symbol is only used as a type

Example:

```typescript
import React from "react";

import { GridComponent } from "@syncfusion/ej2-react-grids";

import { UserService } from "@/services/user.service";

import type { UserDto } from "@/types/user";
```

---

# 19. Git Standards

## 19.1 Branch Naming

- feature/user-management
- bugfix/login-issue
- hotfix/token-refresh
- chore/update-dependencies
- docs/coding-standards

Branch names should be descriptive and traceable.

## 19.2 Commit Messages

Use a conventional, imperative style.

Recommended prefixes:

- feat:
- fix:
- refactor:
- test:
- docs:
- chore:

Examples:

- feat: add tenant onboarding screen
- fix: resolve authentication refresh issue
- refactor: split document card component
- test: add validation coverage for upload form
- docs: update coding standards

## 19.3 Branch Discipline

- keep branches focused on a single change set
- avoid mixing unrelated refactoring and feature work in one branch
- long-lived branches should be rebased or merged regularly to reduce drift
- broken builds should not be merged

---

# 20. AI Generated Code Rules

All AI-generated code must:

- follow folder structure
- follow naming conventions
- include TypeScript typings
- include validation rules where relevant
- include error handling
- include authorization checks where required
- include loading states for asynchronous flows
- include tests where required by the change

## 20.1 AI Must Not Generate

- hardcoded values
- mock business logic in production code
- direct API access in pages
- duplicate services
- inline security bypasses
- undocumented architecture changes

## 20.2 AI Output Discipline

- stay within the requested scope
- preserve naming consistency
- preserve tenant, routing, and security rules
- prefer reusable abstractions over one-off logic
- stop and request review for architecture-sensitive changes

---

# 21. Definition of Done

Code is complete only when all applicable items are true:

- TypeScript compilation passes
- linting passes
- relevant tests pass
- authorization and security rules are preserved
- error handling is implemented
- localization is implemented where user-facing text is added or changed
- accessibility requirements are met
- code review is completed
- documentation is updated when behavior or structure changes

---

# 22. Quality Gates

Build must fail if:

- TypeScript errors exist
- relevant tests fail
- lint violations exist
- security violations exist
- required accessibility checks fail

Quality gates must be deterministic and reproducible.

---

# 23. Enforcement

These standards apply to:

- developers
- reviewers
- AI agents
- pull requests
- future modules

Any deviation must be approved through architecture review or a documented exception.
