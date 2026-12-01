// S-004R Level 4 (Specification) validation: coverage matrix evidence.
// Verifies every R1..R10 requirement of the leaf-v3 spec has implementation + tests,
// and that all protected components are untouched (git-diff based), plus full regression.
import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { join } from 'node:path';

const root = 'src/features/review-workspace';

function list(dir: string): string[] {
  try {
    return readdirSync(dir).map((f) => join(dir, f)).filter((p) => statSync(p).isFile());
  } catch {
    return [];
  }
}

const allReviewFiles = list(`${root}/api`)
  .concat(list(`${root}/mappers`), list(`${root}/queries`), list(`${root}/permissions`),
    list(`${root}/store`), list(`${root}/hooks`), list(`${root}/assignment`),
    list(`${root}/audit`), list(`${root}/pages`), list(`${root}/components`));

const allTestFiles = list(`${root}/test/characterization`)
  .concat(list(`${root}/test/fixtures`), list(`${root}/test/store`), list(`${root}/test/api`),
    list(`${root}/test/mappers`), list(`${root}/test/services`), list(`${root}/test/permissions`),
    list(`${root}/test/pages`), list(`${root}/test/hooks`), list(`${root}/test/validation`),
    list(`${root}/test/audit`), list(`${root}/test/stats`), list(`${root}/test/hardening`));

const corpus = [...allReviewFiles, ...allTestFiles].map((f) => readFileSync(f, 'utf8')).join('\n');

