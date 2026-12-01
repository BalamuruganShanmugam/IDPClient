# Bold IDP
# AI Generation Rules
# Enterprise AI Development Harness

Version: 1.1  
Status: Approved Baseline  
Repository: bold-idp  
Purpose: Define mandatory generation standards, constraints, quality gates, validation rules, and autonomous development boundaries for all AI-generated artifacts in the Bold IDP client repository.

---

# 1. Purpose

This document defines how AI systems shall generate, modify, review, and validate code and documentation for the Bold IDP client repository.

The objective is to ensure:

- consistent implementation
- enterprise architecture compliance
- security compliance
- high-quality code generation
- predictable delivery outcomes
- reduced technical debt
- safe autonomous workflows

These rules apply to:

- AI agents
- AI coding assistants
- automated refactoring
- autonomous development workflows
- human-assisted AI development

---

# 2. Source Hierarchy

AI agents shall use the following priority order when generating solutions.

Priority:

```text
1. Approved Business Requirements (BRD)
2. Approved HLR Documents
3. Product Vision Harness
4. Architecture Principles
5. Development Standards
6. Coding Standards
7. Agent Catalog
8. DRS or ADR Documents
9. Existing Source Code
10. External Assumptions
```

If sources conflict, AI must follow the highest-priority source and report the conflict.

---

# 3. Golden Rule

AI must never invent requirements.

If requirements are missing:

```text
DO NOT GUESS
DO NOT INVENT
DO NOT SIMPLIFY
```

Instead:

```text
Raise clarification task
Document assumption
Park for review
```

---

# 4. Mandatory Architecture Compliance

Every generated artifact must conform to:

- Product Vision Harness
- Architecture Principles
- Development Standards
- Coding Standards
- Agent Catalog

No exceptions.

If the task would weaken architecture, AI must stop and request review.

---

# 5. Frontend Technology Rules

Mandatory stack:

```text
React
TypeScript
Redux Toolkit
React Router
React Hook Form
Zod
Syncfusion Components
```

Generated code must not introduce:

```text
Angular
Vue
MobX
Formik
JavaScript files
```

unless explicitly approved by the architecture owner.

---

# 6. Component Generation Rules

Every generated page or feature screen shall contain the required UI states where applicable:

- loading state
- empty state
- error state
- success state

## 6.1 Error Handling

Every page shall support the applicable error types:

- validation errors
- business errors
- authorization errors
- network errors

## 6.2 Permission Checks

Every action-bearing page must enforce:

- RBAC validation
- permission validation

before enabling protected actions.

## 6.3 Component Discipline

- keep page components thin and route-oriented
- keep reusable UI in shared or feature-local components
- avoid business logic inside presentation-only components
- prefer function components only

---

# 7. API Consumption Rules

API access must occur only through:

```text
services/
```

Never generate:

```typescript
axios.get(...)
fetch(...)
```

inside:

```text
Pages
Components
Dialogs
```

Required capabilities:

- service layer
- request abstraction
- error handling
- retry handling where relevant

---

# 8. Multi-Tenant Rules

Every generated feature must be tenant aware.

Requirements:

- tenant context
- tenant permissions
- tenant branding
- tenant configuration

AI must never generate:

- cross-tenant queries
- cross-tenant access
- shared tenant data views

unless explicitly required and approved by the architecture.

---

# 9. Security Rules

Generated code must include the appropriate protections for the scenario.

## 9.1 Authentication

- JWT validation where the client flow requires it
- session validation where the client flow requires it

## 9.2 Authorization

- RBAC enforcement
- permission enforcement

## 9.3 Protection

- input validation
- XSS protection
- CSRF protection where applicable

Forbidden:

```text
hardcoded passwords
hardcoded secrets
hardcoded tokens
```

---

# 10. Sensitive Data Rules

AI must never:

- store secrets
- store tokens in local storage
- persist passwords
- log sensitive information

Forbidden examples:

```typescript
localStorage.setItem("token")
console.log(password)
```

---

# 11. Localization Rules

All visible text must be localizable.

Allowed:

```typescript
t("common.save")
```

Forbidden:

```typescript
"Save"
```

AI should reuse stable keys and avoid hardcoding UI strings in user-facing code.

---

# 12. Accessibility Rules

Generated UI must support:

- keyboard navigation
- screen reader support
- focus management
- accessible labels

Target:

```text
WCAG 2.1 AA
```

