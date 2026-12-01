import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { PaginationFooter, getPaginationState } from './PaginationFooter';

const base = { page: 2, pageCount: 3, pageSize: 10, totalCount: 25, itemCount: 10, noun: 'documents' };
const state = (o: Partial<Parameters<typeof getPaginationState>[0]> = {}) => getPaginationState({ ...base, ...o });

describe('getPaginationState', () => {
  it('disables both buttons for empty and single-page results (0, 1 of 1, exactly one full page)', () => {
    [{ totalCount: 0, itemCount: 0, pageCount: 1, page: 1 }, { totalCount: 4, itemCount: 4, pageCount: 1, page: 1 }, { totalCount: 10, itemCount: 10, pageCount: 1, page: 1 }].forEach((o) => {
      const s = state(o);
      expect([s.canPrevious, s.canNext]).toEqual([false, false]);
    });
  });
  it('first page: only Next; middle: both; last: only Previous', () => {
    expect(state({ page: 1 })).toMatchObject({ canPrevious: false, canNext: true });
    expect(state({ page: 2 })).toMatchObject({ canPrevious: true, canNext: true });
    expect(state({ page: 3, itemCount: 5 })).toMatchObject({ canPrevious: true, canNext: false, first: 21, last: 25 });
  });
  it('never trusts a pageCount smaller than total/pageSize and never below 1', () => {
    expect(state({ page: 1, pageCount: 1, totalCount: 25 }).canNext).toBe(true);
    expect(state({ pageCount: 0, totalCount: 0, page: 1 }).lastPage).toBe(1);
  });
  it('handles out-of-range, zero and invalid values', () => {
    expect(state({ page: 9 })).toMatchObject({ current: 3, outOfRange: true, canNext: false });
    expect(state({ page: 0 }).current).toBe(1);
    expect(state({ page: Number.NaN, pageSize: 0, totalCount: Number.NaN, itemCount: 0, pageCount: Number.NaN })).toMatchObject({ current: 1, lastPage: 1, first: 0, last: 0, canNext: false });
  });
  it('locks navigation while loading', () => {
    expect(state({ isLoading: true })).toMatchObject({ canPrevious: false, canNext: false });
  });
});

describe('PaginationFooter', () => {
  it('shows the visible range and offers 10 / 25 / 50 page sizes', () => {
    render(<PaginationFooter {...base} onPageChange={vi.fn()} onPageSizeChange={vi.fn()} />);
    expect(screen.getByText('Showing 11-20 of 25 documents')).toBeInTheDocument();
    expect(screen.getByText('Page 2 of 3')).toBeInTheDocument();
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['10', '25', '50']);
  });
  it('1 of 1: Previous and Next are both disabled', () => {
    render(<PaginationFooter {...base} page={1} pageCount={1} totalCount={4} itemCount={4} onPageChange={vi.fn()} onPageSizeChange={vi.fn()} />);
    expect(screen.getByText('Showing 1-4 of 4 documents')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
  });
  it('reports page and page size changes', () => {
    const onPageChange = vi.fn();
    const onPageSizeChange = vi.fn();
    render(<PaginationFooter {...base} onPageChange={onPageChange} onPageSizeChange={onPageSizeChange} />);
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    fireEvent.click(screen.getByRole('button', { name: 'Previous' }));
    fireEvent.change(screen.getByLabelText('Page size'), { target: { value: '25' } });
    expect(onPageChange).toHaveBeenNthCalledWith(1, 3);
    expect(onPageChange).toHaveBeenNthCalledWith(2, 1);
    expect(onPageSizeChange).toHaveBeenCalledWith(25);
  });
  it('corrects a stale out-of-range page once, but not while loading', () => {
    const onPageChange = vi.fn();
    const { rerender } = render(<PaginationFooter {...base} page={9} isLoading onPageChange={onPageChange} onPageSizeChange={vi.fn()} />);
    expect(onPageChange).not.toHaveBeenCalled();
    rerender(<PaginationFooter {...base} page={9} onPageChange={onPageChange} onPageSizeChange={vi.fn()} />);
    expect(onPageChange).toHaveBeenCalledWith(3);
  });
});
