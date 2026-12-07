import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PackageMetadataPanel } from './PackageMetadataPanel';

const metadata = {
  packageName: 'Invoice Processing',
  documentType: 'Invoice',
  packageVersion: '1.0.0',
  schemaVersion: '1.0',
  createdDate: '2026-10-01T10:00:00.000Z',
  modifiedDate: '2026-10-15T08:00:00.000Z',
  source: 'System' as const,
};

describe('PackageMetadataPanel', () => {
  it('renders package metadata without any version (schemas are not versioned) and the history placeholder', () => {
    render(<PackageMetadataPanel packageMetadata={metadata} showHistoryPlaceholder />);
    expect(screen.getByText('Source')).toBeInTheDocument();
    expect(screen.queryByText('Package Version')).toBeNull();
    expect(screen.queryByText('Schema Version')).toBeNull();
    expect(screen.queryByText('1.0.0')).toBeNull();
    expect(screen.getByRole('heading', { name: 'Version History Placeholder' })).toBeInTheDocument();
    expect(screen.getByText('Coming Soon · Not Yet Available')).toBeInTheDocument();
  });
});
