import React, { useEffect, useRef, useState } from 'react';
import { PERMISSIONS } from '@erp/shared';
import { ApiClientError, apiFetch, apiFetchAll } from '../lib/api.js';
import { AppShell } from './AppShell.js';
import { Pager, type PageMeta } from './Pager.js';

interface AlertRow {
  id: string;
  sku: string;
  name: string;
  currentStock: number;
  reorderLevel: number;
  shortfall: number;
  stockStatus: 'LOW_STOCK' | 'OUT_OF_STOCK';
  unit: { symbol: string };
  category: { name: string };
}

interface MovementRow {
  id: string;
  movementType: string;
  quantityDelta: number;
  balanceAfter: number;
  referenceType: string;
  reason: string;
  createdAt: string;
  product: { id: string; sku: string; name: string; unit: { symbol: string } };
  actor: { fullName: string };
}

interface ProductOption {
  id: string;
  sku: string;
  name: string;
  currentStock: number;
  reorderLevel: number;
  stockStatus: string;
  unit: { symbol: string };
}

function InventoryInner({ canAdjust, canCreatePo }: { canAdjust: boolean; canCreatePo: boolean }) {
  const [tab, setTab] = useState<'alerts' | 'stock' | 'movements'>('alerts');
  const [alerts, setAlerts] = useState<AlertRow[]>([]);
  const [products, setProducts] = useState<ProductOption[]>([]);
  const [movements, setMovements] = useState<MovementRow[]>([]);
  const [movementPage, setMovementPage] = useState(1);
  const [movementMeta, setMovementMeta] = useState<PageMeta>();
  const [movementTypeFilter, setMovementTypeFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const adjustDialogRef = useRef<HTMLDialogElement>(null);
  const [saving, setSaving] = useState(false);
  const [adjForm, setAdjForm] = useState({
    productId: '',
    movementType: 'MANUAL_ADJUSTMENT',
    quantityDelta: '',
    reason: '',
  });

  const loadAll = async (mType = movementTypeFilter) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const movParams = new URLSearchParams({ limit: '50', page: String(movementPage) });
      if (mType) movParams.set('movementType', mType);
      const [alertRes, prodRes, movRes] = await Promise.all([
        apiFetch<AlertRow[]>('/inventory/alerts'),
        apiFetchAll<ProductOption>('/products?archived=active'),
        apiFetch<MovementRow[]>(`/inventory/movements?${movParams.toString()}`),
      ]);
      setAlerts(alertRes.data);
      setProducts(prodRes.data);
      setMovements(movRes.data);
      setMovementMeta(movRes.meta);
      if (!adjForm.productId && prodRes.data.length > 0) {
        setAdjForm((prev) => ({ ...prev, productId: prodRes.data[0].id }));
      }
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : 'Failed to load inventory data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAll();
  }, [movementPage]);

  const handleAdjustSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg(null);
    try {
      await apiFetch('/inventory/adjustments', {
        method: 'POST',
        headers: { 'Idempotency-Key': crypto.randomUUID() },
        body: JSON.stringify({
          productId: adjForm.productId,
          movementType: adjForm.movementType,
          quantityDelta: Number(adjForm.quantityDelta),
          reason: adjForm.reason,
        }),
      });
      adjustDialogRef.current?.close();
      setAdjForm((prev) => ({ ...prev, quantityDelta: '', reason: '' }));
      setStatusMsg('Stock adjustment posted successfully.');
      await loadAll();
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : 'Failed to adjust stock');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="tablist" aria-label="Inventory views" className="inline-flex flex-wrap rounded-xl bg-[#E5F2BE] border border-[#D9EC9A] p-1 gap-1">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'alerts'}
            onClick={() => setTab('alerts')}
            className={`min-h-10 px-4 py-1.5 rounded-lg text-sm font-medium transition-colors ${tab === 'alerts' ? 'bg-white text-[#2B3A0A] shadow-xs font-semibold' : 'text-[#4D6B17] hover:text-[#2B3A0A]'}`}
          >
            Low-Stock Alerts ({alerts.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'stock'}
            onClick={() => setTab('stock')}
            className={`min-h-10 px-4 py-1.5 rounded-lg text-sm font-medium transition-colors ${tab === 'stock' ? 'bg-white text-[#2B3A0A] shadow-xs font-semibold' : 'text-[#4D6B17] hover:text-[#2B3A0A]'}`}
          >
            Stock On Hand ({products.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'movements'}
            onClick={() => setTab('movements')}
            className={`min-h-10 px-4 py-1.5 rounded-lg text-sm font-medium transition-colors ${tab === 'movements' ? 'bg-white text-[#2B3A0A] shadow-xs font-semibold' : 'text-[#4D6B17] hover:text-[#2B3A0A]'}`}
          >
            Movement History
          </button>
        </div>

        {canAdjust && (
          <button
            type="button"
            onClick={() => {
              setErrorMsg(null);
              adjustDialogRef.current?.showModal();
            }}
            className="min-h-11 px-4 py-2 rounded-xl bg-[#4D6B17] text-[#F5FAE6] text-sm font-semibold hover:bg-[#2B3A0A] transition-colors"
          >
            + Adjust Stock
          </button>
        )}
      </div>

      {statusMsg && <div role="status" className="rounded-xl border border-[#7A9F2A]/50 bg-[#D9EC9A]/45 px-4 py-3 text-sm font-medium text-[#2B3A0A]">{statusMsg}</div>}
      {errorMsg && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">❌ {errorMsg}</div>}

      {tab === 'alerts' && (
        <section className="olive-card rounded-2xl overflow-hidden">
          <div tabIndex={0} role="region" aria-labelledby="alerts-caption" className="table-wrapper">
            <table className="w-full text-left text-sm">
              <caption id="alerts-caption" className="visually-hidden">Low stock and out of stock alerts</caption>
              <thead className="bg-[#EFF6DA] border-b border-[#D9EC9A] text-xs uppercase text-[#2B3A0A]">
                <tr>
                  <th scope="col" className="px-4 py-3">SKU</th>
                  <th scope="col" className="px-4 py-3">Product</th>
                  <th scope="col" className="px-4 py-3 text-right">Available</th>
                  <th scope="col" className="px-4 py-3 text-right">Min Level</th>
                  <th scope="col" className="px-4 py-3">Alert</th>
                  <th scope="col" className="px-4 py-3">Quick Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D9EC9A]/70">
                {loading ? (
                  <tr><td colSpan={6} className="px-4 py-8 text-center text-[#4D6B17]">Loading alerts...</td></tr>
                ) : alerts.length === 0 ? (
                  <tr><td colSpan={6} className="px-4 py-8 text-center text-[#4D6B17] font-medium">All active products are adequately stocked.</td></tr>
                ) : (
                  alerts.map((a) => (
                    <tr key={a.id} className="hover:bg-[#F5FAE6]/60 transition-colors">
                      <td className="px-4 py-3 font-mono text-xs text-[#4D6B17]">{a.sku}</td>
                      <td className="px-4 py-3 font-medium text-[#2B3A0A]">{a.name}</td>
                      <td className="px-4 py-3 text-right font-semibold text-[#2B3A0A]">{a.currentStock} {a.unit.symbol}</td>
                      <td className="px-4 py-3 text-right text-[#4D6B17]">{a.reorderLevel} {a.unit.symbol}</td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold ${a.stockStatus === 'OUT_OF_STOCK' ? 'bg-red-100 text-red-800' : 'bg-amber-100 text-amber-900'}`}>
                          {a.stockStatus === 'OUT_OF_STOCK' ? 'Out of Stock' : 'Low Stock'}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        {canCreatePo && (
                          <a
                            href={`/purchases?productId=${encodeURIComponent(a.id)}`}
                            className="inline-flex items-center min-h-8 px-3 py-1 rounded-lg bg-[#4D6B17] text-[#F5FAE6] text-xs font-semibold hover:bg-[#2B3A0A] transition-colors"
                          >
                            Create PO
                          </a>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {tab === 'stock' && (
        <section className="olive-card rounded-2xl overflow-hidden">
          <div tabIndex={0} role="region" aria-labelledby="stock-on-hand-caption" className="table-wrapper">
            <table className="w-full text-left text-sm">
              <caption id="stock-on-hand-caption" className="visually-hidden">Stock on hand summary</caption>
              <thead className="bg-[#EFF6DA] border-b border-[#D9EC9A] text-xs uppercase text-[#2B3A0A]">
                <tr>
                  <th scope="col" className="px-4 py-3">SKU</th>
                  <th scope="col" className="px-4 py-3">Product</th>
                  <th scope="col" className="px-4 py-3 text-right">Stock On Hand</th>
                  <th scope="col" className="px-4 py-3 text-right">Reorder Level</th>
                  <th scope="col" className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D9EC9A]/70">
                {products.map((p) => (
                  <tr key={p.id} className="hover:bg-[#F5FAE6]/60 transition-colors">
                    <td className="px-4 py-3 font-mono text-xs text-[#4D6B17]">{p.sku}</td>
                    <td className="px-4 py-3 font-medium text-[#2B3A0A]">{p.name}</td>
                    <td className="px-4 py-3 text-right font-semibold text-[#2B3A0A]">{p.currentStock} {p.unit.symbol}</td>
                    <td className="px-4 py-3 text-right text-[#4D6B17]">{p.reorderLevel}</td>
                    <td className="px-4 py-3 text-xs font-semibold text-[#4D6B17]">{p.stockStatus.replaceAll('_', ' ')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {tab === 'movements' && (
        <section className="olive-card rounded-2xl overflow-hidden">
          <div className="p-4 border-b border-[#D9EC9A] bg-[#F5FAE6]/50 flex items-center gap-3">
            <label htmlFor="mov-type-filter" className="text-sm font-medium text-[#2B3A0A]">Movement Type:</label>
            <select
              id="mov-type-filter"
              value={movementTypeFilter}
              onChange={(e) => {
                setMovementTypeFilter(e.target.value);
                if (movementPage === 1) void loadAll(e.target.value);
                else setMovementPage(1);
              }}
              className="min-h-10 rounded-xl border border-[#7A9F2A]/50 px-3 py-1.5 text-sm bg-white text-[#2B3A0A]"
            >
              <option value="">All Types</option>
              <option value="OPENING_STOCK">Opening Stock</option>
              <option value="PURCHASE_RECEIPT">Purchase Receipt</option>
              <option value="SALES_ISSUE">Sales Issue</option>
              <option value="SALES_RETURN">Sales Return</option>
              <option value="MANUAL_ADJUSTMENT">Manual Adjustment</option>
              <option value="CORRECTION">Correction</option>
            </select>
          </div>
          <div tabIndex={0} role="region" aria-labelledby="mov-caption" className="table-wrapper">
            <table className="w-full text-left text-sm">
              <caption id="mov-caption" className="visually-hidden">Stock movement history</caption>
              <thead className="bg-[#EFF6DA] border-b border-[#D9EC9A] text-xs uppercase text-[#2B3A0A]">
                <tr>
                  <th scope="col" className="px-4 py-3">Date</th>
                  <th scope="col" className="px-4 py-3">Product</th>
                  <th scope="col" className="px-4 py-3">Type</th>
                  <th scope="col" className="px-4 py-3 text-right">Change</th>
                  <th scope="col" className="px-4 py-3 text-right">Balance</th>
                  <th scope="col" className="px-4 py-3">Reason</th>
                  <th scope="col" className="px-4 py-3">User</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D9EC9A]/70">
                {movements.length === 0 ? (
                  <tr><td colSpan={7} className="px-4 py-8 text-center text-[#4D6B17]">No stock movements recorded yet.</td></tr>
                ) : (
                  movements.map((m) => (
                    <tr key={m.id} className="hover:bg-[#F5FAE6]/60 transition-colors">
                      <td className="px-4 py-3 text-xs text-[#4D6B17] whitespace-nowrap">
                        {new Date(m.createdAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}
                      </td>
                      <td className="px-4 py-3">
                        <span className="font-medium text-[#2B3A0A]">{m.product.name}</span>
                        <span className="block text-xs font-mono text-[#4D6B17]">{m.product.sku}</span>
                      </td>
                      <td className="px-4 py-3 text-xs font-mono text-[#4D6B17]">{m.movementType}</td>
                      <td className={`px-4 py-3 text-right font-semibold ${m.quantityDelta >= 0 ? 'text-[#4D6B17]' : 'text-red-700'}`}>
                        {m.quantityDelta > 0 ? `+${m.quantityDelta}` : m.quantityDelta} {m.product.unit.symbol}
                      </td>
                      <td className="px-4 py-3 text-right font-medium text-[#2B3A0A]">{m.balanceAfter}</td>
                      <td className="px-4 py-3 text-xs text-[#2B3A0A]">{m.reason || '—'}</td>
                      <td className="px-4 py-3 text-xs text-[#4D6B17]">{m.actor.fullName}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <Pager meta={movementMeta} onPage={setMovementPage} />
        </section>
      )}

      <dialog
        ref={adjustDialogRef}
        aria-labelledby="adjust-stock-title"
        className="m-auto w-full max-w-md rounded-2xl border border-[#D9EC9A] p-0 shadow-2xl"
      >
        <form onSubmit={handleAdjustSubmit} className="p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-[#D9EC9A] pb-3">
            <h2 id="adjust-stock-title" className="text-lg font-bold text-[#2B3A0A]">Adjust Stock</h2>
            <button type="button" onClick={() => adjustDialogRef.current?.close()} aria-label="Close dialog" className="min-w-9 min-h-9 rounded-lg text-[#4D6B17] hover:bg-[#F5FAE6]">✕</button>
          </div>
          {errorMsg && (
            <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800">
              ❌ {errorMsg}
            </div>
          )}
          <div className="flex flex-col gap-1">
            <label htmlFor="adj-prod" className="text-sm font-medium text-[#2B3A0A]">Product</label>
            <select id="adj-prod" required value={adjForm.productId} onChange={(e) => setAdjForm({ ...adjForm, productId: e.target.value })} className="min-h-11 rounded-xl border border-[#7A9F2A]/50 px-3 py-2 text-sm bg-white text-[#2B3A0A]">
              {products.map((p) => (
                <option key={p.id} value={p.id}>{p.sku} — {p.name} (Avail: {p.currentStock} {p.unit.symbol})</option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="adj-type" className="text-sm font-medium text-[#2B3A0A]">Movement Type</label>
            <select id="adj-type" value={adjForm.movementType} onChange={(e) => setAdjForm({ ...adjForm, movementType: e.target.value })} className="min-h-11 rounded-xl border border-[#7A9F2A]/50 px-3 py-2 text-sm bg-white text-[#2B3A0A]">
              <option value="OPENING_STOCK">Opening Stock (+)</option>
              <option value="MANUAL_ADJUSTMENT">Manual Adjustment (+/-)</option>
              <option value="CORRECTION">Stocktake Correction (+/-)</option>
              <option value="SALES_RETURN">Return (+)</option>
            </select>
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="adj-qty" className="text-sm font-medium text-[#2B3A0A]">Quantity Delta (use negative e.g. -2 to deduct)</label>
            <input id="adj-qty" type="number" step="0.001" required value={adjForm.quantityDelta} onChange={(e) => setAdjForm({ ...adjForm, quantityDelta: e.target.value })} className="min-h-11 rounded-xl border border-[#7A9F2A]/50 px-3 py-2 text-sm text-[#2B3A0A]" />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="adj-reason" className="text-sm font-medium text-[#2B3A0A]">Reason *</label>
            <input id="adj-reason" type="text" required minLength={3} placeholder="e.g. Physical audit count" value={adjForm.reason} onChange={(e) => setAdjForm({ ...adjForm, reason: e.target.value })} className="min-h-11 rounded-xl border border-[#7A9F2A]/50 px-3 py-2 text-sm text-[#2B3A0A]" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => adjustDialogRef.current?.close()} className="min-h-10 px-4 py-2 rounded-xl border border-[#7A9F2A]/50 bg-white text-sm font-medium text-[#2B3A0A] hover:bg-[#F5FAE6]">Cancel</button>
            <button type="submit" disabled={saving} className="min-h-10 px-4 py-2 rounded-xl bg-[#4D6B17] text-[#F5FAE6] text-sm font-semibold hover:bg-[#2B3A0A] disabled:opacity-60 transition-colors">
              {saving ? 'Posting...' : 'Post Adjustment'}
            </button>
          </div>
        </form>
      </dialog>
    </div>
  );
}

export function InventoryPanel() {
  return (
    <AppShell pageTitle="Inventory & Low-Stock Alerts" activePath="/inventory" requiredPermission={PERMISSIONS.PRODUCTS_VIEW}>
      {(user) => (
        <InventoryInner
          canAdjust={user.permissions.includes(PERMISSIONS.INVENTORY_ADJUST)}
          canCreatePo={user.permissions.includes(PERMISSIONS.PURCHASES_MANAGE)}
        />
      )}
    </AppShell>
  );
}
