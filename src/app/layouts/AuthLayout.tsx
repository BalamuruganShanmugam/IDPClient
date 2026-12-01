import { Outlet } from 'react-router-dom';

export function AuthLayout() {
  return (
    <div className="app-shell app-shell--auth">
      <main className="page-shell page-shell--auth">
        <Outlet />
      </main>
    </div>
  );
}
