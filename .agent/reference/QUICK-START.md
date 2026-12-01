# Quick Start — Agent Files & Control Plane

**For the Bold IDP Client frontend team**

---

## 30-Second Start

1. **Read in order:**
   ```
   .agent/AGENTS.md
   .agent/task-loop.md
   .agent/PROJECT-STATE.md
   ```

2. **Before any code work:**
   ```
   python .agent/tools/harness.py context start <type> --task <T-id>
   python .agent/tools/harness.py context check --task <T-id>
   ```
   Must print `CONTEXT READY` before opening `src/**`

3. **Do work with evidence:**
   ```
   npm run build
   npm run test
   git commit -m "<ID>: <summary>"
   ```

4. **Mark done with gates:**
   ```
   python .agent/tools/harness.py gate run --lane inner
   python .agent/tools/task.py done
   ```

---

## Key Rules (Never Break These)

| Rule | Why | Example |
|------|-----|---------|
| **Context before code** | Understand goal first | Run `context start` before touching `src/**` |
| **Measure, don't assert** | Proof matters | Show test pass, lint pass, accessibility check — not narration |
| **One task at a time** | Scope stays clean | Adjacent work → new task, not this task |
| **Minimal diff** | Git history stays readable | Only code for this task; no formatting sweeps |
| **Test first** | Catch bugs early | Write tests from spec, not from code-reading |
| **Never weaken a gate** | Integrity stays high | If gate fails, ask user to skip or fix — never override |
| **Component isolation** | Reusability matters | Features own domain; shared for cross-cutting concerns |
| **Accessibility first** | WCAG 2.1 AA required | Keyboard nav, screen readers, color contrast in every component |
| **State management clear** | Predictable behavior | Redux/Zustand/hooks; store at feature/shared boundary |
| **Responsive by design** | Mobile-first approach | Design for 640px, tablet 1024px, desktop 1440px, ultra-wide |
| **Syncfusion licensed** | Compliance matters | Verify license key; no unlicensed component use in production |
| **Types strict** | Compile-time safety | `tsconfig.json` strict mode always on; no `any` in public APIs |

---

## Factory Workflows (14 Types)

Route your work here:

| Type | Workflow | Trigger |
|------|----------|---------|
| Bug | `workflows/bugfix.md` | Observed ≠ Expected |
| Feature | `workflows/feature.md` | Net-new UI/capability |
| Component | `workflows/component.md` | New reusable component |
| API Change | `workflows/api-change.md` | Signature/type/behavior change |
| Performance | `workflows/performance.md` | Render, bundle, or UX latency |
| Security | `workflows/security.md` | XSS, CSRF, crypto issue |
| Refactor | `workflows/refactor.md` | Pure restructure; no behavior |
| Test Backfill | `workflows/test-backfill.md` | Add tests, no code change |
| Dependency Upgrade | `workflows/dependency-upgrade.md` | Package version bump |
| Incident | `workflows/incident.md` | Production failure; containment first |
| Escalation | `workflows/escalation.md` | Stuck; > 3 hypotheses failed |
| Accessibility | `workflows/accessibility.md` | WCAG 2.1 AA compliance |
| Styling | `workflows/styling.md` | Theme, responsive, layout update |
| Review | `workflows/reviewer.md` | PR review |

---

## Naming Standard (CI-Enforced)

Every branch, commit, PR must follow this:

```
Branch:        IDP-<ID>
Commit:        <ID>: <summary>
PR Title:      Bug(<ID>): <short>  OR  Feature(<ID>): <short>
PR Body:       .agent/pr-templates/bug.md  OR  feature.md (exact)
```

Example:
```
Branch:        IDP-1056926
Commit:        1056926: Add Classification Card component with accessibility
PR Title:      Feature(1056926): Add Classification Card component with accessibility
PR Body:       (use exact .agent/pr-templates/feature.md)
```

---

## Commands of Record

Use these; they're tested & gated:

```bash
# Proof stack
python .agent/tools/harness.py doctor           # Harness health
python .agent/tools/harness.py gate run --lane inner  # Inner gates
python .agent/tools/task.py status              # Current task status
python .agent/tools/task.py done                # Mark task complete (requires gates PASS)

# Build & test
npm install                   # Install dependencies
npm run build                 # Compile TypeScript (inner gate: build)
npm run test                  # Unit tests (inner gates: test, coverage)
npm run test:coverage         # Generate coverage report
npm run lint                  # ESLint check (inner gate: lint)
npm run lint:fix              # Auto-fix ESLint issues
npm run dev                   # Dev server (http://localhost:5173)
npm run preview               # Production preview

# Git
git branch --show-current              # Verify branch name
git log -1 --oneline                   # Verify commit message
git diff --staged                      # Review staged changes
```

