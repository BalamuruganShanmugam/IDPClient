import { vi } from 'vitest';
import { schemaCatalogMockPackages } from '../catalog/mocks/schemaCatalogMocks';
import { schemaPackageDefinitions } from '../catalog/mocks/schemaPackageDefinitions';
import type { SchemaPackageDto } from '../catalog/models';

export type RecordedCall = { method: string; path: string; query: URLSearchParams; body: unknown; headers: Record<string, string> };

function json(status: number, body: unknown, extraHeaders: Record<string, string> = {}) {
  return new Response(status === 204 ? null : JSON.stringify(body), { status, headers: { 'Content-Type': status >= 400 ? 'application/problem+json' : 'application/json', ...extraHeaders } });
}

/** Test-only stand-in for the schema package Web API. It stubs fetch and keeps its own state. */
export function installFakeSchemaServer() {
  const packages: SchemaPackageDto[] = schemaCatalogMockPackages.map((item) => ({ ...item }));
  const calls: RecordedCall[] = [];
  let validateResponse: unknown = null;
  let forced: { match: RegExp; method: string; status: number; message: string } | null = null;
  // Schema change preview, save outcome and reprocessing list, set per test.
  const impacts: Record<string, (notRenamed: string[]) => unknown> = {};
  const saveOutcomes: Record<string, { destinations: number; documents: number }> = {};
  let reprocessing: unknown[] = [];
  // Documents using a package, shown before it is deactivated or deleted. Unset packages have none.
  const usages: Record<string, { underReview: number; openNow: number; processing: number; replacedBy?: string | null }> = {};

  const cap = (action: string) => action.charAt(0).toUpperCase() + action.slice(1);
  const withCounts = (item: SchemaPackageDto) => {
    const { permissions, packageId, packageName, ...rest } = item;
    const actions = new Set(permissions.allowedActions.map(cap));
    if (item.status !== 'Archived' && permissions.canEdit) actions.add(item.status === 'Enabled' ? 'Disable' : 'Enable');
    if (item.status !== 'Archived') actions.add('View');
    const schemaContent = artifactOf(packageId, 'schema');
    const classifierContent = artifactOf(packageId, 'classifier');
    const mappingContent = artifactOf(packageId, 'mapping');
    const readmeContent = artifactOf(packageId, 'readme') as unknown as string;
    const testAssetsContent = artifactOf(packageId, 'test-assets');
    return { ...rest, id: packageId, schemaName: item.schemaName, canEdit: permissions.canEdit, allowedActions: [...actions], fieldCount: schemaPackageDefinitions[packageId]?.fields.length ?? 0, ruleCount: schemaPackageDefinitions[packageId]?.rules.length ?? 0, 
      // Include artifact content in the package response
      schema: schemaContent,
      classifier: classifierContent,
      mapping: mappingContent,
      readme: readmeContent,
      testAssets: testAssetsContent
    };
  };

  const artifacts: Record<string, unknown> = {};
  const versions: Record<string, number> = {};
  const artifactOf = (id: string, kind: string) => {
    const key = `${id}/${kind}`;
    if (!artifacts[key]) {
      const names = schemaPackageDefinitions[id]?.fields ?? [];
      if (kind === 'schema') {
        // Fields carry a permanent id, as the server gives every saved field.
        artifacts[key] = { fields: names.map((name, index) => ({ id: `${id}-f${index}`, name: name.replace(/\s+(\w)/g, (_m, c: string) => c.toUpperCase()).replace(/^\w/, (c) => c.toLowerCase()), type: index === 0 ? 'string' : 'date', required: index < 2, hint: '', pattern: '' })) };
      } else if (kind === 'readme') {
        artifacts[key] = `# ${id}\n\nThis is the README for ${id}.`;
      } else {
        artifacts[key] = { note: `${kind} for ${id}` };
      }
    }
    return artifacts[key];
  };
  const etagOf = (id: string) => `"${versions[id] ?? 1}"`;
  const breakingChanges: Record<string, string[]> = {};
  const inUse: Record<string, string[]> = {};
  const bumpVersionAndPackage = (target: SchemaPackageDto) => {
    versions[target.packageId] = (versions[target.packageId] ?? 1) + 1;
    const [major = 1, minor = 0, patch = 0] = target.packageVersion.split('.').map((part) => Number(part));
    target.packageVersion = `${Number.isFinite(major) ? major : 1}.${Number.isFinite(minor) ? minor : 0}.${(Number.isFinite(patch) ? patch : 0) + 1}`;
  };

  const handler = async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input), 'http://server.test');
    const method = (init?.method ?? 'GET').toUpperCase();
    const path = url.pathname;
    const rawBody = init?.body;
    const body = typeof rawBody === 'string' ? JSON.parse(rawBody) : rawBody;
    const headers = (() => {
      if (!init?.headers) return {};
      if (init.headers instanceof Headers) return Object.fromEntries(init.headers.entries());
      if (Array.isArray(init.headers)) return Object.fromEntries(init.headers);
      return init.headers as Record<string, string>;
    })();
    calls.push({ method, path, query: url.searchParams, body, headers });

    if (forced && forced.method === method && forced.match.test(path)) {
      const failure = forced; forced = null;
      return json(failure.status, { title: 'Request rejected', detail: failure.message });
    }
    const root = '/api/v1/schema-packages';
    if (path === `${root}/reprocessing` && method === 'GET') return json(200, reprocessing);
    const usageMatch = path.match(/^\/api\/v1\/schema-packages\/([^/]+)\/usage$/);
    if (usageMatch && method === 'GET') {
      const id = decodeURIComponent(usageMatch[1]);
      const item = packages.find((p) => p.packageId === id);
      if (!item) return json(404, { title: 'Not found', detail: 'Unknown package.' });
      return json(200, { schemaName: item.schemaName, ...(usages[id] ?? { underReview: 0, openNow: 0, processing: 0, replacedBy: null }) });
    }
    const impactMatch = path.match(/^\/api\/v1\/schema-packages\/([^/]+)\/schema\/impact$/);
    if (impactMatch && method === 'POST') {
      const preview = impacts[decodeURIComponent(impactMatch[1])];
      return preview ? json(200, preview(url.searchParams.getAll('notRenamed'))) : json(404, { title: 'Not found', detail: 'No impact preview.' });
    }
    if (path === root && method === 'GET') {
      const search = (url.searchParams.get('search') ?? '').toLowerCase();
      const includeArchived = url.searchParams.get('includeArchived') === 'true';
      const items = packages.filter((p) => (includeArchived || p.status !== 'Archived') && (!search || p.documentType.toLowerCase().includes(search)));
      return json(200, { items: items.map(withCounts), totalCount: items.length });
    }
    if (path === root && method === 'POST') {
      const request = body as { documentType: string; documentTypeDescription: string };
      if (!request.documentType?.trim()) return json(200, { packageId: '', workspaceRoute: '', enabledState: 'Enabled', preview: {}, serverErrors: [{ fieldName: 'Document Type Name', message: 'Required Field Missing' }] });
      const id = request.documentType.toLowerCase().replace(/\s+/g, '-');
      packages.push({ packageId: id, packagePath: `packages/${id}`, packageName: request.documentType, documentType: request.documentType, schemaName: request.documentType, schemaVersion: '1.0', packageVersion: '1.0.0', source: 'Tenant Defined', status: 'Disabled', updatedBy: 'user', updatedDate: '', createdDate: '', permissions: { canEdit: true, allowedActions: ['edit', 'export', 'duplicate', 'enable', 'delete'] } });
      // Real server shape: the full package, with the id under summary.id (no packageId / workspaceRoute).
      return json(201, { summary: { id, documentType: request.documentType, schemaName: request.documentType, packagePath: `packages/${id}`, source: 'TenantDefined', status: 'Disabled', packageVersion: '1.0.0', schemaVersion: '1.0', fieldCount: 0, ruleCount: 0, canEdit: true, allowedActions: ['Edit', 'Export', 'Duplicate', 'Enable', 'Delete'] }, schema: { schemaName: request.documentType, documentType: request.documentType, fields: [] } });
    }
    // Shapes match the real API: ImportValidationResult and ImportPackageResponse.
    if (path === `${root}/import/validate` && method === 'POST') {
      return json(200, { isValid: true, errors: [], warnings: [{ code: 'MappingPlaceholder', message: 'One mapping is a placeholder.', target: 'mappings/mapping-001.json', category: 'Mapping', severity: 'Warning' }], conflicts: [], package: { documentType: 'Invoice', schemaName: 'Imported Invoice Package', packageVersion: '1.0.0', schemaVersion: '1.0', fieldCount: 12, ruleCount: 3 } });
    }
    if (path === `${root}/import` && method === 'POST') {
      return json(201, { package: { summary: { id: 'imported-invoice-001', documentType: 'Invoice', schemaName: 'Imported Invoice Package', source: 'Imported', status: 'Enabled', packageVersion: '1.0.0', schemaVersion: '1.0', fieldCount: 12 }, mappings: [{}, {}, {}, {}] }, warnings: [{ message: 'One mapping is a placeholder.', target: 'mappings/mapping-001.json' }] });
    }
    const match = path.match(/^\/api\/v1\/schema-packages\/([^/]+)(\/[a-z-]+)?$/);
    if (match) {
      const target = packages.find((p) => p.packageId === decodeURIComponent(match[1]));
      if (!target) return json(404, { title: 'Not found', detail: 'Package not found.' });
      const action = match[2];
      if (!action && method === 'GET') return json(200, withCounts(target), { ETag: etagOf(target.packageId) });
      if (!action && method === 'DELETE') {
        if (!target.permissions.allowedActions.includes('delete')) return json(403, { title: 'Forbidden', detail: 'Archive is not permitted for this package.' });
        if (!url.searchParams.get('reason')) return json(400, { title: 'Bad request', detail: 'A reason is required.' });
        target.status = 'Archived';
        target.permissions = { canEdit: false, allowedActions: ['export', 'restore'] };
        return json(200, { packageId: target.packageId, status: 'Archived' });
      }
      if (action === '/reset' && method === 'POST') {
        if (!target.permissions.allowedActions.includes('reset')) return json(422, { title: 'Immutable', detail: 'Only built-in schemas have a default to reset to.' });
        return json(200, withCounts(target));
      }
      if (action === '/restore' && method === 'POST') {
        if (target.status !== 'Archived') return json(409, { title: 'Conflict', detail: 'Only archived packages can be restored.' });
        target.status = 'Disabled';
        target.permissions = { canEdit: true, allowedActions: ['edit', 'save', 'delete', 'export', 'duplicate'] };
        return json(200, { packageId: target.packageId, status: 'Disabled' });
      }
      if (action === '/enable' && method === 'POST') {
        if (!target.permissions.canEdit) return json(403, { title: 'Forbidden', detail: 'Lifecycle changes are not permitted for this package.' });
        target.status = 'Enabled';
        return json(200, { packageId: target.packageId, status: target.status });
      }
      if (action === '/disable' && method === 'POST') {
        if (!target.permissions.canEdit) return json(403, { title: 'Forbidden', detail: 'Lifecycle changes are not permitted for this package.' });
        target.status = 'Disabled';
        return json(200, { packageId: target.packageId, status: target.status });
      }
      if (action && method === 'PUT') {
        const artifact = action.slice(1);
        if (!['schema', 'classifier', 'mapping', 'test-assets', 'readme'].includes(artifact)) {
          return json(404, { title: 'Not found', detail: `No handler for ${method} ${path}` });
        }
        const ifMatch = headers['If-Match'] ?? headers['if-match'];
        if (!ifMatch) return json(428, { title: 'Precondition Required', detail: 'If-Match header is required.' });
        if (ifMatch !== etagOf(target.packageId)) return json(412, { title: 'Precondition Failed', detail: 'The package has changed.' });
        const used = inUse[target.packageId];
        if (artifact === 'schema' && used) return json(422, { title: 'Invalid', detail: used.join(' '), errors: used });
        const breaking = breakingChanges[target.packageId];
        if (artifact === 'schema' && breaking && !(headers['X-Confirm-Breaking-Changes'] ?? headers['x-confirm-breaking-changes'])) {
          return json(409, { title: 'BreakingChange', detail: breaking.join(' '), errors: breaking });
        }
        artifacts[`${target.packageId}/${artifact}`] = body;
        bumpVersionAndPackage(target);
        const outcome = artifact === 'schema' ? saveOutcomes[target.packageId] : undefined;
        return json(204, null, { ETag: etagOf(target.packageId), ...(outcome ? { 'X-Destinations-Updated': String(outcome.destinations), 'X-Documents-Reprocessing': String(outcome.documents) } : {}) });
      }
      if (action === '/validate' && method === 'POST' && validateResponse !== null) return json(200, validateResponse);
      if (action === '/duplicate' && method === 'POST') {
        const copyId = `${target.packageId}-copy`;
        return json(201, { packageId: copyId, packageName: (body as { schemaName: string }).schemaName, packageSource: 'Tenant Defined', workspaceRoute: `/admin/schemas/${copyId}`, governanceStatus: 'Duplicated', permissions: target.permissions });
      }
      if (action === '/export' && method === 'GET') {
        if (!target.permissions.allowedActions.includes('export')) return json(403, { title: 'Forbidden', detail: 'Export is not permitted for this package.' });
        return json(200, { downloadUrl: `${root}/${target.packageId}/export/download`, fileName: `${target.packageId}-${target.packageVersion}.zip`, contentLength: 1024 });
      }
    }
    return json(404, { title: 'Not found', detail: `No handler for ${method} ${path}` });
  };

  const spy = vi.spyOn(globalThis, 'fetch').mockImplementation(handler as typeof fetch);
  return {
    calls,
    setValidateResponse(body: unknown) { validateResponse = body; },
    failNext(method: string, match: RegExp, status: number, message: string) { forced = { method, match, status, message }; },
    callsTo(method: string, pattern: RegExp) { return calls.filter((call) => call.method === method && pattern.test(call.path)); },
    rejectFieldInUse(packageId: string, messages: string[]) { inUse[packageId] = messages; },
    requireBreakingConfirmation(packageId: string, changes: string[]) { breakingChanges[packageId] = changes; },
    bumpVersion(packageId: string) { versions[packageId] = (versions[packageId] ?? 1) + 1; },
    previewSchemaChanges(packageId: string, preview: (notRenamed: string[]) => unknown, outcome?: { destinations: number; documents: number }) {
      impacts[packageId] = preview;
      if (outcome) saveOutcomes[packageId] = outcome;
    },
    setReprocessing(items: unknown[]) { reprocessing = items; },
    setUsage(packageId: string, usage: { underReview: number; openNow?: number; processing: number; replacedBy?: string | null }) { usages[packageId] = { openNow: 0, ...usage }; },
    restore() { spy.mockRestore(); },
  };
}
