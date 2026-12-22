import { useEffect, useState } from 'react';

// The class on <html> is the source of truth. BaseLayout sets it before first paint.
export const THEME_KEY = 'erp_theme';

const isDarkNow = () => typeof document !== 'undefined' && document.documentElement.classList.contains('dark');

export function useDarkMode(): boolean {
  // Start as the server rendered it (light), or hydration keeps the wrong markup.
  const [dark, setDark] = useState(false);
  useEffect(() => {
    setDark(isDarkNow());
    const observer = new MutationObserver(() => setDark(isDarkNow()));
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
  }, []);
  return dark;
}

export function setDarkMode(dark: boolean): void {
  document.documentElement.classList.toggle('dark', dark);
  try {
    localStorage.setItem(THEME_KEY, dark ? 'dark' : 'light');
  } catch {
    // Storage can be unavailable; the choice then lasts for this page only.
  }
}