---

## Frontend Patterns (Enforce These)

### Component Structure
```
src/features/[domain]/
├─ components/          ← Domain-specific components
│  ├─ [ComponentName]/
│  │  ├─ index.tsx      ← Main export
│  │  ├─ [Name].tsx     ← Component
│  │  ├─ [Name].test.tsx ← Unit tests
│  │  └─ types.ts       ← TypeScript interfaces
│  └─ ...
├─ hooks/               ← Feature-specific hooks
├─ services/            ← Feature-specific API calls
├─ store/               ← Feature state (Redux/Zustand)
└─ types/               ← Feature types & interfaces
```

### Shared Components
```
src/shared/
├─ components/          ← Reusable across features
│  ├─ [ComponentName]/
│  │  ├─ index.tsx
│  │  ├─ [Name].tsx
│  │  ├─ [Name].test.tsx
│  │  └─ types.ts
├─ hooks/               ← Cross-feature hooks
├─ services/            ← Cross-feature utilities
├─ styles/              ← Global styles & themes
├─ types/               ← Global types
└─ constants/           ← Shared constants
```

### Accessibility (WCAG 2.1 AA)
```typescript
// Always include:
// ✓ aria-label or aria-labelledby
// ✓ aria-describedby for complex components
// ✓ role="button" for click handlers
// ✓ keyboard navigation (Tab, Enter, Escape)
// ✓ color contrast > 4.5:1 (normal) or 3:1 (large)
// ✓ Syncfusion components use built-in a11y support

export const MyComponent: React.FC<Props> = ({ label, ...props }) => (
  <div role="region" aria-label={label}>
    {/* Content */}
  </div>
);
```

### State Management
```typescript
// Feature state pattern
// src/features/[domain]/store/[domain]Slice.ts

import { createSlice, PayloadAction } from '@reduxjs/toolkit';

interface [Domain]State {
  data: [DataType][];
  loading: boolean;
  error: string | null;
}

const initialState: [Domain]State = {
  data: [],
  loading: false,
  error: null,
};

const [domain]Slice = createSlice({
  name: '[domain]',
  initialState,
  reducers: {
    setData: (state, action: PayloadAction<[DataType][]>) => {
      state.data = action.payload;
    },
    // ...
  },
});

export default [domain]Slice.reducer;
```

### Responsive Design (Tailwind/CSS)
```typescript
// Mobile-first approach
// Base: mobile (< 640px)
// sm: 640px+
// md: 1024px+
// lg: 1440px+

export const ResponsiveGrid: React.FC = () => (
  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
    {/* Content */}
  </div>
);
```

### Syncfusion Component Pattern
```typescript
// All Syncfusion components require:
// ✓ License key registered (in main.tsx)
// ✓ Proper TypeScript props
// ✓ Event handlers with proper typing
// ✓ Accessibility features enabled
// ✓ Theme consistency

import { GridComponent } from '@syncfusion/ej2-react-grids';

export const DocumentGrid: React.FC = () => (
  <GridComponent
    dataSource={documents}
    allowPaging={true}
    allowSorting={true}
    allowFiltering={true}
    allowSelection={true}
    selectionSettings={{ type: 'Multiple', mode: 'Row' }}
    // Syncfusion components are WCAG 2.1 AA compliant by default
  >
    <ColumnsDirective>
      <ColumnDirective field="id" headerText="ID" width="80" />
      {/* ... */}
    </ColumnsDirective>
  </GridComponent>
);
```

### Type Safety
```typescript
// Always use strict TypeScript
// ✓ No 'any' in public APIs
// ✓ Explicit return types
// ✓ Interface over type for objects
// ✓ Discriminated unions for state

interface ApiResponse<T> {
  data: T;
  status: 'success' | 'error';
  error?: string;
}

export const fetchDocuments = async (): Promise<ApiResponse<Document[]>> => {
  // Implementation
};
```

---

## Gates (Before Marking Done)

All must PASS or be SKIPPED (with reason):

```
✓ Compile:     npm run build (no TypeScript errors)
✓ Lint:        npm run lint (no ESLint errors, auto-fix applied)
✓ Tests:       npm run test (all pass, coverage meets threshold)
✓ Types:       TypeScript strict mode applied, no 'any' in public APIs
✓ Accessibility: WCAG 2.1 AA verified (keyboard nav, screen reader, color contrast)
✓ Responsive:   Mobile (640px), tablet (1024px), desktop (1440px) verified
✓ Syncfusion:   Licensed, components configured, version consistent
✓ Performance:  Bundle size acceptable, render performance acceptable
✓ Security:     No XSS, CSRF, auth issues; dependencies scanned
✓ Review:       Code + architecture reviewed, accessibility reviewed
```

---

