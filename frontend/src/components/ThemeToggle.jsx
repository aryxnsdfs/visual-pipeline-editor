// ThemeToggle.jsx
// Light/Dark mode toggle with animated sun/moon icon

import { useState, useEffect, useCallback } from 'react';
import { Sun, Moon } from 'lucide-react';

export const ThemeToggle = () => {
  const [isDark, setIsDark] = useState(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('theme');
      if (saved) return saved === 'dark';
      return window.matchMedia('(prefers-color-scheme: dark)').matches;
    }
    return true;
  });

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    } else {
      root.classList.remove('dark');
      localStorage.setItem('theme', 'light');
    }
  }, [isDark]);

  const toggle = useCallback(() => setIsDark((prev) => !prev), []);

  return (
    <div className="theme-toggle">
      <span style={{ display: 'flex', color: 'var(--text-muted)' }}>
        {isDark ? <Moon size={15} /> : <Sun size={15} />}
      </span>
      <button
        className="theme-toggle-track"
        onClick={toggle}
        aria-label="Toggle theme"
        title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      >
        <div className="theme-toggle-thumb" />
      </button>
    </div>
  );
};
