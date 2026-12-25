import { Writing } from './LoadingScreen.js';
import { Card } from './Card.js';
import React, { useEffect, useRef, useState } from 'react';
import { INDIAN_STATES, PERMISSIONS, type PermissionKey } from '@erp/shared';
import { useGst } from '../lib/gst.js';
import { ApiClientError, apiFetch } from '../lib/api.js';
import { AppShell } from './AppShell.js';
import { SortHeader } from './SortHeader.js';

interface PartyRow {
  id: string;
  code: string;
  name: string;
  contactPerson: string;
  phone: string;
  email: string;
  address: string;
  stateCode: string;
  gstin: string;
  notes: string;
  openingBalance: number;
  isArchived: boolean;
  createdAt: string;
}

interface PartyLedgerData {
  party: PartyRow;
  summary: {
    openingBalance: number;
    totalBilled: number;
    totalCredited: number;
    totalPaid: number;
    outstandingBalance: number;
  };
  entries: Array<{
    date: string;
    type: string;
    reference: string;
    status: string;
    debit: number;
    credit: number;
    runningBalance: number;
  }>;
}

const stateName = (code: string) => INDIAN_STATES.find((s) => s.code === code)?.name ?? '—';
const formatInr = (value: number) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(value);

interface PartyFormState {
  code: string;
  name: string;
  contactPerson: string;
  phone: string;
  email: string;
  address: string;
  stateCode: string;
  gstin: string;
  notes: string;
  openingBalance: string;
}

const EMPTY_FORM: PartyFormState = {
  code: '',
  name: '',
  contactPerson: '',
  phone: '',
  email: '',
  address: '',
  stateCode: '',
  gstin: '',
  notes: '',
  openingBalance: '0',
};

interface InnerProps {
  kind: 'customers' | 'suppliers';
  singularLabel: string;
  pluralLabel: string;
  canManage: boolean;
}

