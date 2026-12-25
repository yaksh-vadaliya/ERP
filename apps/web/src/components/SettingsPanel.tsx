import { Writing } from './LoadingScreen.js';
import { Card } from './Card.js';
import React, { useEffect, useState } from 'react';
import { INDIAN_STATES, PERMISSIONS } from '@erp/shared';
import { readLogo } from '../lib/logo.js';
import { cacheUser, readCachedUser } from '../lib/session.js';
import { ApiClientError, apiFetch } from '../lib/api.js';
import { AppShell } from './AppShell.js';

interface BusinessSettingsData {
  id: string;
  businessName: string;
  legalName: string;
  ownerName: string;
  gstRegistered: boolean;
  gstin: string;
  stateCode: string;
  address: string;
  phone: string;
  email: string;
  logoUrl: string;
  invoiceFooter: string;
  currencyCode: string;
  timezone: string;
  defaultReorderLevel: number;
  enableRoundOff: boolean;
}

interface SequenceRow {
  id: string;
  docType: string;
  prefix: string;
  nextNumber: number;
  padding: number;
}

interface SimpleMaster {
  id: string;
  name: string;
  isArchived: boolean;
  isSystem?: boolean;
}

interface TaxRateRow {
  id: string;
  name: string;
  ratePercent: number;
  isDefault: boolean;
  isArchived: boolean;
}

interface UnitRow {
  id: string;
  name: string;
  symbol: string;
  isArchived: boolean;
}

function SimpleMasterCard({
  title,
  endpoint,
  items,
  onRefresh,
  onStatus,
  onError,
}: {
  title: string;
  endpoint: string;
  items: SimpleMaster[];
  onRefresh: () => Promise<void>;
  onStatus: (msg: string) => void;
  onError: (msg: string) => void;
}) {
  const [name, setName] = useState('');

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    try {
      await apiFetch(endpoint, { method: 'POST', body: JSON.stringify({ name: name.trim() }) });
      setName('');
      onStatus(`${title}: added "${name.trim()}".`);
      await onRefresh();
    } catch (err) {
      onError(err instanceof ApiClientError ? err.message : `Failed to add ${title}`);
    }
  };

  const handleArchiveToggle = async (item: SimpleMaster) => {
    try {
      await apiFetch(`${endpoint}/${item.id}/archive`, {
        method: 'POST',
        body: JSON.stringify({ isArchived: !item.isArchived }),
      });
      onStatus(`${title}: ${item.isArchived ? 'restored' : 'archived'} "${item.name}".`);
      await onRefresh();
    } catch (err) {
      onError(err instanceof ApiClientError ? err.message : 'Failed to update status');
    }
  };

  return (
    <Card className="rounded-2xl p-5 space-y-4">
      <h2 className="text-base font-bold text-ink">{title}</h2>
      <form onSubmit={handleAdd} className="flex gap-2">
        <label htmlFor={`add-${title}`} className="visually-hidden">
          New {title} name
        </label>
        <input
          id={`add-${title}`}
          type="text"
          required
          placeholder={`New ${title.toLowerCase()}...`}
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="min-h-10 flex-1 rounded-xl border border-line-strong/50 px-3 py-1.5 text-sm text-ink"
        />
        <button
          type="submit"
          className="min-h-10 px-3.5 py-1.5 rounded-xl bg-primary text-on-strong text-sm font-semibold hover:bg-strong transition-colors"
        >
          Add
        </button>
      </form>
      <ul className="divide-y divide-line/70 text-sm">
        {items.map((item) => (
          <li key={item.id} className="py-2 flex items-center justify-between gap-2">
            <span className={item.isArchived ? 'text-muted line-through' : 'text-ink'}>
              {item.name}
            </span>
            {!item.isSystem && (
              <button
                type="button"
                onClick={() => void handleArchiveToggle(item)}
                className="min-h-8 px-2.5 py-1 rounded-lg border border-line-strong/50 bg-surface text-xs font-medium text-ink hover:bg-canvas transition-colors"
              >
                {item.isArchived ? 'Restore' : 'Archive'}
              </button>
            )}
          </li>
        ))}
      </ul>
    </Card>
  );
}