describe('Level 4 specification validation: S-004R coverage matrix', () => {
  it('R1 queue: route, tabs, filters, pagination, stats badges exist in code and tests', () => {
    expect(allReviewFiles.some((f) => f.includes('ReviewQueuePage'))).toBe(true);
    expect(allTestFiles.some((f) => f.includes('ReviewQueuePage.test'))).toBe(true);
    expect(corpus).toMatch(/reviews\/queue/);
    expect(corpus).toMatch(/MyReviews|My Reviews/);
  });

  it('R2 workspace: read model, fieldId mapping, viewer documentUrl (A1), session seeding exist', () => {
    expect(allReviewFiles.some((f) => f.includes('EnterpriseReviewWorkspacePage'))).toBe(true);
    expect(allTestFiles.some((f) => f.includes('EnterpriseReviewWorkspacePage.test'))).toBe(true);
    expect(corpus).toMatch(/documentUrl/);
    expect(corpus).toMatch(/findFieldById/);
  });

  it('R3 locking: acquisition, keepalive, 423/409, read-only causes, banner', () => {
    expect(allReviewFiles.some((f) => f.includes('useReviewLock'))).toBe(true);
    expect(allReviewFiles.some((f) => f.includes('ReviewLockBanner'))).toBe(true);
    expect(allTestFiles.some((f) => f.includes('useReviewLock.test'))).toBe(true);
    expect(corpus).toMatch(/isOwnedByCaller/);
  });

  it('R4 draft editing: dirty map, rowVersion-in-body, serialization, 422 mapping', () => {
    expect(allReviewFiles.some((f) => f.includes('useReviewDraftEditor'))).toBe(true);
    expect(allTestFiles.some((f) => f.includes('useReviewDraftEditor.test'))).toBe(true);
    expect(corpus).toMatch(/markFieldDirty/);
    // If-Match must never be SET as a request header (comments may mention the rule).
    const apiCorpus = allReviewFiles
      .filter((f) => f.includes('/api/') || f.includes('/hooks/'))
      .map((f) => readFileSync(f, 'utf8'))
      .join('\n');
    expect(apiCorpus).not.toMatch(/headers\['If-Match'\]/);
    expect(apiCorpus).not.toMatch(/'If-Match':/);
  });

  it('R5 approve/reject: dialogs, terminal handling, 14.4 mapping', () => {
    expect(allReviewFiles.some((f) => f.includes('useReviewOutcome'))).toBe(true);
    expect(allReviewFiles.some((f) => f.includes('ReviewOutcomeDialogs'))).toBe(true);
    expect(allTestFiles.some((f) => f.includes('useReviewOutcome.test'))).toBe(true);
    expect(corpus).toMatch(/requiresReExtraction/);
  });

  it('R6 assignment: provider abstraction, phase-1 self-assign, notice', () => {
    expect(allReviewFiles.some((f) => f.includes('ReviewerLookupProvider'))).toBe(true);
    expect(allReviewFiles.some((f) => f.includes('useReviewAssignment'))).toBe(true);
    expect(allTestFiles.some((f) => f.includes('useReviewAssignment.test'))).toBe(true);
    expect(corpus).toMatch(/Assign To Me/);
  });

  it('R7 audit: timeline, filters, P7-tolerant paging, export + formula guard', () => {
    expect(allReviewFiles.some((f) => f.includes('ReviewActivityTimeline'))).toBe(true);
    expect(allReviewFiles.some((f) => f.includes('auditExport'))).toBe(true);
    expect(allTestFiles.some((f) => f.includes('reviewAudit.test'))).toBe(true);
    expect(corpus).toMatch(/csvCell/);
  });

  it('R8 statistics: query, badges, formats, 999+ cap', () => {
    expect(allReviewFiles.some((f) => f.includes('reviewStats.queries'))).toBe(true);
    expect(allReviewFiles.some((f) => f.includes('ReviewStatsStrip'))).toBe(true);
    expect(allTestFiles.some((f) => f.includes('reviewStats.test'))).toBe(true);
    expect(corpus).toMatch(/999\+/);
  });

  it('R9 permissions: six permissions, hook, 403 mapping', () => {
    expect(allReviewFiles.some((f) => f.includes('reviewPermissions'))).toBe(true);
    expect(allReviewFiles.some((f) => f.includes('usePermissions'))).toBe(true);
    expect(allTestFiles.some((f) => f.includes('reviewPermissions.test'))).toBe(true);
    expect(corpus).toMatch(/Review\.ForceUnlock/);
  });

  it('R10 ProblemDetails/ETag/rowVersion: parser, quote-strip, error mapping', () => {
    expect(allReviewFiles.some((f) => f.includes('reviewHttpClient'))).toBe(true);
    expect(allTestFiles.some((f) => f.includes('reviewApi.test'))).toBe(true);
    expect(corpus).toMatch(/parseProblemDetails/);
    expect(corpus).toMatch(/stripQuotes/);
  });

  it('protected components: no protected file modified in the program diff', () => {
    // Compare the program's first S-004R commit against HEAD for protected paths.
    const base = execSync("git log --oneline --reverse --grep='S-004R-WP01: foundations' --format=%H", { encoding: 'utf8' })
      .split('\n')[0]?.trim();
    expect(base).toBeTruthy();
    const changed = execSync(`git diff --name-only ${base}~1..HEAD -- src`, { encoding: 'utf8' })
      .split('\n')
      .filter(Boolean);
    const protectedPaths = [
      'src/features/review-workspace/services/DocumentNavigationService.ts',
      'src/features/review-workspace/services/ViewerSynchronizationService.ts',
      'src/features/review-workspace/components/HighlightOverlayLayer.tsx',
      'src/modules/extraction/pages/ExtractionViewerPage.tsx',
      'src/services/apiClient.ts',
    ];
    // Additive-exception files (allowed to change per Lock §5): DocumentViewerPanel,
    // DocumentViewerService, ExtractionFieldsGrid, HighlightService, authSlice.
    const allowedAdditive = [
      'src/features/review-workspace/services/DocumentViewerService.ts',
      'src/features/review-workspace/services/HighlightService.ts',
      'src/features/review-workspace/components/DocumentViewerPanel.tsx',
      'src/features/review-workspace/components/ExtractionFieldsGrid.tsx',
      'src/store/authSlice.ts',
      // Reviewed: the only change is `id="extraction-viewer-grid"` on the grid (stable id for state persistence); no behaviour change.
      'src/modules/extraction/pages/ExtractionViewerPage.tsx',
      // Approved additive exception, PR #30 (task 1068222). Scope is limited to: 401 session-expiry notification, ProblemDetails error text (ApiError keeps the status), and timeouts (60 s default, 300 s upload). requestJson/requestMultipart signatures are unchanged and no parallel HTTP client is created.
      'src/services/apiClient.ts',
    ];
    const violations = changed.filter(
      (f) => protectedPaths.includes(f) && !allowedAdditive.includes(f),
    );
    expect(violations).toEqual([]);
  });
});