# Bold IDP
# Development Standards
# Frontend Development Specification

Version: 1.0  
Status: Approved Baseline  
Owner: Architecture Team  
Purpose: Define the development standards for the Bold IDP frontend repository, including repository structure, project organization, testing, CI/CD, quality gates, definition of done, and AI code generation constraints.


# 1. Purpose

This document defines the development standards that govern implementation in the Bold IDP repository.

The repository is a frontend-only application, so these standards apply to the client codebase, supporting scripts, and delivery process.

This document must be used before creating:

- Coding Standards
- Agent Catalog

It acts as the shared implementation baseline for frontend work.

---

# 2. Repository Standards

## 2.1 Repository Scope

The repository contains the client-side application only.

Allowed content:

- frontend application source code
- shared UI assets
- frontend test assets
- build and deployment configuration for the client
- OpenSpec documentation
- harness and control-plane documentation

Frontend code in this repository should remain client-focused and should not embed backend implementation concerns.

Not allowed in this repository:

- server-side implementation code
- backend domain services
- database schema migrations for the backend
- secrets in source control
- undocumented experimental copies of production logic
- backend-only build scripts or deployment steps that do not serve the client application
- ad hoc local files that duplicate canonical specification content

## 2.2 Source of Truth

The following are the primary specification sources:

- openspec/architecture/Architecture-Principles.md
- openspec/vision/Product-Vision.md
- openspec/phase0/Phase-0-Platform-Foundation.md
- openspec/phase1/Phase-1-Core-IDP.md

## 2.3 Repository Hygiene

- keep implementation separate from specifications
- keep control-plane files in .agent/
- keep documentation organized under openspec/ and docs/
- do not duplicate specifications across multiple folders without a clear reason
- do not store generated artifacts unless they are required for build or release

---

# 3. Project Structure Standards

## 3.1 Top-Level Structure

The repository shall remain organized around clear top-level responsibilities.

Recommended top-level areas:

- openspec/ for specifications
- src/ for implementation
- tests/ for automated tests
- .agent/ for control-plane and harness files
- docs/ for supporting documentation

## 3.2 Frontend Source Structure

The source tree shall use a feature-oriented structure under src/.

Recommended baseline:

```text
src/
├── app
├── assets
├── layouts
├── modules
├── pages
├── routes
├── services
├── store
├── hooks
├── shared
├── theme
├── types
├── utilities
└── styles
```

## 3.3 Structure Rules

- app contains bootstrapping and providers
- layouts contain reusable page shells
- modules contain feature-aligned UI and business flows
- pages contain route-level screens
- routes contain routing definitions and guards
- services contain API and integration wrappers
- store contains Redux Toolkit state configuration
- shared contains reusable components and helpers
- theme contains styling tokens and brand definitions
- types contains shared TypeScript types
- utilities contains pure helper functions
- each top-level folder should have a single responsibility
- implementation files should not cross ownership boundaries without a documented reason
- circular dependencies should be avoided and corrected when discovered
- feature code should be colocated with the feature unless it is clearly reusable

## 3.4 Naming and Dependency Rules

- use descriptive feature names instead of technical placeholder names
- prefer explicit imports over hidden coupling through deep internal paths
- avoid generic folders such as common or misc unless the contents are truly shared and stable
- keep dependency direction flowing from pages to modules to shared foundations, not the reverse

---

# 4. Module Structure Standards

## 4.1 Module Definition

A module is a feature-aligned unit of functionality with its own components, hooks, state, services, and tests.

## 4.2 Recommended Module Layout

```text
modules/<module-name>/
├── components
├── hooks
├── pages
├── services
├── store
├── types
├── utils
└── __tests__
```

## 4.3 Module Rules

- each module shall have a single primary purpose
- module boundaries shall align to business capabilities
- shared utilities shall not become a dumping ground for feature logic
- cross-module dependencies should be minimized
- modules should depend on shared abstractions, not private internal files from other modules

## 4.4 Shared vs Feature Code

Use shared code for:

- generic UI controls
- reusable helpers
- cross-cutting hooks
- common types

Keep feature-specific behavior in the owning module.

## 4.5 Page Standards

- pages are route-level compositions only
- pages should orchestrate modules, layouts, and services rather than hold heavy business logic
- route-specific data loading, guards, and error boundaries should live with the route or page layer
- pages should keep UI state lightweight and delegate reusable behavior to modules or shared hooks

## 4.6 Component Standards

- components should be small, focused, and reusable where practical
- component APIs should be explicit and typed
- prefer composition over inheritance
- presentation components should not call backend services directly when a service layer exists
- components should support accessibility by default, including labels, keyboard access, and semantic markup

## 4.7 Form Standards

- use React Hook Form for form state management
- use Zod for schema validation and typed form contracts
- keep validation rules close to the schema and consistent across equivalent fields
- forms should show clear validation feedback and preserve user input where practical
- reusable field controls should be placed in shared or module-level form component areas

## 4.8 State and Data Flow Standards

- use Redux Toolkit for application-level state that must persist across routes or modules
- keep transient UI state local when it does not need to be shared
- state slices should represent business concepts rather than technical implementation details
- selectors should be preferred for derived state
- asynchronous logic should be isolated in thunks, services, or dedicated data abstractions rather than embedded in view code

## 4.9 API Communication Standards

- all backend calls should flow through the services layer or a documented equivalent
- API contracts should use typed request and response models
- error handling should be centralized where practical
- presentation components should not assemble raw HTTP requests
- retries, caching, and request shaping should be handled consistently

## 4.10 Security, Tenant, Localization, and Accessibility Standards

