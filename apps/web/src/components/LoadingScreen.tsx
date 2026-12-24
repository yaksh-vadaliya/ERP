import type { CSSProperties, ReactNode } from 'react';

/** Lines being written on a page, one after another. The label says what is on its way. */
export function Writing({ label, large = false }: { label: string; large?: boolean }) {
  const widths = large ? [78, 56, 90, 64] : [70, 48];
  return (
    <div role="status" className={`mx-auto w-full ${large ? 'max-w-64' : 'max-w-40 py-3'}`}>
      <div aria-hidden="true">
        {widths.map((width, i) => (
          <div key={width} className={`flex items-end border-b border-line-strong/50 ${large ? 'h-9 pb-2.5' : 'h-5 pb-1.5'}`}>
            <span className={`writing-line block rounded-full bg-primary ${large ? 'h-1.5' : 'h-1'}`} style={{ width: `${width}%`, '--i': i } as CSSProperties} />
          </div>
        ))}
      </div>
      <p className={`text-center text-muted ${large ? 'mt-6 font-medium' : 'mt-2.5 text-xs'}`}>{label}</p>
    </div>
  );
}

/** Fills the window like a notebook page. */
function FullPage({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={`notebook fixed inset-0 z-50 grid place-items-center bg-canvas px-5 text-ink ${className}`}>
      <div className="w-full max-w-sm rounded-xl border border-line-strong/60 bg-surface px-8 py-10 text-center shadow-[var(--card-shadow)]">
        <div className="mb-7 flex items-center justify-center gap-3">
          <img src="/logo.svg" alt="" width="40" height="40" />
          <span className="book-title text-3xl">Khatavo</span>
        </div>
        {children}
      </div>
    </div>
  );
}

/**
 * Shown while the app opens. It waits a moment before appearing, so a fast load never
 * flashes it, and after a while it admits that the connection is slow.
 */
export function LoadingScreen({ label = 'Opening your khata', immediate = false }: { label?: string; immediate?: boolean }) {
  return (
    <FullPage className={immediate ? '' : 'appear-late'}>
      <Writing large label={label} />
      <p className="appear-slow mt-2 text-sm text-muted">Your connection seems slow. Still trying.</p>
    </FullPage>
  );
}

/** Shown when the server cannot be reached, instead of an empty page. */
export function CannotOpen({ message }: { message: string }) {
  return (
    <FullPage>
      <div role="alert">
        <h1 className="text-lg font-bold">Khatavo can't open right now</h1>
        <p className="mt-2 text-sm text-muted">{message}</p>
      </div>
      <button type="button" onClick={() => window.location.reload()} className="mt-6 min-h-11 w-full rounded-xl bg-primary px-5 font-semibold text-white hover:brightness-110">
        Try again
      </button>
    </FullPage>
  );
}
