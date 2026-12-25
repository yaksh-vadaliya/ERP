import { Writing } from './LoadingScreen.js';
import { Card } from './Card.js';
import React, { useEffect, useState } from 'react';
import { PERMISSIONS, type AuthenticatedUser } from '@erp/shared';
import { ApiClientError, apiFetch } from '../lib/api.js';
import { AppShell } from './AppShell.js';
import SpotlightCard from './reactbits/SpotlightCard.js';
import { useDarkMode } from '../lib/theme.js';
import { useCountUp } from './useCountUp.js';
import { localDate, localMonthStart } from '../lib/date.js';

interface DashboardSummary {
  period: { from: string; to: string };
  kpis: {
    salesTotal: number;
    salesCredited: number;
    salesCount: number;
    purchasesTotal: number;
    purchasesCount: number;
    expensesTotal: number;
    expensesCount: number;
    totalReceivables: number;
    totalPayables: number;
  };
  inventory: {
    totalProducts: number;
    inStockCount: number;
    lowStockCount: number;
    outOfStockCount: number;
  };
  lowStockAlerts: Array<{
    id: string;
    sku: string;
    name: string;
    currentStock: number;
    reorderLevel: number;
    unitSymbol: string;
    stockStatus: string;
  }>;
  recentTransactions: Array<{
    id: string;
    type: string;
    reference: string;
    partyOrLabel: string;
    date: string;
    amount: number;
  }>;
}

