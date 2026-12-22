import React, { useEffect, useState } from 'react';
import { PERMISSIONS, type AuthenticatedUser } from '@erp/shared';
import { ApiClientError, apiFetch } from '../lib/api.js';
import { AppShell } from './AppShell.js';
import SpotlightCard from './reactbits/SpotlightCard.js';
import { useCountUp } from './useCountUp.js';
import { localDate, localMonthStart } from '../lib/date.js';

interface DashboardSummary {
  period: { from: string; to: string };
  kpis: {
    salesTotal: number;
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
  return (
    <SpotlightCard
      theme={dark ? 'dark' : 'light'}
      spotlightColor={dark ? '#B4D658' : '#7A9F2A'}
      intensity={0.18}
      style={dark ? ({ '--spotlight-card-surface': '#2B3A0A' } as React.CSSProperties) : undefined}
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
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await apiFetch<DashboardSummary>(`/dashboard/summary?from=${encodeURIComponent(f)}&to=${encodeURIComponent(t)}`);
      setSummary(res.data);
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
      <div className="olive-card rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void loadSummary(from, to);
          }}
          className="flex flex-wrap items-center gap-2.5 text-sm"
        >
          <label htmlFor="dash-from" className="text-xs font-semibold text-[#4D6B17]">From</label>
          <input id="dash-from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="min-h-10 rounded-xl border border-[#7A9F2A]/50 bg-[#F5FAE6]/40 px-3 py-1.5 text-sm text-[#2B3A0A]" />
          <label htmlFor="dash-to" className="text-xs font-semibold text-[#4D6B17]">To</label>
          <input id="dash-to" type="date" value={to} onChange={(e) => setTo(e.target.value)} className="min-h-10 rounded-xl border border-[#7A9F2A]/50 bg-[#F5FAE6]/40 px-3 py-1.5 text-sm text-[#2B3A0A]" />
          <button type="submit" className="min-h-10 px-4 py-1.5 rounded-xl bg-[#2B3A0A] text-[#F5FAE6] text-sm font-semibold hover:bg-[#4D6B17] transition-colors">
            Apply
          </button>
        </form>

        <div className="flex flex-wrap gap-2">
          {shortcuts.map((sc) => (
            <a key={sc.href} href={sc.href} className="inline-flex items-center min-h-10 px-3.5 py-1.5 rounded-xl bg-[#D9EC9A] text-[#2B3A0A] text-xs font-bold hover:bg-[#B4D658] transition-colors">
              {sc.label}
            </a>
          ))}
        </div>
      </div>

      {errorMsg && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">❌ {errorMsg}</div>}

      {loading || !summary ? (
        <p className="text-sm text-[#4D6B17]">Loading dashboard summary...</p>
      ) : (
        <>
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <KpiCard className="border-t-4 border-t-[#4D6B17]">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold uppercase tracking-wider text-[#4D6B17]">Period Sales ({summary.kpis.salesCount})</p>
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#D9EC9A] text-[#2B3A0A] text-xs font-bold">₹</span>
              </div>
              <p className="mt-3 text-2xl font-bold text-[#2B3A0A] tabular-nums"><Money value={summary.kpis.salesTotal} /></p>
              <p className="mt-1 text-xs text-[#4D6B17]">Expenses: {formatInr(summary.kpis.expensesTotal)}</p>
            </KpiCard>

            <KpiCard className="border-t-4 border-t-[#7A9F2A]">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold uppercase tracking-wider text-[#4D6B17]">Receivables</p>
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#B4D658] text-[#2B3A0A] text-xs font-bold">IN</span>
              </div>
              <p className="mt-3 text-2xl font-bold text-[#4D6B17] tabular-nums"><Money value={summary.kpis.totalReceivables} /></p>
              <p className="mt-1 text-xs text-[#4D6B17]">Total customer dues</p>
            </KpiCard>

            <KpiCard className="border-t-4 border-t-[#B4D658]">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold uppercase tracking-wider text-[#4D6B17]">Payables</p>
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#F5FAE6] border border-[#D9EC9A] text-[#2B3A0A] text-xs font-bold">OUT</span>
              </div>
              <p className="mt-3 text-2xl font-bold text-[#2B3A0A] tabular-nums"><Money value={summary.kpis.totalPayables} /></p>
              <p className="mt-1 text-xs text-[#4D6B17]">Period purchases: {formatInr(summary.kpis.purchasesTotal)}</p>
            </KpiCard>

            <KpiCard dark className="text-[#F5FAE6]">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold uppercase tracking-wider text-[#D9EC9A]">Inventory ({summary.inventory.totalProducts} SKUs)</p>
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#B4D658] text-[#2B3A0A] text-xs font-bold">!</span>
              </div>
              <p className="mt-3 text-xl font-bold text-[#F5FAE6]">
                {summary.inventory.lowStockCount} Low / {summary.inventory.outOfStockCount} Out
              </p>
              <p className="mt-1 text-xs text-[#B4D658] font-medium">{summary.inventory.inStockCount} healthy items</p>
            </KpiCard>
          </section>

          <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="olive-card rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between border-b border-[#D9EC9A] pb-3">
                <h2 className="text-base font-bold text-[#2B3A0A]">Low-Stock & Out-of-Stock Alerts</h2>
                <a href="/inventory" className="text-xs font-semibold text-[#4D6B17] hover:text-[#2B3A0A] hover:underline">View all</a>
              </div>
              {summary.lowStockAlerts.length === 0 ? (
                <p className="text-sm text-[#4D6B17] py-4">All active products are adequately stocked.</p>
              ) : (
                <ul className="divide-y divide-[#D9EC9A] text-sm">
                  {summary.lowStockAlerts.map((a) => (
                    <li key={a.id} className="py-3 flex items-center justify-between gap-3">
                      <div>
                        <p className="font-semibold text-[#2B3A0A]">{a.name} <span className="font-mono text-xs text-[#4D6B17]">({a.sku})</span></p>
                        <p className="text-xs text-[#4D6B17]">
                          Available: <strong>{a.currentStock} {a.unitSymbol}</strong> (Min {a.reorderLevel})
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${a.stockStatus === 'OUT_OF_STOCK' ? 'bg-red-100 text-red-800' : 'bg-amber-100 text-amber-800'}`}>
                          {a.stockStatus === 'OUT_OF_STOCK' ? 'OUT' : 'LOW'}
                        </span>
                        {user.permissions.includes(PERMISSIONS.PURCHASES_MANAGE) && (
                          <a href={`/purchases?productId=${encodeURIComponent(a.id)}`} className="px-3 py-1.5 rounded-lg bg-[#4D6B17] text-[#F5FAE6] text-xs font-semibold hover:bg-[#2B3A0A] transition-colors">
                            Create PO
                          </a>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="olive-card rounded-2xl p-5 space-y-3">
              <div className="border-b border-[#D9EC9A] pb-3">
                <h2 className="text-base font-bold text-[#2B3A0A]">Recent Transactions</h2>
              </div>
              {summary.recentTransactions.length === 0 ? (
                <p className="text-sm text-[#4D6B17] py-4">No transactions recorded yet.</p>
              ) : (
                <ul className="divide-y divide-[#D9EC9A] text-sm">
                  {summary.recentTransactions.map((tx) => (
                    <li key={`${tx.type}-${tx.id}`} className="py-3 flex items-center justify-between gap-3">
                      <div>
                        <p className="font-semibold text-[#2B3A0A]">
                          <span className="font-mono text-xs px-1.5 py-0.5 rounded bg-[#F5FAE6] border border-[#D9EC9A] text-[#4D6B17] mr-2">{tx.reference}</span>
                          {tx.partyOrLabel}
                        </p>
                        <p className="text-xs text-[#4D6B17] mt-0.5">{tx.type} • {tx.date}</p>
                      </div>
                      <span className="font-bold text-[#2B3A0A] whitespace-nowrap tabular-nums">{formatInr(tx.amount)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        </>
      )}
    </div>
  );
}

export function DashboardOverview() {
  return (
    <AppShell pageTitle="Dashboard" activePath="/" requiredPermission={PERMISSIONS.DASHBOARD_VIEW}>
      {(user) => <DashboardInner user={user} />}
    </AppShell>
  );
}
