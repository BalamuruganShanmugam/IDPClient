import type { PackageMetadataModel, VersionDisplayModel } from '../catalog/models';

export function PackageMetadataPanel({ packageMetadata, showHistoryPlaceholder = false }: { packageMetadata: PackageMetadataModel; showHistoryPlaceholder?: boolean }) {
  const historyPlaceholder: VersionDisplayModel = {
    packageVersion: packageMetadata.packageVersion,
    schemaVersion: packageMetadata.schemaVersion,
    createdDate: packageMetadata.createdDate,
    modifiedDate: packageMetadata.modifiedDate,
    source: packageMetadata.source,
    heading: 'Version History',
    placeholderMessage: 'Coming Soon · Not Yet Available',
  };

  return (
    <section aria-label="Package Metadata">
      <h2>Package Metadata</h2>
      <dl>
        <div><dt>Package Version</dt><dd>{packageMetadata.packageVersion}</dd></div>
        <div><dt>Schema Version</dt><dd>{packageMetadata.schemaVersion}</dd></div>
        <div><dt>Created</dt><dd>{packageMetadata.createdDate}</dd></div>
        <div><dt>Modified</dt><dd>{packageMetadata.modifiedDate}</dd></div>
        <div><dt>Source</dt><dd>{packageMetadata.source}</dd></div>
      </dl>
      {showHistoryPlaceholder && (
        <section aria-label="Version History Placeholder">
          <h3>Version History Placeholder</h3>
          <p>{historyPlaceholder.placeholderMessage}</p>
        </section>
      )}
    </section>
  );
}