function PartyDirectoryInner({ kind, singularLabel, pluralLabel, canManage }: InnerProps) {
  const gst = useGst();
  const [rows, setRows] = useState<PartyRow[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'active' | 'archived' | 'all'>('active');
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState('');
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const formDialogRef = useRef<HTMLDialogElement>(null);
  const detailDialogRef = useRef<HTMLDialogElement>(null);
  const [editingParty, setEditingParty] = useState<PartyRow | null>(null);
  const [viewingParty, setViewingParty] = useState<PartyRow | null>(null);
  const [ledgerData, setLedgerData] = useState<PartyLedgerData | null>(null);
  const [ledgerLoading, setLedgerLoading] = useState(false);
  const [form, setForm] = useState<PartyFormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const openPartyDetail = async (row: PartyRow) => {
    setViewingParty(row);
    setLedgerData(null);
    setLedgerLoading(true);
    detailDialogRef.current?.showModal();
    try {
      const res = await apiFetch<PartyLedgerData>(`/${kind}/${row.id}/ledger`);
      setLedgerData(res.data);
    } catch {
      setLedgerData(null);
    } finally {
      setLedgerLoading(false);
    }
  };

  const loadRows = async (nextPage = page, q = search, status = statusFilter, order = sort) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const params = new URLSearchParams({
        page: String(nextPage),
        limit: '20',
        status,
      });
      if (q.trim()) params.set('search', q.trim());
      if (order) params.set('sort', order);
      const res = await apiFetch<PartyRow[]>(`/${kind}?${params.toString()}`);
      setRows(res.data);
      setPage(res.meta?.page ?? nextPage);
      setTotalPages(res.meta?.totalPages ?? 1);
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : `Failed to load ${pluralLabel.toLowerCase()}`);
    } finally {
      setLoading(false);
    }
  };

  const changeSort = (order: string) => {
    setSort(order);
    void loadRows(1, search, statusFilter, order);
  };

  useEffect(() => {
    void loadRows(1, '', 'active');
  }, [kind]);

  const openCreateModal = () => {
    setEditingParty(null);
    setForm(EMPTY_FORM);
    setErrorMsg(null);
    formDialogRef.current?.showModal();
  };

  const openEditModal = (row: PartyRow) => {
    setEditingParty(row);
    setForm({
      code: row.code,
      name: row.name,
      contactPerson: row.contactPerson,
      phone: row.phone,
      email: row.email,
      address: row.address,
      stateCode: row.stateCode,
      gstin: row.gstin,
      notes: row.notes,
      openingBalance: String(row.openingBalance),
    });
    setErrorMsg(null);
    formDialogRef.current?.showModal();
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg(null);
    try {
      const payload = {
        ...form,
        openingBalance: Number(form.openingBalance || 0),
      };
      if (editingParty) {
        await apiFetch(`/${kind}/${editingParty.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        setStatusMsg(`${singularLabel} "${form.name}" updated.`);
      } else {
        await apiFetch(`/${kind}`, {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setStatusMsg(`${singularLabel} "${form.name}" created.`);
      }
      formDialogRef.current?.close();
      await loadRows(page, search, statusFilter);
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : `Failed to save ${singularLabel.toLowerCase()}`);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleArchive = async (row: PartyRow) => {
    setErrorMsg(null);
    try {
      await apiFetch(`/${kind}/${row.id}/archive`, {
        method: 'POST',
        body: JSON.stringify({ isArchived: !row.isArchived }),
      });
      setStatusMsg(`${singularLabel} "${row.name}" ${row.isArchived ? 'restored' : 'archived'}.`);
      await loadRows(page, search, statusFilter);
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : 'Failed to update archive status');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <search className="flex-1 min-w-64">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void loadRows(1, search, statusFilter);
            }}
            className="flex flex-wrap items-center gap-2"
          >
            <label htmlFor={`${kind}-search`} className="visually-hidden">
              Search {pluralLabel.toLowerCase()}
            </label>
            <input
              id={`${kind}-search`}
              type="search"
              placeholder={`Search ${pluralLabel.toLowerCase()} by name, code, phone${gst ? ', GSTIN' : ''}...`}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="min-h-11 flex-1 min-w-56 rounded-xl border border-line-strong/50 px-3.5 py-2 text-sm bg-surface text-ink"
            />
            <label htmlFor={`${kind}-status`} className="visually-hidden">
              Filter status
            </label>
            <select
              id={`${kind}-status`}
              value={statusFilter}
              onChange={(e) => {
                const next = e.target.value as 'active' | 'archived' | 'all';
                setStatusFilter(next);
                void loadRows(1, search, next);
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
              Search
            </button>
          </form>
        </search>

        {canManage && (
          <button
            type="button"
            onClick={openCreateModal}
            className="min-h-11 px-4 py-2 rounded-xl bg-primary text-on-strong text-sm font-semibold hover:bg-strong transition-colors"
          >
            + New {singularLabel}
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
        <div tabIndex={0} role="region" aria-labelledby={`${kind}-table-caption`} className="table-wrapper">
          <table className="w-full text-left text-sm">
            <caption id={`${kind}-table-caption`} className="visually-hidden">
              {pluralLabel} directory
            </caption>
            <thead className="bg-soft border-b border-line text-xs uppercase text-ink">
              <tr>
                <SortHeader label="Code" field="code" sort={sort} onSort={changeSort} />
                <SortHeader label="Name" field="name" sort={sort} onSort={changeSort} />
                <th scope="col" className="px-4 py-3">Phone</th>
                <th scope="col" className="px-4 py-3">{gst ? 'GSTIN / State' : 'State'}</th>
                <SortHeader label="Opening Bal." field="openingBalance" sort={sort} onSort={changeSort} align="right" />
                <th scope="col" className="px-4 py-3">Status</th>
                <th scope="col" className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/70">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-muted">
                    <Writing label={`Loading ${pluralLabel.toLowerCase()}`} />
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-muted">
                    No {pluralLabel.toLowerCase()} found.
                  </td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr key={row.id} className="hover:bg-canvas/60 transition-colors">
                    <td className="px-4 py-3 font-mono text-xs text-muted whitespace-nowrap">{row.code}</td>
                    <td className="px-4 py-3 font-medium text-ink">
                      <button
                        type="button"
                        onClick={() => void openPartyDetail(row)}
                        className="text-left text-muted hover:text-ink hover:underline font-semibold"
                      >
                        {row.name}
                      </button>
                      {row.contactPerson && (
                        <span className="block text-xs text-muted font-normal">{row.contactPerson}</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-ink whitespace-nowrap">{row.phone || '—'}</td>
                    <td className="px-4 py-3 text-xs text-muted whitespace-nowrap">
                      {gst ? `${row.gstin || 'Unregistered'}${row.stateCode ? ` (${row.stateCode})` : ''}` : stateName(row.stateCode)}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-ink whitespace-nowrap">
                      {formatInr(row.openingBalance)}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span
                        className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                          row.isArchived ? 'bg-canvas border border-line text-muted' : 'bg-soft-strong text-ink'
                        }`}
                      >
                        {row.isArchived ? 'Archived' : 'Active'}
                      </span>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        {canManage && (
                          <>
                            <button
                              type="button"
                              onClick={() => openEditModal(row)}
                              className="min-h-8 px-2.5 py-1 rounded-lg border border-line-strong/50 bg-surface text-xs font-medium text-ink hover:bg-canvas transition-colors"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleToggleArchive(row)}
                              className="min-h-8 px-2.5 py-1 rounded-lg border border-line-strong/50 bg-surface text-xs font-medium text-ink hover:bg-canvas transition-colors"
                            >
                              {row.isArchived ? 'Restore' : 'Archive'}
                            </button>
                          </>
                        )}
                      </div>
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
              onClick={() => void loadRows(page - 1, search, statusFilter)}
              className="min-h-9 px-3 py-1 rounded-lg border border-line-strong/50 bg-surface text-ink hover:bg-canvas disabled:opacity-50"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => void loadRows(page + 1, search, statusFilter)}
              className="min-h-9 px-3 py-1 rounded-lg border border-line-strong/50 bg-surface text-ink hover:bg-canvas disabled:opacity-50"
            >
              Next
            </button>
          </div>
        </div>
      </Card>

      {/* Create / Edit Modal */}
      <dialog
        ref={formDialogRef}
        aria-labelledby={`${kind}-modal-title`}
        className="m-auto w-full max-w-2xl rounded-2xl border border-line p-0 shadow-2xl"
      >
        <form onSubmit={handleSave} className="p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-line pb-3">
            <h2 id={`${kind}-modal-title`} className="text-lg font-bold text-ink">
              {editingParty ? `Edit ${singularLabel}` : `New ${singularLabel}`}
            </h2>
            <button
              type="button"
              onClick={() => formDialogRef.current?.close()}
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
            <div className="flex flex-col gap-1 sm:col-span-2">
              <label htmlFor="party-name" className="text-sm font-medium text-ink">
                Business / Full Name <span aria-hidden="true" className="text-red-600">*</span>
              </label>
              <input
                id="party-name"
                type="text"
                required
                autoFocus
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="min-h-11 rounded-xl border border-line-strong/50 px-3 py-2 text-sm text-ink"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="party-code" className="text-sm font-medium text-ink">
                Code (auto-generated if blank)
              </label>
              <input
                id="party-code"
                type="text"
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
                className="min-h-11 rounded-xl border border-line-strong/50 px-3 py-2 text-sm font-mono uppercase text-ink"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="party-contact" className="text-sm font-medium text-ink">
                Contact Person
              </label>
              <input
                id="party-contact"
                type="text"
                value={form.contactPerson}
                onChange={(e) => setForm({ ...form, contactPerson: e.target.value })}
                className="min-h-11 rounded-xl border border-line-strong/50 px-3 py-2 text-sm text-ink"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="party-phone" className="text-sm font-medium text-ink">
                Phone
              </label>
              <input
                id="party-phone"
                type="tel"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="min-h-11 rounded-xl border border-line-strong/50 px-3 py-2 text-sm text-ink"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="party-email" className="text-sm font-medium text-ink">
                Email
              </label>
              <input
                id="party-email"
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="min-h-11 rounded-xl border border-line-strong/50 px-3 py-2 text-sm text-ink"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="party-state" className="text-sm font-medium text-ink">
                State
              </label>
              <select
                id="party-state"
                value={form.stateCode}
                onChange={(e) => setForm({ ...form, stateCode: e.target.value })}
                className="min-h-11 rounded-xl border border-line-strong/50 px-3 py-2 text-sm bg-surface text-ink"
              >
                <option value="">-- Select State --</option>
                {INDIAN_STATES.map((st) => (
                  <option key={st.code} value={st.code}>
                    {st.code} - {st.name}
                  </option>
                ))}
              </select>
            </div>

            {gst && (
            <div className="flex flex-col gap-1">
              <label htmlFor="party-gstin" className="text-sm font-medium text-ink">
                GSTIN (optional)
              </label>
              <input
                id="party-gstin"
                type="text"
                maxLength={15}
                placeholder="27ABCDE1234F1Z5"
                value={form.gstin}
                onChange={(e) => setForm({ ...form, gstin: e.target.value.toUpperCase() })}
                className="min-h-11 rounded-xl border border-line-strong/50 px-3 py-2 text-sm font-mono uppercase text-ink"
              />
            </div>
            )}

            <div className="flex flex-col gap-1">
              <label htmlFor="party-opening" className="text-sm font-medium text-ink">
                Opening Balance (₹)
              </label>
              <input
                id="party-opening"
                type="number"
                step="0.01"
                min="0"
                value={form.openingBalance}
                onChange={(e) => setForm({ ...form, openingBalance: e.target.value })}
                className="min-h-11 rounded-xl border border-line-strong/50 px-3 py-2 text-sm text-ink"
              />
            </div>

            <div className="flex flex-col gap-1 sm:col-span-2">
              <label htmlFor="party-address" className="text-sm font-medium text-ink">
                Address
              </label>
              <textarea
                id="party-address"
                rows={2}
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className="rounded-xl border border-line-strong/50 px-3 py-2 text-sm text-ink"
              />
            </div>

            <div className="flex flex-col gap-1 sm:col-span-2">
              <label htmlFor="party-notes" className="text-sm font-medium text-ink">
                Notes
              </label>
              <input
                id="party-notes"
                type="text"
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                className="min-h-11 rounded-xl border border-line-strong/50 px-3 py-2 text-sm text-ink"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-line">
            <button
              type="button"
              onClick={() => formDialogRef.current?.close()}
              className="min-h-10 px-4 py-2 rounded-xl border border-line-strong/50 bg-surface text-sm font-medium text-ink hover:bg-canvas"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-10 px-4 py-2 rounded-xl bg-primary text-on-strong text-sm font-semibold hover:bg-strong disabled:opacity-60 transition-colors"
            >
              {saving ? 'Saving...' : 'Save'}
            </button>
          </div>
        </form>
      </dialog>

      {/* Party Detail & Ledger Modal */}
      <dialog
        ref={detailDialogRef}
        aria-labelledby={`${kind}-detail-title`}
        className="m-auto w-full max-w-3xl rounded-2xl border border-line p-0 shadow-2xl"
      >
        {viewingParty && (
          <div className="p-6 space-y-5">
            <div className="flex items-start justify-between border-b border-line pb-3">
              <div>
                <p className="text-xs font-mono text-muted">{viewingParty.code}</p>
                <h2 id={`${kind}-detail-title`} className="text-lg font-bold text-ink">
                  {viewingParty.name} — Profile & Ledger
                </h2>
              </div>
              <button
                type="button"
                onClick={() => detailDialogRef.current?.close()}
                aria-label="Close detail dialog"
                className="min-w-9 min-h-9 rounded-lg text-muted hover:bg-canvas"
              >
                ✕
              </button>
            </div>

            <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm bg-canvas rounded-xl p-4 border border-line">
              <div>
                <dt className="text-xs text-muted">Opening Balance</dt>
                <dd className="font-semibold text-ink">{formatInr(ledgerData?.summary.openingBalance ?? viewingParty.openingBalance)}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Total Billed</dt>
                <dd className="font-semibold text-ink">{formatInr(ledgerData?.summary.totalBilled ?? 0)}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Total Settled / Credited</dt>
                <dd className="font-semibold text-muted">
                  {formatInr((ledgerData?.summary.totalPaid ?? 0) + (ledgerData?.summary.totalCredited ?? 0))}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Outstanding Balance</dt>
                <dd className="font-bold text-ink">{formatInr(ledgerData?.summary.outstandingBalance ?? viewingParty.openingBalance)}</dd>
              </div>
            </dl>

            <dl className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs text-muted">
              <div><dt className="text-muted">Contact</dt><dd className="font-medium text-ink">{viewingParty.contactPerson || '—'}</dd></div>
              <div><dt className="text-muted">Phone</dt><dd className="font-medium text-ink">{viewingParty.phone || '—'}</dd></div>
              <div><dt className="text-muted">{gst ? 'GSTIN / State' : 'State'}</dt><dd className="font-medium text-ink">{gst ? <>{viewingParty.gstin || 'Unregistered'} {viewingParty.stateCode ? `(${viewingParty.stateCode})` : ''}</> : stateName(viewingParty.stateCode)}</dd></div>
              <div><dt className="text-muted">Email</dt><dd className="font-medium text-ink break-words">{viewingParty.email || '—'}</dd></div>
              <div className="col-span-2"><dt className="text-muted">Address</dt><dd className="font-medium text-ink whitespace-pre-wrap break-words">{viewingParty.address || '—'}</dd></div>
              {viewingParty.notes && <div className="col-span-full"><dt className="text-muted">Notes</dt><dd className="font-medium text-ink whitespace-pre-wrap break-words">{viewingParty.notes}</dd></div>}
            </dl>

            <div className="space-y-2">
              <h3 className="text-sm font-semibold text-ink">Transaction Ledger</h3>
              {ledgerLoading ? (
                <Writing label="Loading ledger" />
              ) : !ledgerData || ledgerData.entries.length === 0 ? (
                <p className="text-xs text-muted">No posted transactions yet.</p>
              ) : (
                <div tabIndex={0} role="region" aria-label="Party transaction ledger" className="table-wrapper max-h-64 border border-line rounded-xl">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-soft border-b border-line text-ink">
                      <tr>
                        <th scope="col" className="px-3 py-2">Date</th>
                        <th scope="col" className="px-3 py-2">Type</th>
                        <th scope="col" className="px-3 py-2">Ref</th>
                        <th scope="col" className="px-3 py-2 text-right">Debit</th>
                        <th scope="col" className="px-3 py-2 text-right">Credit</th>
                        <th scope="col" className="px-3 py-2 text-right">Balance</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line/70">
                      {ledgerData.entries.map((e, i) => (
                        <tr key={`${e.reference}-${i}`} className="hover:bg-canvas/60">
                          <td className="date px-3 py-2 whitespace-nowrap">{e.date}</td>
                          <td className="px-3 py-2">{e.type} <span className="text-muted">({e.status})</span></td>
                          <td className="px-3 py-2 font-mono">{e.reference}</td>
                          <td className="px-3 py-2 text-right">{e.debit > 0 ? formatInr(e.debit) : '—'}</td>
                          <td className="px-3 py-2 text-right text-muted font-medium">{e.credit > 0 ? formatInr(e.credit) : '—'}</td>
                          <td className="px-3 py-2 text-right font-semibold text-ink">{formatInr(e.runningBalance)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
      </dialog>
    </div>
  );
}

export function PartyDirectoryPanel({ kind }: { kind: 'customers' | 'suppliers' }) {
  const isCustomer = kind === 'customers';
  const viewPerm: PermissionKey = isCustomer ? PERMISSIONS.CUSTOMERS_VIEW : PERMISSIONS.SUPPLIERS_VIEW;
  const managePerm: PermissionKey = isCustomer ? PERMISSIONS.CUSTOMERS_MANAGE : PERMISSIONS.SUPPLIERS_MANAGE;
  const title = isCustomer ? 'Customers' : 'Suppliers';

  return (
    <AppShell pageTitle={title} activePath={`/${kind}`} requiredPermission={viewPerm}>
      {(user) => (
        <PartyDirectoryInner
          kind={kind}
          singularLabel={isCustomer ? 'Customer' : 'Supplier'}
          pluralLabel={title}
          canManage={user.permissions.includes(managePerm)}
        />
      )}
    </AppShell>
  );
}
