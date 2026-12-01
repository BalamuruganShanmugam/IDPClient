import type { ReactNode } from 'react';

export function ToastComponent({
  title,
  description,
  tone = 'neutral',
}: {
  title: string;
  description?: ReactNode;
  tone?: 'neutral' | 'success' | 'warning' | 'danger' | 'brand';
}) {
  return (
    <div className={`processing-toast processing-toast--${tone}`} role={tone === 'danger' ? 'alert' : 'status'} aria-live="polite">
      <strong>{title}</strong>
      {description ? <p>{description}</p> : null}
    </div>
  );
}
