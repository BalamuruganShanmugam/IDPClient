import type { PropsWithChildren } from 'react';

export function PageHeader({ children }: PropsWithChildren) {
  return <div className="toolbar" style={{ marginBottom: 16 }}>{children}</div>;
}
