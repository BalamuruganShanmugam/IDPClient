import type { ReactNode } from 'react';

/** One Home block. A block the user's roles do not allow is not rendered at all. */
export function DashboardBlock({ name, enabled, children, style }: {
  name: string;
  enabled: boolean;
  children: ReactNode;
  className?: string;
  style?: React.CSSProperties;
}) {
  if (!enabled) return null;
  return <section aria-label={name} className="dash-block" style={style}>{children}</section>;
}
