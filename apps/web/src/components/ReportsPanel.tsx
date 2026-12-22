import { useEffect, useState } from 'react';
import { PERMISSIONS } from '@erp/shared';
import { ApiClientError, apiFetch } from '../lib/api.js';
import { AppShell } from './AppShell.js';
import { localDate, localMonthStart } from '../lib/date.js';

const API_BASE_URL = (import.meta.env.PUBLIC_API_URL as string | undefined) || 'http://localhost:4000/api/v1';
const formatInr = (v: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(v);

type ReportTab = 'sales' | 'purchases' | 'inventory' | 'receivables' | 'payables' | 'expenses';

function ReportsInner({ canExport }: { canExport: boolean }) {
  const monthStart = localMonthStart();
  const today = localDate();

  const [tab, setTab] = useState<ReportTab>('sales');
  const [from, setFrom] = useState(monthStart);
  const [to, setTo] = useState(today);
  const [stockFilter, setStockFilter] = useState('ALL');
  const [data, setData] = useState<{ rows: Array<Record<string, unknown>>; totals?: Record<string, number> } | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const buildReportPath = (t: ReportTab, asCsv: boolean) => {
    const params = new URLSearchParams();
    if (asCsv) params.set('format', 'csv');
    if (t === 'sales' || t === 'purchases' || t === 'expenses') {
      if (from) params.set('from', from);
      if (to) params.set('to', to);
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
      const res = await apiFetch<{ rows: Array<Record<string, unknown>>; totals?: Record<string, number> }>(buildReportPath(t, false));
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

  const rows = data?.rows ?? [];
  const columns = rows.length > 0 ? Object.keys(rows[0]).filter((k) => k !== 'id') : [];

  return (
    <div className="space-y-4">
      <div role="tablist" aria-label="Report types" className="inline-flex flex-wrap rounded-xl bg-[#E5F2BE] border border-[#D9EC9A] p-1 gap-1">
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
            className={`min-h-10 px-3.5 py-1.5 rounded-lg text-sm font-medium transition-colors ${tab === item.id ? 'bg-white text-[#2B3A0A] shadow-xs font-semibold' : 'text-[#4D6B17] hover:text-[#2B3A0A]'}`}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="olive-card rounded-2xl flex flex-wrap items-center justify-between gap-3 p-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void loadReport(tab);
          }}
          className="flex flex-wrap items-center gap-2 text-sm"
        >
          {(tab === 'sales' || tab === 'purchases' || tab === 'expenses') && (
            <>
              <label htmlFor="rep-from" className="text-xs font-medium text-[#4D6B17]">From</label>
              <input id="rep-from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="min-h-10 rounded-xl border border-[#7A9F2A]/50 px-3 py-1.5 text-sm text-[#2B3A0A] bg-white" />
              <label htmlFor="rep-to" className="text-xs font-medium text-[#4D6B17]">To</label>
              <input id="rep-to" type="date" value={to} onChange={(e) => setTo(e.target.value)} className="min-h-10 rounded-xl border border-[#7A9F2A]/50 px-3 py-1.5 text-sm text-[#2B3A0A] bg-white" />
            </>
          )}
          {tab === 'inventory' && (
            <select aria-label="Inventory filter" value={stockFilter} onChange={(e) => setStockFilter(e.target.value)} className="min-h-10 rounded-xl border border-[#7A9F2A]/50 px-3 py-1.5 text-sm bg-white text-[#2B3A0A]">
              <option value="ALL">All Items</option>
              <option value="LOW_OR_OUT">Low & Out of Stock</option>
              <option value="LOW_STOCK">Low Stock Only</option>
              <option value="OUT_OF_STOCK">Out of Stock Only</option>
            </select>
          )}
          <button type="submit" className="min-h-10 px-4 py-1.5 rounded-xl border border-[#7A9F2A]/50 bg-white text-sm font-medium text-[#2B3A0A] hover:bg-[#F5FAE6] transition-colors">
            Run Report
          </button>
        </form>

        {canExport && (
          <a
            href={`${API_BASE_URL}${buildReportPath(tab, true)}`}
            className="inline-flex items-center min-h-10 px-4 py-1.5 rounded-xl bg-[#4D6B17] text-[#F5FAE6] text-sm font-semibold hover:bg-[#2B3A0A] transition-colors"
          >
            Export CSV
          </a>
        )}
      </div>

      {errorMsg && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">❌ {errorMsg}</div>}

      {data?.totals && (
        <div className="flex flex-wrap gap-4 bg-[#EFF6DA] border border-[#D9EC9A] rounded-2xl px-4 py-3 text-xs">
          {Object.entries(data.totals).map(([k, v]) => (
            <div key={k}>
              <span className="text-[#4D6B17] uppercase mr-1.5 font-medium">{k}:</span>
              <strong className="text-[#2B3A0A]">{k === 'count' ? v : formatInr(v)}</strong>
            </div>
          ))}
        </div>
      )}

      <section className="olive-card rounded-2xl overflow-hidden">
        <div tabIndex={0} role="region" aria-labelledby="rep-caption" className="table-wrapper">
          <table className="w-full text-left text-xs">
            <caption id="rep-caption" className="visually-hidden">{tab} report results</caption>
            <thead className="bg-[#EFF6DA] border-b border-[#D9EC9A] uppercase text-[#2B3A0A]">
              <tr>
                {columns.map((col) => (
                  <th key={col} scope="col" className="px-4 py-3 whitespace-nowrap">{col}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D9EC9A]/70">
              {loading ? (
                <tr><td colSpan={Math.max(1, columns.length)} className="px-4 py-8 text-center text-[#4D6B17]">Running report...</td></tr>
              ) : rows.length === 0 ? (
                <tr><td colSpan={Math.max(1, columns.length)} className="px-4 py-8 text-center text-[#4D6B17]">No records match the selected filters.</td></tr>
              ) : (
                rows.map((row, idx) => (
                  <tr key={idx} className="hover:bg-[#F5FAE6]/60 transition-colors">
                    {columns.map((col) => {
                      const val = row[col];
                      const isMoney = typeof val === 'number' && !['currentStock', 'reorderLevel'].includes(col);
                      return (
                        <td key={col} className="px-4 py-2.5 whitespace-nowrap text-[#2B3A0A]">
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
      </section>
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
