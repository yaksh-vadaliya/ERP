import { Writing } from './LoadingScreen.js';
import { Card } from './Card.js';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { PERMISSIONS } from '@erp/shared';
import { useGst } from '../lib/gst.js';
import { ApiClientError, apiFetch, apiFetchAll } from '../lib/api.js';
import { AppShell } from './AppShell.js';
import { SortHeader } from './SortHeader.js';
import { Pager, type PageMeta } from './Pager.js';
import { localDate } from '../lib/date.js';

const API_BASE_URL = (import.meta.env.PUBLIC_API_URL as string | undefined) || 'http://localhost:4000/api/v1';

interface CustomerOption { id: string; code: string; name: string; stateCode: string; }
interface ProductOption {
  id: string; sku: string; name: string; sellingPrice: number; currentStock: number;
  taxRate: { ratePercent: number };
  unit: { symbol: string };
}

interface InvoiceLineRow {
  id: string;
  productId: string;
  description: string;
  quantity: number;
  unitPrice: number;
  discountAmount: number;
  taxRatePercent: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  lineTotal: number;
  creditedQty?: number;
  remainingCreditQty?: number;
  product: { id: string; sku: string; name: string; unit?: { symbol: string } };
}

interface InvoiceRow {
  id: string;
  invoiceNumber: string | null;
  customerId: string;
  invoiceDate: string;
  dueDate: string | null;
  status: 'DRAFT' | 'ISSUED' | 'PARTIALLY_PAID' | 'PAID' | 'CANCELLED';
  isOverdue: boolean;
  isInterState: boolean;
  subtotal: number;
  discountTotal: number;
  gstInvoice: boolean;
  cgstTotal: number;
  sgstTotal: number;
  igstTotal: number;
  roundOff: number;
  grandTotal: number;
  paidAmount: number;
  creditedAmount: number;
  balanceDue: number;
  notes: string;
  cancelledReason?: string;
  customer: CustomerOption;
  lines?: InvoiceLineRow[];
}

interface CreditNoteRow {
  id: string;
  creditNoteNumber: string;
  issueDate: string;
  reason: string;
  restockItems: boolean;
  grandTotal: number;
  customer: { name: string };
  salesInvoice: { invoiceNumber: string | null };
}

