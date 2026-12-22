import React, { useEffect, useRef, useState } from 'react';
import { INDIAN_STATES, PERMISSIONS, type PermissionKey } from '@erp/shared';
import { ApiClientError, apiFetch } from '../lib/api.js';
import { AppShell } from './AppShell.js';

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
  const [rows, setRows] = useState<PartyRow[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'active' | 'archived' | 'all'>('active');
  const [page, setPage] = useState(1);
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

  const loadRows = async (nextPage = page, q = search, status = statusFilter) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const params = new URLSearchParams({
        page: String(nextPage),
        limit: '20',
        status,
      });
      if (q.trim()) params.set('search', q.trim());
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
              placeholder={`Search ${pluralLabel.toLowerCase()} by name, code, phone, GSTIN...`}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="min-h-11 flex-1 min-w-56 rounded-xl border border-[#7A9F2A]/50 px-3.5 py-2 text-sm bg-white text-[#2B3A0A]"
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
              className="min-h-11 rounded-xl border border-[#7A9F2A]/50 px-3 py-2 text-sm bg-white text-[#2B3A0A]"
            >
              <option value="active">Active</option>
              <option value="archived">Archived</option>
              <option value="all">All</option>
            </select>
            <button
              type="submit"
              className="min-h-11 px-4 py-2 rounded-xl border border-[#7A9F2A]/50 bg-white text-sm font-medium text-[#2B3A0A] hover:bg-[#F5FAE6] transition-colors"
            >
              Search
            </button>
          </form>
        </search>

        {canManage && (
          <button
            type="button"
            onClick={openCreateModal}
            className="min-h-11 px-4 py-2 rounded-xl bg-[#4D6B17] text-[#F5FAE6] text-sm font-semibold hover:bg-[#2B3A0A] transition-colors"
          >
            + New {singularLabel}
          </button>
        )}
      </div>

      {statusMsg && (
        <div role="status" className="rounded-xl border border-[#7A9F2A]/50 bg-[#D9EC9A]/45 px-4 py-3 text-sm font-medium text-[#2B3A0A]">
          {statusMsg}
        </div>
      )}
      {errorMsg && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          ❌ {errorMsg}
        </div>
      )}

      <section className="olive-card rounded-2xl overflow-hidden">
        <div tabIndex={0} role="region" aria-labelledby={`${kind}-table-caption`} className="table-wrapper">
          <table className="w-full text-left text-sm">
            <caption id={`${kind}-table-caption`} className="visually-hidden">
              {pluralLabel} directory
            </caption>
            <thead className="bg-[#EFF6DA] border-b border-[#D9EC9A] text-xs uppercase text-[#2B3A0A]">
              <tr>
                <th scope="col" className="px-4 py-3">Code</th>
                <th scope="col" className="px-4 py-3">Name</th>
                <th scope="col" className="px-4 py-3">Phone</th>
                <th scope="col" className="px-4 py-3">GSTIN / State</th>
                <th scope="col" className="px-4 py-3 text-right">Opening Bal.</th>
                <th scope="col" className="px-4 py-3">Status</th>
                <th scope="col" className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D9EC9A]/70">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-[#4D6B17]">
                    Loading {pluralLabel.toLowerCase()}...
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-[#4D6B17]">
                    No {pluralLabel.toLowerCase()} found.
                  </td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr key={row.id} className="hover:bg-[#F5FAE6]/60 transition-colors">
                    <td className="px-4 py-3 font-mono text-xs text-[#4D6B17] whitespace-nowrap">{row.code}</td>
                    <td className="px-4 py-3 font-medium text-[#2B3A0A]">
                      <button
                        type="button"
                        onClick={() => void openPartyDetail(row)}
                        className="text-left text-[#4D6B17] hover:text-[#2B3A0A] hover:underline font-semibold"
                      >
                        {row.name}
                      </button>
                      {row.contactPerson && (
                        <span className="block text-xs text-[#4D6B17] font-normal">{row.contactPerson}</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-[#2B3A0A] whitespace-nowrap">{row.phone || '—'}</td>
                    <td className="px-4 py-3 text-xs text-[#4D6B17] whitespace-nowrap">
                      {row.gstin || 'Unregistered'}
                      {row.stateCode ? ` (${row.stateCode})` : ''}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-[#2B3A0A] whitespace-nowrap">
                      {formatInr(row.openingBalance)}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span
                        className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                          row.isArchived ? 'bg-[#F5FAE6] border border-[#D9EC9A] text-[#4D6B17]' : 'bg-[#D9EC9A] text-[#2B3A0A]'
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
                              className="min-h-8 px-2.5 py-1 rounded-lg border border-[#7A9F2A]/50 bg-white text-xs font-medium text-[#2B3A0A] hover:bg-[#F5FAE6] transition-colors"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleToggleArchive(row)}
                              className="min-h-8 px-2.5 py-1 rounded-lg border border-[#7A9F2A]/50 bg-white text-xs font-medium text-[#2B3A0A] hover:bg-[#F5FAE6] transition-colors"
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

        <div className="px-4 py-3 border-t border-[#D9EC9A] bg-[#F5FAE6]/40 flex items-center justify-between text-xs text-[#4D6B17]">
          <span>Page {page} of {totalPages}</span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => void loadRows(page - 1, search, statusFilter)}
              className="min-h-9 px-3 py-1 rounded-lg border border-[#7A9F2A]/50 bg-white text-[#2B3A0A] hover:bg-[#F5FAE6] disabled:opacity-50"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => void loadRows(page + 1, search, statusFilter)}
              className="min-h-9 px-3 py-1 rounded-lg border border-[#7A9F2A]/50 bg-white text-[#2B3A0A] hover:bg-[#F5FAE6] disabled:opacity-50"
            >
              Next
            </button>
          </div>
        </div>
      </section>

      {/* Create / Edit Modal */}
      <dialog
        ref={formDialogRef}
        aria-labelledby={`${kind}-modal-title`}
        className="m-auto w-full max-w-2xl rounded-2xl border border-[#D9EC9A] p-0 shadow-2xl"
      >
        <form onSubmit={handleSave} className="p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-[#D9EC9A] pb-3">
            <h2 id={`${kind}-modal-title`} className="text-lg font-bold text-[#2B3A0A]">
              {editingParty ? `Edit ${singularLabel}` : `New ${singularLabel}`}
            </h2>
            <button
              type="button"
              onClick={() => formDialogRef.current?.close()}
              aria-label="Close dialog"
              className="min-w-9 min-h-9 rounded-lg text-[#4D6B17] hover:bg-[#F5FAE6]"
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
              <label htmlFor="party-name" className="text-sm font-medium text-[#2B3A0A]">
                Business / Full Name <span aria-hidden="true" className="text-red-600">*</span>
              </label>
              <input
                id="party-name"
                type="text"
                required
                autoFocus
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="min-h-11 rounded-xl border border-[#7A9F2A]/50 px-3 py-2 text-sm text-[#2B3A0A]"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="party-code" className="text-sm font-medium text-[#2B3A0A]">
                Code (auto-generated if blank)
              </label>
              <input
                id="party-code"
                type="text"
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
                className="min-h-11 rounded-xl border border-[#7A9F2A]/50 px-3 py-2 text-sm font-mono uppercase text-[#2B3A0A]"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="party-contact" className="text-sm font-medium text-[#2B3A0A]">
                Contact Person
              </label>
              <input
                id="party-contact"
                type="text"
                value={form.contactPerson}
                onChange={(e) => setForm({ ...form, contactPerson: e.target.value })}
                className="min-h-11 rounded-xl border border-[#7A9F2A]/50 px-3 py-2 text-sm text-[#2B3A0A]"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="party-phone" className="text-sm font-medium text-[#2B3A0A]">
                Phone
              </label>
              <input
                id="party-phone"
                type="tel"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="min-h-11 rounded-xl border border-[#7A9F2A]/50 px-3 py-2 text-sm text-[#2B3A0A]"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="party-email" className="text-sm font-medium text-[#2B3A0A]">
                Email
              </label>
              <input
                id="party-email"
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="min-h-11 rounded-xl border border-[#7A9F2A]/50 px-3 py-2 text-sm text-[#2B3A0A]"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="party-state" className="text-sm font-medium text-[#2B3A0A]">
                GST State
              </label>
              <select
                id="party-state"
                value={form.stateCode}
                onChange={(e) => setForm({ ...form, stateCode: e.target.value })}
                className="min-h-11 rounded-xl border border-[#7A9F2A]/50 px-3 py-2 text-sm bg-white text-[#2B3A0A]"
              >
                <option value="">-- Select State --</option>
                {INDIAN_STATES.map((st) => (
                  <option key={st.code} value={st.code}>
                    {st.code} - {st.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="party-gstin" className="text-sm font-medium text-[#2B3A0A]">
                GSTIN (optional)
              </label>
              <input
                id="party-gstin"
                type="text"
                maxLength={15}
                placeholder="27ABCDE1234F1Z5"
                value={form.gstin}
                onChange={(e) => setForm({ ...form, gstin: e.target.value.toUpperCase() })}
                className="min-h-11 rounded-xl border border-[#7A9F2A]/50 px-3 py-2 text-sm font-mono uppercase text-[#2B3A0A]"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="party-opening" className="text-sm font-medium text-[#2B3A0A]">
                Opening Balance (₹)
              </label>
              <input
                id="party-opening"
                type="number"
                step="0.01"
                min="0"
                value={form.openingBalance}
                onChange={(e) => setForm({ ...form, openingBalance: e.target.value })}
                className="min-h-11 rounded-xl border border-[#7A9F2A]/50 px-3 py-2 text-sm text-[#2B3A0A]"
              />
            </div>

            <div className="flex flex-col gap-1 sm:col-span-2">
              <label htmlFor="party-address" className="text-sm font-medium text-[#2B3A0A]">
                Address
              </label>
              <textarea
                id="party-address"
                rows={2}
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className="rounded-xl border border-[#7A9F2A]/50 px-3 py-2 text-sm text-[#2B3A0A]"
              />
            </div>

            <div className="flex flex-col gap-1 sm:col-span-2">
              <label htmlFor="party-notes" className="text-sm font-medium text-[#2B3A0A]">
                Notes
              </label>
              <input
                id="party-notes"
                type="text"
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                className="min-h-11 rounded-xl border border-[#7A9F2A]/50 px-3 py-2 text-sm text-[#2B3A0A]"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-[#D9EC9A]">
            <button
              type="button"
              onClick={() => formDialogRef.current?.close()}
              className="min-h-10 px-4 py-2 rounded-xl border border-[#7A9F2A]/50 bg-white text-sm font-medium text-[#2B3A0A] hover:bg-[#F5FAE6]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-10 px-4 py-2 rounded-xl bg-[#4D6B17] text-[#F5FAE6] text-sm font-semibold hover:bg-[#2B3A0A] disabled:opacity-60 transition-colors"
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
        className="m-auto w-full max-w-3xl rounded-2xl border border-[#D9EC9A] p-0 shadow-2xl"
      >
        {viewingParty && (
          <div className="p-6 space-y-5">
            <div className="flex items-start justify-between border-b border-[#D9EC9A] pb-3">
              <div>
                <p className="text-xs font-mono text-[#4D6B17]">{viewingParty.code}</p>
                <h2 id={`${kind}-detail-title`} className="text-lg font-bold text-[#2B3A0A]">
                  {viewingParty.name} — Profile & Ledger
                </h2>
              </div>
              <button
                type="button"
                onClick={() => detailDialogRef.current?.close()}
                aria-label="Close detail dialog"
                className="min-w-9 min-h-9 rounded-lg text-[#4D6B17] hover:bg-[#F5FAE6]"
              >
                ✕
              </button>
            </div>

            <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm bg-[#F5FAE6] rounded-xl p-4 border border-[#D9EC9A]">
              <div>
                <dt className="text-xs text-[#4D6B17]">Opening Balance</dt>
                <dd className="font-semibold text-[#2B3A0A]">{formatInr(ledgerData?.summary.openingBalance ?? viewingParty.openingBalance)}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#4D6B17]">Total Billed</dt>
                <dd className="font-semibold text-[#2B3A0A]">{formatInr(ledgerData?.summary.totalBilled ?? 0)}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#4D6B17]">Total Settled / Credited</dt>
                <dd className="font-semibold text-[#4D6B17]">
                  {formatInr((ledgerData?.summary.totalPaid ?? 0) + (ledgerData?.summary.totalCredited ?? 0))}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#4D6B17]">Outstanding Balance</dt>
                <dd className="font-bold text-[#2B3A0A]">{formatInr(ledgerData?.summary.outstandingBalance ?? viewingParty.openingBalance)}</dd>
              </div>
            </dl>

            <dl className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs text-[#4D6B17]">
              <div><dt className="text-[#7A9F2A]">Contact</dt><dd className="font-medium text-[#2B3A0A]">{viewingParty.contactPerson || '—'}</dd></div>
              <div><dt className="text-[#7A9F2A]">Phone</dt><dd className="font-medium text-[#2B3A0A]">{viewingParty.phone || '—'}</dd></div>
              <div><dt className="text-[#7A9F2A]">GSTIN / State</dt><dd className="font-medium text-[#2B3A0A]">{viewingParty.gstin || 'Unregistered'} {viewingParty.stateCode ? `(${viewingParty.stateCode})` : ''}</dd></div>
            </dl>

            <div className="space-y-2">
              <h3 className="text-sm font-semibold text-[#2B3A0A]">Transaction Ledger</h3>
              {ledgerLoading ? (
                <p className="text-xs text-[#4D6B17]">Loading ledger...</p>
              ) : !ledgerData || ledgerData.entries.length === 0 ? (
                <p className="text-xs text-[#4D6B17]">No posted transactions yet.</p>
              ) : (
                <div tabIndex={0} role="region" aria-label="Party transaction ledger" className="table-wrapper max-h-64 border border-[#D9EC9A] rounded-xl">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#EFF6DA] border-b border-[#D9EC9A] text-[#2B3A0A]">
                      <tr>
                        <th scope="col" className="px-3 py-2">Date</th>
                        <th scope="col" className="px-3 py-2">Type</th>
                        <th scope="col" className="px-3 py-2">Ref</th>
                        <th scope="col" className="px-3 py-2 text-right">Debit</th>
                        <th scope="col" className="px-3 py-2 text-right">Credit</th>
                        <th scope="col" className="px-3 py-2 text-right">Balance</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#D9EC9A]/70">
                      {ledgerData.entries.map((e, i) => (
                        <tr key={`${e.reference}-${i}`} className="hover:bg-[#F5FAE6]/60">
                          <td className="px-3 py-2 whitespace-nowrap">{e.date}</td>
                          <td className="px-3 py-2">{e.type} <span className="text-[#4D6B17]">({e.status})</span></td>
                          <td className="px-3 py-2 font-mono">{e.reference}</td>
                          <td className="px-3 py-2 text-right">{e.debit > 0 ? formatInr(e.debit) : '—'}</td>
                          <td className="px-3 py-2 text-right text-[#4D6B17] font-medium">{e.credit > 0 ? formatInr(e.credit) : '—'}</td>
                          <td className="px-3 py-2 text-right font-semibold text-[#2B3A0A]">{formatInr(e.runningBalance)}</td>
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
