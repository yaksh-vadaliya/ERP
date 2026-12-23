import type { CSSProperties } from 'react';

/** Sample entries only. The balance is their real total: 12,480 - 8,260 + 5,000 - 1,450. */
const ENTRIES = [
  { date: '12 Dec', name: 'Sharma Hardware', note: 'Sale, 24 brass valves', amount: 12480 },
  { date: '13 Dec', name: 'National Wholesale', note: 'Stock received', amount: -8260 },
  { date: '13 Dec', name: 'Patel Electricals', note: 'Paid by UPI', amount: 5000 },
  { date: '14 Dec', name: 'Electricity bill', note: 'Expense', amount: -1450 },
];
const rupees = (value: number) => `${value < 0 ? '−' : ''}₹${Math.abs(value).toLocaleString('en-IN')}`;

/** A page from a ledger that writes itself. Decoration, so screen readers skip it. */
export function LedgerPreview() {
  let balance = 0;
  return (
    <div aria-hidden="true" className="ledger relative w-full max-w-md select-none">
      <div className="ledger-sheet ledger-under absolute inset-0" />
      <div className="ledger-sheet relative pt-5 pb-4 pr-5 pl-15">
        <div className="flex items-baseline justify-between text-[#17153b]">
          <span className="text-sm font-bold">December</span>
          <span className="text-xs text-[#6b6890]">Page 42</span>
        </div>
        <ul className="mt-2">
          {ENTRIES.map((entry, i) => {
            balance += entry.amount;
            return (
              <li key={entry.name} className="ledger-line relative flex h-14 items-center gap-3 border-b border-[#c9d8f5]" style={{ '--i': i } as CSSProperties}>
                <span className="absolute -left-13 w-10 whitespace-nowrap text-right text-[11px] text-[#6b6890]">{entry.date}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-[#17153b]">{entry.name}</span>
                  <span className="block truncate text-xs text-[#6b6890]">{entry.note}</span>
                </span>
                <span className={`text-sm font-semibold tabular-nums ${entry.amount < 0 ? 'text-[#b4233f]' : 'text-[#0b7a5b]'}`}>{rupees(entry.amount)}</span>
              </li>
            );
          })}
        </ul>
        <div className="ledger-line flex items-center justify-between pt-3 text-[#17153b]" style={{ '--i': ENTRIES.length } as CSSProperties}>
          <span className="text-sm font-bold">Balance</span>
          <span className="text-lg font-bold tabular-nums">{rupees(balance)}</span>
        </div>
      </div>
    </div>
  );
}
