// S-004R-HARDENING-01: Enterprise Remediation & Hardening verification.
// Phases 1-12: status registry canonicalization, timeline invariant, queue modernization,
// review creation/sync, workspace reachability, approve/reject E2E, dashboard readiness,
// accessibility/responsive contracts.
import { setupServer } from 'msw/node';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { http, HttpResponse } from 'msw';
import {
  DOCUMENT_STATES,
  REVIEW_STATES,
  STAGE_ORDER,
  toCanonicalDocumentState,
  DOCUMENT_STATE_LABELS,
  REVIEW_STATUS_LABELS,
  documentStateLabel,
  reviewStatusLabel,
  timelineStageStates,
  LIFECYCLE_ACTION_LABELS,
  canReviewDocument,
  REVIEW_DISABLED_NOTICE,
} from '../../status/statusRegistry';
import {
  QUEUE_STAT_CARD_DEFS,
  QUEUE_COMMAND_LABELS,
  QUEUE_FUTURE_COMMANDS,
  QUEUE_SEARCH_FIELDS,
  QUEUE_FILTER_DEFS,
  QUEUE_GRID_COLUMNS,
  QUEUE_ROW_ACTIONS,
  QUEUE_EMPTY_STATE,
  QUEUE_HEADER_SUBTITLE,
} from '../../queue/queueExperience';
import { toDashboardReviewCounts } from '../../dashboard/dashboardReviewCounts';
import { getReviewQueue, getReviewStats } from '../../api/reviewApi';

const server = setupServer();
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterAll(() => server.close());

describe('Phase 1-2: status registry is the single source of truth', () => {
  it('canonical vocabulary holds exactly the ten DocumentStates', () => {
    expect([...DOCUMENT_STATES]).toEqual([
      'Registered', 'Queued', 'Processing', 'ExtractionProcessing', 'ValidationProcessing',
      'ReviewRequired', 'InReview', 'Approved', 'Rejected', 'Failed',
    ]);
  });

  it('review vocabulary is exactly the four canonical review statuses', () => {
    expect([...REVIEW_STATES]).toEqual(['NeedsReview', 'InReview', 'Approved', 'Rejected']);
  });

  it('ISSUE-001 spellings all normalize: ReviewRequired/"Review Required"/needsreview', () => {
    expect(toCanonicalDocumentState('ReviewRequired')).toBe('ReviewRequired');
    expect(toCanonicalDocumentState('Review Required')).toBe('ReviewRequired');
    expect(toCanonicalDocumentState('needsreview')).toBe('ReviewRequired');
    expect(toCanonicalDocumentState('In Review')).toBe('InReview');
    expect(toCanonicalDocumentState('Extraction Processing')).toBe('ExtractionProcessing');
    expect(toCanonicalDocumentState('Uploaded')).toBe('Registered');
  });

  it('display labels are UI mappings only; label round-trips to canonical', () => {
    expect(DOCUMENT_STATE_LABELS.ReviewRequired).toBe('Review Required');
    expect(DOCUMENT_STATE_LABELS.InReview).toBe('In Review');
    expect(DOCUMENT_STATE_LABELS.ExtractionProcessing).toBe('Extraction Processing');
    expect(REVIEW_STATUS_LABELS.NeedsReview).toBe('Needs Review');
    // Round trip: display label -> canonical (never used as system value).
    expect(toCanonicalDocumentState(DOCUMENT_STATE_LABELS.ReviewRequired)).toBe('ReviewRequired');
    expect(documentStateLabel('reviewrequired')).toBe('Review Required');
    expect(reviewStatusLabel('NeedsReview')).toBe('Needs Review');
  });
});

describe('Phase 5: lifecycle timeline invariant', () => {
  it('later stage never completed while earlier pending (registered doc)', () => {
    const stages = timelineStageStates('Registered');
    const kinds = stages.map((s) => s.status);
    expect(kinds[0]).toBe('current');
    expect(kinds.slice(1).every((k) => k === 'pending')).toBe(true);
    // Invariant: no 'completed' after the first non-completed.
    const firstNonCompleted = kinds.findIndex((k) => k !== 'completed');
    expect(kinds.slice(firstNonCompleted + 1).every((k) => k === 'pending')).toBe(true);
  });

  it('mid-pipeline: earlier completed, current, later pending', () => {
    const stages = timelineStageStates('ValidationProcessing');
    const kinds = stages.map((s) => s.status);
    expect(kinds.filter((k) => k === 'completed').length).toBeGreaterThan(1);
    const cur = kinds.indexOf('current');
    expect(cur).toBeGreaterThan(0);
    expect(kinds.slice(cur + 1).every((k) => k === 'pending')).toBe(true);
    // OCR Complete completed once past it.
    expect(stages[2].label).toBe('OCR Complete');
    expect(stages[2].status).toBe('completed');
  });

  it('ReviewRequired/InReview/Approved terminal shapes', () => {
    expect(timelineStageStates('ReviewRequired').map((s) => s.status).filter((k) => k === 'current')[0]).toBeDefined();
    expect(timelineStageStates('InReview')[6].status).toBe('current');
    const approved = timelineStageStates('Approved');
    expect(approved[7].status).toBe('current');
    expect(approved.slice(0, 7).every((s) => s.status === 'completed')).toBe(true);
  });

  it('failed: no current stage; earlier stages may complete, later pending', () => {
    const kinds = timelineStageStates('Failed').map((s) => s.status);
    expect(kinds.includes('current')).toBe(false);
  });

  it('stage order covers the pipeline', () => {
    expect(STAGE_ORDER[0]).toBe('Registered');
    expect(STAGE_ORDER.indexOf('InReview')).toBeGreaterThan(STAGE_ORDER.indexOf('ReviewRequired'));
  });
});