function SettingsInner() {
  const [tab, setTab] = useState<'business' | 'sequences' | 'tax-pay' | 'masters'>('business');
  const [biz, setBiz] = useState<BusinessSettingsData | null>(null);
  const [sequences, setSequences] = useState<SequenceRow[]>([]);
  const [taxRates, setTaxRates] = useState<TaxRateRow[]>([]);
  const [paymentMethods, setPaymentMethods] = useState<SimpleMaster[]>([]);
  const [categories, setCategories] = useState<SimpleMaster[]>([]);
  const [units, setUnits] = useState<UnitRow[]>([]);
  const [expenseCategories, setExpenseCategories] = useState<SimpleMaster[]>([]);

  const [loading, setLoading] = useState(true);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [newTax, setNewTax] = useState({ name: '', ratePercent: '18', isDefault: false });
  const [newUnit, setNewUnit] = useState({ name: '', symbol: '' });

  const loadAll = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [bizRes, seqRes, taxRes, payRes, catRes, unitRes, expCatRes] = await Promise.all([
        apiFetch<BusinessSettingsData>('/settings/business'),
        apiFetch<SequenceRow[]>('/settings/sequences'),
        apiFetch<TaxRateRow[]>('/masters/tax-rates?includeArchived=true'),
        apiFetch<SimpleMaster[]>('/masters/payment-methods?includeArchived=true'),
        apiFetch<SimpleMaster[]>('/masters/categories?includeArchived=true'),
        apiFetch<UnitRow[]>('/masters/units?includeArchived=true'),
        apiFetch<SimpleMaster[]>('/masters/expense-categories?includeArchived=true'),
      ]);
      setBiz(bizRes.data);
      setSequences(seqRes.data);
      setTaxRates(taxRes.data);
      setPaymentMethods(payRes.data);
      setCategories(catRes.data);
      setUnits(unitRes.data);
      setExpenseCategories(expCatRes.data);
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : 'Failed to load settings');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAll();
  }, []);

  const handleSaveBusiness = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!biz) return;
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await apiFetch<BusinessSettingsData>('/settings/business', {
        method: 'PATCH',
        body: JSON.stringify(biz),
      });
      setBiz(res.data);
      const user = readCachedUser();
      if (user) cacheUser({ ...user, business: { id: res.data.id, name: res.data.businessName, gstRegistered: res.data.gstRegistered } });
      setStatusMsg('Business settings saved.');
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : 'Failed to save business settings');
    }
  };

  const handleLogoFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    readLogo(file)
      .then((logoUrl) => setBiz((prev) => prev && { ...prev, logoUrl }))
      .catch((err: Error) => setErrorMsg(err.message));
  };

  const handleSaveSequence = async (seq: SequenceRow) => {
    setErrorMsg(null);
    try {
      await apiFetch(`/settings/sequences/${seq.docType}`, {
        method: 'PATCH',
        body: JSON.stringify({
          prefix: seq.prefix,
          nextNumber: Number(seq.nextNumber),
          padding: Number(seq.padding),
        }),
      });
      setStatusMsg(`Sequence ${seq.docType} updated.`);
      await loadAll();
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : 'Failed to update sequence');
    }
  };

  const handleAddTaxRate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    try {
      await apiFetch('/masters/tax-rates', {
        method: 'POST',
        body: JSON.stringify({
          name: newTax.name,
          ratePercent: Number(newTax.ratePercent),
          isDefault: newTax.isDefault,
        }),
      });
      setNewTax({ name: '', ratePercent: '18', isDefault: false });
      setStatusMsg('Tax rate added.');
      await loadAll();
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : 'Failed to add tax rate');
    }
  };

  const handleAddUnit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    try {
      await apiFetch('/masters/units', {
        method: 'POST',
        body: JSON.stringify(newUnit),
      });
      setNewUnit({ name: '', symbol: '' });
      setStatusMsg('Unit added.');
      await loadAll();
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : 'Failed to add unit');
    }
  };

  if (loading || !biz) {
    return <Writing label="Loading settings" />;
  }

  return (
    <div className="space-y-6">
      <div role="tablist" aria-label="Settings sections" className="inline-flex flex-wrap rounded-xl bg-soft border border-line p-1 gap-1">
        {[
          { id: 'business', label: 'Business Profile & Logo' },
          { id: 'sequences', label: 'Numbering' },
          { id: 'tax-pay', label: biz?.gstRegistered ? 'Tax Rates & Payment Methods' : 'Payment Methods' },
          { id: 'masters', label: 'Categories & Units' },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            onClick={() => setTab(item.id as typeof tab)}
            className={`min-h-10 px-4 py-1.5 rounded-lg text-sm font-medium transition-colors ${
              tab === item.id ? 'bg-surface text-ink shadow-xs font-semibold' : 'text-muted hover:text-ink'
            }`}
          >
            {item.label}
          </button>
        ))}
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

      {tab === 'business' && (
        <form onSubmit={handleSaveBusiness} className="rounded-2xl border border-line bg-surface shadow-[var(--card-shadow)] p-6 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1">
              <label htmlFor="biz-name" className="text-sm font-medium text-ink">Business Name *</label>
              <input
                id="biz-name"
                type="text"
                required
                value={biz.businessName}
                onChange={(e) => setBiz({ ...biz, businessName: e.target.value })}
                className="min-h-11 rounded-xl border border-line-strong/50 px-3 py-2 text-sm text-ink"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="biz-legal" className="text-sm font-medium text-ink">Legal Name</label>
              <input
                id="biz-legal"
                type="text"
                value={biz.legalName}
                onChange={(e) => setBiz({ ...biz, legalName: e.target.value })}
                className="min-h-11 rounded-xl border border-line-strong/50 px-3 py-2 text-sm text-ink"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="biz-owner" className="text-sm font-medium text-ink">Owner's Name</label>
              <input id="biz-owner" type="text" maxLength={100} value={biz.ownerName} onChange={(e) => setBiz({ ...biz, ownerName: e.target.value })} className="min-h-11 rounded-xl border border-line-strong/50 px-3 py-2 text-sm text-ink" />
            </div>
            <div className="flex flex-col gap-2 rounded-xl border border-line bg-canvas p-4 md:col-span-2">
              <label className="flex items-center gap-2.5 text-sm font-medium text-ink">
                <input type="checkbox" checked={biz.gstRegistered} onChange={(e) => setBiz({ ...biz, gstRegistered: e.target.checked })} className="h-4 w-4 accent-primary" />
                Registered for GST
              </label>
              <p className="text-xs text-muted">
                {biz.gstRegistered ? 'New invoices charge GST. After turning this on, check the GST rate of each product.' : 'Tax is left out of products, purchases and new invoices. Invoices you already issued do not change.'}
              </p>
            </div>
            {biz.gstRegistered && (
            <div className="flex flex-col gap-1">
              <label htmlFor="biz-gstin" className="text-sm font-medium text-ink">GSTIN</label>
              <input
                id="biz-gstin"
                type="text"
                maxLength={15}
                value={biz.gstin}
                onChange={(e) => setBiz({ ...biz, gstin: e.target.value.toUpperCase() })}
                className="min-h-11 rounded-xl border border-line-strong/50 px-3 py-2 text-sm font-mono uppercase text-ink"
              />
            </div>
            )}
            <div className="flex flex-col gap-1">
              <label htmlFor="biz-state" className="text-sm font-medium text-ink">State</label>
              <select
                id="biz-state"
                value={biz.stateCode}
                onChange={(e) => setBiz({ ...biz, stateCode: e.target.value })}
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
            <div className="flex flex-col gap-1">
              <label htmlFor="biz-phone" className="text-sm font-medium text-ink">Phone</label>
              <input
                id="biz-phone"
                type="tel"
                value={biz.phone}
                onChange={(e) => setBiz({ ...biz, phone: e.target.value })}
                className="min-h-11 rounded-xl border border-line-strong/50 px-3 py-2 text-sm text-ink"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="biz-email" className="text-sm font-medium text-ink">Email</label>
              <input
                id="biz-email"
                type="email"
                value={biz.email}
                onChange={(e) => setBiz({ ...biz, email: e.target.value })}
                className="min-h-11 rounded-xl border border-line-strong/50 px-3 py-2 text-sm text-ink"
              />
            </div>
            <div className="flex flex-col gap-1 md:col-span-2">
              <label htmlFor="biz-address" className="text-sm font-medium text-ink">Address</label>
              <textarea
                id="biz-address"
                rows={2}
                value={biz.address}
                onChange={(e) => setBiz({ ...biz, address: e.target.value })}
                className="rounded-xl border border-line-strong/50 px-3 py-2 text-sm text-ink"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="biz-reorder" className="text-sm font-medium text-ink">Default Product Reorder Level</label>
              <input
                id="biz-reorder"
                type="number"
                step="0.001"
                min="0"
                value={biz.defaultReorderLevel}
                onChange={(e) => setBiz({ ...biz, defaultReorderLevel: Number(e.target.value) })}
                className="min-h-11 rounded-xl border border-line-strong/50 px-3 py-2 text-sm text-ink"
              />
            </div>
            <div className="flex items-center gap-2.5 pt-6">
              <input
                id="biz-roundoff"
                type="checkbox"
                checked={biz.enableRoundOff}
                onChange={(e) => setBiz({ ...biz, enableRoundOff: e.target.checked })}
                className="h-4 w-4 accent-primary"
              />
              <label htmlFor="biz-roundoff" className="text-sm font-medium text-ink">
                Round invoice grand totals to nearest ₹1
              </label>
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="biz-currency" className="text-sm font-medium text-ink">Currency</label>
              <input id="biz-currency" readOnly value="Indian Rupee (INR, ₹)" className="min-h-11 rounded-xl border border-line px-3 py-2 text-sm text-muted bg-canvas" />
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="biz-timezone" className="text-sm font-medium text-ink">Timezone</label>
              <input id="biz-timezone" readOnly value="India (Asia/Kolkata)" className="min-h-11 rounded-xl border border-line px-3 py-2 text-sm text-muted bg-canvas" />
            </div>
            <div className="flex flex-col gap-2 md:col-span-2">
              <label htmlFor="biz-logo" className="text-sm font-medium text-ink">Business Logo (PNG/JPEG/WebP, max 250 KB)</label>
              <div className="flex flex-wrap items-center gap-4">
                <input id="biz-logo" type="file" accept="image/png,image/jpeg,image/webp" onChange={handleLogoFile} className="text-sm text-ink" />
                {biz.logoUrl && (
                  <div className="flex items-center gap-3">
                    <img src={biz.logoUrl} alt="Business logo preview" className="h-12 w-auto rounded-lg border border-line p-1 bg-surface" />
                    <button
                      type="button"
                      onClick={() => setBiz({ ...biz, logoUrl: '' })}
                      className="text-xs text-red-700 hover:underline"
                    >
                      Remove logo
                    </button>
                  </div>
                )}
              </div>
            </div>
            <div className="flex flex-col gap-1 md:col-span-2">
              <label htmlFor="biz-footer" className="text-sm font-medium text-ink">Invoice Footer Notes</label>
              <textarea
                id="biz-footer"
                rows={2}
                value={biz.invoiceFooter}
                onChange={(e) => setBiz({ ...biz, invoiceFooter: e.target.value })}
                className="rounded-xl border border-line-strong/50 px-3 py-2 text-sm text-ink"
              />
            </div>
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              className="min-h-11 px-5 py-2 rounded-xl bg-primary text-on-strong text-sm font-semibold hover:bg-strong transition-colors"
            >
              Save Business Settings
            </button>
          </div>
        </form>
      )}

      {tab === 'sequences' && (
        <Card className="rounded-2xl overflow-hidden">
          <div tabIndex={0} role="region" aria-labelledby="seq-caption" className="table-wrapper">
            <table className="w-full text-left text-sm">
              <caption id="seq-caption" className="visually-hidden">Document numbering sequences</caption>
              <thead className="bg-soft border-b border-line text-xs uppercase text-ink">
                <tr>
                  <th scope="col" className="px-4 py-3">Document Type</th>
                  <th scope="col" className="px-4 py-3">Prefix</th>
                  <th scope="col" className="px-4 py-3">Next Number</th>
                  <th scope="col" className="px-4 py-3">Zero Padding</th>
                  <th scope="col" className="px-4 py-3">Preview</th>
                  <th scope="col" className="px-4 py-3">Save</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/70">
                {sequences.map((seq) => (
                  <tr key={seq.id} className="hover:bg-canvas/60 transition-colors">
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-ink">{seq.docType}</td>
                    <td className="px-4 py-3">
                      <input
                        aria-label={`${seq.docType} prefix`}
                        type="text"
                        value={seq.prefix}
                        onChange={(e) =>
                          setSequences((prev) =>
                            prev.map((s) => (s.id === seq.id ? { ...s, prefix: e.target.value } : s))
                          )
                        }
                        className="min-h-9 w-32 rounded-lg border border-line-strong/50 px-2.5 py-1 text-sm font-mono text-ink"
                      />
                    </td>
                    <td className="px-4 py-3">
                      <input
                        aria-label={`${seq.docType} next number`}
                        type="number"
                        min={1}
                        value={seq.nextNumber}
                        onChange={(e) =>
                          setSequences((prev) =>
                            prev.map((s) => (s.id === seq.id ? { ...s, nextNumber: Number(e.target.value) } : s))
                          )
                        }
                        className="min-h-9 w-28 rounded-lg border border-line-strong/50 px-2.5 py-1 text-sm text-ink"
                      />
                    </td>
                    <td className="px-4 py-3">
                      <input
                        aria-label={`${seq.docType} padding`}
                        type="number"
                        min={1}
                        max={10}
                        value={seq.padding}
                        onChange={(e) =>
                          setSequences((prev) =>
                            prev.map((s) => (s.id === seq.id ? { ...s, padding: Number(e.target.value) } : s))
                          )
                        }
                        className="min-h-9 w-20 rounded-lg border border-line-strong/50 px-2.5 py-1 text-sm text-ink"
                      />
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-muted">
                      {seq.prefix}
                      {String(seq.nextNumber).padStart(seq.padding, '0')}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => void handleSaveSequence(seq)}
                        className="min-h-9 px-3 py-1 rounded-lg bg-primary text-on-strong text-xs font-semibold hover:bg-strong transition-colors"
                      >
                        Save
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {tab === 'tax-pay' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {biz?.gstRegistered && (
          <Card className="rounded-2xl p-5 space-y-4">
            <h2 className="text-base font-bold text-ink">GST Tax Rates</h2>
            <form onSubmit={handleAddTaxRate} className="flex flex-wrap gap-2 items-center">
              <input
                type="text"
                required
                placeholder="Label (e.g. GST 18%)"
                value={newTax.name}
                onChange={(e) => setNewTax({ ...newTax, name: e.target.value })}
                className="min-h-10 flex-1 min-w-36 rounded-xl border border-line-strong/50 px-3 py-1.5 text-sm text-ink"
              />
              <input
                type="number"
                step="0.01"
                min="0"
                max="100"
                required
                value={newTax.ratePercent}
                onChange={(e) => setNewTax({ ...newTax, ratePercent: e.target.value })}
                className="min-h-10 w-24 rounded-xl border border-line-strong/50 px-3 py-1.5 text-sm text-ink"
              />
              <label className="flex items-center gap-1.5 text-xs text-ink">
                <input
                  type="checkbox"
                  checked={newTax.isDefault}
                  onChange={(e) => setNewTax({ ...newTax, isDefault: e.target.checked })}
                  className="accent-primary"
                />
                Default
              </label>
              <button
                type="submit"
                className="min-h-10 px-3.5 py-1.5 rounded-xl bg-primary text-on-strong text-sm font-semibold hover:bg-strong transition-colors"
              >
                Add
              </button>
            </form>
            <ul className="divide-y divide-line/70 text-sm">
              {taxRates.map((tr) => (
                <li key={tr.id} className="py-2 flex items-center justify-between gap-2">
                  <div>
                    <span className={tr.isArchived ? 'text-muted line-through' : 'font-medium text-ink'}>
                      {tr.name} ({tr.ratePercent}%)
                    </span>
                    {tr.isDefault && (
                      <span className="ml-2 px-2 py-0.5 rounded-full bg-soft-strong text-ink text-xs font-semibold">
                        Default
                      </span>
                    )}
                  </div>
                  <div className="flex gap-2">
                    {!tr.isDefault && !tr.isArchived && (
                      <button
                        type="button"
                        onClick={async () => {
                          await apiFetch(`/masters/tax-rates/${tr.id}`, {
                            method: 'PATCH',
                            body: JSON.stringify({ isDefault: true }),
                          });
                          await loadAll();
                        }}
                        className="min-h-8 px-2.5 py-1 rounded-lg border border-line-strong/50 bg-surface text-xs text-ink hover:bg-canvas transition-colors"
                      >
                        Set Default
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={async () => {
                        await apiFetch(`/masters/tax-rates/${tr.id}/archive`, {
                          method: 'POST',
                          body: JSON.stringify({ isArchived: !tr.isArchived }),
                        });
                        await loadAll();
                      }}
                      className="min-h-8 px-2.5 py-1 rounded-lg border border-line-strong/50 bg-surface text-xs text-ink hover:bg-canvas transition-colors"
                    >
                      {tr.isArchived ? 'Restore' : 'Archive'}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </Card>
          )}

          <SimpleMasterCard
            title="Payment Methods"
            endpoint="/masters/payment-methods"
            items={paymentMethods}
            onRefresh={loadAll}
            onStatus={setStatusMsg}
            onError={setErrorMsg}
          />
        </div>
      )}

      {tab === 'masters' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <SimpleMasterCard
            title="Product Categories"
            endpoint="/masters/categories"
            items={categories}
            onRefresh={loadAll}
            onStatus={setStatusMsg}
            onError={setErrorMsg}
          />

          <Card className="rounded-2xl p-5 space-y-4">
            <h2 className="text-base font-bold text-ink">Units of Measure</h2>
            <form onSubmit={handleAddUnit} className="flex gap-2">
              <input
                type="text"
                required
                placeholder="Name (Dozen)"
                value={newUnit.name}
                onChange={(e) => setNewUnit({ ...newUnit, name: e.target.value })}
                className="min-h-10 flex-1 rounded-xl border border-line-strong/50 px-3 py-1.5 text-sm text-ink"
              />
              <input
                type="text"
                required
                placeholder="Symbol (dz)"
                value={newUnit.symbol}
                onChange={(e) => setNewUnit({ ...newUnit, symbol: e.target.value })}
                className="min-h-10 w-24 rounded-xl border border-line-strong/50 px-3 py-1.5 text-sm text-ink"
              />
              <button
                type="submit"
                className="min-h-10 px-3.5 py-1.5 rounded-xl bg-primary text-on-strong text-sm font-semibold hover:bg-strong transition-colors"
              >
                Add
              </button>
            </form>
            <ul className="divide-y divide-line/70 text-sm">
              {units.map((u) => (
                <li key={u.id} className="py-2 flex items-center justify-between">
                  <span className={u.isArchived ? 'text-muted line-through' : 'text-ink'}>
                    {u.name} <span className="font-mono text-xs text-muted">({u.symbol})</span>
                  </span>
                  <button
                    type="button"
                    onClick={async () => {
                      await apiFetch(`/masters/units/${u.id}/archive`, {
                        method: 'POST',
                        body: JSON.stringify({ isArchived: !u.isArchived }),
                      });
                      await loadAll();
                    }}
                    className="min-h-8 px-2.5 py-1 rounded-lg border border-line-strong/50 bg-surface text-xs font-medium text-ink hover:bg-canvas transition-colors"
                  >
                    {u.isArchived ? 'Restore' : 'Archive'}
                  </button>
                </li>
              ))}
            </ul>
          </Card>

          <SimpleMasterCard
            title="Expense Categories"
            endpoint="/masters/expense-categories"
            items={expenseCategories}
            onRefresh={loadAll}
            onStatus={setStatusMsg}
            onError={setErrorMsg}
          />
        </div>
      )}
    </div>
  );
}

export function SettingsPanel() {
  return (
    <AppShell pageTitle="Settings & Master Data" activePath="/settings" requiredPermission={PERMISSIONS.SETTINGS_MANAGE}>
      {() => <SettingsInner />}
    </AppShell>
  );
}