- tenant-aware behavior must be explicit and must not leak data across tenants
- authorization checks must be enforced through route and service boundaries, not only through UI hiding
- localization strings should be externalized and not hardcoded in reusable UI surfaces
- accessible naming, focus behavior, contrast, and keyboard interaction are mandatory for interactive UI
- security-sensitive values must come from approved runtime configuration or secure secret storage, never from source files

## 4.11 Error, Loading, Notification, and Logging Standards

- every user-facing async flow should define loading, success, empty, and error behavior
- errors should be actionable and should not expose sensitive internal details
- notifications should be consistent in severity, tone, and placement
- logs should support debugging without exposing secrets or personally identifiable information
- fallback states should preserve usability when integrations fail or data is unavailable

---

# 5. Testing Standards

## 5.1 Testing Goals

Testing must provide confidence in:

- component rendering
- user interactions
- route protection
- form validation
- state updates
- API integration behavior
- regression prevention

## 5.2 Required Test Types

### Unit Tests

Use unit tests for pure logic, helpers, reducers, selectors, and isolated functions.

### Component Tests

Use component tests for rendering, interaction, and conditional UI behavior.

### Integration Tests

Use integration tests for flows involving multiple modules, services, or state layers.

### End-to-End Tests

Use end-to-end tests for critical user journeys such as login, navigation, review actions, and workflow operations.

## 5.3 Testing Rules

- tests must verify behavior, not implementation details
- tests must be named clearly and read as user-facing outcomes
- fixes should include regression coverage where practical
- mock only external dependencies that are not part of the behavior being verified
- avoid brittle tests tied to incidental markup details unless necessary

## 5.4 Coverage Expectations

- changed behavior should be covered by tests
- critical flows should have regression coverage
- low-value tests that only assert rendering without behavior are discouraged

## 5.5 Test Organization

- colocate small unit tests near the code when practical
- keep shared test helpers in a dedicated test utility area
- organize end-to-end tests by user journey

---

# 6. CI/CD Standards

## 6.1 Continuous Integration Requirements

Every pull request should validate:

- TypeScript compilation
- linting
- formatting where enforced
- automated tests
- build success
- basic quality checks

## 6.2 Continuous Delivery Requirements

Release pipelines should support:

- reproducible builds
- environment-specific configuration
- artifact versioning
- deployment approval when required
- safe rollback where supported

## 6.3 Pipeline Rules

- CI must fail on broken builds or failing quality checks
- pipeline steps must be deterministic
- secrets must come from secure pipeline configuration, not source code
- deployment configuration must be environment-aware
- build and release scripts should be documented and repeatable

## 6.4 Branch and Release Hygiene

- feature branches should remain focused
- release branches should contain only release-intent changes
- hotfixes should be traceable to the relevant issue or defect

## 6.5 Pull Request Standards

- pull requests should be small enough to review quickly and safely
- each pull request should describe the user-facing change and the affected area
- tests, screenshots, or recordings should be attached when they help validate the change
- pull requests should reference the relevant OpenSpec requirement, task, or issue when available
- work in progress changes should not be merged as a substitute for review

---

# 7. Quality Gates

## 7.1 Minimum Quality Gates

The repository should enforce the following gates where tooling exists:

- build success
- lint success
- test success
- changed-code test coverage
- basic accessibility checks for supported UI flows
- security checks for exposed secrets or unsafe patterns

## 7.2 Frontend Quality Expectations

- no unhandled runtime errors in supported flows
- no obvious route authorization leaks
- no hardcoded secrets or credentials
- no direct server calls from presentation components when a service abstraction is available
- no inconsistent use of the approved design system

## 7.3 Gate Behavior

- gates must be deterministic and reproducible
- failing gates must produce actionable feedback
- gates must not be bypassed to force completion

---

# 8. Definition of Done

A change is done only when all applicable items are true:

- requirement or task is traceable to an approved OpenSpec document
- implementation is scoped to the intended module or feature
- tests are added or updated where behavior changed
- relevant quality gates pass
- no security, tenant, routing, or API contract boundary is weakened
- documentation is updated when the change affects usage or structure
- the change is reviewed according to repository workflow

For larger tasks, done also requires:

- approved acceptance criteria met
- release impact understood
- open decisions recorded or resolved

---

# 9. AI Code Generation Constraints

## 9.1 General Constraints

AI-generated code must follow the same standards as human-authored code.

## 9.2 Mandatory Constraints

- do not invent architecture that conflicts with OpenSpec documents
- do not create secrets, tokens, or credentials in source files
- do not change public behavior without explicit requirement alignment
- do not skip tests or quality checks to make output appear complete
- do not duplicate patterns that already exist unless the documented pattern requires it

## 9.3 Generation Discipline

AI-generated changes should:

- stay within the requested scope
- use established folder and module structure
- preserve naming consistency
- preserve tenant, routing, and security rules
- prefer reusable abstractions over one-off logic

## 9.4 When the AI Must Stop

AI code generation must stop and request review when the task involves:

- architecture changes
- security model changes
- routing or authorization changes
- API contract changes
- tenant isolation changes
- design system changes with broad impact
- ambiguous business scope

---

# 10. Enforcement Expectations

These standards should be enforced through:

- code review
- linting
- type checking
- automated tests
- build validation
- harness quality gates
- documented sign-off for architecture-sensitive changes

---

# 11. Downstream Documents

This document should be followed by:

- openspec/standards/Coding-Standards.md
- openspec/agents/Agent-Catalog.md
- detailed module specifications
- implementation plans
- test strategy documents

---

# 12. Approval Summary

This document is considered a baseline for frontend development standards and may be expanded as the repository matures.