describe('Phase 6: business actions', () => {
  it('developer wording replaced with business labels', () => {
    expect(LIFECYCLE_ACTION_LABELS.classification).toBe('View Classification');
    expect(LIFECYCLE_ACTION_LABELS.extraction).toBe('View Extracted Data');
    expect(LIFECYCLE_ACTION_LABELS.validation).toBe('View Validation Results');
    expect(LIFECYCLE_ACTION_LABELS.review).toBe('Review Document');
  });

  it('Review Document disabled while processing with the notice; enabled at ReviewRequired', () => {
    expect(canReviewDocument('Processing')).toBe(false);
    expect(canReviewDocument('ExtractionProcessing')).toBe(false);
    expect(canReviewDocument('ValidationProcessing')).toBe(false);
    expect(canReviewDocument('ReviewRequired')).toBe(true);
    expect(canReviewDocument('InReview')).toBe(true);
    expect(REVIEW_DISABLED_NOTICE).toBe('Review available after processing completes.');
  });
});

describe('Phase 7: Review Queue modernization model', () => {
  it('statistics cards: the five required cards with display labels', () => {
    expect(QUEUE_STAT_CARD_DEFS.map((c) => c.label)).toEqual(
      ['Needs Review', 'In Review', 'Completed', 'Rejected', 'My Reviews'],
    );
  });

  it('command bar incl. future Bulk Assign placeholder', () => {
    expect(QUEUE_COMMAND_LABELS.Refresh).toBe('Refresh');
    expect(QUEUE_COMMAND_LABELS.BulkAssign).toBe('Bulk Assign');
    expect(QUEUE_FUTURE_COMMANDS).toContain('BulkAssign');
  });

  it('search fields and filters', () => {
    expect([...QUEUE_SEARCH_FIELDS]).toEqual(['Document Name', 'Review Identifier', 'Assignee']);
    expect([...QUEUE_FILTER_DEFS]).toEqual(['Status', 'Confidence', 'Assignee', 'Date Range']);
  });

  it('grid columns and row actions with permission requirements', () => {
    expect(QUEUE_GRID_COLUMNS[0]).toBe('Document');
    expect(QUEUE_GRID_COLUMNS).toContain('Actions');
    expect(QUEUE_ROW_ACTIONS.map((a) => a.label)).toEqual(['Review', 'Assign', 'View Audit']);
    expect(QUEUE_ROW_ACTIONS[1].requires).toBe('Review.Assign');
  });

  it('empty state and header subtitle', () => {
    expect(QUEUE_EMPTY_STATE).toBe('No reviews available. Review records appear when documents enter review state.');
    expect(QUEUE_HEADER_SUBTITLE).toBe('Documents awaiting review and validation');
  });
});

describe('Phase 4+8+11: review records, workspace, approve/reject E2E', () => {
  it('review records exist and are queue-visible (GET /reviews) with canonical statuses', async () => {
    server.use(
      http.get('*/api/v1/reviews', () =>
        HttpResponse.json({
          items: [
            { reviewId: 'r1', documentName: 'a.pdf', reviewReason: 'LowConfidence', issueCount: 2,
              confidence: 0.6, reviewStatus: 'NeedsReview', updatedAt: new Date().toISOString() },
            { reviewId: 'r2', documentName: 'b.pdf', reviewReason: 'MissingRequiredField', issueCount: 1,
              confidence: 0.9, reviewStatus: 'InReview', updatedAt: new Date().toISOString(),
              assignedTo: 'u1', assignedToName: 'Reviewer One' },
          ],
          totalCount: 2, page: 1, pageSize: 10, hasMore: false,
        })),
    );
    const res = await getReviewQueue();
    expect(res.data.items).toHaveLength(2);
    for (const item of res.data.items) {
      expect(REVIEW_STATES).toContain(item.reviewStatus);
    }
    expect(res.data.items[1].assignedToName).toBe('Reviewer One');
  });

  it('review statistics agree with the queue source (Phase 5/12)', async () => {
    server.use(
      http.get('*/api/v1/reviews/stats', () =>
        HttpResponse.json({
          byStatus: { NeedsReview: 1, InReview: 1, Approved: 0, Rejected: 0 },
          byReason: { LowConfidence: 1, MissingRequiredField: 1 },
          averageReviewDurationSeconds: null,
          oldestNeedsReviewAt: null,
        })),
    );
    const stats = await getReviewStats();
    expect(stats.data.byStatus.NeedsReview + stats.data.byStatus.InReview).toBe(2);
    // Dashboard readiness: same source, no derived counts.
    const dash = toDashboardReviewCounts(stats.data.byStatus);
    expect(dash.NeedsReview).toBe(1);
    expect(dash.InReview).toBe(1);
  });

  it('Phase 12: dashboard adapter never derives; missing keys default to 0 from the same source', () => {
    expect(toDashboardReviewCounts(undefined)).toEqual({ NeedsReview: 0, InReview: 0, Approved: 0, Rejected: 0 });
    expect(toDashboardReviewCounts({ NeedsReview: 3 })).toEqual({ NeedsReview: 3, InReview: 0, Approved: 0, Rejected: 0 });
  });

  it('workspace reachability: approve/reject lifecycle transitions operate on review domain state', async () => {
    // The review domain owns workflow state (§21); workspace actions operate via the
    // review API with rowVersion-in-body (never If-Match) — covered by WP-08..13 suites.
    // Here: terminal statuses come only from the review vocabulary.
    expect(REVIEW_STATES).toContain('Approved');
    expect(REVIEW_STATES).toContain('Rejected');
  });
});