## Client-Specific Domains

### 1. Document Classification
**Files:** `src/features/Classification/**`  
**Components:** ClassificationCard, ClassificationViewer, ClassificationResult  
**Spec:** `docs/architecture/document-classification-model.md`  
**Tests:** `src/features/Classification/**/*.test.tsx`

### 2. Document Extraction
**Files:** `src/features/Extraction/**`  
**Components:** ExtractionViewer, FieldExtractor, ConfidenceIndicator  
**Spec:** `docs/architecture/extraction-field-contracts.md`  
**Tests:** `src/features/Extraction/**/*.test.tsx`

### 3. Document Repository
**Files:** `src/modules/Repository/**`  
**Components:** RepositoryBrowser, DocumentGrid, FilterPanel  
**Spec:** `docs/work-packages/CLIENTPKG-006-document-repository.md` (and `docs/architecture/S-002R-document-repository.md` for the diagnostic details view)  
**Tests:** `src/modules/Repository/**/*.test.tsx`

### 4. Review & Validation
**Files:** `src/features/Review/**`  
**Components:** ReviewWorkspace, ValidationUI, ApprovalFlow  
**Spec:** `docs/architecture/review-workspace-design.md`  
**Tests:** `src/features/Review/**/*.test.tsx`

### 5. Shared UI Components
**Files:** `src/shared/components/**`  
**Components:** PDFViewer, DataGrid, Navigation, Sidebar  
**Syncfusion:** 17+ component libraries  
**Tests:** `src/shared/components/**/*.test.tsx`

---

## Project Structure

```
bold-idp/
├─ .agent/                    ← Control plane
│  ├─ AGENTS.md               ← Rules & entry point
│  ├─ task-loop.md            ← 7-phase workflow
│  ├─ PROJECT-STATE.md        ← Current state
│  ├─ agents/                 ← Agent definitions
│  ├─ tools/                  ← Python validators
│  ├─ policies/               ← Governance
│  └─ evidence/               ← Test/review artifacts
│
├─ src/
│  ├─ App.tsx                 ← Root component
│  ├─ main.tsx                ← Entry point + license key
│  ├─ app/                    ← App-level layout
│  ├─ features/               ← Domain-driven features
│  │  ├─ Classification/      ← Classification subsystem
│  │  ├─ Extraction/          ← Extraction subsystem
│  │  └─ Review/              ← Review subsystem
│  ├─ modules/                ← Cross-feature modules
│  │  └─ Repository/          ← Repository subsystem
│  ├─ shared/                 ← Shared across all
│  │  ├─ components/          ← Reusable components
│  │  ├─ hooks/               ← Reusable hooks
│  │  ├─ services/            ← API & utilities
│  │  ├─ types/               ← Global types
│  │  └─ styles/              ← Global styles
│  ├─ store/                  ← Redux/Zustand store
│  ├─ hooks/                  ← App-level hooks
│  ├─ models/                 ← Data models
│  ├─ services/               ← App-level services
│  └─ styles/                 ← Global styles
│
├─ docs/
│  ├─ architecture/           ← Architecture decisions
│  ├─ brd/                    ← Business requirements
│  ├─ hlr/                    ← High-level requirements
│  └─ work-packages/          ← Detailed specifications
│
├─ openspec/                  ← Open specifications
│  ├─ architecture/           ← API contracts, integration
│  ├─ phase0/ & phase1/       ← Phase-specific specs
│  └─ reference_design/       ← Design patterns
│
├─ package.json               ← Dependencies
├─ tsconfig.json              ← TypeScript strict mode
├─ vite.config.ts             ← Vite build config
├─ index.html                 ← HTML entry
└─ README.md
```

---

## Development Workflow

### Starting a Task

```bash
# 1. Understand the task
python .agent/tools/harness.py context start feature --task 1056926

# 2. Wait for context lock
python .agent/tools/harness.py context check --task 1056926
# → Must print: CONTEXT READY

# 3. Create feature branch
git checkout -b IDP-1056926

# 4. Install/verify dependencies
npm install

# 5. Read the spec (don't code yet)
# - docs/architecture/document-classification-model.md
# - openspec/specs/phase1/classification/spec.md

# 6. Write tests FIRST (not code)
# src/features/Classification/components/ClassificationCard/ClassificationCard.test.tsx

# 7. Implement component (minimal diff)
# src/features/Classification/components/ClassificationCard/ClassificationCard.tsx

# 8. Run gates
npm run build
npm run lint
npm run test
npm run test:coverage
```

### During Development

```bash
# Dev server for testing
npm run dev

# Format as you go
npm run lint:fix

# Test continuously
npm run test -- --watch

# Coverage gaps
npm run test:coverage
```

### Before Commit

