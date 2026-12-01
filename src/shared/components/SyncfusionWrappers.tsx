import type { InputHTMLAttributes, PropsWithChildren, ReactNode } from 'react';

export function GridComponent({ children }: PropsWithChildren) {
  return <div className="sf-grid">{children}</div>;
}

export function ToolbarComponent({ children }: PropsWithChildren) {
  return <div className="sf-toolbar">{children}</div>;
}

export function TextBoxComponent(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`sf-textbox ${props.className ?? ''}`.trim()} />;
}

export function DialogComponent({ children }: PropsWithChildren) {
  return <div role="dialog" aria-modal="true" className="panel card sf-dialog">{children}</div>;
}

export function Badge({ children, tone = 'neutral' }: PropsWithChildren<{ tone?: 'neutral' | 'success' | 'warning' | 'danger' | 'brand' }>) {
  return <span className={`badge${tone === 'neutral' ? '' : ` ${tone}`}`}>{children}</span>;
}

export function ProgressBarComponent({ value, label }: { value: number; label?: ReactNode }) {
  return (
    <div className="sf-progress" aria-label={typeof label === 'string' ? label : 'Progress'} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.max(0, Math.min(100, value))}>
      <span style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  );
}