Accessibility failures are not acceptable in generated output.

---

# 13. Form Generation Rules

Mandatory:

```text
React Hook Form
Zod
```

Requirements:

- required validation
- length validation
- pattern validation
- error display
- submit action
- cancel action where relevant
- reset action where relevant

Forms should preserve user input on recoverable failures.

---

# 14. Component Design Rules

Components must:

- be reusable
- be testable
- have a single responsibility
- avoid business logic where it belongs in modules or services

Recommended maximum size:

```text
300 lines
```

Hard review threshold:

```text
500 lines
```

Components exceeding the threshold should be split unless there is a documented reason not to.

---

# 15. State Management Rules

Use Redux only for shared application state such as:

- authentication
- user context
- tenant context
- notifications
- global settings

Use local state for:

- forms
- dialogs
- temporary views
- transient UI behavior

AI must not promote local UI state into Redux without a clear cross-route or cross-module need.

---

# 16. Error Handling Rules

Every API call must support:

## Success

Expected response handling

## Failure

Business exceptions

## Unauthorized

401 / 403 handling

## Network Failure

Retry and user notification

## Timeout

Graceful failure

Errors should be actionable, user safe, and free of sensitive internals.

---

# 17. Logging Rules

Allowed:

```typescript
logger.info()
logger.warn()
logger.error()
```

Forbidden:

```typescript
console.log()
```

in production code.

Logging must not expose secrets, tokens, passwords, personal data, or tenant-sensitive information.

---

# 18. Audit Rules

Every business action must support auditing when the feature requires traceability.

Examples:

- create user
- update user
- delete user
- invite user
- approve workflow
- change settings

Generated code shall emit audit events or call approved audit abstractions where required by the feature.

---

# 19. Testing Rules

Every generated feature must include the applicable tests.

## 19.1 Unit Tests

Required for logic, helpers, reducers, selectors, hooks, and services.

## 19.2 Component Tests

Required for shared components, complex forms, route-level pages, and business components.

## 19.3 Integration Tests

Required for key flows such as:

- identity
- tenant management
- workflow
- review workbench

---

# 20. Test Coverage Rules

Target:

```text
80% minimum coverage
```

Critical modules:

```text
90%+
```

Examples:

- authentication
- authorization
- workflow
- tenant management

If coverage cannot be met, AI must flag the gap and avoid pretending the work is complete.

---

# 21. AI Refactoring Rules

AI may:

- improve readability
- remove duplication
- improve testability
- split oversized files
- align code to approved standards

AI must not, without approval:

- change behavior
- remove validations
- reduce security controls
- reduce test coverage
- alter architecture

---

# 22. Definition of Done Rules

Generated work is complete only when all applicable items are true:

- requirement implemented
- localization implemented
- RBAC implemented
- error handling implemented
- audit support implemented when required
- loading states implemented
- tests implemented
- documentation updated when needed
- security review passed for sensitive changes

---

# 23. Autonomous Workflow Rules

AI may autonomously:

- generate DTOs
- generate components
- generate services
- generate forms
- generate unit tests
- generate documentation

AI may not autonomously:

- change architecture
- change security model
- change authentication flow
- change tenant strategy
- change API contracts
- change database design

without approval.

---

# 24. Quality Gates

Code generation fails when any of the following gates fail.

## 24.1 Architecture Gate

Violation of Architecture Principles

## 24.2 Security Gate

Security issue detected

## 24.3 Testing Gate

Coverage below threshold or required tests missing

## 24.4 Localization Gate

Hardcoded visible text found where localization is required

## 24.5 Accessibility Gate

Accessibility rules violated

## 24.6 Multi-Tenant Gate

Tenant isolation violated

Gate checks must be deterministic and reproducible.

---

# 25. Agent Compliance Rules

Every agent defined in openspec/agents/Agent-Catalog.md must comply with:

- Product Vision Harness
- Architecture Principles
- Development Standards
- Coding Standards
- AI Generation Rules

No agent may bypass these rules.

---

# 26. Release Readiness Rules

Generated functionality is eligible for release when all applicable items are true:

- functional requirements satisfied
- security review passed
- tests passed
- quality gates passed
- accessibility validated
- documentation updated
- UAT completed when required

---

# 27. Enforcement

These rules are mandatory for:

- AI agents
- autonomy workflows
- code generation
- refactoring
- pull requests

Any exception requires architecture and product approval or a documented exception record.
