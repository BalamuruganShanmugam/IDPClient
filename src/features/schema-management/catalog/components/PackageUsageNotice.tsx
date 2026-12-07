import type { PackageUsage } from '../api/schemaCatalogApi';

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

/**
 * What disabling or deleting a schema means for the documents already on it. They are not reprocessed or dropped: they finish
 * with the schema's current definition (review, delivery to destinations, Export Data). Only new documents stop matching it.
 */
export function PackageUsageNotice({ usage, action }: { usage: PackageUsage; action: 'deactivate' | 'delete' }) {
  const parts: string[] = [];
  if (usage.underReview > 0) {
    parts.push(`${plural(usage.underReview, 'document is', 'documents are')} under review${usage.openNow > 0 ? ` (${usage.openNow} open by a reviewer now)` : ''}`);
  }
  if (usage.processing > 0) parts.push(`${plural(usage.processing, 'document is', 'documents are')} still processing`);
  return (
    <div role="note" aria-label="Documents using this schema" className="schema-usage-notice" style={{ background: '#fff8e6', border: '1px solid #f3d27a', borderRadius: 6, padding: '10px 12px', margin: '12px 0' }}>
      <p style={{ margin: 0, fontWeight: 600 }}>{parts.join(' and ')} with the {usage.schemaName} schema.</p>
      <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
        <li>
          {usage.replacedBy
            ? `They continue with ${usage.replacedBy}, which is active for the same schema.`
            : `They are not reprocessed. They finish with this schema as it is now: review, delivery to destinations and Export Data keep working.`}
        </li>
        <li>New documents are no longer matched to this schema after you {action} it.</li>
      </ul>
    </div>
  );
}
