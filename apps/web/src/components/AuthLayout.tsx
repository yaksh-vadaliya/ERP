import type { ReactNode } from 'react';
import Aurora from './reactbits/Aurora.js';
import { LedgerPreview } from './LedgerPreview.js';
import { ThemeToggle } from './ThemeToggle.js';

/** Sign-in and password screens: the brand on one side, the form on the other. */
export function AuthLayout({ title, intro, children }: { title: string; intro?: ReactNode; children: ReactNode }) {
  return (
    <div className="min-h-dvh grid lg:grid-cols-[1.15fr_1fr] grid-rows-[auto_1fr] lg:grid-rows-1 bg-surface">
      <aside className="relative isolate overflow-hidden bg-strong-deep text-white px-5 py-5 sm:px-8 lg:p-12 flex flex-col lg:justify-between lg:gap-10">
        <div className="absolute inset-0 -z-10 opacity-70 pointer-events-none" aria-hidden="true">
          <Aurora colorStops={['#0e6b4f', '#2f9a75', '#0b5a43']} speed={0.5} height={0.75} opacity={0.8} mouseInteraction={false} />
        </div>
        <p className="flex items-center gap-3">
          <img src="/logo.svg" alt="" className="h-9 w-9 lg:h-11 lg:w-11" />
          <span className="text-xl lg:text-2xl font-bold tracking-tight">Khatavo</span>
        </p>
        <div className="hidden lg:flex justify-center">
          <LedgerPreview />
        </div>
        <p className="hidden lg:block max-w-lg text-3xl xl:text-4xl font-bold leading-tight tracking-tight text-balance">
          Sales, stock and payments, kept in one book.
        </p>
      </aside>

      <div className="notebook relative flex items-start lg:items-center justify-center px-5 sm:px-8 py-10">
        <ThemeToggle className="fixed top-3.5 right-4 lg:top-5 lg:right-5 z-10" />
        <main className="w-full max-w-md animate-rise rounded-xl border border-line-strong/60 bg-surface p-6 sm:p-8 shadow-[var(--card-shadow)]">
          <h1 className="book-title text-3xl text-ink">{title}</h1>
          {intro && <div className="mt-2 text-sm text-muted">{intro}</div>}
          {children}
        </main>
      </div>
    </div>
  );
}
