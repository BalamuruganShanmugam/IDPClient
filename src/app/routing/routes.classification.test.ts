import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

// A path registered twice resolves to the first match; a placeholder registered ahead of the real viewer hides it.
describe('classification route', () => {
  const source = readFileSync(resolve(__dirname, 'routes.tsx'), 'utf8');
  const lines = source.split('\n').filter((l) => l.includes('AppRoutes.documentClassification}'));

  it('is registered exactly once, with the real viewer', () => {
    expect(lines).toHaveLength(1);
    expect(lines[0]).toContain('<ClassificationViewerPage />');
    expect(lines[0]).not.toContain('PlaceholderPage');
  });

  it('keeps the Deliveries route behind the exports flag, redirecting to Integrations when it is off', () => {
    const line = source.split('\n').find((l) => l.includes('AppRoutes.integrationsDeliveries}')) ?? '';
    expect(line).toContain('EXPORTS_ENABLED ?');
    expect(line).toContain('<Navigate to={AppRoutes.integrations}');
  });
});
