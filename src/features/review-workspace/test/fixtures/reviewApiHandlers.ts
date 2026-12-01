// S-004R MSW handlers for the eleven review endpoints (§21.1) + ProblemDetails responses (§21.4).
// Scope: WP-CS004R-01 foundation. Handlers return fixtures; tests can override per-case.
// Endpoints: GET /reviews, GET /reviews/{id}/workspace, POST lock/unlock/draft/approve/reject/assign/reassign,
// GET /reviews/{id}/audit, GET /reviews/stats.

import { http, HttpResponse } from 'msw';
import {
  problemDetailsFixtures,
  reviewAuditResponseFixture,
  reviewQueueResponseFixture,
  reviewStatsResponseFixture,
  reviewWorkspaceFixtures,
  reviewWorkspaceResponseFixture,
} from './reviewApiFixtures';

const reviewId = () => reviewWorkspaceResponseFixture.review.reviewId;

import { buildApiUrl } from '@/services/apiRoutes';

export const reviewApiUrl = {
  queue: buildApiUrl('/api/v1/reviews'),
  stats: buildApiUrl('/api/v1/reviews/stats'),
  workspace: (id: string) => buildApiUrl(`/api/v1/reviews/${id}/workspace`),
  lock: (id: string) => buildApiUrl(`/api/v1/reviews/${id}/lock`),
  unlock: (id: string) => buildApiUrl(`/api/v1/reviews/${id}/unlock`),
  draft: (id: string) => buildApiUrl(`/api/v1/reviews/${id}/draft`),
  approve: (id: string) => buildApiUrl(`/api/v1/reviews/${id}/approve`),
  reject: (id: string) => buildApiUrl(`/api/v1/reviews/${id}/reject`),
  assign: (id: string) => buildApiUrl(`/api/v1/reviews/${id}/assign`),
  reassign: (id: string) => buildApiUrl(`/api/v1/reviews/${id}/reassign`),
  audit: (id: string) => buildApiUrl(`/api/v1/reviews/${id}/audit`),
};

const problem = (body: Record<string, unknown>, status: number) =>
  HttpResponse.json(body, { status, headers: { 'Content-Type': 'application/problem+json' } });

export const reviewApiHandlers = [
  http.get(reviewApiUrl.queue, () => HttpResponse.json(reviewQueueResponseFixture)),

  http.get(reviewApiUrl.stats, () => HttpResponse.json(reviewStatsResponseFixture)),

  http.get(reviewApiUrl.workspace(':reviewId'), ({ request, params }) => {
    const fixture = reviewWorkspaceFixtures[String(params.reviewId)] ?? reviewWorkspaceResponseFixture;
    const etag = `"${fixture.review.rowVersion}"`;
    return request.headers.get('If-None-Match') === etag
      ? new HttpResponse(null, { status: 304 })
      : HttpResponse.json(fixture, { headers: { ETag: etag } });
  }),

  http.post(reviewApiUrl.lock(':reviewId'), () =>
    HttpResponse.json({
      reviewId: reviewId(),
      lockedBy: 'u1000000-0000-0000-0000-000000000001',
      lockedByName: 'Reviewer One',
      acquiredAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 5 * 60_000).toISOString(),
      reviewStatus: reviewWorkspaceResponseFixture.review.reviewStatus,
    }),
  ),

  http.post(reviewApiUrl.unlock(':reviewId'), () => new HttpResponse(null, { status: 204 })),

  http.post(reviewApiUrl.draft(':reviewId'), () =>
    HttpResponse.json(
      {
        reviewId: reviewId(),
        reviewStatus: reviewWorkspaceResponseFixture.review.reviewStatus,
        summary: reviewWorkspaceResponseFixture.summary,
        savedAt: new Date().toISOString(),
        rowVersion: 'AAAAAgAH6TU=',
      },
      { headers: { ETag: '"AAAAAgAH6TU="' } },
    ),
  ),

  http.post(reviewApiUrl.approve(':reviewId'), () =>
    HttpResponse.json({
      reviewId: reviewId(),
      reviewStatus: 'Approved',
      approvedBy: 'u1000000-0000-0000-0000-000000000001',
      approvedAt: new Date().toISOString(),
      summary: reviewWorkspaceResponseFixture.summary,
    }),
  ),

  http.post(reviewApiUrl.reject(':reviewId'), ({ request }) =>
    HttpResponse.json({
      reviewId: reviewId(),
      reviewStatus: 'Rejected',
      rejectedBy: 'u1000000-0000-0000-0000-000000000001',
      rejectedAt: new Date().toISOString(),
      reason: (request.headers.get('x-test-reason') ?? 'Rejected by reviewer'),
      requiresReExtraction: false,
    }),
  ),

  http.post(reviewApiUrl.assign(':reviewId'), () =>
    HttpResponse.json({
      reviewId: reviewId(),
      assignedTo: 'u1000000-0000-0000-0000-000000000001',
      assignedToName: 'Reviewer One',
      assignedAt: new Date().toISOString(),
      reviewStatus: reviewWorkspaceResponseFixture.review.reviewStatus,
    }),
  ),

  http.post(reviewApiUrl.reassign(':reviewId'), () =>
    HttpResponse.json({
      reviewId: reviewId(),
      previousReviewer: 'u1000000-0000-0000-0000-000000000001',
      newReviewer: 'u1000000-0000-0000-0000-000000000002',
      reassignedAt: new Date().toISOString(),
      reviewStatus: reviewWorkspaceResponseFixture.review.reviewStatus,
    }),
  ),

  http.get(reviewApiUrl.audit(':reviewId'), () => HttpResponse.json(reviewAuditResponseFixture)),

  // ProblemDetails samples for error-mapping tests (§21.4).
  http.get('/api/v1/reviews/error-samples/:status', ({ params }) => {
    const status = Number(params.status);
    const body =
      status === 422 ? problemDetailsFixtures.validation422
      : status === 409 ? problemDetailsFixtures.lockConflict409
      : status === 423 ? problemDetailsFixtures.locked423
      : { type: 'https://bold.idp/errors/internal-error', title: 'Something went wrong.', status: 500 };
    return problem(body, status);
  }),
];