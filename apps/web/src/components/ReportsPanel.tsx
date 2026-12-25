import { Card } from './Card.js';
import { useEffect, useState } from 'react';
import { PERMISSIONS } from '@erp/shared';
import { Writing } from './LoadingScreen.js';
import { ApiClientError, apiFetch, apiFetchAll } from '../lib/api.js';
import { AppShell } from './AppShell.js';
import { localDate, localMonthStart } from '../lib/date.js';

const API_BASE_URL = (import.meta.env.PUBLIC_API_URL as string | undefined) || 'http://localhost:4000/api/v1';
const formatInr = (v: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(v);

interface Option {
  id: string;
  name: string;
}

const LABELS: Record<string, string> = {
  invoiceNumber: 'Invoice #', invoiceDate: 'Date', customerCode: 'Customer code', customerName: 'Customer',
  receiptNumber: 'Receipt #', poNumber: 'PO #', receiptDate: 'Date', supplierCode: 'Supplier code', supplierName: 'Supplier',
  supplierInvoiceRef: 'Supplier invoice', taxTotal: 'Tax', grandTotal: 'Grand total', paidAmount: 'Paid', creditedAmount: 'Credited', netSales: 'Net sales',
  balanceDue: 'Balance due', sku: 'SKU', currentStock: 'In stock', reorderLevel: 'Minimum', purchaseCost: 'Unit cost',
  stockValue: 'Stock value', stockStatus: 'Status', openingBalance: 'Opening balance', totalBilled: 'Billed', totalCredited: 'Credited',
  totalPaid: 'Paid', outstandingBalance: 'Outstanding', expenseNumber: 'Expense #', expenseDate: 'Date', paymentMethod: 'Method',
  count: 'Records', totalStockValue: 'Stock value', totalAmount: 'Total',
};
const label = (key: string) => LABELS[key] ?? key;
const SELECT = 'min-h-10 max-w-full rounded-xl border border-line-strong/50 px-3 py-1.5 text-sm bg-surface text-ink';

type ReportTab = 'sales' | 'purchases' | 'inventory' | 'receivables' | 'payables' | 'expenses';

interface ReportData {
  rows: Array<Record<string, unknown>>;
  totals?: Record<string, number>;
  byCategory?: Array<{ category: string; total: number }>;
}

function ReportsInner({ canExport }: { canExport: boolean }) {
  const monthStart = localMonthStart();
  const today = localDate();

  const [tab, setTab] = useState<ReportTab>('sales');
  const [from, setFrom] = useState(monthStart);
  const [to, setTo] = useState(today);
  const [stockFilter, setStockFilter] = useState('ALL');
  const [status, setStatus] = useState('');
  const [supplierId, setSupplierId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [suppliers, setSuppliers] = useState<Option[]>([]);
  const [categories, setCategories] = useState<Option[]>([]);
  const [data, setData] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const buildReportPath = (t: ReportTab, asCsv: boolean) => {
    const params = new URLSearchParams();
    if (asCsv) params.set('format', 'csv');
    if (t === 'sales' || t === 'purchases' || t === 'expenses') {
      if (from) params.set('from', from);
      if (to) params.set('to', to);
      if (t === 'sales' && status) params.set('status', status);
      if (t === 'purchases' && supplierId) params.set('supplierId', supplierId);
      if (t === 'expenses' && categoryId) params.set('categoryId', categoryId);
      return `/reports/${t}?${params.toString()}`;
    }
    if (t === 'inventory') {
      params.set('stockStatus', stockFilter);
      return `/reports/inventory?${params.toString()}`;
    }
    params.set('type', t);
    return `/reports/balances?${params.toString()}`;
  };

  const loadReport = async (t = tab) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await apiFetch<ReportData>(buildReportPath(t, false));
      setData(res.data);
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : 'Failed to load report');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadReport(tab);
  }, [tab]);

  useEffect(() => {
    // Someone allowed to see reports may not be allowed to list suppliers; that filter is then left out.
    apiFetchAll<Option>('/suppliers?status=all').then((res) => setSuppliers(res.data)).catch(() => undefined);
    apiFetch<Option[]>('/masters/expense-categories').then((res) => setCategories(res.data)).catch(() => undefined);
  }, []);

  const rows = data?.rows ?? [];
  const columns = rows.length > 0 ? Object.keys(rows[0]).filter((k) => k !== 'id') : [];

  return (
    <div className="space-y-4">
      <div role="tablist" aria-label="Report types" className="inline-flex flex-wrap rounded-xl bg-soft border border-line p-1 gap-1">
        {[
          { id: 'sales', label: 'Sales' },
          { id: 'purchases', label: 'Purchases' },
          { id: 'inventory', label: 'Inventory' },
          { id: 'receivables', label: 'Customer Receivables' },
          { id: 'payables', label: 'Supplier Payables' },
          { id: 'expenses', label: 'Expenses' },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            onClick={() => setTab(item.id as ReportTab)}
            className={`min-h-10 px-3.5 py-1.5 rounded-lg text-sm font-medium transition-colors ${tab === item.id ? 'bg-surface text-ink shadow-xs font-semibold' : 'text-muted hover:text-ink'}`}
          >
            {item.label}
          </button>
        ))}
      </div>

      <Card className="rounded-2xl flex flex-wrap items-center justify-between gap-3 p-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void loadReport(tab);
          }}
          className="flex flex-wrap items-center gap-2 text-sm"
        >
          {(tab === 'sales' || tab === 'purchases' || tab === 'expenses') && (
            <>
              <label htmlFor="rep-from" className="text-xs font-medium text-muted">From</label>
              <input id="rep-from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="min-h-10 rounded-xl border border-line-strong/50 px-3 py-1.5 text-sm text-ink bg-surface" />
              <label htmlFor="rep-to" className="text-xs font-medium text-muted">To</label>
              <input id="rep-to" type="date" value={to} onChange={(e) => setTo(e.target.value)} className="min-h-10 rounded-xl border border-line-strong/50 px-3 py-1.5 text-sm text-ink bg-surface" />
            </>
          )}
          {tab === 'sales' && (
            <select aria-label="Invoice status" value={status} onChange={(e) => setStatus(e.target.value)} className={SELECT}>
              <option value="">All issued invoices</option>
              <option value="ISSUED">Issued</option>
              <option value="PARTIALLY_PAID">Partially paid</option>
              <option value="PAID">Paid</option>
              <option value="OVERDUE">Overdue</option>
              <option value="CANCELLED">Cancelled</option>
              <option value="DRAFT">Draft</option>
            </select>
          )}
          {tab === 'purchases' && suppliers.length > 0 && (
            <select aria-label="Supplier" value={supplierId} onChange={(e) => setSupplierId(e.target.value)} className={SELECT}>
              <option value="">All suppliers</option>
              {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          )}
          {tab === 'expenses' && categories.length > 0 && (
            <select aria-label="Expense category" value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className={SELECT}>
              <option value="">All categories</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          )}
          {tab === 'inventory' && (
            <select aria-label="Inventory filter" value={stockFilter} onChange={(e) => setStockFilter(e.target.value)} className="min-h-10 rounded-xl border border-line-strong/50 px-3 py-1.5 text-sm bg-surface text-ink">
              <option value="ALL">All Items</option>
              <option value="LOW_OR_OUT">Low & Out of Stock</option>
              <option value="LOW_STOCK">Low Stock Only</option>
              <option value="OUT_OF_STOCK">Out of Stock Only</option>
            </select>
          )}
          <button type="submit" className="min-h-10 px-4 py-1.5 rounded-xl border border-line-strong/50 bg-surface text-sm font-medium text-ink hover:bg-canvas transition-colors">
            Run Report
          </button>
        </form>

        {canExport && (
          <a
            href={`${API_BASE_URL}${buildReportPath(tab, true)}`}
            className="inline-flex items-center min-h-10 px-4 py-1.5 rounded-xl bg-primary text-on-strong text-sm font-semibold hover:bg-strong transition-colors"
          >
            Export CSV
          </a>
        )}
      </Card>

      {errorMsg && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">❌ {errorMsg}</div>}

      {data?.totals && (
        <div className="flex flex-wrap gap-4 bg-soft border border-line rounded-2xl px-4 py-3 text-xs">
          {Object.entries(data.totals).map(([k, v]) => (
            <div key={k}>
              <span className="text-muted uppercase mr-1.5 font-medium">{label(k)}:</span>
              <strong className="text-ink">{k === 'count' ? v : formatInr(v)}</strong>
            </div>
          ))}
        </div>
      )}

      {tab === 'expenses' && data?.byCategory && data.byCategory.length > 0 && (
        <Card className="rounded-2xl p-4">
          <h2 className="text-sm font-semibold text-ink">Total by category</h2>
          <dl className="mt-3 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2 lg:grid-cols-3">
            {data.byCategory.map((c) => (
              <div key={c.category} className="flex justify-between gap-3 border-b border-line pb-1.5">
                <dt className="text-muted">{c.category}</dt>
                <dd className="font-semibold text-ink">{formatInr(c.total)}</dd>
              </div>
            ))}
          </dl>
        </Card>
      )}

      <Card className="rounded-2xl overflow-hidden">
        <div tabIndex={0} role="region" aria-labelledby="rep-caption" className="table-wrapper">
          <table className="w-full text-left text-xs">
            <caption id="rep-caption" className="visually-hidden">{tab} report results</caption>
            <thead className="bg-soft border-b border-line uppercase text-ink">
              <tr>
                {columns.map((col) => (
                  <th key={col} scope="col" className="px-4 py-3 whitespace-nowrap">{label(col)}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line/70">
              {loading ? (
                <tr><td colSpan={Math.max(1, columns.length)} className="px-4 py-8 text-center text-muted"><Writing label="Running report" /></td></tr>
              ) : rows.length === 0 ? (
                <tr><td colSpan={Math.max(1, columns.length)} className="px-4 py-8 text-center text-muted">No records match the selected filters.</td></tr>
              ) : (
                rows.map((row, idx) => (
                  <tr key={idx} className="hover:bg-canvas/60 transition-colors">
                    {columns.map((col) => {
                      const val = row[col];
                      const isMoney = typeof val === 'number' && !['currentStock', 'reorderLevel'].includes(col);
                      return (
                        <td key={col} className="px-4 py-2.5 whitespace-nowrap text-ink">
                          {isMoney ? formatInr(val) : String(val ?? '—')}
                        </td>
                      );
                    })}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

export function ReportsPanel() {
  return (
    <AppShell pageTitle="Reports & CSV Exports" activePath="/reports" requiredPermission={PERMISSIONS.REPORTS_VIEW}>
      {(user) => <ReportsInner canExport={user.permissions.includes(PERMISSIONS.REPORTS_EXPORT)} />}
    </AppShell>
  );
}
