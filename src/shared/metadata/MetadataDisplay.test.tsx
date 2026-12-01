import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ConfidenceText, MetadataText } from './MetadataDisplay';

describe('MetadataText', () => {
  it('shows a server value as plain text', () => {
    render(<MetadataText value="Invoice" missingLabel="Document type not available" />);
    expect(screen.getByText('Invoice')).toBeInTheDocument();
    expect(screen.queryByText('Document type not available')).toBeNull();
  });

  it('hides the dash from assistive technology and gives it a readable description', () => {
    const { container } = render(<MetadataText value="—" missingLabel="Schema not available" />);
    expect(container.querySelector('[aria-hidden="true"]')?.textContent).toBe('—');
    expect(screen.getByText('Schema not available')).toHaveClass('sr-only');
  });
});

describe('ConfidenceText', () => {
  it('shows an uploaded document confidence of 98 as 98%, not 9800%', () => {
    render(<ConfidenceText value={98} />);
    expect(screen.getByText('98%')).toHaveAttribute('aria-label', 'Classification confidence 98 percent');
    expect(screen.queryByText('9800%')).toBeNull();
  });

  it('shows 0.62 as 62% with an announceable label', () => {
    render(<ConfidenceText value={0.62} />);
    const el = screen.getByText('62%');
    expect(el).toHaveAttribute('aria-label', 'Classification confidence 62 percent');
  });

  it('shows 0 as 0%', () => {
    render(<ConfidenceText value={0} />);
    expect(screen.getByText('0%')).toBeInTheDocument();
  });

  it('shows Not Available for a missing value', () => {
    render(<ConfidenceText value={null} />);
    expect(screen.getByLabelText('Classification confidence not available')).toHaveTextContent('Not Available');
  });
});
