import { Writing } from './LoadingScreen.js';
import { Card } from './Card.js';
import React, { useEffect, useRef, useState } from 'react';
import { PERMISSIONS } from '@erp/shared';
import { useGst } from '../lib/gst.js';
import { ApiClientError, apiFetch, apiFetchAll } from '../lib/api.js';
import { AppShell } from './AppShell.js';
import { SortHeader } from './SortHeader.js';
import { Pager, type PageMeta } from './Pager.js';
import { localDate } from '../lib/date.js';

interface SupplierOption { id: string; code: string; name: string; }
interface ProductOption {
  id: string; sku: string; name: string; purchaseCost: number;
  currentStock: number; reorderLevel: number;
  taxRate: { ratePercent: number };
  unit: { symbol: string };
}

interface PoLine {
  id: string;
  productId: string;
  orderedQty: number;
  receivedQty: number;
  remainingQty: number;
  unitCost: number;
  discountAmount: number;
  taxRatePercent: number;
  lineTotal: number;
  product: { id: string; sku: string; name: string; unit?: { symbol: string } };
}

interface PoRow {
  id: string;
  poNumber: string;
  supplierId: string;
  orderDate: string;
  status: 'DRAFT' | 'ORDERED' | 'PARTIALLY_RECEIVED' | 'RECEIVED' | 'CANCELLED';
  grandTotal: number;
  notes: string;
  supplier: SupplierOption;
  lines: PoLine[];
}

interface GoodsReceiptRow {
  id: string;
  receiptNumber: string;
  receiptDate: string;
  supplierInvoiceRef: string;
  grandTotal: number;
  paidAmount: number;
  supplier: SupplierOption;
  purchaseOrder: { id: string; poNumber: string } | null;
}

