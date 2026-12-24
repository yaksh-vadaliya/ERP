import { Card } from './Card.js';
import React, { useEffect, useRef, useState } from 'react';
import { PERMISSIONS } from '@erp/shared';
import { ApiClientError, apiFetch, apiFetchAll } from '../lib/api.js';
import { AppShell } from './AppShell.js';
import { Pager, type PageMeta } from './Pager.js';
import { localDate } from '../lib/date.js';

interface PartyOption { id: string; code: string; name: string; }
interface MethodOption { id: string; name: string; }
interface OpenDoc { id: string; refNumber: string; date: string; grandTotal: number; balanceDue: number; }

interface ReceiptRow {
  id: string;
  receiptNumber: string;
  receiptDate: string;
  amount: number;
  status: 'POSTED' | 'REVERSED';
  reference: string;
  notes: string;
  customer: PartyOption;
  paymentMethod: MethodOption;
}

interface SupplierPaymentRow {
  id: string;
  paymentNumber: string;
  paymentDate: string;
  amount: number;
  status: 'POSTED' | 'REVERSED';
  reference: string;
  notes: string;
  supplier: PartyOption;
  paymentMethod: MethodOption;
}

const formatInr = (v: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(v);

function PaymentsInner({ canManage, canReverse }: { canManage: boolean; canReverse: boolean }) {
  const [tab, setTab] = useState<'receipts' | 'supplier-payments'>('receipts');
  const [receipts, setReceipts] = useState<ReceiptRow[]>([]);
  const [supplierPayments, setSupplierPayments] = useState<SupplierPaymentRow[]>([]);
  const [pages, setPages] = useState({ receipts: 1, supplierPayments: 1 });
  const [partyFilter, setPartyFilter] = useState({ customerId: '', supplierId: '' });
  const [meta, setMeta] = useState<{ receipts?: PageMeta; supplierPayments?: PageMeta }>({});
  const [customers, setCustomers] = useState<PartyOption[]>([]);
  const [suppliers, setSuppliers] = useState<PartyOption[]>([]);
  const [methods, setMethods] = useState<MethodOption[]>([]);
  const [openDocs, setOpenDocs] = useState<OpenDoc[]>([]);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const dialogRef = useRef<HTMLDialogElement>(null);
  const today = localDate();
  const [modalKind, setModalKind] = useState<'receipt' | 'supplier-payment'>('receipt');
  const [form, setForm] = useState({
    partyId: '',
    date: today,
    amount: '',
    paymentMethodId: '',
    reference: '',
    notes: '',
    allocations: {} as Record<string, string>,
  });
  const [saving, setSaving] = useState(false);

  const loadAll = async () => {
    setErrorMsg(null);
    try {
      const [rcpRes, spRes, custRes, supRes, methRes] = await Promise.all([
        apiFetch<ReceiptRow[]>(`/payments/receipts?limit=50&page=${pages.receipts}&customerId=${partyFilter.customerId}`),
        apiFetch<SupplierPaymentRow[]>(`/payments/supplier-payments?limit=50&page=${pages.supplierPayments}&supplierId=${partyFilter.supplierId}`),
        apiFetchAll<PartyOption>('/customers?status=active'),
        apiFetchAll<PartyOption>('/suppliers?status=active'),
        apiFetch<MethodOption[]>('/masters/payment-methods'),
      ]);
      setReceipts(rcpRes.data);
      setSupplierPayments(spRes.data);
      setMeta({ receipts: rcpRes.meta, supplierPayments: spRes.meta });
      setCustomers(custRes.data);
      setSuppliers(supRes.data);
      setMethods(methRes.data);
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : 'Failed to load payments');
    }
  };

  useEffect(() => {
    void loadAll();
  }, [pages]);

  const loadOpenDocsForParty = async (kind: 'receipt' | 'supplier-payment', partyId: string) => {
    if (!partyId) {
      setOpenDocs([]);
      return;
    }
    if (kind === 'receipt') {
      const res = await apiFetchAll<{ id: string; invoiceNumber: string; invoiceDate: string; grandTotal: number; balanceDue: number; status: string }>(
        `/sales/invoices?customerId=${encodeURIComponent(partyId)}`
      );
      setOpenDocs(
        res.data
          .filter((inv) => inv.status !== 'DRAFT' && inv.status !== 'CANCELLED' && inv.balanceDue > 0)
          .map((inv) => ({
            id: inv.id,
            refNumber: inv.invoiceNumber ?? inv.id,
            date: inv.invoiceDate,
            grandTotal: inv.grandTotal,
            balanceDue: inv.balanceDue,
          }))
      );
    } else {
      const res = await apiFetchAll<{ id: string; receiptNumber: string; receiptDate: string; grandTotal: number; paidAmount: number }>(
        `/purchases/receipts?supplierId=${encodeURIComponent(partyId)}`
      );
      setOpenDocs(
        res.data
          .filter((gr) => gr.grandTotal - gr.paidAmount > 0)
          .map((gr) => ({
            id: gr.id,
            refNumber: gr.receiptNumber,
            date: gr.receiptDate,
            grandTotal: gr.grandTotal,
            balanceDue: Math.round((gr.grandTotal - gr.paidAmount) * 100) / 100,
          }))
      );
    }
  };

  const showOpenDocs = async (kind: 'receipt' | 'supplier-payment', partyId: string) => {
    setOpenDocs([]);
    try {
      await loadOpenDocsForParty(kind, partyId);
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : 'Failed to load outstanding documents');
    }
  };

  const openModal = async (kind: 'receipt' | 'supplier-payment') => {
    setModalKind(kind);
    setErrorMsg(null);
    const defaultPartyId = kind === 'receipt' ? customers[0]?.id ?? '' : suppliers[0]?.id ?? '';
    setForm({
      partyId: defaultPartyId,
      date: today,
      amount: '',
      paymentMethodId: methods[0]?.id ?? '',
      reference: '',
      notes: '',
      allocations: {},
    });
    await showOpenDocs(kind, defaultPartyId);
    dialogRef.current?.showModal();
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg(null);
    try {
      const allocations = Object.entries(form.allocations)
        .filter(([, val]) => Number(val) > 0)
        .map(([documentId, val]) => ({ documentId, allocatedAmount: Number(val) }));

      if (modalKind === 'receipt') {
        await apiFetch('/payments/receipts', {
          method: 'POST',
          headers: { 'Idempotency-Key': crypto.randomUUID() },
          body: JSON.stringify({
            customerId: form.partyId,
            receiptDate: form.date,
            amount: Number(form.amount),
            paymentMethodId: form.paymentMethodId,
            reference: form.reference,
            notes: form.notes,
            allocations,
          }),
        });
        setStatusMsg('Customer receipt posted.');
      } else {
        await apiFetch('/payments/supplier-payments', {
          method: 'POST',
          headers: { 'Idempotency-Key': crypto.randomUUID() },
          body: JSON.stringify({
            supplierId: form.partyId,
            paymentDate: form.date,
            amount: Number(form.amount),
            paymentMethodId: form.paymentMethodId,
            reference: form.reference,
            notes: form.notes,
            allocations,
          }),
        });
        setStatusMsg('Supplier payment posted.');
      }
      dialogRef.current?.close();
      await loadAll();
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : 'Failed to post payment');
    } finally {
      setSaving(false);
    }
  };

  const handleReverse = async (kind: 'receipts' | 'supplier-payments', id: string) => {
    const reason = window.prompt('Enter reversal reason:');
    if (!reason || reason.trim().length < 3) return;
    setErrorMsg(null);
    try {
      await apiFetch(`/payments/${kind}/${id}/reverse`, {
        method: 'POST',
        headers: { 'Idempotency-Key': crypto.randomUUID() },
        body: JSON.stringify({ reason: reason.trim() }),
      });
      setStatusMsg('Payment reversed.');
      await loadAll();
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : 'Reversal failed');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="tablist" aria-label="Payments sections" className="inline-flex flex-wrap rounded-xl bg-soft border border-line p-1 gap-1">
          <button type="button" role="tab" aria-selected={tab === 'receipts'} onClick={() => setTab('receipts')} className={`min-h-10 px-4 py-1.5 rounded-lg text-sm font-medium transition-colors ${tab === 'receipts' ? 'bg-surface text-ink shadow-xs font-semibold' : 'text-muted hover:text-ink'}`}>
            Customer Receipts ({meta.receipts?.total ?? receipts.length})
          </button>
          <button type="button" role="tab" aria-selected={tab === 'supplier-payments'} onClick={() => setTab('supplier-payments')} className={`min-h-10 px-4 py-1.5 rounded-lg text-sm font-medium transition-colors ${tab === 'supplier-payments' ? 'bg-surface text-ink shadow-xs font-semibold' : 'text-muted hover:text-ink'}`}>
            Supplier Payments ({meta.supplierPayments?.total ?? supplierPayments.length})
          </button>
        </div>

        {canManage && (
          <div className="flex gap-2">
            <button type="button" onClick={() => void openModal('receipt')} className="min-h-11 px-4 py-2 rounded-xl bg-primary text-on-strong text-sm font-semibold hover:bg-strong transition-colors">
              + Customer Receipt
            </button>
            <button type="button" onClick={() => void openModal('supplier-payment')} className="min-h-11 px-4 py-2 rounded-xl border border-line-strong/60 bg-surface text-ink text-sm font-semibold hover:bg-canvas transition-colors">
              + Supplier Payment
            </button>
          </div>
        )}
      </div>

      {statusMsg && <div role="status" className="rounded-xl border border-line-strong/50 bg-soft-strong/45 px-4 py-3 text-sm font-medium text-ink">{statusMsg}</div>}
      {errorMsg && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">❌ {errorMsg}</div>}

      <select
        aria-label={tab === 'receipts' ? 'Filter by customer' : 'Filter by supplier'}
        value={tab === 'receipts' ? partyFilter.customerId : partyFilter.supplierId}
        onChange={(e) => {
          const id = e.target.value;
          setPartyFilter((prev) => (tab === 'receipts' ? { ...prev, customerId: id } : { ...prev, supplierId: id }));
          setPages((prev) => (tab === 'receipts' ? { ...prev, receipts: 1 } : { ...prev, supplierPayments: 1 }));
        }}
        className="min-h-10 max-w-full rounded-xl border border-line-strong/50 px-3 py-1.5 text-sm bg-surface text-ink"
      >
        <option value="">{tab === 'receipts' ? 'All customers' : 'All suppliers'}</option>
        {(tab === 'receipts' ? customers : suppliers).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
      </select>

      {tab === 'receipts' ? (
        <Card className="rounded-2xl overflow-hidden">
          <div tabIndex={0} role="region" aria-labelledby="rcp-caption" className="table-wrapper">
            <table className="w-full text-left text-sm">
              <caption id="rcp-caption" className="visually-hidden">Customer receipts</caption>
              <thead className="bg-soft border-b border-line text-xs uppercase text-ink">
                <tr>
                  <th scope="col" className="px-4 py-3">Receipt #</th>
                  <th scope="col" className="px-4 py-3">Date</th>
                  <th scope="col" className="px-4 py-3">Customer</th>
                  <th scope="col" className="px-4 py-3">Method</th>
                  <th scope="col" className="px-4 py-3">Reference</th>
                  <th scope="col" className="px-4 py-3 text-right">Amount</th>
                  <th scope="col" className="px-4 py-3">Status</th>
                  <th scope="col" className="px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/70">
                {receipts.map((r) => (
                  <tr key={r.id} className="hover:bg-canvas/60 transition-colors">
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-ink">{r.receiptNumber}</td>
                    <td className="date px-4 py-3 text-xs text-muted">{r.receiptDate}</td>
                    <td className="px-4 py-3 font-medium text-ink">{r.customer.name}</td>
                    <td className="px-4 py-3 text-xs text-muted">{r.paymentMethod.name}</td>
                    <td className="px-4 py-3 text-xs text-muted">{r.reference || '—'}{r.notes && <span className="block max-w-48 break-words">{r.notes}</span>}</td>
                    <td className="px-4 py-3 text-right font-semibold text-ink">{formatInr(r.amount)}</td>
                    <td className="px-4 py-3">
                      <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${r.status === 'REVERSED' ? 'bg-red-100 text-red-800' : 'bg-soft-strong text-ink'}`}>
                        {r.status}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {r.status === 'POSTED' && canReverse && (
                        <button type="button" onClick={() => void handleReverse('receipts', r.id)} className="min-h-8 px-2.5 py-1 rounded-lg border border-red-300 text-red-700 text-xs hover:bg-red-50">
                          Reverse
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager meta={meta.receipts} onPage={(page) => setPages((prev) => ({ ...prev, receipts: page }))} />
        </Card>
      ) : (
        <Card className="rounded-2xl overflow-hidden">
          <div tabIndex={0} role="region" aria-labelledby="sp-caption" className="table-wrapper">
            <table className="w-full text-left text-sm">
              <caption id="sp-caption" className="visually-hidden">Supplier payments</caption>
              <thead className="bg-soft border-b border-line text-xs uppercase text-ink">
                <tr>
                  <th scope="col" className="px-4 py-3">Payment #</th>
                  <th scope="col" className="px-4 py-3">Date</th>
                  <th scope="col" className="px-4 py-3">Supplier</th>
                  <th scope="col" className="px-4 py-3">Method</th>
                  <th scope="col" className="px-4 py-3">Reference</th>
                  <th scope="col" className="px-4 py-3 text-right">Amount</th>
                  <th scope="col" className="px-4 py-3">Status</th>
                  <th scope="col" className="px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/70">
                {supplierPayments.map((p) => (
                  <tr key={p.id} className="hover:bg-canvas/60 transition-colors">
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-ink">{p.paymentNumber}</td>
                    <td className="date px-4 py-3 text-xs text-muted">{p.paymentDate}</td>
                    <td className="px-4 py-3 font-medium text-ink">{p.supplier.name}</td>
                    <td className="px-4 py-3 text-xs text-muted">{p.paymentMethod.name}</td>
                    <td className="px-4 py-3 text-xs text-muted">{p.reference || '—'}{p.notes && <span className="block max-w-48 break-words">{p.notes}</span>}</td>
                    <td className="px-4 py-3 text-right font-semibold text-ink">{formatInr(p.amount)}</td>
                    <td className="px-4 py-3">
                      <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${p.status === 'REVERSED' ? 'bg-red-100 text-red-800' : 'bg-soft-strong text-ink'}`}>
                        {p.status}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {p.status === 'POSTED' && canReverse && (
                        <button type="button" onClick={() => void handleReverse('supplier-payments', p.id)} className="min-h-8 px-2.5 py-1 rounded-lg border border-red-300 text-red-700 text-xs hover:bg-red-50">
                          Reverse
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager meta={meta.supplierPayments} onPage={(page) => setPages((prev) => ({ ...prev, supplierPayments: page }))} />
        </Card>
      )}

      <dialog ref={dialogRef} aria-labelledby="pay-modal-title" className="m-auto w-full max-w-xl rounded-2xl border border-line p-0 shadow-2xl">
        <form onSubmit={handleSave} className="p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-line pb-3">
            <h2 id="pay-modal-title" className="text-lg font-bold text-ink">
              {modalKind === 'receipt' ? 'Record Customer Receipt' : 'Record Supplier Payment'}
            </h2>
            <button type="button" onClick={() => dialogRef.current?.close()} aria-label="Close" className="min-w-9 min-h-9 rounded-lg text-muted hover:bg-canvas">✕</button>
          </div>
          {errorMsg && (
            <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800">
              ❌ {errorMsg}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex flex-col gap-1 sm:col-span-2">
              <label htmlFor="pay-party" className="text-xs font-medium text-ink">
                {modalKind === 'receipt' ? 'Customer' : 'Supplier'} *
              </label>
              <select
                id="pay-party"
                required
                value={form.partyId}
                onChange={(e) => {
                  setForm({ ...form, partyId: e.target.value, allocations: {} });
                  void showOpenDocs(modalKind, e.target.value);
                }}
                className="min-h-10 rounded-xl border border-line-strong/50 px-3 py-1.5 text-sm bg-surface text-ink"
              >
                {(modalKind === 'receipt' ? customers : suppliers).map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="pay-date" className="text-xs font-medium text-ink">Date *</label>
              <input id="pay-date" type="date" required value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className="min-h-10 rounded-xl border border-line-strong/50 px-3 py-1.5 text-sm text-ink" />
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="pay-amt" className="text-xs font-medium text-ink">Amount (₹) *</label>
              <input id="pay-amt" type="number" step="0.01" min="0.01" required value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} className="min-h-10 rounded-xl border border-line-strong/50 px-3 py-1.5 text-sm text-ink" />
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="pay-meth" className="text-xs font-medium text-ink">Payment Method *</label>
              <select id="pay-meth" required value={form.paymentMethodId} onChange={(e) => setForm({ ...form, paymentMethodId: e.target.value })} className="min-h-10 rounded-xl border border-line-strong/50 px-3 py-1.5 text-sm bg-surface text-ink">
                {methods.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
              </select>
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="pay-ref" className="text-xs font-medium text-ink">Reference (UTR / Cheque #)</label>
              <input id="pay-ref" type="text" value={form.reference} onChange={(e) => setForm({ ...form, reference: e.target.value })} className="min-h-10 rounded-xl border border-line-strong/50 px-3 py-1.5 text-sm text-ink" />
            </div>
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="pay-notes" className="text-xs font-medium text-ink">Notes</label>
            <textarea id="pay-notes" rows={2} maxLength={500} placeholder="Optional" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="rounded-xl border border-line-strong/50 px-3 py-1.5 text-sm text-ink" />
          </div>

          {openDocs.length > 0 && (
            <div className="space-y-2 border-t border-line pt-3">
              <p className="text-xs font-semibold uppercase text-muted">Allocate to Open Documents (Optional)</p>
              {openDocs.map((doc) => (
                <div key={doc.id} className="flex items-center justify-between gap-2 text-xs border border-line bg-canvas/40 rounded-xl p-2.5">
                  <div>
                    <span className="font-mono font-semibold text-ink">{doc.refNumber}</span>
                    <span className="text-muted ml-2">Due: {formatInr(doc.balanceDue)}</span>
                  </div>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    max={doc.balanceDue}
                    placeholder="0.00"
                    value={form.allocations[doc.id] ?? ''}
                    onChange={(e) => setForm({ ...form, allocations: { ...form.allocations, [doc.id]: e.target.value } })}
                    className="w-28 min-h-9 rounded-lg border border-line-strong/50 px-2 text-right bg-surface text-ink"
                  />
                </div>
              ))}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2 border-t border-line">
            <button type="button" onClick={() => dialogRef.current?.close()} className="min-h-10 px-4 py-2 rounded-xl border border-line-strong/50 bg-surface text-sm text-ink hover:bg-canvas">Cancel</button>
            <button type="submit" disabled={saving} className="min-h-10 px-4 py-2 rounded-xl bg-primary text-on-strong text-sm font-semibold hover:bg-strong transition-colors">
              {saving ? 'Posting...' : 'Post Payment'}
            </button>
          </div>
        </form>
      </dialog>
    </div>
  );
}

export function PaymentsPanel() {
  return (
    <AppShell pageTitle="Payments & Allocations" activePath="/payments" requiredPermission={PERMISSIONS.PAYMENTS_VIEW}>
      {(user) => (
        <PaymentsInner
          canManage={user.permissions.includes(PERMISSIONS.PAYMENTS_MANAGE)}
          canReverse={user.permissions.includes(PERMISSIONS.PAYMENTS_REVERSE)}
        />
      )}
    </AppShell>
  );
}
