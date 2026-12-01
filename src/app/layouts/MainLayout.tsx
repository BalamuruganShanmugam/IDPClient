import { Outlet } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { Navigation } from '@/shared/components/Navigation';

export function MainLayout() {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  const toggleTheme = () => {
    const next = theme === 'light' ? 'dark' : 'light';
    setTheme(next);
  };

  return (
    <div className="shell">
      <Navigation />
      <div className="col">
        <header className="top top--compact">
          <label className="search" aria-label="Global search">
            <svg className="i" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M21 21l-4.3-4.3" /></svg>
            <input
              type="search"
              placeholder="Search documents"
              aria-label="Search documents"
            />
          </label>

          <div className="top__actions">
            <button type="button" className="ibtn top__theme-toggle" onClick={toggleTheme} aria-label="Toggle theme" title="Toggle theme">
              <svg className="i" viewBox="0 0 24 24" aria-hidden="true">
                {theme === 'light'
                  ? <path d="M21 13A9 9 0 1 1 11 3a7 7 0 0 0 10 10z" />
                  : <><path d="M12 3v2.5M12 18.5V21M21 12h-2.5M5.5 12H3M18.36 5.64l-1.77 1.77M7.41 16.59l-1.77 1.77M18.36 18.36l-1.77-1.77M7.41 7.41 5.64 5.64M16 12a4 4 0 1 1-8 0 4 4 0 1 0 8 0z" /></>
                }
              </svg>
            </button>
          </div>
        </header>
        <main>
          <Outlet />
        </main>
      </div>
    </div>
  );
}
