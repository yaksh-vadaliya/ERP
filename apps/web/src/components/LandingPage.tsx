import type { ReactNode } from 'react';
import { LedgerDemo } from './LedgerDemo.js';
import { ThemeToggle } from './ThemeToggle.js';

const PARTS: Array<[name: string, what: string]> = [
  ['Sales and invoices', 'Draft, finalize and print, with the invoice ready as a PDF. If you are registered for GST, CGST and SGST or IGST is worked out from the customer’s state.'],
  ['Stock', 'Every sale, delivery and correction is recorded with who did it. Items running low are listed before they run out.'],
  ['Purchases', 'Order from suppliers and receive goods in one go or in parts. Stock rises only by what actually arrived.'],
  ['Payments and dues', 'Take part or full payments by cash, UPI, bank or cheque, and see what each customer owes and what you owe suppliers.'],
  ['Expenses and reports', 'Rent, power, transport and more by category. See sales, purchases, stock, dues and expenses for any dates, and export them to a spreadsheet.'],
  ['People and permissions', 'Give each person only the screens they need. Important changes are kept in a log with a name and time.'],
];

export const QUESTIONS: Array<[question: string, answer: string]> = [
  ['How do I get an account?', 'Create one with your email address or with Google, then enter your business details. It is free. If you work for a business that already uses Khatavo, ask its owner to add you instead.'],
  ['Do I need a GST number?', 'No. Choose “No” when you set up, and your invoices leave tax out. You can turn GST on later in Settings.'],
  ['Can other businesses see my records?', 'No. Each business has its own separate khata, and only the people you add can open yours.'],
  ['Do I need to install anything?', 'No. It opens in the browser on a computer, tablet or phone.'],
  ['Can I fix a mistake on a finished invoice?', 'Yes, with a credit note or a cancellation. Finished invoices are never changed quietly, so your records always match what the customer received.'],
  ['Does it file my GST returns?', 'No. It calculates GST on your invoices and gives you reports to work from. Filing stays with you or your accountant.'],
];

/** The public front page: sign in at the top, and what Khatavo is below it. */
export function LandingPage({ children }: { children: ReactNode }) {
  const wrap = 'mx-auto w-full max-w-6xl px-5 sm:px-8';
  const link = 'rounded px-1 py-2 hover:text-ink hover:underline underline-offset-4';
  return (
    <div className="landing min-h-dvh text-ink">
      <a href="#sign-in" className="visually-hidden">Skip to sign in</a>
      <header className="border-b border-line bg-surface/90 backdrop-blur">
        <div className={`${wrap} flex h-16 items-center gap-6`}>
          <a href="/" className="flex items-center gap-2.5 text-lg font-bold tracking-tight">
            <img src="/logo.svg" alt="" width="34" height="34" />
            Khatavo
          </a>
          <nav aria-label="On this page" className="ml-auto hidden gap-5 text-sm font-medium text-muted sm:flex">
            <a href="#try" className={link}>Try it</a>
            <a href="#overview" className={link}>What it does</a>
            <a href="#questions" className={link}>Questions</a>
          </nav>
          <ThemeToggle className="ml-auto sm:ml-0" />
        </div>
      </header>

      <main>
        <section className="landing-paper border-b border-line">
          <div className={`${wrap} grid gap-10 py-10 sm:py-14 lg:grid-cols-[1.2fr_minmax(0,25rem)] lg:gap-16 lg:py-[72px]`}>
            <div className="lg:pt-9">
              <h1 className="book-title text-[clamp(2.6rem,7vw,4.6rem)] leading-[1.05] lg:leading-[72px]">Your whole shop in one khata</h1>
              <p className="mt-5 max-w-[46ch] text-lg text-muted lg:mt-9 lg:leading-9 lg:translate-y-1">
                Khatavo keeps stock, invoices, purchases, payments and expenses together, so you always know what you have, what you sold and who still owes you.
              </p>
              <p className="mt-9 hidden leading-9 text-muted lg:block lg:translate-y-1">
                <span lang="hi" className="book-title text-2xl text-ink">खाता</span>{' '}
                <span className="ml-1 italic">khātā</span>: an account book, the kind Indian shops have kept for generations.
              </p>
            </div>
            <div id="sign-in" className="scroll-mt-6 rounded-xl border border-line-strong/60 bg-surface p-6 shadow-[var(--card-shadow)] sm:p-8 self-start">
              {children}
            </div>
          </div>
        </section>

        <section id="try" className={`${wrap} scroll-mt-4 py-16 sm:py-20`}>
          <LedgerDemo />
        </section>

        <section id="overview" className="scroll-mt-4 border-y border-line bg-surface">
          <div className={`${wrap} py-16 sm:py-20`}>
            <h2 className="book-title text-3xl sm:text-4xl">What you can keep in it</h2>
            <dl className="mt-8 border-t border-line-strong/60">
              {PARTS.map(([name, what]) => (
                <div key={name} className="grid gap-1 border-b border-line py-5 sm:grid-cols-[16rem_1fr] sm:gap-8">
                  <dt className="font-bold">{name}</dt>
                  <dd className="max-w-[65ch] text-muted">{what}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section className={`${wrap} py-16 sm:py-20`}>
          <h2 className="book-title text-3xl sm:text-4xl">The day at a glance</h2>
          <p className="mt-4 max-w-[60ch] text-muted">The first screen shows sales, dues, stock that needs ordering and the latest entries. This one uses sample data.</p>
          <div className="mt-8 overflow-hidden rounded-xl border border-line-strong/60 shadow-[var(--card-shadow)]">
            <img src="/overview-light.webp" alt="Khatavo dashboard with sales, money owed, low-stock items and recent transactions" width="1280" height="760" loading="lazy" className="block h-72 w-full object-cover object-[42%_0] sm:h-auto dark:hidden" />
            <img src="/overview-dark.webp" alt="Khatavo dashboard in dark mode with sales, money owed, low-stock items and recent transactions" width="1280" height="760" loading="lazy" className="hidden h-72 w-full object-cover object-[42%_0] sm:h-auto dark:block" />
          </div>
        </section>

        <section id="questions" className="scroll-mt-4 border-t border-line bg-surface">
          <div className={`${wrap} grid gap-8 py-16 sm:py-20 lg:grid-cols-[1fr_1.6fr]`}>
            <h2 className="book-title text-3xl sm:text-4xl">Common questions</h2>
            <div className="border-t border-line-strong/60">
              {QUESTIONS.map(([question, answer]) => (
                <details key={question} className="group border-b border-line">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 font-semibold [&::-webkit-details-marker]:hidden">
                    {question}
                    <span aria-hidden="true" className="text-xl font-normal text-muted transition-transform group-open:rotate-45">+</span>
                  </summary>
                  <p className="max-w-[62ch] pb-5 text-muted">{answer}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-strong-deep text-on-strong">
        <div className={`${wrap} flex flex-wrap items-center justify-between gap-4 py-8`}>
          <p className="book-title text-2xl">Khatavo</p>
          <nav aria-label="Legal" className="flex gap-5 text-sm sm:mr-auto sm:ml-6">
            <a href="/privacy" className="py-2 underline-offset-4 hover:underline">Privacy policy</a>
            <a href="/terms" className="py-2 underline-offset-4 hover:underline">Terms of use</a>
          </nav>
          <a href="/sign-up" className="inline-flex min-h-11 items-center rounded-lg bg-accent px-5 font-semibold text-on-accent hover:brightness-105">Create a free account</a>
        </div>
      </footer>
    </div>
  );
}
