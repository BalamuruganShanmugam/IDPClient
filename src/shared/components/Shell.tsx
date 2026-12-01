import type { PropsWithChildren, ReactNode } from 'react';

type ShellFrameProps = PropsWithChildren<{
  header?: ReactNode;
  sidebar?: ReactNode;
  footer?: ReactNode;
}>;

export function AppShell({ header, sidebar, footer, children }: ShellFrameProps) {
  return (
    <div className="app-shell app-shell--authenticated">
      {header ? <header className="app-shell__header">{header}</header> : null}
      <div className="app-shell__body">
        {sidebar ? <aside className="app-shell__sidebar">{sidebar}</aside> : null}
        <main className="app-shell__main">{children}</main>
      </div>
      {footer ? <footer className="app-shell__footer">{footer}</footer> : null}
    </div>
  );
}

export function AppNavigation({ children }: PropsWithChildren) {
  return <nav className="app-navigation" aria-label="Primary navigation">{children}</nav>;
}

export function AppToolbar({ children }: PropsWithChildren) {
  return <div className="app-toolbar">{children}</div>;
}

export function AppPage({ children }: PropsWithChildren) {
  return <section className="app-page">{children}</section>;
}

export function AppPanel({ children }: PropsWithChildren) {
  return <section className="panel card app-panel">{children}</section>;
}

export function AppCard({ children }: PropsWithChildren) {
  return <section className="panel card app-card">{children}</section>;
}

export function AppStatusBadge({ children }: PropsWithChildren) {
  return <span className="badge app-status-badge">{children}</span>;
}

export function AppGrid({ children }: PropsWithChildren) {
  return <div className="grid app-grid">{children}</div>;
}

export function AppForm({ children }: PropsWithChildren) {
  return <form className="form-grid app-form">{children}</form>;
}

export function AppDialog({ children }: PropsWithChildren) {
  return <div role="dialog" aria-modal="true" className="panel card app-dialog">{children}</div>;
}

export function AppUploader({ children }: PropsWithChildren) {
  return <section className="panel card app-uploader">{children}</section>;
}

export function AppDashboardLayout({ children }: PropsWithChildren) {
  return <section className="app-layout app-layout--dashboard">{children}</section>;
}

export function AppManagementLayout({ children }: PropsWithChildren) {
  return <section className="app-layout app-layout--management">{children}</section>;
}

export function AppWorkbenchLayout({ children }: PropsWithChildren) {
  return <section className="app-layout app-layout--workbench">{children}</section>;
}
