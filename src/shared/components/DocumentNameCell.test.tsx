import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { DocumentNameCell } from './DocumentNameCell';

afterEach(cleanup);

describe('DocumentNameCell', () => {
  const long = `${'Very_Long_Vendor_Statement_'.repeat(8)}March_2026.pdf`;

  it('keeps the whole name as one unbroken text (copy, find, screen readers) and shows it on hover', () => {
    const { container } = render(<DocumentNameCell name={long} />);
    expect(container.querySelector('.document-name')).toHaveAttribute('title', long);
    expect(screen.getByText(long)).toBeInTheDocument();
    expect(container.textContent).toBe(long);
  });
  it('never repeats the extension', () => {
    const { container } = render(<DocumentNameCell name="Invoice_4521.pdf" />);
    expect(container.textContent).toBe('Invoice_4521.pdf');
  });
  it('trims surrounding spaces', () => {
    const { container } = render(<DocumentNameCell name="  a.pdf  " />);
    expect(container.querySelector('.document-name')).toHaveAttribute('title', 'a.pdf');
  });
  it('shows a placeholder, not an empty cell, when there is no name', () => {
    render(<DocumentNameCell name={null} fallback="DOC-1" />);
    expect(screen.getByText('DOC-1')).toHaveClass('document-name--empty');
    cleanup();
    render(<DocumentNameCell name="   " />);
    expect(screen.getByText('Untitled document')).toBeInTheDocument();
  });
});