const formatInr = (v: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(v);

function Money({ value }: { value: number }) {
  return <>{formatInr(useCountUp(value))}</>;
}

/** A KPI card with a soft light that follows the pointer. */
function KpiCard({ dark, className, children }: { dark?: boolean; className: string; children: React.ReactNode }) {
  const darkMode = useDarkMode();
  const onDark = dark || darkMode;
  return (
    <SpotlightCard
      theme={onDark ? 'dark' : 'light'}
      spotlightColor={onDark ? '#f2b33d' : '#0e6b4f'}
      intensity={0.18}
      style={{ '--spotlight-card-surface': dark ? 'var(--strong)' : 'var(--card)', '--spotlight-card-border': 'var(--line)', '--spotlight-card-shadow': 'var(--card-shadow)' } as React.CSSProperties}
      className={`animate-rise rounded-2xl p-5 transition-transform hover:-translate-y-0.5 ${className}`}
    >
      {children}
    </SpotlightCard>
  );
}

function DashboardInner({ user }: { user: AuthenticatedUser }) {
  const monthStart = localMonthStart();
  const today = localDate();

  const [from, setFrom] = useState(monthStart);
  const [to, setTo] = useState(today);
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadSummary = async (f = from, t = to) => {
    setErrorMsg(null);
    const key = `erp_dash:${user.id}:${f}:${t}`;
    const saved = sessionStorage.getItem(key);
    if (saved) setSummary(JSON.parse(saved) as DashboardSummary);
    setLoading(!saved);
    try {
      const res = await apiFetch<DashboardSummary>(`/dashboard/summary?from=${encodeURIComponent(f)}&to=${encodeURIComponent(t)}`);
      setSummary(res.data);
      sessionStorage.setItem(key, JSON.stringify(res.data));
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : 'Failed to load dashboard');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadSummary(monthStart, today);
  }, []);

  const shortcuts = [
    { href: '/sales', label: '+ Sale / Invoice', perm: PERMISSIONS.SALES_MANAGE },
    { href: '/customers', label: '+ Customer', perm: PERMISSIONS.CUSTOMERS_MANAGE },
    { href: '/products', label: '+ Product', perm: PERMISSIONS.PRODUCTS_MANAGE },
    { href: '/purchases', label: '+ Purchase Order', perm: PERMISSIONS.PURCHASES_MANAGE },
    { href: '/expenses', label: '+ Expense', perm: PERMISSIONS.EXPENSES_MANAGE },
  ].filter((s) => user.permissions.includes(s.perm));

  return (
    <div className="space-y-6">
      <Card className="rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void loadSummary(from, to);
          }}
          className="flex flex-wrap items-center gap-2.5 text-sm"
        >
          <label htmlFor="dash-from" className="text-xs font-semibold text-muted">From</label>
          <input id="dash-from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="min-h-10 rounded-xl border border-line-strong/50 bg-canvas/40 px-3 py-1.5 text-sm text-ink" />
          <label htmlFor="dash-to" className="text-xs font-semibold text-muted">To</label>
          <input id="dash-to" type="date" value={to} onChange={(e) => setTo(e.target.value)} className="min-h-10 rounded-xl border border-line-strong/50 bg-canvas/40 px-3 py-1.5 text-sm text-ink" />
          <button type="submit" className="min-h-10 px-4 py-1.5 rounded-xl bg-strong text-on-strong text-sm font-semibold hover:bg-primary transition-colors">
            Apply
          </button>
        </form>

        <div className="flex flex-wrap gap-2">
          {shortcuts.map((sc) => (
            <a key={sc.href} href={sc.href} className="inline-flex items-center min-h-10 px-3.5 py-1.5 rounded-xl bg-soft-strong text-ink text-xs font-bold hover:bg-line transition-colors">
              {sc.label}
            </a>
          ))}
        </div>
      </Card>

      {errorMsg && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">❌ {errorMsg}</div>}

      {loading || !summary ? (
        <Writing label="Loading dashboard summary" />
      ) : (
        <>
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <KpiCard className="border-t-4 border-t-primary">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold uppercase tracking-wider text-muted">Period Sales ({summary.kpis.salesCount})</p>
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-soft-strong text-ink text-xs font-bold">₹</span>
              </div>
              <p className="mt-3 text-2xl font-bold text-ink tabular-nums"><Money value={summary.kpis.salesTotal} /></p>
              {summary.kpis.salesCredited > 0 && <p className="mt-1 text-xs text-muted">After {formatInr(summary.kpis.salesCredited)} of credit notes</p>}
              <p className="mt-1 text-xs text-muted">Expenses: {formatInr(summary.kpis.expensesTotal)}</p>
            </KpiCard>

            <KpiCard className="border-t-4 border-t-accent">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold uppercase tracking-wider text-muted">Receivables</p>
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-accent text-on-accent text-xs font-bold">IN</span>
              </div>
              <p className="mt-3 text-2xl font-bold text-muted tabular-nums"><Money value={summary.kpis.totalReceivables} /></p>
              <p className="mt-1 text-xs text-muted">Total customer dues</p>
            </KpiCard>

            <KpiCard className="border-t-4 border-t-line-strong">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold uppercase tracking-wider text-muted">Payables</p>
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-canvas border border-line text-ink text-xs font-bold">OUT</span>
              </div>
              <p className="mt-3 text-2xl font-bold text-ink tabular-nums"><Money value={summary.kpis.totalPayables} /></p>
              <p className="mt-1 text-xs text-muted">Period purchases: {formatInr(summary.kpis.purchasesTotal)}</p>
            </KpiCard>

            <KpiCard dark className="text-on-strong">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold uppercase tracking-wider text-on-strong-muted">Inventory ({summary.inventory.totalProducts} SKUs)</p>
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-accent text-on-accent text-xs font-bold">!</span>
              </div>
              <p className="mt-3 text-xl font-bold text-on-strong">
                {summary.inventory.lowStockCount} Low / {summary.inventory.outOfStockCount} Out
              </p>
              <p className="mt-1 text-xs text-accent font-medium">{summary.inventory.inStockCount} healthy items</p>
            </KpiCard>
          </section>

          <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card className="rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between border-b border-line pb-3">
                <h2 className="text-base font-bold text-ink">Low-Stock & Out-of-Stock Alerts</h2>
                <a href="/inventory" className="text-xs font-semibold text-muted hover:text-ink hover:underline">View all</a>
              </div>
              {summary.lowStockAlerts.length === 0 ? (
                <p className="text-sm text-muted py-4">All active products are adequately stocked.</p>
              ) : (
                <ul className="divide-y divide-line text-sm">
                  {summary.lowStockAlerts.map((a) => (
                    <li key={a.id} className="py-3 flex items-center justify-between gap-3">
                      <div>
                        <p className="font-semibold text-ink">{a.name} <span className="font-mono text-xs text-muted">({a.sku})</span></p>
                        <p className="text-xs text-muted">
                          Available: <strong>{a.currentStock} {a.unitSymbol}</strong> (Min {a.reorderLevel})
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${a.stockStatus === 'OUT_OF_STOCK' ? 'bg-red-100 text-red-800' : 'bg-amber-100 text-amber-800'}`}>
                          {a.stockStatus === 'OUT_OF_STOCK' ? 'OUT' : 'LOW'}
                        </span>
                        {user.permissions.includes(PERMISSIONS.PURCHASES_MANAGE) && (
                          <a href={`/purchases?productId=${encodeURIComponent(a.id)}`} className="px-3 py-1.5 rounded-lg bg-primary text-on-strong text-xs font-semibold hover:bg-strong transition-colors">
                            Create PO
                          </a>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card className="rounded-2xl p-5 space-y-3">
              <div className="border-b border-line pb-3">
                <h2 className="text-base font-bold text-ink">Recent Transactions</h2>
              </div>
              {summary.recentTransactions.length === 0 ? (
                <p className="text-sm text-muted py-4">No transactions recorded yet.</p>
              ) : (
                <ul className="divide-y divide-line text-sm">
                  {summary.recentTransactions.map((tx) => (
                    <li key={`${tx.type}-${tx.id}`} className="py-3 flex items-center justify-between gap-3">
                      <div>
                        <p className="font-semibold text-ink">
                          <span className="font-mono text-xs px-1.5 py-0.5 rounded bg-canvas border border-line text-muted mr-2">{tx.reference}</span>
                          {tx.partyOrLabel}
                        </p>
                        <p className="text-xs text-muted mt-0.5">{tx.type} • {tx.date}</p>
                      </div>
                      <span className="font-bold text-ink whitespace-nowrap tabular-nums">{formatInr(tx.amount)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </section>
        </>
      )}
    </div>
  );
}

export function DashboardOverview() {
  return (
    <AppShell pageTitle="Dashboard" activePath="/dashboard" requiredPermission={PERMISSIONS.DASHBOARD_VIEW}>
      {(user) => <DashboardInner user={user} />}
    </AppShell>
  );
}