```bash
# Review staged changes
git diff --staged

# Run all gates
npm run build      # Must pass
npm run lint       # Must pass
npm run test       # Must pass, coverage ok
```

### Commit & Complete

```bash
# Commit with ID
git commit -m "1056926: Add Classification Card component with accessibility"

# Run harness gates
python .agent/tools/harness.py gate run --lane inner

# If gates PASS:
python .agent/tools/task.py done

# If adjacent work found:
# → Create NEW task (don't add to this one)
# → Notify team lead
```

---

## Troubleshooting

**Q: Can I start coding before `context check` prints `CONTEXT READY`?**  
A: No. Context gate locks `src/**` read until context is locked. Run context gate first.

**Q: Can I weaken a gate to make work fit?**  
A: No. If gate fails, ask user: skip or fix? Never override.

**Q: Can I commit to `main`?**  
A: No. Always use branch `IDP-<ID>`. CI rejects commits to `main`.

**Q: Can I skip tests?**  
A: Not for record. `NOT RUN` is not `PASS`. If tests fail, investigate why.

**Q: Can I use `any` in my component types?**  
A: No. TypeScript strict mode is always on. Use proper types or discriminated unions.

**Q: Can I add Syncfusion components without checking the license?**  
A: No. License key must be registered in `main.tsx`. Verify compatibility first.

**Q: Can I do a formatting sweep while fixing a bug?**  
A: No. Minimal diff. Only code for this task. Formatting is a separate task.

**Q: Is accessibility optional?**  
A: No. WCAG 2.1 AA is required for every component. Keyboard nav, screen readers, color contrast.

**Q: Can I make my component responsive only for desktop?**  
A: No. Mobile-first approach is required. Design for 640px, tablet, desktop, ultra-wide.

**Q: Can I merge without review?**  
A: No. Code review + architecture review required before merge.

**Q: Can I skip Syncfusion's built-in accessibility?**  
A: No. Syncfusion components are WCAG 2.1 AA certified. Use their features, don't bypass.

**Q: Is Redux required?**  
A: Pattern required for feature state. Use Redux Toolkit for consistency. Shared state in Zustand or context as needed.

---

## Session Checklist

- [ ] Read `.agent/AGENTS.md` (this session or have it cached)
- [ ] Run `python .agent/tools/harness.py doctor` (harness healthy?)
- [ ] Run `python .agent/tools/task.py status` (what's current?)
- [ ] Resolve ADO `<ID>` (what's the tracking number?)
- [ ] Pick workflow type (bug/feature/component/etc.?)
- [ ] Run `python .agent/tools/harness.py context start <type> --task <T-id>`
- [ ] Wait for `context check` → `CONTEXT READY`
- [ ] Read specification (don't code yet)
- [ ] Write tests FIRST (RED proof)
- [ ] Implement minimal code (GREEN)
- [ ] Run `npm run build`, `npm run lint`, `npm run test`
- [ ] All gates PASS?
- [ ] Run `python .agent/tools/harness.py gate run --lane inner`
- [ ] Run `python .agent/tools/task.py done`
- [ ] Clean up: `git branch -d <sandbox-branch>` if applicable
- [ ] PR created with exact template from `.agent/pr-templates/`
- [ ] End session

---

## Reference

| File | Purpose |
|------|---------|
| `/AGENTS.md` | Root entry point, client rules |
| `/.agent/AGENTS.md` | Control plane, governance, workflows |
| `/.agent/task-loop.md` | Session loop (orient → route → test → fix → gate → close) |
| `/.agent/PROJECT-STATE.md` | Current measured state |
| `/.agent/agents/workflow-orchestrator.md` | Execution authority, task decomposition |
| `/.agent/policies/` | Governance policies (naming, accessibility, responsive, etc.) |
| `/docs/architecture/` | Architecture decisions, component contracts |
| `/openspec/` | Open specifications, API contracts, design patterns |
| `/src/features/` | Domain-specific features |
| `/src/modules/` | Cross-domain modules |
| `/src/shared/` | Reusable components & utilities |

---

## Important Links

- **Business Requirements:** `docs/brd/Business-Requirements.md`
- **Phase 0 HLR:** `docs/hlr/Phase0-Platform-Foundation-HLR.md`
- **Phase 1 HLR:** `docs/hlr/Phase1-Core-IDP-HLR.md`
- **Product Vision:** `docs/harness/Product-Vision-Harness.md`
- **Architecture Map:** `openspec/architecture/Api-Integration-Map.md`
- **Syncfusion Docs:** Refer to individual component skill files in `.agents/skills/`

---

**Questions?** Check `.agent/AGENTS.md` → Conflicts section, or ask team lead.

**Ready?** Run `python .agent/tools/harness.py doctor` to verify your setup.
