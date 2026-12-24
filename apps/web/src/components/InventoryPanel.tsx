import { Writing } from './LoadingScreen.js';
import { Card } from './Card.js';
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
        <div role="tablist" aria-label="Inventory views" className="inline-flex flex-wrap rounded-xl bg-soft border border-line p-1 gap-1">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'alerts'}
            onClick={() => setTab('alerts')}
            className={`min-h-10 px-4 py-1.5 rounded-lg text-sm font-medium transition-colors ${tab === 'alerts' ? 'bg-surface text-ink shadow-xs font-semibold' : 'text-muted hover:text-ink'}`}
          >
            Low-Stock Alerts ({alerts.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'stock'}
            onClick={() => setTab('stock')}
            className={`min-h-10 px-4 py-1.5 rounded-lg text-sm font-medium transition-colors ${tab === 'stock' ? 'bg-surface text-ink shadow-xs font-semibold' : 'text-muted hover:text-ink'}`}
          >
            Stock On Hand ({products.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'movements'}
            onClick={() => setTab('movements')}
            className={`min-h-10 px-4 py-1.5 rounded-lg text-sm font-medium transition-colors ${tab === 'movements' ? 'bg-surface text-ink shadow-xs font-semibold' : 'text-muted hover:text-ink'}`}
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
            className="min-h-11 px-4 py-2 rounded-xl bg-primary text-on-strong text-sm font-semibold hover:bg-strong transition-colors"
          >
            + Adjust Stock
          </button>
        )}
      </div>

      {statusMsg && <div role="status" className="rounded-xl border border-line-strong/50 bg-soft-strong/45 px-4 py-3 text-sm font-medium text-ink">{statusMsg}</div>}
      {errorMsg && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">❌ {errorMsg}</div>}

      {tab === 'alerts' && (
        <Card className="rounded-2xl overflow-hidden">
          <div tabIndex={0} role="region" aria-labelledby="alerts-caption" className="table-wrapper">
            <table className="w-full text-left text-sm">
              <caption id="alerts-caption" className="visually-hidden">Low stock and out of stock alerts</caption>
              <thead className="bg-soft border-b border-line text-xs uppercase text-ink">
                <tr>
                  <th scope="col" className="px-4 py-3">SKU</th>
                  <th scope="col" className="px-4 py-3">Product</th>
                  <th scope="col" className="px-4 py-3 text-right">Available</th>
                  <th scope="col" className="px-4 py-3 text-right">Min Level</th>
                  <th scope="col" className="px-4 py-3">Alert</th>
                  <th scope="col" className="px-4 py-3">Quick Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/70">
                {loading ? (
                  <tr><td colSpan={6} className="px-4 py-8 text-center text-muted"><Writing label="Loading alerts" /></td></tr>
                ) : alerts.length === 0 ? (
                  <tr><td colSpan={6} className="px-4 py-8 text-center text-muted font-medium">All active products are adequately stocked.</td></tr>
                ) : (
                  alerts.map((a) => (
                    <tr key={a.id} className="hover:bg-canvas/60 transition-colors">
                      <td className="px-4 py-3 font-mono text-xs text-muted">{a.sku}</td>
                      <td className="px-4 py-3 font-medium text-ink">{a.name}</td>
                      <td className="px-4 py-3 text-right font-semibold text-ink">{a.currentStock} {a.unit.symbol}</td>
                      <td className="px-4 py-3 text-right text-muted">{a.reorderLevel} {a.unit.symbol}</td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold ${a.stockStatus === 'OUT_OF_STOCK' ? 'bg-red-100 text-red-800' : 'bg-amber-100 text-amber-900'}`}>
                          {a.stockStatus === 'OUT_OF_STOCK' ? 'Out of Stock' : 'Low Stock'}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        {canCreatePo && (
                          <a
                            href={`/purchases?productId=${encodeURIComponent(a.id)}`}
                            className="inline-flex items-center min-h-8 px-3 py-1 rounded-lg bg-primary text-on-strong text-xs font-semibold hover:bg-strong transition-colors"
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
        </Card>
      )}

      {tab === 'stock' && (
        <Card className="rounded-2xl overflow-hidden">
          <div tabIndex={0} role="region" aria-labelledby="stock-on-hand-caption" className="table-wrapper">
            <table className="w-full text-left text-sm">
              <caption id="stock-on-hand-caption" className="visually-hidden">Stock on hand summary</caption>
              <thead className="bg-soft border-b border-line text-xs uppercase text-ink">
                <tr>
                  <th scope="col" className="px-4 py-3">SKU</th>
                  <th scope="col" className="px-4 py-3">Product</th>
                  <th scope="col" className="px-4 py-3 text-right">Stock On Hand</th>
                  <th scope="col" className="px-4 py-3 text-right">Reorder Level</th>
                  <th scope="col" className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/70">
                {products.map((p) => (
                  <tr key={p.id} className="hover:bg-canvas/60 transition-colors">
                    <td className="px-4 py-3 font-mono text-xs text-muted">{p.sku}</td>
                    <td className="px-4 py-3 font-medium text-ink">{p.name}</td>
                    <td className="px-4 py-3 text-right font-semibold text-ink">{p.currentStock} {p.unit.symbol}</td>
                    <td className="px-4 py-3 text-right text-muted">{p.reorderLevel}</td>
                    <td className="px-4 py-3 text-xs font-semibold text-muted">{p.stockStatus.replaceAll('_', ' ')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {tab === 'movements' && (
        <Card className="rounded-2xl overflow-hidden">
          <div className="p-4 border-b border-line bg-canvas/50 flex items-center gap-3">
            <label htmlFor="mov-type-filter" className="text-sm font-medium text-ink">Movement Type:</label>
            <select
              id="mov-type-filter"
              value={movementTypeFilter}
              onChange={(e) => {
                setMovementTypeFilter(e.target.value);
                if (movementPage === 1) void loadAll(e.target.value);
                else setMovementPage(1);
              }}
              className="min-h-10 rounded-xl border border-line-strong/50 px-3 py-1.5 text-sm bg-surface text-ink"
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
              <thead className="bg-soft border-b border-line text-xs uppercase text-ink">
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
              <tbody className="divide-y divide-line/70">
                {movements.length === 0 ? (
                  <tr><td colSpan={7} className="px-4 py-8 text-center text-muted">No stock movements recorded yet.</td></tr>
                ) : (
                  movements.map((m) => (
                    <tr key={m.id} className="hover:bg-canvas/60 transition-colors">
                      <td className="px-4 py-3 text-xs text-muted whitespace-nowrap">
                        {new Date(m.createdAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}
                      </td>
                      <td className="px-4 py-3">
                        <span className="font-medium text-ink">{m.product.name}</span>
                        <span className="block text-xs font-mono text-muted">{m.product.sku}</span>
                      </td>
                      <td className="px-4 py-3 text-xs font-mono text-muted">{m.movementType}</td>
                      <td className={`px-4 py-3 text-right font-semibold ${m.quantityDelta >= 0 ? 'text-muted' : 'text-red-700'}`}>
                        {m.quantityDelta > 0 ? `+${m.quantityDelta}` : m.quantityDelta} {m.product.unit.symbol}
                      </td>
                      <td className="px-4 py-3 text-right font-medium text-ink">{m.balanceAfter}</td>
                      <td className="px-4 py-3 text-xs text-ink">{m.reason || '—'}</td>
                      <td className="px-4 py-3 text-xs text-muted">{m.actor.fullName}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <Pager meta={movementMeta} onPage={setMovementPage} />
        </Card>
      )}

      <dialog
        ref={adjustDialogRef}
        aria-labelledby="adjust-stock-title"
        className="m-auto w-full max-w-md rounded-2xl border border-line p-0 shadow-2xl"
      >
        <form onSubmit={handleAdjustSubmit} className="p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-line pb-3">
            <h2 id="adjust-stock-title" className="text-lg font-bold text-ink">Adjust Stock</h2>
            <button type="button" onClick={() => adjustDialogRef.current?.close()} aria-label="Close dialog" className="min-w-9 min-h-9 rounded-lg text-muted hover:bg-canvas">✕</button>
          </div>
          {errorMsg && (
            <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800">
              ❌ {errorMsg}
            </div>
          )}
          <div className="flex flex-col gap-1">
            <label htmlFor="adj-prod" className="text-sm font-medium text-ink">Product</label>
            <select id="adj-prod" required value={adjForm.productId} onChange={(e) => setAdjForm({ ...adjForm, productId: e.target.value })} className="min-h-11 rounded-xl border border-line-strong/50 px-3 py-2 text-sm bg-surface text-ink">
              {products.map((p) => (
                <option key={p.id} value={p.id}>{p.sku} — {p.name} (Avail: {p.currentStock} {p.unit.symbol})</option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="adj-type" className="text-sm font-medium text-ink">Movement Type</label>
            <select id="adj-type" value={adjForm.movementType} onChange={(e) => setAdjForm({ ...adjForm, movementType: e.target.value })} className="min-h-11 rounded-xl border border-line-strong/50 px-3 py-2 text-sm bg-surface text-ink">
              <option value="OPENING_STOCK">Opening Stock (+)</option>
              <option value="MANUAL_ADJUSTMENT">Manual Adjustment (+/-)</option>
              <option value="CORRECTION">Stocktake Correction (+/-)</option>
              <option value="SALES_RETURN">Return (+)</option>
            </select>
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="adj-qty" className="text-sm font-medium text-ink">Quantity Delta (use negative e.g. -2 to deduct)</label>
            <input id="adj-qty" type="number" step="0.001" required value={adjForm.quantityDelta} onChange={(e) => setAdjForm({ ...adjForm, quantityDelta: e.target.value })} className="min-h-11 rounded-xl border border-line-strong/50 px-3 py-2 text-sm text-ink" />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="adj-reason" className="text-sm font-medium text-ink">Reason *</label>
            <input id="adj-reason" type="text" required minLength={3} placeholder="e.g. Physical audit count" value={adjForm.reason} onChange={(e) => setAdjForm({ ...adjForm, reason: e.target.value })} className="min-h-11 rounded-xl border border-line-strong/50 px-3 py-2 text-sm text-ink" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => adjustDialogRef.current?.close()} className="min-h-10 px-4 py-2 rounded-xl border border-line-strong/50 bg-surface text-sm font-medium text-ink hover:bg-canvas">Cancel</button>
            <button type="submit" disabled={saving} className="min-h-10 px-4 py-2 rounded-xl bg-primary text-on-strong text-sm font-semibold hover:bg-strong disabled:opacity-60 transition-colors">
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
