import { useDarkMode } from '../lib/theme.js';
import Aurora from './reactbits/Aurora.js';
import { ThemeToggle } from './ThemeToggle.js';

/** Slow aurora behind the sign-in and password screens, plus the theme switch. */
export function AuthBackground() {
  const dark = useDarkMode();
  return (
    <>
      <div className="fixed inset-0 -z-10 pointer-events-none" aria-hidden="true">
        <Aurora
          colorStops={dark ? ['#4f46e5', '#06b6d4', '#a855f7'] : ['#818cf8', '#67e8f9', '#c084fc']}
          lightMode={!dark}
          speed={0.6}
          height={0.7}
          opacity={0.85}
          mouseInteraction={false}
        />
      </div>
      <ThemeToggle className="fixed top-4 right-4" />
    </>
  );
}