const formatInr = (v: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(v);

function PurchasesInner({ canManage, canReceive, canCancel }: { canManage: boolean; canReceive: boolean; canCancel: boolean }) {
  const gst = useGst();
  const [tab, setTab] = useState<'orders' | 'receipts'>('orders');
  const [orders, setOrders] = useState<PoRow[]>([]);
  const [receipts, setReceipts] = useState<GoodsReceiptRow[]>([]);
  const [pages, setPages] = useState({ orders: 1, receipts: 1 });
  const [receiptSupplier, setReceiptSupplier] = useState('');
  const [sort, setSort] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [meta, setMeta] = useState<{ orders?: PageMeta; receipts?: PageMeta }>({});
  const [suppliers, setSuppliers] = useState<SupplierOption[]>([]);
  const [products, setProducts] = useState<ProductOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const poDialogRef = useRef<HTMLDialogElement>(null);
  const poDetailDialogRef = useRef<HTMLDialogElement>(null);
  const receiveDialogRef = useRef<HTMLDialogElement>(null);
  const [editingPoId, setEditingPoId] = useState<string | null>(null);
  const [detailPo, setDetailPo] = useState<PoRow | null>(null);

  const today = localDate();
  const [poForm, setPoForm] = useState({
    supplierId: '',
    orderDate: today,
    expectedDate: '',
    notes: '',
    status: 'ORDERED' as 'DRAFT' | 'ORDERED',
    lines: [{ productId: '', orderedQty: '1', unitCost: '0', discountAmount: '0', taxRatePercent: '18' }],
  });

  const [receivingPo, setReceivingPo] = useState<PoRow | null>(null);
  const [receiveLines, setReceiveLines] = useState<Array<{ purchaseOrderLineId: string; productId: string; label: string; remainingQty: number; receivedQty: string; unitCost: number; taxRatePercent: number }>>([]);
  const [receiveRef, setReceiveRef] = useState('');
  const [receiveDate, setReceiveDate] = useState(today);
  const [saving, setSaving] = useState(false);

  const loadAll = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const poParams = new URLSearchParams({ limit: '50', page: String(pages.orders) });
      if (search.trim()) poParams.set('search', search.trim());
      if (statusFilter) poParams.set('status', statusFilter);
      if (sort) poParams.set('sort', sort);
      const [poRes, grRes, supRes, prodRes] = await Promise.all([
        apiFetch<PoRow[]>(`/purchases/orders?${poParams.toString()}`),
        apiFetch<GoodsReceiptRow[]>(`/purchases/receipts?limit=50&page=${pages.receipts}&supplierId=${receiptSupplier}`),
        apiFetchAll<SupplierOption>('/suppliers?status=active'),
        apiFetchAll<ProductOption>('/products?archived=active'),
      ]);
      setOrders(poRes.data);
      setReceipts(grRes.data);
      setMeta({ orders: poRes.meta, receipts: grRes.meta });
      setSuppliers(supRes.data);
      setProducts(prodRes.data);

      // Quick PO pre-fill from ?productId=...
      const urlParams = new URLSearchParams(window.location.search);
      const quickProductId = urlParams.get('productId');
      if (quickProductId && canManage && supRes.data.length > 0) {
        const target = prodRes.data.find((p) => p.id === quickProductId);
        if (target) {
          const suggestedQty = Math.max(1, Math.ceil(target.reorderLevel - target.currentStock + target.reorderLevel));
          setPoForm({
            supplierId: supRes.data[0].id,
            orderDate: today,
            expectedDate: '',
            notes: `Quick PO from low-stock alert for ${target.sku}`,
            status: 'ORDERED',
            lines: [{
              productId: target.id,
              orderedQty: String(suggestedQty),
              unitCost: String(target.purchaseCost),
              discountAmount: '0',
              taxRatePercent: gst ? String(target.taxRate.ratePercent) : '0',
            }],
          });
          poDialogRef.current?.showModal();
          window.history.replaceState({}, '', '/purchases');
        }
      }
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : 'Failed to load purchases');
    } finally {
      setLoading(false);
    }
  };

  const showFirstPage = () => setPages((prev) => ({ ...prev, orders: 1 }));
  const changeSort = (order: string) => {
    setSort(order);
    showFirstPage();
  };

  useEffect(() => {
    void loadAll();
  }, [pages]);

  const runAction = async (path: string, init: RequestInit, message: string) => {
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      await apiFetch(path, { ...init, method: 'POST' });
      await loadAll();
      setStatusMsg(message);
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : 'Action failed');
    }
  };

  const openNewPo = () => {
    setEditingPoId(null);
    setErrorMsg(null);
    const firstProd = products[0];
    setPoForm({
      supplierId: suppliers[0]?.id ?? '',
      orderDate: today,
      expectedDate: '',
      notes: '',
      status: 'ORDERED',
      lines: firstProd
        ? [{ productId: firstProd.id, orderedQty: '1', unitCost: String(firstProd.purchaseCost), discountAmount: '0', taxRatePercent: gst ? String(firstProd.taxRate.ratePercent) : '0' }]
        : [],
    });
    poDialogRef.current?.showModal();
  };

  const openEditPo = (po: PoRow) => {
    setEditingPoId(po.id);
    setErrorMsg(null);
    setPoForm({
      supplierId: po.supplierId,
      orderDate: po.orderDate,
      expectedDate: '',
      notes: po.notes,
      status: 'DRAFT',
      lines: po.lines.map((l) => ({
        productId: l.productId,
        orderedQty: String(l.orderedQty),
        unitCost: String(l.unitCost),
        discountAmount: String(l.discountAmount),
        taxRatePercent: gst ? String(l.taxRatePercent) : '0',
      })),
    });
    poDetailDialogRef.current?.close();
    poDialogRef.current?.showModal();
  };

  const handleCreatePo = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg(null);
    try {
      const payload = {
        ...poForm,
        lines: poForm.lines.map((l) => ({
          productId: l.productId,
          orderedQty: Number(l.orderedQty),
          unitCost: Number(l.unitCost),
          discountAmount: Number(l.discountAmount || 0),
          taxRatePercent: Number(l.taxRatePercent),
        })),
      };
      if (editingPoId) {
        await apiFetch(`/purchases/orders/${editingPoId}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        setStatusMsg('Draft purchase order updated.');
      } else {
        await apiFetch('/purchases/orders', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setStatusMsg('Purchase order created.');
      }
      poDialogRef.current?.close();
      await loadAll();
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : 'Failed to save purchase order');
    } finally {
      setSaving(false);
    }
  };

  const openReceiveModal = (po: PoRow) => {
    setErrorMsg(null);
    setReceivingPo(po);
    setReceiveRef('');
    setReceiveDate(today);
    setReceiveLines(
      po.lines
        .filter((l) => l.remainingQty > 0)
        .map((l) => ({
          purchaseOrderLineId: l.id,
          productId: l.productId,
          label: `${l.product.sku} — ${l.product.name}`,
          remainingQty: l.remainingQty,
          receivedQty: String(l.remainingQty),
          unitCost: l.unitCost,
          taxRatePercent: l.taxRatePercent,
        }))
    );
    receiveDialogRef.current?.showModal();
  };

  const handleConfirmReceipt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!receivingPo) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      const lines = receiveLines
        .filter((l) => Number(l.receivedQty) > 0)
        .map((l) => ({
          purchaseOrderLineId: l.purchaseOrderLineId,
          productId: l.productId,
          receivedQty: Number(l.receivedQty),
          unitCost: l.unitCost,
          taxRatePercent: l.taxRatePercent,
        }));
      await apiFetch('/purchases/receipts', {
        method: 'POST',
        headers: { 'Idempotency-Key': crypto.randomUUID() },
        body: JSON.stringify({
          purchaseOrderId: receivingPo.id,
          supplierId: receivingPo.supplierId,
          receiptDate: receiveDate,
          supplierInvoiceRef: receiveRef,
          lines,
        }),
      });
      receiveDialogRef.current?.close();
      setStatusMsg(`Goods receipt confirmed for ${receivingPo.poNumber}. Stock updated.`);
      await loadAll();
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : 'Failed to confirm receipt');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="tablist" aria-label="Purchase sections" className="inline-flex flex-wrap rounded-xl bg-soft border border-line p-1 gap-1">
          <button type="button" role="tab" aria-selected={tab === 'orders'} onClick={() => setTab('orders')} className={`min-h-10 px-4 py-1.5 rounded-lg text-sm font-medium transition-colors ${tab === 'orders' ? 'bg-surface text-ink shadow-xs font-semibold' : 'text-muted hover:text-ink'}`}>
            Purchase Orders ({meta.orders?.total ?? orders.length})
          </button>
          <button type="button" role="tab" aria-selected={tab === 'receipts'} onClick={() => setTab('receipts')} className={`min-h-10 px-4 py-1.5 rounded-lg text-sm font-medium transition-colors ${tab === 'receipts' ? 'bg-surface text-ink shadow-xs font-semibold' : 'text-muted hover:text-ink'}`}>
            Goods Receipts ({meta.receipts?.total ?? receipts.length})
          </button>
        </div>

        {canManage && (
          <button type="button" onClick={openNewPo} className="min-h-11 px-4 py-2 rounded-xl bg-primary text-on-strong text-sm font-semibold hover:bg-strong transition-colors">
            + New Purchase Order
          </button>
        )}
      </div>

      {statusMsg && <div role="status" className="rounded-xl border border-line-strong/50 bg-soft-strong/45 px-4 py-3 text-sm font-medium text-ink">{statusMsg}</div>}
      {errorMsg && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">❌ {errorMsg}</div>}

      {tab === 'orders' && (
        <Card className="rounded-2xl overflow-hidden">
          <search className="block p-4 border-b border-line bg-canvas/50">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                showFirstPage();
              }}
              className="flex flex-wrap gap-2"
            >
              <input type="search" aria-label="Search purchase orders" placeholder="Search PO # or supplier..." value={search} onChange={(e) => setSearch(e.target.value)} className="min-h-10 flex-1 min-w-48 rounded-xl border border-line-strong/50 bg-surface px-3 py-1.5 text-sm text-ink" />
              <select
                aria-label="Filter purchase order status"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  showFirstPage();
                }}
                className="min-h-10 rounded-xl border border-line-strong/50 px-3 py-1.5 text-sm bg-surface text-ink"
              >
                <option value="">All Statuses</option>
                <option value="DRAFT">Draft</option>
                <option value="ORDERED">Ordered</option>
                <option value="PARTIALLY_RECEIVED">Partially Received</option>
                <option value="RECEIVED">Received</option>
                <option value="CANCELLED">Cancelled</option>
              </select>
              <button type="submit" className="min-h-10 px-4 py-1.5 rounded-xl border border-line-strong/50 bg-surface text-sm font-medium text-ink hover:bg-canvas transition-colors">Search</button>
            </form>
          </search>
          <div tabIndex={0} role="region" aria-labelledby="po-caption" className="table-wrapper">
            <table className="w-full text-left text-sm">
              <caption id="po-caption" className="visually-hidden">Purchase orders</caption>
              <thead className="bg-soft border-b border-line text-xs uppercase text-ink">
                <tr>
                  <SortHeader label="PO #" field="number" sort={sort} onSort={changeSort} />
                  <SortHeader label="Date" field="date" sort={sort} onSort={changeSort} />
                  <SortHeader label="Supplier" field="supplier" sort={sort} onSort={changeSort} />
                  <SortHeader label="Status" field="status" sort={sort} onSort={changeSort} />
                  <SortHeader label="Total" field="total" sort={sort} onSort={changeSort} align="right" />
                  <th scope="col" className="px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/70">
                {loading ? (
                  <tr><td colSpan={6} className="px-4 py-8 text-center text-muted"><Writing label="Loading purchase orders" /></td></tr>
                ) : orders.length === 0 ? (
                  <tr><td colSpan={6} className="px-4 py-8 text-center text-muted">No purchase orders yet.</td></tr>
                ) : (
                  orders.map((po) => (
                    <tr key={po.id} className="hover:bg-canvas/60 transition-colors">
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-ink">
                        <button
                          type="button"
                          onClick={() => {
                            setDetailPo(po);
                            poDetailDialogRef.current?.showModal();
                          }}
                          className="text-muted hover:text-ink hover:underline font-semibold"
                        >
                          {po.poNumber}
                        </button>
                      </td>
                      <td className="date px-4 py-3 text-xs text-muted">{po.orderDate}</td>
                      <td className="px-4 py-3 font-medium text-ink">{po.supplier.name}</td>
                      <td className="px-4 py-3">
                        <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${po.status === 'RECEIVED' ? 'bg-soft-strong text-ink' : po.status === 'CANCELLED' ? 'bg-red-100 text-red-800' : 'bg-canvas border border-line text-muted'}`}>{po.status}</span>
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-ink">{formatInr(po.grandTotal)}</td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setDetailPo(po);
                              poDetailDialogRef.current?.showModal();
                            }}
                            className="min-h-8 px-2.5 py-1 rounded-lg border border-line-strong/50 bg-surface text-xs font-medium text-ink hover:bg-canvas"
                          >
                            View
                          </button>
                          {po.status === 'DRAFT' && canManage && (
                            <>
                              <button type="button" onClick={() => openEditPo(po)} className="min-h-8 px-2.5 py-1 rounded-lg border border-line-strong/50 bg-surface text-xs font-medium text-ink hover:bg-canvas">
                                Edit
                              </button>
                              <button type="button" onClick={() => void runAction(`/purchases/orders/${po.id}/order`, {}, 'Purchase order marked as ordered.')} className="min-h-8 px-2.5 py-1 rounded-lg bg-primary text-on-strong hover:bg-strong text-xs font-semibold transition-colors">
                                Mark Ordered
                              </button>
                            </>
                          )}
                          {(po.status === 'ORDERED' || po.status === 'PARTIALLY_RECEIVED') && canReceive && (
                            <button type="button" onClick={() => openReceiveModal(po)} className="min-h-8 px-2.5 py-1 rounded-lg bg-strong text-on-strong hover:bg-primary text-xs font-semibold transition-colors">
                              Receive Goods
                            </button>
                          )}
                          {(po.status === 'DRAFT' || po.status === 'ORDERED') && canCancel && po.lines.every((l) => l.receivedQty === 0) && (
                            <button type="button" onClick={() => { const reason = window.prompt('Cancellation reason:'); if (reason) void runAction(`/purchases/orders/${po.id}/cancel`, { body: JSON.stringify({ reason }) }, 'Purchase order cancelled.'); }} className="min-h-8 px-2.5 py-1 rounded-lg border border-red-300 text-red-700 text-xs font-medium hover:bg-red-50">
                              Cancel
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <Pager meta={meta.orders} onPage={(page) => setPages((prev) => ({ ...prev, orders: page }))} />
        </Card>
      )}

      {tab === 'receipts' && (
        <Card className="rounded-2xl overflow-hidden">
          <div className="p-4 border-b border-line">
            <select
              aria-label="Filter receipts by supplier"
              value={receiptSupplier}
              onChange={(e) => {
                setReceiptSupplier(e.target.value);
                setPages((prev) => ({ ...prev, receipts: 1 }));
              }}
              className="min-h-10 max-w-full rounded-xl border border-line-strong/50 px-3 py-1.5 text-sm bg-surface text-ink"
            >
              <option value="">All suppliers</option>
              {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
          <div tabIndex={0} role="region" aria-labelledby="grn-caption" className="table-wrapper">
            <table className="w-full text-left text-sm">
              <caption id="grn-caption" className="visually-hidden">Confirmed goods receipts</caption>
              <thead className="bg-soft border-b border-line text-xs uppercase text-ink">
                <tr>
                  <th scope="col" className="px-4 py-3">Receipt #</th>
                  <th scope="col" className="px-4 py-3">PO #</th>
                  <th scope="col" className="px-4 py-3">Date</th>
                  <th scope="col" className="px-4 py-3">Supplier</th>
                  <th scope="col" className="px-4 py-3">Supplier Ref</th>
                  <th scope="col" className="px-4 py-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/70">
                {receipts.length === 0 ? (
                  <tr><td colSpan={6} className="px-4 py-8 text-center text-muted">No goods receipts yet.</td></tr>
                ) : (
                  receipts.map((gr) => (
                    <tr key={gr.id} className="hover:bg-canvas/60 transition-colors">
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-ink">{gr.receiptNumber}</td>
                      <td className="px-4 py-3 font-mono text-xs text-muted">{gr.purchaseOrder?.poNumber ?? 'Direct'}</td>
                      <td className="date px-4 py-3 text-xs text-muted">{gr.receiptDate}</td>
                      <td className="px-4 py-3 font-medium text-ink">{gr.supplier.name}</td>
                      <td className="px-4 py-3 text-xs text-muted">{gr.supplierInvoiceRef || '—'}</td>
                      <td className="px-4 py-3 text-right font-semibold text-ink">{formatInr(gr.grandTotal)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <Pager meta={meta.receipts} onPage={(page) => setPages((prev) => ({ ...prev, receipts: page }))} />
        </Card>
      )}

      {/* New PO Dialog */}
      <dialog ref={poDialogRef} aria-labelledby="new-po-title" className="m-auto w-full max-w-3xl rounded-2xl border border-line p-0 shadow-2xl">
        <form onSubmit={handleCreatePo} className="p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-line pb-3">
            <h2 id="new-po-title" className="text-lg font-bold text-ink">
              {editingPoId ? 'Edit Draft Purchase Order' : 'New Purchase Order'}
            </h2>
            <button type="button" onClick={() => poDialogRef.current?.close()} aria-label="Close" className="min-w-9 min-h-9 rounded-lg text-muted hover:bg-canvas">✕</button>
          </div>
          {errorMsg && (
            <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800">
              ❌ {errorMsg}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="flex flex-col gap-1">
              <label htmlFor="po-sup" className="text-xs font-medium text-ink">Supplier *</label>
              <select id="po-sup" required value={poForm.supplierId} onChange={(e) => setPoForm({ ...poForm, supplierId: e.target.value })} className="min-h-10 rounded-xl border border-line-strong/50 px-3 py-1.5 text-sm bg-surface text-ink">
                {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="po-date" className="text-xs font-medium text-ink">Order Date *</label>
              <input id="po-date" type="date" required value={poForm.orderDate} onChange={(e) => setPoForm({ ...poForm, orderDate: e.target.value })} className="min-h-10 rounded-xl border border-line-strong/50 px-3 py-1.5 text-sm text-ink" />
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="po-status" className="text-xs font-medium text-ink">Initial Status</label>
              <select id="po-status" disabled={Boolean(editingPoId)} value={poForm.status} onChange={(e) => setPoForm({ ...poForm, status: e.target.value as 'DRAFT' | 'ORDERED' })} className="min-h-10 rounded-xl border border-line-strong/50 px-3 py-1.5 text-sm bg-surface text-ink disabled:bg-canvas">
                <option value="ORDERED">ORDERED</option>
                <option value="DRAFT">DRAFT</option>
              </select>
            </div>
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="po-notes" className="text-xs font-medium text-ink">Notes</label>
            <textarea id="po-notes" rows={2} maxLength={1000} placeholder="Optional, for example delivery instructions" value={poForm.notes} onChange={(e) => setPoForm({ ...poForm, notes: e.target.value })} className="rounded-xl border border-line-strong/50 px-3 py-1.5 text-sm text-ink" />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase text-muted">Line Items</span>
              <button
                type="button"
                onClick={() => {
                  const p = products[0];
                  if (!p) return;
                  setPoForm({
                    ...poForm,
                    lines: [...poForm.lines, { productId: p.id, orderedQty: '1', unitCost: String(p.purchaseCost), discountAmount: '0', taxRatePercent: gst ? String(p.taxRate.ratePercent) : '0' }],
                  });
                }}
                className="text-xs font-semibold text-muted hover:text-ink hover:underline"
              >
                + Add Line
              </button>
            </div>
            <div aria-hidden="true" className="grid grid-cols-12 gap-2 text-[11px] font-medium text-muted">
              <span className="col-span-4">Product</span>
              <span className="col-span-2">Quantity</span>
              <span className="col-span-2">Unit cost</span>
              <span className="col-span-1">Disc.</span>
              {gst && <span className="col-span-2">Tax %</span>}
            </div>
            {poForm.lines.map((line, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                <select
                  aria-label={`Line ${idx + 1} product`}
                  value={line.productId}
                  onChange={(e) => {
                    const p = products.find((x) => x.id === e.target.value);
                    setPoForm({
                      ...poForm,
                      lines: poForm.lines.map((l, i) =>
                        i === idx
                          ? { ...l, productId: e.target.value, unitCost: String(p?.purchaseCost ?? l.unitCost), taxRatePercent: gst ? String(p?.taxRate.ratePercent ?? l.taxRatePercent) : '0' }
                          : l
                      ),
                    });
                  }}
                  className="col-span-4 min-h-10 rounded-lg border border-line-strong/50 px-2 py-1 text-xs bg-surface text-ink"
                >
                  {products.map((p) => <option key={p.id} value={p.id}>{p.sku} — {p.name}</option>)}
                </select>
                <input type="number" step="0.001" min="0.001" required placeholder="Qty" value={line.orderedQty} onChange={(e) => setPoForm({ ...poForm, lines: poForm.lines.map((l, i) => (i === idx ? { ...l, orderedQty: e.target.value } : l)) })} className="col-span-2 min-h-10 rounded-lg border border-line-strong/50 px-2 py-1 text-xs text-ink" />
                <input type="number" step="0.01" min="0" required placeholder="Cost" value={line.unitCost} onChange={(e) => setPoForm({ ...poForm, lines: poForm.lines.map((l, i) => (i === idx ? { ...l, unitCost: e.target.value } : l)) })} className="col-span-2 min-h-10 rounded-lg border border-line-strong/50 px-2 py-1 text-xs text-ink" />
                <input type="number" step="0.01" min="0" aria-label={`Line ${idx + 1} discount amount`} title="Discount amount" placeholder="Disc" value={line.discountAmount} onChange={(e) => setPoForm({ ...poForm, lines: poForm.lines.map((l, i) => (i === idx ? { ...l, discountAmount: e.target.value } : l)) })} className="col-span-1 min-h-10 rounded-lg border border-line-strong/50 px-2 py-1 text-xs text-ink" />
                {gst && <input type="number" step="0.01" min="0" max="100" required placeholder="Tax %" value={line.taxRatePercent} onChange={(e) => setPoForm({ ...poForm, lines: poForm.lines.map((l, i) => (i === idx ? { ...l, taxRatePercent: e.target.value } : l)) })} className="col-span-2 min-h-10 rounded-lg border border-line-strong/50 px-2 py-1 text-xs text-ink" />}
                {poForm.lines.length > 1 && (
                  <button type="button" onClick={() => setPoForm({ ...poForm, lines: poForm.lines.filter((_, i) => i !== idx) })} className="col-span-1 text-xs text-red-600">✕</button>
                )}
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-line">
            <button type="button" onClick={() => poDialogRef.current?.close()} className="min-h-10 px-4 py-2 rounded-xl border border-line-strong/50 bg-surface text-sm text-ink hover:bg-canvas">Cancel</button>
              <button type="submit" disabled={saving} className="min-h-10 px-4 py-2 rounded-xl bg-primary text-on-strong text-sm font-semibold hover:bg-strong transition-colors">
                {saving ? 'Saving...' : editingPoId ? 'Update Draft PO' : 'Create PO'}
              </button>
            </div>
          </form>
        </dialog>

      {/* PO Detail Dialog */}
      <dialog ref={poDetailDialogRef} aria-labelledby="po-detail-title" className="m-auto w-full max-w-2xl rounded-2xl border border-line p-0 shadow-2xl">
        {detailPo && (
          <div className="p-6 space-y-4">
            <div className="flex items-start justify-between border-b border-line pb-3">
              <div>
                <h2 id="po-detail-title" className="text-lg font-bold text-ink">{detailPo.poNumber} — {detailPo.supplier.name}</h2>
                <p className="text-xs text-muted">Order Date: {detailPo.orderDate} | Status: {detailPo.status}</p>
              </div>
              <button type="button" onClick={() => poDetailDialogRef.current?.close()} aria-label="Close" className="min-w-9 min-h-9 rounded-lg text-muted hover:bg-canvas">✕</button>
            </div>
            <div className="overflow-x-auto border border-line rounded-xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-soft border-b border-line text-ink">
                  <tr>
                    <th className="px-3 py-2">Product</th>
                    <th className="px-3 py-2 text-right">Ordered</th>
                    <th className="px-3 py-2 text-right">Received</th>
                    <th className="px-3 py-2 text-right">Remaining</th>
                    <th className="px-3 py-2 text-right">Cost</th>
                    <th className="px-3 py-2 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/70">
                  {detailPo.lines.map((l) => (
                    <tr key={l.id} className="hover:bg-canvas/60">
                      <td className="px-3 py-2 text-ink">{l.product.sku} — {l.product.name}</td>
                      <td className="px-3 py-2 text-right">{l.orderedQty}</td>
                      <td className="px-3 py-2 text-right">{l.receivedQty}</td>
                      <td className="px-3 py-2 text-right font-semibold text-ink">{l.remainingQty}</td>
                      <td className="px-3 py-2 text-right">{formatInr(l.unitCost)}</td>
                      <td className="px-3 py-2 text-right font-semibold text-ink">{formatInr(l.lineTotal)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {detailPo.notes && <p className="text-xs text-muted whitespace-pre-wrap break-words">Notes: {detailPo.notes}</p>}
            <div className="flex items-center justify-between pt-2 text-sm">
              <span className="font-bold text-ink">Grand Total: {formatInr(detailPo.grandTotal)}</span>
              <div className="flex gap-2">
                {detailPo.status === 'DRAFT' && canManage && (
                  <button type="button" onClick={() => openEditPo(detailPo)} className="min-h-9 px-3 py-1.5 rounded-lg border border-line-strong/50 bg-surface text-xs font-medium text-ink hover:bg-canvas">
                    Edit Draft
                  </button>
                )}
                {(detailPo.status === 'ORDERED' || detailPo.status === 'PARTIALLY_RECEIVED') && canReceive && (
                  <button type="button" onClick={() => { poDetailDialogRef.current?.close(); openReceiveModal(detailPo); }} className="min-h-9 px-3 py-1.5 rounded-lg bg-primary text-on-strong text-xs font-semibold hover:bg-strong transition-colors">
                    Receive Goods
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </dialog>

      {/* Receive Goods Dialog */}
      <dialog ref={receiveDialogRef} aria-labelledby="receive-goods-title" className="m-auto w-full max-w-2xl rounded-2xl border border-line p-0 shadow-2xl">
        {receivingPo && (
          <form onSubmit={handleConfirmReceipt} className="p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <h2 id="receive-goods-title" className="text-lg font-bold text-ink">Receive Goods — {receivingPo.poNumber}</h2>
              <button type="button" onClick={() => receiveDialogRef.current?.close()} aria-label="Close" className="min-w-9 min-h-9 rounded-lg text-muted hover:bg-canvas">✕</button>
            </div>
            {errorMsg && (
              <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800">
                ❌ {errorMsg}
              </div>
            )}
            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1">
                <label htmlFor="grn-date" className="text-xs font-medium text-ink">Receipt Date *</label>
                <input id="grn-date" type="date" required value={receiveDate} onChange={(e) => setReceiveDate(e.target.value)} className="min-h-10 rounded-xl border border-line-strong/50 px-3 py-1.5 text-sm text-ink" />
              </div>
              <div className="flex flex-col gap-1">
                <label htmlFor="grn-ref" className="text-xs font-medium text-ink">Supplier Invoice / Challan Ref</label>
                <input id="grn-ref" type="text" value={receiveRef} onChange={(e) => setReceiveRef(e.target.value)} className="min-h-10 rounded-xl border border-line-strong/50 px-3 py-1.5 text-sm text-ink" />
              </div>
            </div>
            <div className="space-y-2">
              {receiveLines.map((rl, idx) => (
                <div key={rl.purchaseOrderLineId} className="flex items-center justify-between gap-3 border border-line bg-canvas/40 rounded-xl p-3 text-sm">
                  <div>
                    <p className="font-medium text-ink">{rl.label}</p>
                    <p className="text-xs text-muted">Remaining: {rl.remainingQty}</p>
                  </div>
                  <input
                    type="number"
                    step="0.001"
                    min="0"
                    max={rl.remainingQty}
                    value={rl.receivedQty}
                    onChange={(e) => setReceiveLines(receiveLines.map((x, i) => (i === idx ? { ...x, receivedQty: e.target.value } : x)))}
                    className="w-28 min-h-10 rounded-lg border border-line-strong/50 px-2.5 py-1 text-sm text-right bg-surface text-ink"
                  />
                </div>
              ))}
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-line">
              <button type="button" onClick={() => receiveDialogRef.current?.close()} className="min-h-10 px-4 py-2 rounded-xl border border-line-strong/50 bg-surface text-sm text-ink hover:bg-canvas">Cancel</button>
              <button type="submit" disabled={saving} className="min-h-10 px-4 py-2 rounded-xl bg-primary text-on-strong text-sm font-semibold hover:bg-strong transition-colors">
                {saving ? 'Confirming...' : 'Confirm Receipt & Update Stock'}
              </button>
            </div>
          </form>
        )}
      </dialog>
    </div>
  );
}

export function PurchasesPanel() {
  return (
    <AppShell pageTitle="Purchases & Receiving" activePath="/purchases" requiredPermission={PERMISSIONS.PURCHASES_VIEW}>
      {(user) => (
        <PurchasesInner
          canManage={user.permissions.includes(PERMISSIONS.PURCHASES_MANAGE)}
          canReceive={user.permissions.includes(PERMISSIONS.PURCHASES_RECEIVE)}
          canCancel={user.permissions.includes(PERMISSIONS.PURCHASES_CANCEL)}
        />
      )}
    </AppShell>
  );
}
