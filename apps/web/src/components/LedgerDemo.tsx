import { useState } from 'react';

const PRICE = 320;
const GST = 0.18;
const SELL = 5;
const RECEIVE = 10;
const REORDER_AT = 5;
const rupees = (value: number) => `₹${value.toLocaleString('en-IN')}`;

interface Entry {
  id: number;
  what: string;
  effect: string;
}

const START = { stock: 12, due: 0, sold: 0, entries: [{ id: 0, what: 'Opening stock, brass valves', effect: '12 in stock' }] as Entry[] };

/** A tiny, made-up shop that follows Khatavo's real rules, so visitors can see what one entry changes. */
export function LedgerDemo() {
  const [shop, setShop] = useState(START);
  const [note, setNote] = useState('Try it: sell five valves and watch the page.');

  const write = (change: Partial<typeof START>, what: string, effect: string, message: string) => {
    setShop({ ...shop, ...change, entries: [...shop.entries, { id: shop.entries.length, what, effect }] });
    setNote(message);
  };

  const sell = () => {
    if (shop.stock < SELL) {
      setNote(`Only ${shop.stock} left, so a sale of ${SELL} is refused. Stock never goes below zero.`);
      return;
    }
    const total = SELL * PRICE * (1 + GST);
    const stock = shop.stock - SELL;
    write(
      { stock, due: shop.due + total, sold: shop.sold + 1 },
      `Invoice INV-${String(43 + shop.sold).padStart(4, '0')}, Sharma Hardware`,
      `${rupees(total)} with GST`,
      stock <= REORDER_AT ? `Sold. Only ${stock} left, so valves are now on the low-stock list.` : `Sold. Stock went down by ${SELL} and the customer now owes ${rupees(shop.due + total)}.`
    );
  };
  const receive = () => write({ stock: shop.stock + RECEIVE }, 'Goods received, National Wholesale', `+${RECEIVE} in stock`, `Received. ${shop.stock + RECEIVE} valves are ready to sell.`);
  const pay = () => {
    if (shop.due === 0) {
      setNote('Nobody owes anything yet. Sell something first.');
      return;
    }
    write({ due: 0 }, 'Payment by UPI, Sharma Hardware', `${rupees(shop.due)} received`, 'Paid. The balance is back to zero.');
  };

  const low = shop.stock <= REORDER_AT;
  const button = 'min-h-11 rounded-lg border border-line-strong bg-surface px-4 text-sm font-semibold text-ink hover:border-primary hover:bg-soft active:translate-y-px transition';
  const figures = [
    { label: 'In stock', value: String(shop.stock), alert: shop.stock === 0 ? 'Out of stock' : low ? 'Low stock' : '' },
    { label: 'Customer owes', value: rupees(shop.due), alert: '' },
  ];

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_1.25fr] lg:gap-14 items-start">
      <div>
        <h2 className="book-title text-3xl sm:text-4xl text-ink">One entry updates everything</h2>
        <p className="mt-4 max-w-[52ch] text-muted">
          In a paper khata, one sale means writing in four places. Here you write it once. This small sample shop follows the same rules as the real app.
        </p>
        <div className="mt-6 flex flex-wrap gap-2.5">
          <button type="button" onClick={sell} className={button}>Sell {SELL} valves</button>
          <button type="button" onClick={pay} className={button}>Take the payment</button>
          <button type="button" onClick={receive} className={button}>Receive {RECEIVE} more</button>
        </div>
        <p role="status" className="mt-5 min-h-12 max-w-[46ch] text-sm font-medium text-ink">{note}</p>
      </div>

      <div className="rounded-lg border border-line-strong/60 bg-surface shadow-[var(--card-shadow)]">
        <dl className="grid grid-cols-2 divide-x divide-line border-b border-line">
          {figures.map((f) => (
            <div key={f.label} className="px-5 py-4">
              <dt className="text-sm text-muted">{f.label}</dt>
              <dd className="mt-0.5 flex flex-wrap items-baseline gap-x-3 text-2xl font-bold tabular-nums text-ink">
                {f.value}
                {f.alert && <span className="rounded bg-accent px-2 py-0.5 text-xs font-semibold text-on-accent">{f.alert}</span>}
              </dd>
            </div>
          ))}
        </dl>
        <ol className="landing-rules min-h-60 px-5" aria-label="Entries in the sample shop">
          {shop.entries.slice(-5).map((entry) => (
            <li key={entry.id} className="demo-entry flex h-12 items-center justify-between gap-4 text-sm">
              <span className="min-w-0 truncate text-ink">{entry.what}</span>
              <span className="shrink-0 font-semibold tabular-nums text-primary dark:text-accent">{entry.effect}</span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
