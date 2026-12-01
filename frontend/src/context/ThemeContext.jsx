import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';

const ThemeContext = createContext(null);

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(() => {
    return localStorage.getItem('nexora_theme') || 'dark';
  });

  const [resolvedDark, setResolvedDark] = useState(() => {
    const saved = localStorage.getItem('nexora_theme') || 'dark';
    return saved === 'dark';
  });

  useEffect(() => {
    const root = document.documentElement;
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');

    const applyTheme = () => {
      const useDark = theme === 'dark' || (theme === 'system' && mediaQuery.matches);
      root.classList.toggle('dark', useDark);
      setResolvedDark(useDark);
    };

    applyTheme();
    localStorage.setItem('nexora_theme', theme);

    mediaQuery.addEventListener('change', applyTheme);
    return () => mediaQuery.removeEventListener('change', applyTheme);
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      if (prev === 'system') return resolvedDark ? 'light' : 'dark';
      return prev === 'light' ? 'dark' : 'light';
    });
  }, [resolvedDark]);

  const value = useMemo(
    () => ({ theme, setTheme, toggleTheme, isDark: resolvedDark }),
    [theme, toggleTheme, resolvedDark]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
}
