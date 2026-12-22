import Aurora from './reactbits/Aurora.js';

/** Slow green aurora behind the sign-in and password screens. */
export function AuthBackground() {
  return (
    <div className="fixed inset-0 -z-10 pointer-events-none" aria-hidden="true">
      <Aurora colorStops={['#B4D658', '#4D6B17', '#D9EC9A']} lightMode speed={0.6} height={0.7} opacity={0.85} mouseInteraction={false} />
    </div>
  );
}
