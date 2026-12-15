'use client';

import { useEffect, useRef, useState } from 'react';

type Theme = 'dark' | 'light';

const THEME_BACKGROUND: Record<Theme, string> = {
  dark: '#0b0f1a',
  light: '#f8fafc',
};

export default function AdminThemeToggle({ initialTheme }: { initialTheme: Theme }) {
  const [theme, setTheme] = useState<Theme>(initialTheme);
  const switchTimeout = useRef<number | undefined>(undefined);

  // The server renders from the cookie; the init script may have corrected
  // #admin-root's data-admin-theme from localStorage before paint. Sync the
  // icon to the actually applied theme once after mount.
  useEffect(() => {
    const applied = document.getElementById('admin-root')?.getAttribute('data-admin-theme');
    if (applied === 'light' || applied === 'dark') {
      setTheme(applied);
    }
    return () => {
      if (switchTimeout.current) window.clearTimeout(switchTimeout.current);
    };
  }, []);

  function handleToggle(event: React.MouseEvent<HTMLButtonElement>) {
    const next: Theme = theme === 'dark' ? 'light' : 'dark';
    // Admin theme is scoped to #admin-root only, independent of the public
    // site's theme. Document background is synced so no white edges show.
    const root = document.getElementById('admin-root');
    try { localStorage.setItem('admin-theme', next); } catch {}
    document.cookie = 'admin-theme=' + next + '; Path=/; Max-Age=31536000; SameSite=Lax';
    root?.classList.add('theme-switching');
    root?.setAttribute('data-admin-theme', next);
    document.documentElement.style.backgroundColor = THEME_BACKGROUND[next];
    document.documentElement.style.colorScheme = next;
    document.body.style.backgroundColor = THEME_BACKGROUND[next];
    document.body.style.colorScheme = next;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_BACKGROUND[next]);
    if (switchTimeout.current) window.clearTimeout(switchTimeout.current);
    switchTimeout.current = window.setTimeout(() => root?.classList.remove('theme-switching'), 120);
    setTheme(next);
    event.currentTarget.blur();
  }

  return (
    <button
      type="button"
      onClick={handleToggle}
      className="admin-nav-icon-btn"
      aria-label={theme === 'dark' ? '切换后台到浅色模式' : '切换后台到深色模式'}
    >
      {theme === 'dark' ? (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/>
          <line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/>
          <line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/>
          <line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>
        </svg>
      ) : (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>
        </svg>
      )}
    </button>
  );
}
