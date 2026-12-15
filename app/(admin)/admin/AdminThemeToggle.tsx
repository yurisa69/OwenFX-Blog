'use client';

import { useLayoutEffect, useState } from 'react';

type Theme = 'dark' | 'light';

let themeSwitchTimeout: number | undefined;

export default function AdminThemeToggle({ initialTheme }: { initialTheme: Theme }) {
  const [theme, setTheme] = useState<Theme>(initialTheme);

  useLayoutEffect(() => {
    const root = document.getElementById('admin-root');
    const cookieMatch = document.cookie.match(/(?:^|; )admin-theme=(dark|light)(?:;|$)/);
    let stored: string | null = null;
    try { stored = localStorage.getItem('admin-theme'); } catch {}
    const saved: Theme = cookieMatch?.[1] === 'light' || (!cookieMatch && stored === 'light') ? 'light' : 'dark';

    const background = saved === 'light' ? '#f8fafc' : '#0b0f1a';
    root?.setAttribute('data-admin-theme', saved);
    root?.style.setProperty('color-scheme', saved);
    document.documentElement.style.colorScheme = saved;
    document.documentElement.style.backgroundColor = background;
    document.body.style.backgroundColor = background;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', background);
    setTheme(saved);

    if (!cookieMatch) {
      document.cookie = 'admin-theme=' + saved + '; Path=/; Max-Age=31536000; SameSite=Lax';
    }
  }, [initialTheme]);

  function handleToggle(event: React.MouseEvent<HTMLButtonElement>) {
    const next: Theme = theme === 'dark' ? 'light' : 'dark';
    const root = document.getElementById('admin-root');
    const background = next === 'light' ? '#f8fafc' : '#0b0f1a';
    try { localStorage.setItem('admin-theme', next); } catch {}
    document.cookie = 'admin-theme=' + next + '; Path=/; Max-Age=31536000; SameSite=Lax';
    root?.classList.add('theme-switching');
    root?.setAttribute('data-admin-theme', next);
    root?.style.setProperty('color-scheme', next);
    document.documentElement.style.colorScheme = next;
    document.documentElement.style.backgroundColor = background;
    document.body.style.backgroundColor = background;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', background);
    if (themeSwitchTimeout) window.clearTimeout(themeSwitchTimeout);
    themeSwitchTimeout = window.setTimeout(() => root?.classList.remove('theme-switching'), 120);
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
