import { setDarkMode, useDarkMode } from '../lib/theme.js';

export function ThemeToggle({ className = '' }: { className?: string }) {
  const dark = useDarkMode();
  const label = dark ? 'Switch to light mode' : 'Switch to dark mode';
  return (
    <button
      type="button"
      onClick={() => setDarkMode(!dark)}
      aria-label={label}
      title={label}
      className={`min-h-10 min-w-10 inline-flex items-center justify-center rounded-xl border border-line bg-surface text-ink hover:bg-soft transition-colors ${className}`}
    >
      <svg aria-hidden="true" className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        {dark ? (
          <path d="M12 3v2m0 14v2m9-9h-2M5 12H3m15.4-6.4L17 7M7 17l-1.4 1.4m0-12.8L7 7m10 10 1.4 1.4M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z" />
        ) : (
          <path d="M20.4 14.5A8.5 8.5 0 0 1 9.5 3.6 8.5 8.5 0 1 0 20.4 14.5Z" />
        )}
      </svg>
    </button>
  );
}
