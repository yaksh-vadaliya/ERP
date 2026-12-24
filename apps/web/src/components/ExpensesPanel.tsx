import { Writing } from './LoadingScreen.js';
import { Card } from './Card.js';
import React, { useEffect, useRef, useState } from 'react';
import { PERMISSIONS } from '@erp/shared';
import { ApiClientError, apiFetch } from '../lib/api.js';
import { AppShell } from './AppShell.js';
import { SortHeader } from './SortHeader.js';
import { Pager, type PageMeta } from './Pager.js';
import { localDate } from '../lib/date.js';

interface MasterOption { id: string; name: string; }
interface ExpenseRow {
  id: string;
  expenseNumber: string;
  expenseDate: string;
  amount: number;
  reference: string;
  description: string;
  status: 'DRAFT' | 'POSTED' | 'CANCELLED';
  category: MasterOption;
  paymentMethod: MasterOption;
}

const formatInr = (v: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(v);

function ExpensesInner({ canManage, canPost }: { canManage: boolean; canPost: boolean }) {
  const [rows, setRows] = useState<ExpenseRow[]>([]);
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState('');
  const [dates, setDates] = useState({ from: '', to: '' });
  const changeSort = (order: string) => {
    setSort(order);
    setPage(1);
  };
  const [meta, setMeta] = useState<PageMeta>();
  const [categories, setCategories] = useState<MasterOption[]>([]);
  const [methods, setMethods] = useState<MasterOption[]>([]);
  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [loading, setLoading] = useState(true);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const dialogRef = useRef<HTMLDialogElement>(null);
  const [editingExpenseId, setEditingExpenseId] = useState<string | null>(null);
  const today = localDate();
  const [form, setForm] = useState({
    expenseDate: today,
    categoryId: '',
    amount: '',
    paymentMethodId: '',
    reference: '',
    description: '',
    postImmediately: canPost,
  });
  const [saving, setSaving] = useState(false);

  const loadAll = async (q = search, cat = categoryId) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const params = new URLSearchParams({ limit: '50', page: String(page) });
      if (q.trim()) params.set('search', q.trim());
      if (cat) params.set('categoryId', cat);
      if (sort) params.set('sort', sort);
      if (dates.from) params.set('from', dates.from);
      if (dates.to) params.set('to', dates.to);
      const [expRes, catRes, methRes] = await Promise.all([
        apiFetch<ExpenseRow[]>(`/expenses?${params.toString()}`),
        apiFetch<MasterOption[]>('/masters/expense-categories'),
        apiFetch<MasterOption[]>('/masters/payment-methods'),
      ]);
      setRows(expRes.data);
      setMeta(expRes.meta);
      setCategories(catRes.data);
      setMethods(methRes.data);
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : 'Failed to load expenses');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAll();
  }, [page, sort, dates]);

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

  const openModal = () => {
    setEditingExpenseId(null);
    setErrorMsg(null);
    setForm({
      expenseDate: today,
      categoryId: categories[0]?.id ?? '',
      amount: '',
      paymentMethodId: methods[0]?.id ?? '',
      reference: '',
      description: '',
      postImmediately: canPost,
    });
    dialogRef.current?.showModal();
  };

  const openEditModal = (exp: ExpenseRow) => {
    setEditingExpenseId(exp.id);
    setErrorMsg(null);
    setForm({
      expenseDate: exp.expenseDate,
      categoryId: exp.category.id,
      amount: String(exp.amount),
      paymentMethodId: exp.paymentMethod.id,
      reference: exp.reference,
      description: exp.description,
      postImmediately: false,
    });
    dialogRef.current?.showModal();
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg(null);
    try {
      if (editingExpenseId) {
        await apiFetch(`/expenses/${editingExpenseId}`, {
          method: 'PATCH',
          body: JSON.stringify({
            expenseDate: form.expenseDate,
            categoryId: form.categoryId,
            amount: Number(form.amount),
            paymentMethodId: form.paymentMethodId,
            reference: form.reference,
            description: form.description,
          }),
        });
        setStatusMsg('Draft expense updated.');
      } else {
        await apiFetch('/expenses', {
          method: 'POST',
          body: JSON.stringify({
            ...form,
            amount: Number(form.amount),
          }),
        });
        setStatusMsg('Expense saved.');
      }
      dialogRef.current?.close();
      await loadAll();
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : 'Failed to save expense');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <search className="flex-1 min-w-64">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (page === 1) void loadAll(search, categoryId);
              else setPage(1);
            }}
            className="flex flex-wrap gap-2"
          >
            <input type="search" placeholder="Search expense description or ref..." value={search} onChange={(e) => setSearch(e.target.value)} className="min-h-11 flex-1 min-w-48 rounded-xl border border-line-strong/50 px-3.5 py-2 text-sm bg-surface text-ink" />
            <select
              aria-label="Filter expense category"
              value={categoryId}
              onChange={(e) => {
                setCategoryId(e.target.value);
                if (page === 1) void loadAll(search, e.target.value);
                else setPage(1);
              }}
              className="min-h-11 rounded-xl border border-line-strong/50 px-3 py-2 text-sm bg-surface text-ink"
            >
              <option value="">All Categories</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <label className="flex items-center gap-1.5 text-xs text-muted">
              From
              <input type="date" value={dates.from} onChange={(e) => { setDates({ ...dates, from: e.target.value }); setPage(1); }} className="min-h-11 rounded-xl border border-line-strong/50 px-3 py-1.5 text-sm bg-surface text-ink" />
            </label>
            <label className="flex items-center gap-1.5 text-xs text-muted">
              To
              <input type="date" value={dates.to} onChange={(e) => { setDates({ ...dates, to: e.target.value }); setPage(1); }} className="min-h-11 rounded-xl border border-line-strong/50 px-3 py-1.5 text-sm bg-surface text-ink" />
            </label>
            <button type="submit" className="min-h-11 px-4 py-2 rounded-xl border border-line-strong/50 bg-surface text-sm font-medium text-ink hover:bg-canvas transition-colors">Search</button>
          </form>
        </search>

        {canManage && (
          <button type="button" onClick={openModal} className="min-h-11 px-4 py-2 rounded-xl bg-primary text-on-strong text-sm font-semibold hover:bg-strong transition-colors">
            + New Expense
          </button>
        )}
      </div>

      {statusMsg && <div role="status" className="rounded-xl border border-line-strong/50 bg-soft-strong/45 px-4 py-3 text-sm font-medium text-ink">{statusMsg}</div>}
      {errorMsg && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">❌ {errorMsg}</div>}

      <Card className="rounded-2xl overflow-hidden">
        <div tabIndex={0} role="region" aria-labelledby="exp-caption" className="table-wrapper">
          <table className="w-full text-left text-sm">
            <caption id="exp-caption" className="visually-hidden">Expense entries</caption>
            <thead className="bg-soft border-b border-line text-xs uppercase text-ink">
              <tr>
                <SortHeader label="Expense #" field="number" sort={sort} onSort={changeSort} />
                <SortHeader label="Date" field="date" sort={sort} onSort={changeSort} />
                <SortHeader label="Category" field="category" sort={sort} onSort={changeSort} />
                <th scope="col" className="px-4 py-3">Description</th>
                <th scope="col" className="px-4 py-3">Method</th>
                <SortHeader label="Amount" field="amount" sort={sort} onSort={changeSort} align="right" />
                <th scope="col" className="px-4 py-3">Status</th>
                <th scope="col" className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/70">
              {loading ? (
                <tr><td colSpan={8} className="px-4 py-8 text-center text-muted"><Writing label="Loading expenses" /></td></tr>
              ) : rows.length === 0 ? (
                <tr><td colSpan={8} className="px-4 py-8 text-center text-muted">No expenses found.</td></tr>
              ) : (
                rows.map((e) => (
                  <tr key={e.id} className="hover:bg-canvas/60 transition-colors">
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-ink">{e.expenseNumber}</td>
                    <td className="date px-4 py-3 text-xs text-muted">{e.expenseDate}</td>
                    <td className="px-4 py-3 text-ink">{e.category.name}</td>
                    <td className="px-4 py-3 text-ink">{e.description}</td>
                    <td className="px-4 py-3 text-xs text-muted">{e.paymentMethod.name}</td>
                    <td className="px-4 py-3 text-right font-semibold text-ink">{formatInr(e.amount)}</td>
                    <td className="px-4 py-3">
                      <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${e.status === 'POSTED' ? 'bg-soft-strong text-ink' : e.status === 'CANCELLED' ? 'bg-red-100 text-red-800' : 'bg-canvas border border-line text-muted'}`}>
                        {e.status}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex gap-2">
                        {e.status === 'DRAFT' && canManage && (
                          <button
                            type="button"
                            onClick={() => openEditModal(e)}
                            className="min-h-8 px-2.5 py-1 rounded-lg border border-line-strong/50 bg-surface text-ink hover:bg-canvas text-xs font-medium"
                          >
                            Edit
                          </button>
                        )}
                        {e.status === 'DRAFT' && canPost && (
                          <button
                            type="button"
                            onClick={() => void runAction(`/expenses/${e.id}/post`, { headers: { 'Idempotency-Key': crypto.randomUUID() } }, 'Expense posted.')}
                            className="min-h-8 px-2.5 py-1 rounded-lg bg-strong text-on-strong hover:bg-primary text-xs font-semibold transition-colors"
                          >
                            Post
                          </button>
                        )}
                        {e.status !== 'CANCELLED' && canPost && (
                          <button
                            type="button"
                            onClick={() => {
                              if (window.confirm(`Cancel expense ${e.expenseNumber}? This cannot be undone.`)) void runAction(`/expenses/${e.id}/cancel`, {}, 'Expense cancelled.');
                            }}
                            className="min-h-8 px-2.5 py-1 rounded-lg border border-red-300 text-red-700 hover:bg-red-50 text-xs font-medium"
                          >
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
        <Pager meta={meta} onPage={setPage} />
      </Card>

      <dialog ref={dialogRef} aria-labelledby="exp-modal-title" className="m-auto w-full max-w-md rounded-2xl border border-line p-0 shadow-2xl">
        <form onSubmit={handleSave} className="p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-line pb-3">
            <h2 id="exp-modal-title" className="text-lg font-bold text-ink">
              {editingExpenseId ? 'Edit Draft Expense' : 'New Expense'}
            </h2>
            <button type="button" onClick={() => dialogRef.current?.close()} aria-label="Close" className="min-w-9 min-h-9 rounded-lg text-muted hover:bg-canvas">✕</button>
          </div>
          {errorMsg && (
            <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800">
              ❌ {errorMsg}
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1">
              <label htmlFor="exp-date" className="text-xs font-medium text-ink">Date *</label>
              <input id="exp-date" type="date" required value={form.expenseDate} onChange={(e) => setForm({ ...form, expenseDate: e.target.value })} className="min-h-10 rounded-xl border border-line-strong/50 px-3 py-1.5 text-sm text-ink" />
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="exp-amt" className="text-xs font-medium text-ink">Amount (₹) *</label>
              <input id="exp-amt" type="number" step="0.01" min="0.01" required value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} className="min-h-10 rounded-xl border border-line-strong/50 px-3 py-1.5 text-sm text-ink" />
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="exp-cat" className="text-xs font-medium text-ink">Category *</label>
              <select id="exp-cat" required value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })} className="min-h-10 rounded-xl border border-line-strong/50 px-3 py-1.5 text-sm bg-surface text-ink">
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="exp-meth" className="text-xs font-medium text-ink">Payment Method *</label>
              <select id="exp-meth" required value={form.paymentMethodId} onChange={(e) => setForm({ ...form, paymentMethodId: e.target.value })} className="min-h-10 rounded-xl border border-line-strong/50 px-3 py-1.5 text-sm bg-surface text-ink">
                {methods.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
              </select>
            </div>
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="exp-desc" className="text-xs font-medium text-ink">Description *</label>
            <input id="exp-desc" type="text" required minLength={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="min-h-10 rounded-xl border border-line-strong/50 px-3 py-1.5 text-sm text-ink" />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="exp-ref" className="text-xs font-medium text-ink">Reference</label>
            <input id="exp-ref" type="text" value={form.reference} onChange={(e) => setForm({ ...form, reference: e.target.value })} className="min-h-10 rounded-xl border border-line-strong/50 px-3 py-1.5 text-sm text-ink" />
          </div>
          {!editingExpenseId && canPost && (
            <label className="flex items-center gap-2 text-sm text-ink">
              <input type="checkbox" checked={form.postImmediately} onChange={(e) => setForm({ ...form, postImmediately: e.target.checked })} className="accent-primary" />
              Post expense immediately
            </label>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => dialogRef.current?.close()} className="min-h-10 px-4 py-2 rounded-xl border border-line-strong/50 bg-surface text-sm text-ink hover:bg-canvas">Cancel</button>
            <button type="submit" disabled={saving} className="min-h-10 px-4 py-2 rounded-xl bg-primary text-on-strong text-sm font-semibold hover:bg-strong transition-colors">
              {saving ? 'Saving...' : 'Save Expense'}
            </button>
          </div>
        </form>
      </dialog>
    </div>
  );
}

export function ExpensesPanel() {
  return (
    <AppShell pageTitle="Expenses" activePath="/expenses" requiredPermission={PERMISSIONS.EXPENSES_VIEW}>
      {(user) => (
        <ExpensesInner
          canManage={user.permissions.includes(PERMISSIONS.EXPENSES_MANAGE)}
          canPost={user.permissions.includes(PERMISSIONS.EXPENSES_POST)}
        />
      )}
    </AppShell>
  );
}