const formatInr = (v: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(v);

function SalesInner({
  canManage,
  canFinalize,
  canCancel,
  canCreditNote,
}: {
  canManage: boolean;
  canFinalize: boolean;
  canCancel: boolean;
  canCreditNote: boolean;
}) {
  const gst = useGst();
  const [tab, setTab] = useState<'invoices' | 'credit-notes'>('invoices');
  const [invoices, setInvoices] = useState<InvoiceRow[]>([]);
  const [creditNotes, setCreditNotes] = useState<CreditNoteRow[]>([]);
  const [pages, setPages] = useState({ invoices: 1, creditNotes: 1 });
  const [sort, setSort] = useState('');
  const [dates, setDates] = useState({ from: '', to: '' });
  const [meta, setMeta] = useState<{ invoices?: PageMeta; creditNotes?: PageMeta }>({});
  const [customers, setCustomers] = useState<CustomerOption[]>([]);
  const [products, setProducts] = useState<ProductOption[]>([]);
  const [bizStateCode, setBizStateCode] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const builderDialogRef = useRef<HTMLDialogElement>(null);
  const detailDialogRef = useRef<HTMLDialogElement>(null);
  const cnDialogRef = useRef<HTMLDialogElement>(null);

  const today = localDate();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({
    customerId: '',
    invoiceDate: today,
    dueDate: '',
    notes: '',
    lines: [{ productId: '', quantity: '1', unitPrice: '0', discountAmount: '0', taxRatePercent: '18' }],
  });

  const [detailInv, setDetailInv] = useState<InvoiceRow | null>(null);
  const [cnForm, setCnForm] = useState({
    reason: '',
    restockItems: true,
    lines: [] as Array<{ invoiceLineId: string; label: string; maxQty: number; quantity: string }>,
  });
  const [saving, setSaving] = useState(false);

  const loadAll = async (q = search, st = statusFilter) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const invParams = new URLSearchParams({ limit: '50', page: String(pages.invoices) });
      if (q.trim()) invParams.set('search', q.trim());
      if (st) invParams.set('status', st);
      if (sort) invParams.set('sort', sort);
      if (dates.from) invParams.set('from', dates.from);
      if (dates.to) invParams.set('to', dates.to);

      const [invRes, cnRes, custRes, prodRes, bizRes] = await Promise.all([
        apiFetch<InvoiceRow[]>(`/sales/invoices?${invParams.toString()}`),
        apiFetch<CreditNoteRow[]>(`/sales/credit-notes?limit=50&page=${pages.creditNotes}`),
        apiFetchAll<CustomerOption>('/customers?status=active'),
        apiFetchAll<ProductOption>('/products?archived=active&active=true'),
        apiFetch<{ stateCode: string }>('/settings/business'),
      ]);
      setInvoices(invRes.data);
      setCreditNotes(cnRes.data);
      setMeta({ invoices: invRes.meta, creditNotes: cnRes.meta });
      setCustomers(custRes.data);
      setProducts(prodRes.data);
      setBizStateCode(bizRes.data.stateCode || '');
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : 'Failed to load sales data');
    } finally {
      setLoading(false);
    }
  };

  const showFirstPage = () => setPages((prev) => ({ ...prev, invoices: 1 }));
  const changeSort = (order: string) => {
    setSort(order);
    showFirstPage();
  };

  useEffect(() => {
    void loadAll();
  }, [pages]);

  const selectedCustomer = customers.find((c) => c.id === form.customerId);
  const isInterStatePreview = Boolean(bizStateCode && selectedCustomer?.stateCode && bizStateCode !== selectedCustomer.stateCode);

  const previewTotals = useMemo(() => {
    let subtotal = 0;
    let tax = 0;
    for (const l of form.lines) {
      const gross = Number(l.quantity || 0) * Number(l.unitPrice || 0);
      const disc = Number(l.discountAmount || 0);
      const taxable = Math.max(0, gross - disc);
      const lineTax = taxable * (Number(l.taxRatePercent || 0) / 100);
      subtotal += taxable;
      tax += lineTax;
    }
    return {
      subtotal: Math.round(subtotal * 100) / 100,
      tax: Math.round(tax * 100) / 100,
      grand: Math.round((subtotal + tax) * 100) / 100,
    };
  }, [form.lines]);

  const openNewDraft = () => {
    setEditingId(null);
    setErrorMsg(null);
    const p = products[0];
    setForm({
      customerId: customers[0]?.id ?? '',
      invoiceDate: today,
      dueDate: '',
      notes: '',
      lines: p ? [{ productId: p.id, quantity: '1', unitPrice: String(p.sellingPrice), discountAmount: '0', taxRatePercent: gst ? String(p.taxRate.ratePercent) : '0' }] : [],
    });
    builderDialogRef.current?.showModal();
  };

  const openEditDraft = async (inv: InvoiceRow) => {
    setErrorMsg(null);
    try {
      const res = await apiFetch<InvoiceRow>(`/sales/invoices/${inv.id}`);
      const full = res.data;
      setEditingId(full.id);
      setForm({
        customerId: full.customerId,
        invoiceDate: full.invoiceDate,
        dueDate: full.dueDate ?? '',
        notes: full.notes,
        lines: (full.lines ?? []).map((l) => ({
          productId: l.productId,
          quantity: String(l.quantity),
          unitPrice: String(l.unitPrice),
          discountAmount: String(l.discountAmount),
          taxRatePercent: gst ? String(l.taxRatePercent) : '0',
        })),
      });
      detailDialogRef.current?.close();
      builderDialogRef.current?.showModal();
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : 'Failed to open invoice');
    }
  };

  const handleSaveDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg(null);
    try {
      const payload = {
        customerId: form.customerId,
        invoiceDate: form.invoiceDate,
        dueDate: form.dueDate,
        notes: form.notes,
        lines: form.lines.map((l) => ({
          productId: l.productId,
          quantity: Number(l.quantity),
          unitPrice: Number(l.unitPrice),
          discountAmount: Number(l.discountAmount || 0),
          taxRatePercent: Number(l.taxRatePercent),
        })),
      };
      if (editingId) {
        await apiFetch(`/sales/invoices/${editingId}`, { method: 'PATCH', body: JSON.stringify(payload) });
        setStatusMsg('Draft invoice updated.');
      } else {
        await apiFetch('/sales/invoices', { method: 'POST', body: JSON.stringify(payload) });
        setStatusMsg('Draft invoice created.');
      }
      builderDialogRef.current?.close();
      await loadAll();
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : 'Failed to save draft invoice');
    } finally {
      setSaving(false);
    }
  };

  const openDetail = async (id: string) => {
    setErrorMsg(null);
    try {
      const res = await apiFetch<InvoiceRow>(`/sales/invoices/${id}`);
      setDetailInv(res.data);
      detailDialogRef.current?.showModal();
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : 'Failed to open invoice');
    }
  };

  const handleFinalize = async (id: string) => {
    setErrorMsg(null);
    try {
      const res = await apiFetch<InvoiceRow>(`/sales/invoices/${id}/finalize`, {
        method: 'POST',
        headers: { 'Idempotency-Key': crypto.randomUUID() },
      });
      setStatusMsg(`Invoice ${res.data.invoiceNumber} finalized and stock deducted.`);
      detailDialogRef.current?.close();
      await loadAll();
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : 'Finalization failed');
    }
  };

  const handleCancel = async (id: string) => {
    const reason = window.prompt('Enter cancellation reason:');
    if (!reason || reason.trim().length < 3) return;
    setErrorMsg(null);
    try {
      await apiFetch(`/sales/invoices/${id}/cancel`, {
        method: 'POST',
        headers: { 'Idempotency-Key': crypto.randomUUID() },
        body: JSON.stringify({ reason: reason.trim() }),
      });
      setStatusMsg('Invoice cancelled.');
      detailDialogRef.current?.close();
      await loadAll();
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : 'Cancellation failed');
    }
  };

  const openCreditNoteModal = (inv: InvoiceRow) => {
    setErrorMsg(null);
    setCnForm({
      reason: '',
      restockItems: true,
      lines: (inv.lines ?? []).map((l) => ({
        invoiceLineId: l.id,
        label: `${l.product.sku} — ${l.product.name}`,
        maxQty: l.remainingCreditQty ?? l.quantity,
        quantity: '0',
      })),
    });
    detailDialogRef.current?.close();
    cnDialogRef.current?.showModal();
  };

  const handleIssueCreditNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detailInv) return;
    const selectedLines = cnForm.lines
      .filter((l) => Number(l.quantity) > 0)
      .map((l) => ({ invoiceLineId: l.invoiceLineId, quantity: Number(l.quantity) }));
    if (selectedLines.length === 0) {
      setErrorMsg('Enter a positive return quantity for at least one line item.');
      return;
    }
    setSaving(true);
    setErrorMsg(null);
    try {
      await apiFetch('/sales/credit-notes', {
        method: 'POST',
        headers: { 'Idempotency-Key': crypto.randomUUID() },
        body: JSON.stringify({
          salesInvoiceId: detailInv.id,
          issueDate: today,
          reason: cnForm.reason,
          restockItems: cnForm.restockItems,
          lines: selectedLines,
        }),
      });
      cnDialogRef.current?.close();
      setStatusMsg('Credit note issued.');
      await loadAll();
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : 'Failed to issue credit note');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="tablist" aria-label="Sales sections" className="inline-flex flex-wrap rounded-xl bg-soft border border-line p-1 gap-1">
          <button type="button" role="tab" aria-selected={tab === 'invoices'} onClick={() => setTab('invoices')} className={`min-h-10 px-4 py-1.5 rounded-lg text-sm font-medium transition-colors ${tab === 'invoices' ? 'bg-surface text-ink shadow-xs font-semibold' : 'text-muted hover:text-ink'}`}>
            Sales Invoices ({meta.invoices?.total ?? invoices.length})
          </button>
          <button type="button" role="tab" aria-selected={tab === 'credit-notes'} onClick={() => setTab('credit-notes')} className={`min-h-10 px-4 py-1.5 rounded-lg text-sm font-medium transition-colors ${tab === 'credit-notes' ? 'bg-surface text-ink shadow-xs font-semibold' : 'text-muted hover:text-ink'}`}>
            Credit Notes ({meta.creditNotes?.total ?? creditNotes.length})
          </button>
        </div>

        {canManage && (
          <button type="button" onClick={openNewDraft} className="min-h-11 px-4 py-2 rounded-xl bg-primary text-on-strong text-sm font-semibold hover:bg-strong transition-colors">
            + New Invoice
          </button>
        )}
      </div>

      {statusMsg && <div role="status" className="rounded-xl border border-line-strong/50 bg-soft-strong/45 px-4 py-3 text-sm font-medium text-ink">{statusMsg}</div>}
      {errorMsg && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">❌ {errorMsg}</div>}

      {tab === 'invoices' && (
        <Card className="rounded-2xl overflow-hidden">
          <div className="p-4 border-b border-line bg-canvas/50">
            <search>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setPages((prev) => ({ ...prev, invoices: 1 }));
                }}
                className="flex flex-wrap gap-2"
              >
                <input type="search" placeholder="Search invoice # or customer..." value={search} onChange={(e) => setSearch(e.target.value)} className="min-h-10 flex-1 min-w-48 rounded-xl border border-line-strong/50 bg-surface px-3 py-1.5 text-sm text-ink" />
                <select
                  aria-label="Filter invoice status"
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value);
                    setPages((prev) => ({ ...prev, invoices: 1 }));
                  }}
                  className="min-h-10 rounded-xl border border-line-strong/50 px-3 py-1.5 text-sm bg-surface text-ink"
                >
                  <option value="">All Statuses</option>
                  <option value="DRAFT">Draft</option>
                  <option value="ISSUED">Issued</option>
                  <option value="PARTIALLY_PAID">Partially Paid</option>
                  <option value="PAID">Paid</option>
                  <option value="OVERDUE">Overdue</option>
                  <option value="CANCELLED">Cancelled</option>
                </select>
                <label className="flex items-center gap-1.5 text-xs text-muted">
                  From
                  <input type="date" value={dates.from} onChange={(e) => { setDates({ ...dates, from: e.target.value }); showFirstPage(); }} className="min-h-10 rounded-xl border border-line-strong/50 px-3 py-1.5 text-sm bg-surface text-ink" />
                </label>
                <label className="flex items-center gap-1.5 text-xs text-muted">
                  To
                  <input type="date" value={dates.to} onChange={(e) => { setDates({ ...dates, to: e.target.value }); showFirstPage(); }} className="min-h-10 rounded-xl border border-line-strong/50 px-3 py-1.5 text-sm bg-surface text-ink" />
                </label>
                <button type="submit" className="min-h-10 px-4 py-1.5 rounded-xl border border-line-strong/50 bg-surface text-sm font-medium text-ink hover:bg-canvas transition-colors">Search</button>
              </form>
            </search>
          </div>

          <div tabIndex={0} role="region" aria-labelledby="sales-inv-caption" className="table-wrapper">
            <table className="w-full text-left text-sm">
              <caption id="sales-inv-caption" className="visually-hidden">Sales invoices</caption>
              <thead className="bg-soft border-b border-line text-xs uppercase text-ink">
                <tr>
                  <SortHeader label="Invoice #" field="number" sort={sort} onSort={changeSort} />
                  <SortHeader label="Date" field="date" sort={sort} onSort={changeSort} />
                  <SortHeader label="Customer" field="customer" sort={sort} onSort={changeSort} />
                  <SortHeader label="Status" field="status" sort={sort} onSort={changeSort} />
                  <SortHeader label="Total" field="total" sort={sort} onSort={changeSort} align="right" />
                  <th scope="col" className="px-4 py-3 text-right">Balance Due</th>
                  <th scope="col" className="px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/70">
                {loading ? (
                  <tr><td colSpan={7} className="px-4 py-8 text-center text-muted"><Writing label="Loading invoices" /></td></tr>
                ) : invoices.length === 0 ? (
                  <tr><td colSpan={7} className="px-4 py-8 text-center text-muted">No invoices found.</td></tr>
                ) : (
                  invoices.map((inv) => (
                    <tr key={inv.id} className="hover:bg-canvas/60 transition-colors">
                      <td className="px-4 py-3 font-mono text-xs font-semibold">
                        <button type="button" onClick={() => void openDetail(inv.id)} className="text-muted hover:text-ink hover:underline font-semibold">
                          {inv.invoiceNumber ?? 'DRAFT'}
                        </button>
                      </td>
                      <td className="date px-4 py-3 text-xs text-muted">{inv.invoiceDate}</td>
                      <td className="px-4 py-3 font-medium text-ink">{inv.customer.name}</td>
                      <td className="px-4 py-3">
                        <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${inv.isOverdue ? 'bg-red-100 text-red-800' : inv.status === 'PAID' ? 'bg-soft-strong text-ink' : 'bg-canvas border border-line text-muted'}`}>
                          {inv.isOverdue ? 'OVERDUE' : inv.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-ink">{formatInr(inv.grandTotal)}</td>
                      <td className="px-4 py-3 text-right font-medium text-muted">{formatInr(inv.balanceDue)}</td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-2">
                          <button type="button" onClick={() => void openDetail(inv.id)} className="min-h-8 px-2.5 py-1 rounded-lg border border-line-strong/50 bg-surface text-xs font-medium text-ink hover:bg-canvas">
                            View
                          </button>
                          {inv.status !== 'DRAFT' && (
                            <a href={`${API_BASE_URL}/sales/invoices/${inv.id}/pdf`} target="_blank" rel="noreferrer" className="inline-flex items-center min-h-8 px-2.5 py-1 rounded-lg bg-primary text-on-strong hover:bg-strong text-xs font-semibold transition-colors">
                              PDF
                            </a>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <Pager meta={meta.invoices} onPage={(page) => setPages((prev) => ({ ...prev, invoices: page }))} />
        </Card>
      )}

      {tab === 'credit-notes' && (
        <Card className="rounded-2xl overflow-hidden">
          <div tabIndex={0} role="region" aria-labelledby="cn-caption" className="table-wrapper">
            <table className="w-full text-left text-sm">
              <caption id="cn-caption" className="visually-hidden">Credit notes</caption>
              <thead className="bg-soft border-b border-line text-xs uppercase text-ink">
                <tr>
                  <th scope="col" className="px-4 py-3">Credit Note #</th>
                  <th scope="col" className="px-4 py-3">Invoice #</th>
                  <th scope="col" className="px-4 py-3">Date</th>
                  <th scope="col" className="px-4 py-3">Customer</th>
                  <th scope="col" className="px-4 py-3">Restocked</th>
                  <th scope="col" className="px-4 py-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/70">
                {creditNotes.length === 0 ? (
                  <tr><td colSpan={6} className="px-4 py-8 text-center text-muted">No credit notes issued yet.</td></tr>
                ) : (
                  creditNotes.map((cn) => (
                    <tr key={cn.id} className="hover:bg-canvas/60 transition-colors">
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-ink">{cn.creditNoteNumber}</td>
                      <td className="px-4 py-3 font-mono text-xs text-muted">{cn.salesInvoice.invoiceNumber ?? '—'}</td>
                      <td className="date px-4 py-3 text-xs text-muted">{cn.issueDate}</td>
                      <td className="px-4 py-3 font-medium text-ink">{cn.customer.name}</td>
                      <td className="px-4 py-3 text-xs text-muted">{cn.restockItems ? 'Yes' : 'No'}</td>
                      <td className="px-4 py-3 text-right font-semibold text-ink">{formatInr(cn.grandTotal)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <Pager meta={meta.creditNotes} onPage={(page) => setPages((prev) => ({ ...prev, creditNotes: page }))} />
        </Card>
      )}

      {/* Invoice Builder Dialog */}
      <dialog ref={builderDialogRef} aria-labelledby="inv-builder-title" className="m-auto w-full max-w-4xl rounded-2xl border border-line p-0 shadow-2xl">
        <form onSubmit={handleSaveDraft} className="p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-line pb-3">
            <div>
              <h2 id="inv-builder-title" className="text-lg font-bold text-ink">{editingId ? 'Edit Draft Invoice' : 'New Draft Invoice'}</h2>
              {gst && <p className="text-xs text-muted">Tax Mode: {isInterStatePreview ? 'Inter-State (IGST)' : 'Intra-State (CGST + SGST)'}</p>}
            </div>
            <button type="button" onClick={() => builderDialogRef.current?.close()} aria-label="Close" className="min-w-9 min-h-9 rounded-lg text-muted hover:bg-canvas">✕</button>
          </div>
          {errorMsg && (
            <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800">
              ❌ {errorMsg}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="flex flex-col gap-1">
              <label htmlFor="inv-cust" className="text-xs font-medium text-ink">Customer *</label>
              <select id="inv-cust" required value={form.customerId} onChange={(e) => setForm({ ...form, customerId: e.target.value })} className="min-h-10 rounded-xl border border-line-strong/50 px-3 py-1.5 text-sm bg-surface text-ink">
                {customers.map((c) => <option key={c.id} value={c.id}>{c.name} {c.stateCode ? `(State ${c.stateCode})` : ''}</option>)}
              </select>
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="inv-date" className="text-xs font-medium text-ink">Invoice Date *</label>
              <input id="inv-date" type="date" required value={form.invoiceDate} onChange={(e) => setForm({ ...form, invoiceDate: e.target.value })} className="min-h-10 rounded-xl border border-line-strong/50 px-3 py-1.5 text-sm text-ink" />
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="inv-due" className="text-xs font-medium text-ink">Due Date</label>
              <input id="inv-due" type="date" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} className="min-h-10 rounded-xl border border-line-strong/50 px-3 py-1.5 text-sm text-ink" />
            </div>
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="inv-notes" className="text-xs font-medium text-ink">Notes</label>
            <textarea id="inv-notes" rows={2} maxLength={1000} placeholder="Optional, printed on the invoice" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="rounded-xl border border-line-strong/50 px-3 py-1.5 text-sm text-ink" />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase text-muted">Line Items</span>
              <button
                type="button"
                onClick={() => {
                  const p = products[0];
                  if (!p) return;
                  setForm({
                    ...form,
                    lines: [...form.lines, { productId: p.id, quantity: '1', unitPrice: String(p.sellingPrice), discountAmount: '0', taxRatePercent: gst ? String(p.taxRate.ratePercent) : '0' }],
                  });
                }}
                className="text-xs font-semibold text-muted hover:text-ink hover:underline"
              >
                + Add Line
              </button>
            </div>
            {form.lines.map((line, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                <select
                  aria-label={`Line ${idx + 1} product`}
                  value={line.productId}
                  onChange={(e) => {
                    const p = products.find((x) => x.id === e.target.value);
                    setForm({
                      ...form,
                      lines: form.lines.map((l, i) =>
                        i === idx
                          ? { ...l, productId: e.target.value, unitPrice: String(p?.sellingPrice ?? l.unitPrice), taxRatePercent: gst ? String(p?.taxRate.ratePercent ?? l.taxRatePercent) : '0' }
                          : l
                      ),
                    });
                  }}
                  className="col-span-5 min-h-10 rounded-lg border border-line-strong/50 px-2 py-1 text-xs bg-surface text-ink"
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.sku} — {p.name} (Stock: {p.currentStock} {p.unit.symbol})
                    </option>
                  ))}
                </select>
                <input type="number" step="0.001" min="0.001" required placeholder="Qty" value={line.quantity} onChange={(e) => setForm({ ...form, lines: form.lines.map((l, i) => (i === idx ? { ...l, quantity: e.target.value } : l)) })} className="col-span-2 min-h-10 rounded-lg border border-line-strong/50 px-2 py-1 text-xs text-ink" />
                <input type="number" step="0.01" min="0" required placeholder="Price" value={line.unitPrice} onChange={(e) => setForm({ ...form, lines: form.lines.map((l, i) => (i === idx ? { ...l, unitPrice: e.target.value } : l)) })} className="col-span-2 min-h-10 rounded-lg border border-line-strong/50 px-2 py-1 text-xs text-ink" />
                <input type="number" step="0.01" min="0" placeholder="Disc" value={line.discountAmount} onChange={(e) => setForm({ ...form, lines: form.lines.map((l, i) => (i === idx ? { ...l, discountAmount: e.target.value } : l)) })} className="col-span-1 min-h-10 rounded-lg border border-line-strong/50 px-2 py-1 text-xs text-ink" />
                {gst && <input type="number" step="0.01" min="0" max="100" required placeholder="GST%" value={line.taxRatePercent} onChange={(e) => setForm({ ...form, lines: form.lines.map((l, i) => (i === idx ? { ...l, taxRatePercent: e.target.value } : l)) })} className="col-span-1 min-h-10 rounded-lg border border-line-strong/50 px-2 py-1 text-xs text-ink" />}
                {form.lines.length > 1 && (
                  <button type="button" onClick={() => setForm({ ...form, lines: form.lines.filter((_, i) => i !== idx) })} className="col-span-1 text-xs text-red-600">✕</button>
                )}
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-line pt-3 text-sm">
            <div className="text-xs text-muted space-x-4">
              <span>Subtotal: <strong className="text-ink">{formatInr(previewTotals.subtotal)}</strong></span>
              {gst && <span>GST: <strong className="text-ink">{formatInr(previewTotals.tax)}</strong></span>}
              <span>Est. Total: <strong className="text-ink">{formatInr(previewTotals.grand)}</strong></span>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => builderDialogRef.current?.close()} className="min-h-10 px-4 py-2 rounded-xl border border-line-strong/50 bg-surface text-sm text-ink hover:bg-canvas">Cancel</button>
              <button type="submit" disabled={saving} className="min-h-10 px-4 py-2 rounded-xl bg-primary text-on-strong text-sm font-semibold hover:bg-strong transition-colors">
                {saving ? 'Saving...' : 'Save Draft'}
              </button>
            </div>
          </div>
        </form>
      </dialog>

      {/* Invoice Detail Dialog */}
      <dialog ref={detailDialogRef} aria-labelledby="inv-detail-title" className="m-auto w-full max-w-3xl rounded-2xl border border-line p-0 shadow-2xl">
        {detailInv && (
          <div className="p-6 space-y-4">
            <div className="flex items-start justify-between border-b border-line pb-3">
              <div>
                <h2 id="inv-detail-title" className="text-lg font-bold text-ink">
                  {detailInv.invoiceNumber ?? 'DRAFT INVOICE'} — {detailInv.customer.name}
                </h2>
                <p className="text-xs text-muted">
                  Date: {detailInv.invoiceDate} | Status: {detailInv.status}{detailInv.gstInvoice && ` | Supply: ${detailInv.isInterState ? 'IGST' : 'CGST + SGST'}`}
                </p>
              </div>
              <button type="button" onClick={() => detailDialogRef.current?.close()} aria-label="Close" className="min-w-9 min-h-9 rounded-lg text-muted hover:bg-canvas">✕</button>
            </div>
            {errorMsg && (
              <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800">
                ❌ {errorMsg}
              </div>
            )}
            {detailInv.status === 'CANCELLED' && detailInv.cancelledReason && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs text-amber-900">
                Cancelled: {detailInv.cancelledReason}
              </div>
            )}

            <div className="overflow-x-auto border border-line rounded-xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-soft border-b border-line text-ink">
                  <tr>
                    <th className="px-3 py-2">Item</th>
                    <th className="px-3 py-2 text-right">Qty</th>
                    <th className="px-3 py-2 text-right">Rate</th>
                    {detailInv.gstInvoice && <th className="px-3 py-2 text-right">GST %</th>}
                    <th className="px-3 py-2 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/70">
                  {(detailInv.lines ?? []).map((l) => (
                    <tr key={l.id} className="hover:bg-canvas/60">
                      <td className="px-3 py-2 text-ink">{l.product.sku} — {l.product.name}</td>
                      <td className="px-3 py-2 text-right">{l.quantity}</td>
                      <td className="px-3 py-2 text-right">{formatInr(l.unitPrice)}</td>
                      {detailInv.gstInvoice && <td className="px-3 py-2 text-right">{l.taxRatePercent}%</td>}
                      <td className="px-3 py-2 text-right font-semibold text-ink">{formatInr(l.lineTotal)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {detailInv.notes && <p className="text-xs text-muted whitespace-pre-wrap break-words">Notes: {detailInv.notes}</p>}
            <div className="flex flex-wrap items-center justify-between gap-4 text-sm pt-2">
              <div className="space-y-0.5 text-xs text-muted">
                <p>Subtotal: {formatInr(detailInv.subtotal)}{detailInv.gstInvoice && ' | '}{!detailInv.gstInvoice ? '' : detailInv.isInterState ? `IGST: ${formatInr(detailInv.igstTotal)}` : `CGST: ${formatInr(detailInv.cgstTotal)} | SGST: ${formatInr(detailInv.sgstTotal)}`}</p>
                <p className="text-sm font-bold text-ink">Grand Total: {formatInr(detailInv.grandTotal)} | Balance Due: {formatInr(detailInv.balanceDue)}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {detailInv.status === 'DRAFT' && canManage && (
                  <button type="button" onClick={() => void openEditDraft(detailInv)} className="min-h-9 px-3 py-1.5 rounded-lg border border-line-strong/50 bg-surface text-xs font-medium text-ink hover:bg-canvas">Edit Draft</button>
                )}
                {detailInv.status === 'DRAFT' && canFinalize && (
                  <button type="button" onClick={() => void handleFinalize(detailInv.id)} className="min-h-9 px-3 py-1.5 rounded-lg bg-strong text-on-strong hover:bg-primary text-xs font-semibold transition-colors">Finalize Invoice</button>
                )}
                {detailInv.status !== 'DRAFT' && (
                  <a href={`${API_BASE_URL}/sales/invoices/${detailInv.id}/pdf`} target="_blank" rel="noreferrer" className="inline-flex items-center min-h-9 px-3 py-1.5 rounded-lg bg-primary text-on-strong hover:bg-strong text-xs font-semibold transition-colors">Download PDF</a>
                )}
                {(detailInv.status === 'ISSUED' || detailInv.status === 'PARTIALLY_PAID' || detailInv.status === 'PAID') && canCreditNote && (
                  <button type="button" onClick={() => openCreditNoteModal(detailInv)} className="min-h-9 px-3 py-1.5 rounded-lg border border-amber-500 text-amber-800 hover:bg-amber-50 text-xs font-medium">Issue Credit Note</button>
                )}
                {detailInv.status !== 'CANCELLED' && detailInv.paidAmount === 0 && detailInv.creditedAmount === 0 && canCancel && (
                  <button type="button" onClick={() => void handleCancel(detailInv.id)} className="min-h-9 px-3 py-1.5 rounded-lg border border-red-300 text-red-700 hover:bg-red-50 text-xs font-medium">Cancel</button>
                )}
              </div>
            </div>
          </div>
        )}
      </dialog>

      {/* Credit Note Dialog */}
      <dialog ref={cnDialogRef} aria-labelledby="cn-modal-title" className="m-auto w-full max-w-xl rounded-2xl border border-line p-0 shadow-2xl">
        <form onSubmit={handleIssueCreditNote} className="p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-line pb-3">
            <h2 id="cn-modal-title" className="text-lg font-bold text-ink">Issue Credit Note</h2>
            <button type="button" onClick={() => cnDialogRef.current?.close()} aria-label="Close" className="min-w-9 min-h-9 rounded-lg text-muted hover:bg-canvas">✕</button>
          </div>
          {errorMsg && (
            <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800">
              ❌ {errorMsg}
            </div>
          )}
          <div className="flex flex-col gap-1">
            <label htmlFor="cn-reason" className="text-xs font-medium text-ink">Reason *</label>
            <input id="cn-reason" type="text" required minLength={3} value={cnForm.reason} onChange={(e) => setCnForm({ ...cnForm, reason: e.target.value })} className="min-h-10 rounded-xl border border-line-strong/50 px-3 py-1.5 text-sm text-ink" />
          </div>
          <label className="flex items-center gap-2 text-sm text-ink">
            <input type="checkbox" checked={cnForm.restockItems} onChange={(e) => setCnForm({ ...cnForm, restockItems: e.target.checked })} className="accent-primary" />
            Restock returned quantities back into inventory
          </label>
          <div className="space-y-2">
            {cnForm.lines.map((l, idx) => (
              <div key={l.invoiceLineId} className="flex items-center justify-between border border-line bg-canvas/40 rounded-xl p-2.5 text-xs">
                <span className="text-ink">{l.label} (Max {l.maxQty})</span>
                <input type="number" step="0.001" min="0" max={l.maxQty} value={l.quantity} onChange={(e) => setCnForm({ ...cnForm, lines: cnForm.lines.map((x, i) => (i === idx ? { ...x, quantity: e.target.value } : x)) })} className="w-24 min-h-9 rounded-lg border border-line-strong/50 bg-surface px-2 text-right text-ink" />
              </div>
            ))}
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => cnDialogRef.current?.close()} className="min-h-10 px-4 py-2 rounded-xl border border-line-strong/50 bg-surface text-sm text-ink hover:bg-canvas">Cancel</button>
            <button type="submit" disabled={saving} className="min-h-10 px-4 py-2 rounded-xl bg-primary text-on-strong text-sm font-semibold hover:bg-strong transition-colors">
              {saving ? 'Issuing...' : 'Issue Credit Note'}
            </button>
          </div>
        </form>
      </dialog>
    </div>
  );
}

export function SalesPanel() {
  return (
    <AppShell pageTitle="Sales & Invoices" activePath="/sales" requiredPermission={PERMISSIONS.SALES_VIEW}>
      {(user) => (
        <SalesInner
          canManage={user.permissions.includes(PERMISSIONS.SALES_MANAGE)}
          canFinalize={user.permissions.includes(PERMISSIONS.SALES_FINALIZE)}
          canCancel={user.permissions.includes(PERMISSIONS.SALES_CANCEL)}
          canCreditNote={user.permissions.includes(PERMISSIONS.SALES_CREDIT_NOTE)}
        />
      )}
    </AppShell>
  );
}
