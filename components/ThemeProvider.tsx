'use client';

import { createContext, useCallback, useContext, useEffect, useState } from 'react';

type Theme = 'dark' | 'light';

const ThemeContext = createContext<{
  theme: Theme;
  toggleTheme: () => void;
}>({ theme: 'dark', toggleTheme: () => {} });

let themeSwitchTimeout: number | undefined;

const getStoredTheme = (): Theme => {
  if (typeof window === 'undefined') return 'dark';
  return localStorage.getItem('theme') === 'light' ? 'light' : 'dark';
};

const applyTheme = (next: Theme) => {
  const root = document.getElementById('site-root');
  if (!root) return;
  const background = next === 'light' ? '#f8fafc' : '#0b0f1a';
  root.classList.add('theme-switching');
  root.setAttribute('data-theme', next);
  root.style.colorScheme = next;
  document.documentElement.style.colorScheme = next;
  document.documentElement.style.backgroundColor = background;
  document.body.style.backgroundColor = background;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', background);
  if (themeSwitchTimeout) window.clearTimeout(themeSwitchTimeout);
  themeSwitchTimeout = window.setTimeout(() => root.classList.remove('theme-switching'), 120);
};

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<Theme>('dark');

  useEffect(() => {
    const saved = getStoredTheme();
    setTheme(saved);
    const background = saved === 'light' ? '#f8fafc' : '#0b0f1a';
    document.documentElement.style.colorScheme = saved;
    document.documentElement.style.backgroundColor = background;
    document.body.style.backgroundColor = background;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', background);
    if (document.getElementById('site-root')?.getAttribute('data-theme') === saved) {
      document.getElementById('site-root')?.style.setProperty('color-scheme', saved);
    } else {
      applyTheme(saved);
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme(current => {
      const next = current === 'dark' ? 'light' : 'dark';
      localStorage.setItem('theme', next);
      applyTheme(next);
      return next;
    });
  }, []);

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export const useTheme = () => useContext(ThemeContext);
