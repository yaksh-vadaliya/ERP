import { Writing } from './LoadingScreen.js';
import { Card } from './Card.js';
import React, { useEffect, useRef, useState } from 'react';
import { PERMISSIONS } from '@erp/shared';
import { useGst } from '../lib/gst.js';
import { ApiClientError, apiFetch } from '../lib/api.js';
import { AppShell } from './AppShell.js';
import { SortHeader } from './SortHeader.js';

interface MasterItem {
  id: string;
  name: string;
}

interface UnitItem {
  id: string;
  name: string;
  symbol: string;
}

interface TaxRateItem {
  id: string;
  name: string;
  ratePercent: number;
  isDefault: boolean;
}

interface ProductRow {
  id: string;
  sku: string;
  name: string;
  categoryId: string;
  unitId: string;
  taxRateId: string;
  hsnCode: string;
  purchaseCost: number;
  sellingPrice: number;
  currentStock: number;
  reorderLevel: number;
  isActive: boolean;
  isArchived: boolean;
  stockStatus: 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK';
  category: MasterItem;
  unit: UnitItem;
  taxRate: { id: string; name: string; ratePercent: number };
}

const formatInr = (value: number) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(value);

function ProductsInner({ canManage }: { canManage: boolean }) {
  const gst = useGst();
  const [products, setProducts] = useState<ProductRow[]>([]);
  const [categories, setCategories] = useState<MasterItem[]>([]);
  const [units, setUnits] = useState<UnitItem[]>([]);
  const [taxRates, setTaxRates] = useState<TaxRateItem[]>([]);
  const [defaultReorder, setDefaultReorder] = useState('5');

  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [stockStatus, setStockStatus] = useState('ALL');
  const [archivedFilter, setArchivedFilter] = useState('active');
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState('');
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const dialogRef = useRef<HTMLDialogElement>(null);
  const [editing, setEditing] = useState<ProductRow | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    sku: '',
    name: '',
    categoryId: '',
    unitId: '',
    taxRateId: '',
    hsnCode: '',
    purchaseCost: '0',
    sellingPrice: '0',
    reorderLevel: '5',
    isActive: true,
  });

  const loadMasters = async () => {
    const [catRes, unitRes, taxRes, bizRes] = await Promise.all([
      apiFetch<MasterItem[]>('/masters/categories'),
      apiFetch<UnitItem[]>('/masters/units'),
      apiFetch<TaxRateItem[]>('/masters/tax-rates'),
      apiFetch<{ defaultReorderLevel: number }>('/settings/business'),
    ]);
    setCategories(catRes.data);
    setUnits(unitRes.data);
    setTaxRates(taxRes.data);
    setDefaultReorder(String(bizRes.data.defaultReorderLevel ?? 5));
  };

  const loadProducts = async (
    nextPage = page,
    q = search,
    cat = categoryId,
    stock = stockStatus,
    arch = archivedFilter,
    order = sort
  ) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const params = new URLSearchParams({
        page: String(nextPage),
        limit: '20',
        archived: arch,
        stockStatus: stock,
      });
      if (q.trim()) params.set('search', q.trim());
      if (cat) params.set('categoryId', cat);
      if (order) params.set('sort', order);
      const res = await apiFetch<ProductRow[]>(`/products?${params.toString()}`);
      setProducts(res.data);
      setPage(res.meta?.page ?? nextPage);
      setTotalPages(res.meta?.totalPages ?? 1);
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : 'Failed to load products');
    } finally {
      setLoading(false);
    }
  };

  const changeSort = (order: string) => {
    setSort(order);
    void loadProducts(1, search, categoryId, stockStatus, archivedFilter, order);
  };

  useEffect(() => {
    void loadMasters().then(() => loadProducts(1, '', '', 'ALL', 'active'));
  }, []);

  const openCreateModal = () => {
    setEditing(null);
    const defaultTax = taxRates.find((t) => (gst ? t.isDefault : Number(t.ratePercent) === 0)) ?? taxRates[0];
    setForm({
      sku: '',
      name: '',
      categoryId: categories[0]?.id ?? '',
      unitId: units[0]?.id ?? '',
      taxRateId: defaultTax?.id ?? '',
      hsnCode: '',
      purchaseCost: '0',
      sellingPrice: '0',
      reorderLevel: defaultReorder,
      isActive: true,
    });
    setErrorMsg(null);
    dialogRef.current?.showModal();
  };

  const openEditModal = (p: ProductRow) => {
    setEditing(p);
    setForm({
      sku: p.sku,
      name: p.name,
      categoryId: p.categoryId,
      unitId: p.unitId,
      taxRateId: p.taxRateId,
      hsnCode: p.hsnCode,
      purchaseCost: String(p.purchaseCost),
      sellingPrice: String(p.sellingPrice),
      reorderLevel: String(p.reorderLevel),
      isActive: p.isActive,
    });
    setErrorMsg(null);
    dialogRef.current?.showModal();
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg(null);
    try {
      const payload = {
        ...form,
        purchaseCost: Number(form.purchaseCost),
        sellingPrice: Number(form.sellingPrice),
        reorderLevel: Number(form.reorderLevel),
      };
      if (editing) {
        await apiFetch(`/products/${editing.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        setStatusMsg(`Product "${form.name}" updated.`);
      } else {
        await apiFetch('/products', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setStatusMsg(`Product "${form.name}" created.`);
      }
      dialogRef.current?.close();
      await loadProducts(page, search, categoryId, stockStatus, archivedFilter);
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : 'Failed to save product');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleArchive = async (p: ProductRow) => {
    setErrorMsg(null);
    try {
      await apiFetch(`/products/${p.id}/archive`, {
        method: 'POST',
        body: JSON.stringify({ isArchived: !p.isArchived }),
      });
      setStatusMsg(`Product "${p.name}" ${p.isArchived ? 'restored' : 'archived'}.`);
      await loadProducts(page, search, categoryId, stockStatus, archivedFilter);
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : 'Failed to update product archive state');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <search className="flex-1 min-w-64">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void loadProducts(1, search, categoryId, stockStatus, archivedFilter);
            }}
            className="flex flex-wrap items-center gap-2"
          >
            <label htmlFor="prod-search" className="visually-hidden">
              Search products
            </label>
            <input
              id="prod-search"
              type="search"
              placeholder="Search SKU, product name..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="min-h-11 flex-1 min-w-48 rounded-xl border border-line-strong/50 px-3.5 py-2 text-sm bg-surface text-ink"
            />
            <select
              aria-label="Filter by category"
              value={categoryId}
              onChange={(e) => {
                setCategoryId(e.target.value);
                void loadProducts(1, search, e.target.value, stockStatus, archivedFilter);
              }}
              className="min-h-11 rounded-xl border border-line-strong/50 px-3 py-2 text-sm bg-surface text-ink"
            >
              <option value="">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter by stock status"
              value={stockStatus}
              onChange={(e) => {
                setStockStatus(e.target.value);
                void loadProducts(1, search, categoryId, e.target.value, archivedFilter);
              }}
              className="min-h-11 rounded-xl border border-line-strong/50 px-3 py-2 text-sm bg-surface text-ink"
            >
              <option value="ALL">All Stock</option>
              <option value="IN_STOCK">In Stock</option>
              <option value="LOW_STOCK">Low Stock</option>
              <option value="OUT_OF_STOCK">Out of Stock</option>
            </select>
            <select
              aria-label="Filter by archive status"
              value={archivedFilter}
              onChange={(e) => {
                setArchivedFilter(e.target.value);
                void loadProducts(1, search, categoryId, stockStatus, e.target.value);
              }}
              className="min-h-11 rounded-xl border border-line-strong/50 px-3 py-2 text-sm bg-surface text-ink"
            >
              <option value="active">Active</option>
              <option value="archived">Archived</option>
              <option value="all">All</option>
            </select>
            <button
              type="submit"
              className="min-h-11 px-4 py-2 rounded-xl border border-line-strong/50 bg-surface text-sm font-medium text-ink hover:bg-canvas transition-colors"
            >
              Filter
            </button>
          </form>
        </search>

        {canManage && (
          <button
            type="button"
            onClick={openCreateModal}
            className="min-h-11 px-4 py-2 rounded-xl bg-primary text-on-strong text-sm font-semibold hover:bg-strong transition-colors"
          >
            + New Product
          </button>
        )}
      </div>

      {statusMsg && (
        <div role="status" className="rounded-xl border border-line-strong/50 bg-soft-strong/45 px-4 py-3 text-sm font-medium text-ink">
          {statusMsg}
        </div>
      )}
      {errorMsg && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          ❌ {errorMsg}
        </div>
      )}

      <Card className="rounded-2xl overflow-hidden">
        <div tabIndex={0} role="region" aria-labelledby="products-table-caption" className="table-wrapper">
          <table className="w-full text-left text-sm">
            <caption id="products-table-caption" className="visually-hidden">
              Product catalog and stock status
            </caption>
            <thead className="bg-soft border-b border-line text-xs uppercase text-ink">
              <tr>
                <SortHeader label="SKU" field="sku" sort={sort} onSort={changeSort} />
                <SortHeader label="Product" field="name" sort={sort} onSort={changeSort} />
                <SortHeader label="Category" field="category" sort={sort} onSort={changeSort} />
                <SortHeader label="Cost" field="purchaseCost" sort={sort} onSort={changeSort} align="right" />
                <SortHeader label="Price" field="sellingPrice" sort={sort} onSort={changeSort} align="right" />
                {gst && <th scope="col" className="px-4 py-3">GST</th>}
                <SortHeader label="Stock (Min)" field="currentStock" sort={sort} onSort={changeSort} align="right" />
                <th scope="col" className="px-4 py-3">Status</th>
                <th scope="col" className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/70">
              {loading ? (
                <tr>
                  <td colSpan={9} className="px-4 py-8 text-center text-muted"><Writing label="Loading products" /></td>
                </tr>
              ) : products.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-8 text-center text-muted">
                    No matching products found.
                  </td>
                </tr>
              ) : (
                products.map((p) => (
                  <tr key={p.id} className="hover:bg-canvas/60 transition-colors">
                    <td className="px-4 py-3 font-mono text-xs text-muted whitespace-nowrap">{p.sku}</td>
                    <td className="px-4 py-3 font-medium text-ink">
                      {p.name}
                      {!p.isActive && (
                        <span className="ml-2 px-1.5 py-0.5 rounded bg-canvas border border-line text-muted text-xs">
                          Inactive
                        </span>
                      )}
                      {gst && p.hsnCode && <span className="block text-xs text-muted font-normal">HSN: {p.hsnCode}</span>}
                    </td>
                    <td className="px-4 py-3 text-muted">{p.category.name}</td>
                    <td className="px-4 py-3 text-right text-ink whitespace-nowrap">{formatInr(p.purchaseCost)}</td>
                    <td className="px-4 py-3 text-right font-semibold text-ink whitespace-nowrap">
                      {formatInr(p.sellingPrice)}
                    </td>
                    {gst && <td className="px-4 py-3 text-xs text-muted whitespace-nowrap">{p.taxRate.ratePercent}%</td>}
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <span className="font-semibold text-ink">
                        {p.currentStock} {p.unit.symbol}
                      </span>
                      <span className="block text-xs text-muted">Min: {p.reorderLevel}</span>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {p.isArchived ? (
                        <span className="inline-flex px-2.5 py-0.5 rounded-full text-xs font-medium bg-canvas border border-line text-muted">
                          Archived
                        </span>
                      ) : p.stockStatus === 'OUT_OF_STOCK' ? (
                        <span className="inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold bg-red-100 text-red-800">
                          Out of Stock
                        </span>
                      ) : p.stockStatus === 'LOW_STOCK' ? (
                        <span className="inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-900">
                          Low Stock
                        </span>
                      ) : (
                        <span className="inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold bg-soft-strong text-ink">
                          In Stock
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {canManage && (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openEditModal(p)}
                            className="min-h-8 px-2.5 py-1 rounded-lg border border-line-strong/50 bg-surface text-xs font-medium text-ink hover:bg-canvas transition-colors"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleToggleArchive(p)}
                            className="min-h-8 px-2.5 py-1 rounded-lg border border-line-strong/50 bg-surface text-xs font-medium text-ink hover:bg-canvas transition-colors"
                          >
                            {p.isArchived ? 'Restore' : 'Archive'}
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="px-4 py-3 border-t border-line bg-canvas/40 flex items-center justify-between text-xs text-muted">
          <span>Page {page} of {totalPages}</span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => void loadProducts(page - 1, search, categoryId, stockStatus, archivedFilter)}
              className="min-h-9 px-3 py-1 rounded-lg border border-line-strong/50 bg-surface text-ink hover:bg-canvas disabled:opacity-50"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => void loadProducts(page + 1, search, categoryId, stockStatus, archivedFilter)}
              className="min-h-9 px-3 py-1 rounded-lg border border-line-strong/50 bg-surface text-ink hover:bg-canvas disabled:opacity-50"
            >
              Next
            </button>
          </div>
        </div>
      </Card>

      {/* Product Create / Edit Modal */}
      <dialog
        ref={dialogRef}
        aria-labelledby="product-modal-title"
        className="m-auto w-full max-w-2xl rounded-2xl border border-line p-0 shadow-2xl"
      >
        <form onSubmit={handleSave} className="p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-line pb-3">
            <h2 id="product-modal-title" className="text-lg font-bold text-ink">
              {editing ? 'Edit Product' : 'New Product'}
            </h2>
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              aria-label="Close dialog"
              className="min-w-9 min-h-9 rounded-lg text-muted hover:bg-canvas"
            >
              ✕
            </button>
          </div>

          {errorMsg && (
            <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800">
              ❌ {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1">
              <label htmlFor="prod-sku" className="text-sm font-medium text-ink">
                SKU / Code <span aria-hidden="true" className="text-red-600">*</span>
              </label>
              <input
                id="prod-sku"
                type="text"
                required
                autoFocus
                value={form.sku}
                onChange={(e) => setForm({ ...form, sku: e.target.value.toUpperCase() })}
                className="min-h-11 rounded-xl border border-line-strong/50 px-3 py-2 text-sm font-mono uppercase text-ink"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="prod-name" className="text-sm font-medium text-ink">
                Product Name <span aria-hidden="true" className="text-red-600">*</span>
              </label>
              <input
                id="prod-name"
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="min-h-11 rounded-xl border border-line-strong/50 px-3 py-2 text-sm text-ink"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="prod-cat" className="text-sm font-medium text-ink">
                Category <span aria-hidden="true" className="text-red-600">*</span>
              </label>
              <select
                id="prod-cat"
                required
                value={form.categoryId}
                onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
                className="min-h-11 rounded-xl border border-line-strong/50 px-3 py-2 text-sm bg-surface text-ink"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="prod-unit" className="text-sm font-medium text-ink">
                Unit of Measure <span aria-hidden="true" className="text-red-600">*</span>
              </label>
              <select
                id="prod-unit"
                required
                value={form.unitId}
                onChange={(e) => setForm({ ...form, unitId: e.target.value })}
                className="min-h-11 rounded-xl border border-line-strong/50 px-3 py-2 text-sm bg-surface text-ink"
              >
                {units.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} ({u.symbol})
                  </option>
                ))}
              </select>
            </div>

            {gst && (
              <>
            <div className="flex flex-col gap-1">
              <label htmlFor="prod-tax" className="text-sm font-medium text-ink">
                GST Tax Rate <span aria-hidden="true" className="text-red-600">*</span>
              </label>
              <select
                id="prod-tax"
                required
                value={form.taxRateId}
                onChange={(e) => setForm({ ...form, taxRateId: e.target.value })}
                className="min-h-11 rounded-xl border border-line-strong/50 px-3 py-2 text-sm bg-surface text-ink"
              >
                {taxRates.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.ratePercent}%)
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="prod-hsn" className="text-sm font-medium text-ink">
                HSN / SAC Code
              </label>
              <input
                id="prod-hsn"
                type="text"
                value={form.hsnCode}
                onChange={(e) => setForm({ ...form, hsnCode: e.target.value })}
                className="min-h-11 rounded-xl border border-line-strong/50 px-3 py-2 text-sm font-mono text-ink"
              />
            </div>
              </>
            )}

            <div className="flex flex-col gap-1">
              <label htmlFor="prod-cost" className="text-sm font-medium text-ink">
                Purchase Cost (₹)
              </label>
              <input
                id="prod-cost"
                type="number"
                step="0.01"
                min="0"
                required
                value={form.purchaseCost}
                onChange={(e) => setForm({ ...form, purchaseCost: e.target.value })}
                className="min-h-11 rounded-xl border border-line-strong/50 px-3 py-2 text-sm text-ink"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="prod-price" className="text-sm font-medium text-ink">
                Selling Price (₹)
              </label>
              <input
                id="prod-price"
                type="number"
                step="0.01"
                min="0"
                required
                value={form.sellingPrice}
                onChange={(e) => setForm({ ...form, sellingPrice: e.target.value })}
                className="min-h-11 rounded-xl border border-line-strong/50 px-3 py-2 text-sm text-ink"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="prod-reorder" className="text-sm font-medium text-ink">
                Reorder Threshold
              </label>
              <input
                id="prod-reorder"
                type="number"
                step="0.001"
                min="0"
                required
                value={form.reorderLevel}
                onChange={(e) => setForm({ ...form, reorderLevel: e.target.value })}
                className="min-h-11 rounded-xl border border-line-strong/50 px-3 py-2 text-sm text-ink"
              />
            </div>

            <div className="flex items-center gap-2.5 pt-6">
              <input
                id="prod-active"
                type="checkbox"
                checked={form.isActive}
                onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                className="h-4 w-4 accent-primary"
              />
              <label htmlFor="prod-active" className="text-sm font-medium text-ink">
                Product is active for sales & purchases
              </label>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-line">
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              className="min-h-10 px-4 py-2 rounded-xl border border-line-strong/50 bg-surface text-sm font-medium text-ink hover:bg-canvas"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-10 px-4 py-2 rounded-xl bg-primary text-on-strong text-sm font-semibold hover:bg-strong disabled:opacity-60 transition-colors"
            >
              {saving ? 'Saving...' : 'Save Product'}
            </button>
          </div>
        </form>
      </dialog>
    </div>
  );
}

export function ProductsPanel() {
  return (
    <AppShell pageTitle="Products" activePath="/products" requiredPermission={PERMISSIONS.PRODUCTS_VIEW}>
      {(user) => <ProductsInner canManage={user.permissions.includes(PERMISSIONS.PRODUCTS_MANAGE)} />}
    </AppShell>
  );
}
