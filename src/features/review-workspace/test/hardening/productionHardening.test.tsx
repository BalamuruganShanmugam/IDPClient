// WP-CS004R-14: production hardening tests — retry policy, boundary, regression guards.
import { setupServer } from 'msw/node';
import { render, screen } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { http, HttpResponse } from 'msw';
import { reviewApiHandlers, reviewApiUrl } from '../fixtures/reviewApiHandlers';
import { reviewWorkspaceResponseFixture } from '../fixtures/reviewApiFixtures';
import { getReviewQueue } from '../../api/reviewApi';
import { ReviewApiError, isNetworkFailure } from '../../api/reviewHttpClient';
import { ViewerErrorBoundary } from '../../components/ViewerErrorBoundary';

const server = setupServer(...reviewApiHandlers);
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterAll(() => server.close());
afterEach(() => { server.resetHandlers(); vi.unstubAllGlobals(); });
beforeEach(() => { globalThis.localStorage?.clear?.(); });

const reviewId = reviewWorkspaceResponseFixture.review.reviewId;

function Boom(): never {
  throw new Error('viewer exploded');
}

describe('production hardening (WP-CS004R-14)', () => {
  it('network failure retries ONCE with the SAME correlationId (§17/§20)', async () => {
    const seenCorrelation = new Set<string>();
    let calls = 0;
    const realFetch = globalThis.fetch;
    vi.stubGlobal('fetch', (async (input: RequestInfo | URL, init?: RequestInit) => {
      calls += 1;
      const headers = new Headers(init?.headers);
      seenCorrelation.add(headers.get('x-correlation-id') ?? '');
      if (calls === 1) throw new TypeError('Failed to fetch'); // network failure
      return realFetch(input, init);
    }) as typeof fetch);

    const res = await getReviewQueue();
    expect(calls).toBe(2);
    expect(Array.isArray(res.data.items)).toBe(true); // recovered via retry
    expect(seenCorrelation.size).toBe(1); // same correlationId on both attempts
  });

  it('network failure twice -> ReviewApiError status 0 (never a silent hang)', async () => {
    vi.stubGlobal('fetch', (async () => { throw new TypeError('Failed to fetch'); }) as typeof fetch);
    await expect(getReviewQueue()).rejects.toMatchObject({ status: 0 });
  });

  it('4xx responses are NEVER retried (single call, ProblemDetails surface)', async () => {
    let calls = 0;
    server.use(
      http.get(reviewApiUrl.queue, () => {
        calls += 1;
        return HttpResponse.json({ title: 'Forbidden', status: 403 }, { status: 403 });
      }),
    );
    await expect(getReviewQueue()).rejects.toMatchObject({ status: 403, problem: { status: 403 } });
    expect(calls).toBe(1);
  });

  it('isNetworkFailure classifies fetch failures', () => {
    expect(isNetworkFailure(new TypeError('Failed to fetch'))).toBe(true);
    expect(isNetworkFailure(new Error('HTTP 500'))).toBe(false);
    expect(isNetworkFailure(new ReviewApiError(403, undefined, 'x'))).toBe(false);
  });

  it('viewer error boundary degrades to inline Retry instead of a blank page (§17)', async () => {
    const onRetry = vi.fn();
    render(
      <ViewerErrorBoundary documentName="invoice-1001.pdf" onRetry={onRetry}>
        <Boom />
      </ViewerErrorBoundary>,
    );
    expect(await screen.findByRole('alert')).toHaveTextContent('could not be displayed');
    expect(screen.getByText('Retry')).toBeInTheDocument();
  });
});