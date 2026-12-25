import { useEffect, useRef, useState, type ChangeEvent, type ReactNode, type SyntheticEvent } from 'react';
import { INDIAN_STATES, setupBusinessSchema, type AuthenticatedUser } from '@erp/shared';
import { ApiClientError, apiFetch } from '../lib/api.js';
import { readLogo } from '../lib/logo.js';
import { cacheUser, enterApp } from '../lib/session.js';
import { AuthError, authButton, authInput } from './AuthFields.js';
import { CannotOpen, LoadingScreen } from './LoadingScreen.js';
import { ThemeToggle } from './ThemeToggle.js';

type Errors = Partial<Record<string, string>>;

function Field({ id, label, hint, error, wide, children }: { id: string; label: string; hint?: string; error?: string; wide?: boolean; children: ReactNode }) {
  return (
    <div className={`flex flex-col gap-1.5 ${wide ? 'sm:col-span-2' : ''}`}>
      <label htmlFor={id} className="text-sm font-semibold text-ink">{label}</label>
      {children}
      {hint && !error && <p id={`${id}-hint`} className="text-xs text-muted">{hint}</p>}
      {error && <p id={`${id}-error`} className="text-sm font-medium text-red-800">{error}</p>}
    </div>
  );
}

/** Shown once, the first time someone signs in: they describe their business and become its owner. */
export function SetupForm() {
  const [user, setUser] = useState<AuthenticatedUser | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [form, setForm] = useState({ businessName: '', ownerName: '', phone: '', stateCode: '', address: '', gstin: '', email: '', logoUrl: '', invoicePrefix: 'INV-' });
  const [gst, setGst] = useState<boolean | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [entering, setEntering] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    apiFetch<AuthenticatedUser>('/auth/me')
      .then(({ data }) => {
        if (data.business) return enterApp(data);
        setUser(data);
        setForm((prev) => ({ ...prev, ownerName: prev.ownerName || data.fullName, email: prev.email || data.email }));
      })
      .catch((err) => {
        if (err instanceof ApiClientError && err.status === 401) window.location.replace('/login');
        else setProblem(err instanceof ApiClientError ? err.message : 'Check your internet connection, then try again.');
      });
  }, []);

  // Take people to the first thing that needs fixing.
  useEffect(() => {
    if (Object.values(errors).some(Boolean)) formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [errors]);

  if (problem) return <CannotOpen message={problem} />;
  if (!user || entering) return <LoadingScreen label={entering ? 'Preparing your khata' : undefined} immediate={entering} />;

  const field = (name: keyof typeof form, id = `setup-${name}`) => ({
    id,
    value: form[name],
    'aria-invalid': Boolean(errors[name]),
    'aria-describedby': errors[name] ? `${id}-error` : `${id}-hint`,
    className: `${authInput} aria-invalid:border-red-600`,
    onChange: (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
      setForm((prev) => ({ ...prev, [name]: name === 'gstin' ? e.target.value.toUpperCase().trim() : e.target.value }));
      setErrors((prev) => ({ ...prev, [name]: undefined }));
    },
  });

  const submit = async (event: SyntheticEvent) => {
    event.preventDefault();
    setServerError(null);
    const checked = setupBusinessSchema.safeParse({ ...form, gstRegistered: gst ?? undefined, gstin: gst ? form.gstin : '' });
    if (!checked.success) {
      const found: Errors = {};
      for (const issue of checked.error.issues) found[String(issue.path[0])] ??= issue.message;
      setErrors(found);
      return;
    }
    setBusy(true);
    try {
      const { data } = await apiFetch<AuthenticatedUser>('/auth/setup-business', { method: 'POST', body: JSON.stringify(checked.data) });
      setEntering(true);
      enterApp(data);
    } catch (err) {
      setServerError(err instanceof ApiClientError ? err.message : 'Unable to reach the server. Your details are still here, so please try again.');
      setBusy(false);
    }
  };

  const signOut = async () => {
    cacheUser(null);
    await apiFetch('/auth/logout', { method: 'POST' }).catch(() => undefined);
    window.location.replace('/login');
  };

  const pickLogo = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const logoUrl = await readLogo(file);
      setForm((prev) => ({ ...prev, logoUrl }));
      setErrors((prev) => ({ ...prev, logoUrl: undefined }));
    } catch (err) {
      setErrors((prev) => ({ ...prev, logoUrl: (err as Error).message }));
    }
  };

  const choice = (value: boolean, title: string, text: string) => (
    <label className={`flex cursor-pointer gap-3 rounded-xl border p-4 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary ${gst === value ? 'border-primary bg-soft' : 'border-line-strong/60 hover:bg-canvas'}`}>
      <input
        type="radio"
        name="gst"
        checked={gst === value}
        aria-invalid={Boolean(errors.gstRegistered)}
        onChange={() => {
          setGst(value);
          setErrors((prev) => ({ ...prev, gstRegistered: undefined, gstin: undefined }));
        }}
        className="mt-1 h-4 w-4 shrink-0 accent-primary"
      />
      <span>
        <span className="block font-semibold text-ink">{title}</span>
        <span className="mt-0.5 block text-sm text-muted">{text}</span>
      </span>
    </label>
  );
  const heading = 'book-title text-xl text-ink';

  return (
    <div className="notebook min-h-dvh bg-canvas text-ink">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex h-16 max-w-3xl items-center gap-3 px-5">
          <img src="/logo.svg" alt="" width="32" height="32" />
          <span className="text-lg font-bold tracking-tight">Khatavo</span>
          <ThemeToggle className="ml-auto" />
          <button type="button" onClick={() => void signOut()} className="min-h-10 rounded-xl border border-line-strong/50 px-3.5 text-sm font-medium hover:bg-soft">Sign out</button>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-5 py-8 sm:py-12">
        <form ref={formRef} onSubmit={submit} noValidate className="rounded-xl border border-line-strong/60 bg-surface p-6 shadow-[var(--card-shadow)] sm:p-10">
          <h1 className="book-title text-3xl sm:text-4xl">Set up your business</h1>
          <p className="mt-3 text-muted">These details go on your invoices. You can change them later in Settings.</p>
          {serverError && <AuthError>{serverError}</AuthError>}

          <section className="mt-8 grid gap-5 sm:grid-cols-2">
            <h2 className={`${heading} sm:col-span-2`}>Your business</h2>
            <Field id="setup-businessName" label="Business name" error={errors.businessName} wide>
              <input {...field('businessName')} autoComplete="organization" maxLength={150} />
            </Field>
            <Field id="setup-ownerName" label="Owner's name" error={errors.ownerName}>
              <input {...field('ownerName')} autoComplete="name" maxLength={100} />
            </Field>
            <Field id="setup-phone" label="Phone" error={errors.phone}>
              <input {...field('phone')} type="tel" autoComplete="tel" maxLength={30} />
            </Field>
            <Field id="setup-address" label="Address" error={errors.address} wide>
              <textarea {...field('address')} rows={2} autoComplete="street-address" maxLength={500} />
            </Field>
            <Field id="setup-stateCode" label="State" error={errors.stateCode} wide>
              <select {...field('stateCode')}>
                <option value="">Choose your state</option>
                {[...INDIAN_STATES].sort((a, b) => a.name.localeCompare(b.name)).map((s) => <option key={s.code} value={s.code}>{s.name}</option>)}
              </select>
            </Field>
          </section>

          <fieldset className="mt-10 border-t border-line pt-8">
            <legend className="sr-only">Are you registered for GST?</legend>
            <h2 className={heading} aria-hidden="true">Are you registered for GST?</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {choice(true, 'Yes', 'Invoices show your GSTIN and work out CGST, SGST or IGST.')}
              {choice(false, 'No', 'Plain invoices without tax. You can turn GST on later.')}
            </div>
            {errors.gstRegistered && <p className="mt-2 text-sm font-medium text-red-800">{errors.gstRegistered}</p>}
            {gst && (
              <div className="mt-5">
                <Field id="setup-gstin" label="GSTIN" hint="15 characters, for example 27ABCDE1234F1Z5" error={errors.gstin}>
                  <input {...field('gstin')} maxLength={15} spellCheck={false} autoCapitalize="characters" className={`${authInput} font-mono uppercase aria-invalid:border-red-600`} />
                </Field>
              </div>
            )}
          </fieldset>

          <section className="mt-10 grid gap-5 border-t border-line pt-8 sm:grid-cols-2">
            <h2 className={`${heading} sm:col-span-2`}>Optional</h2>
            <Field id="setup-email" label="Business email" hint="Printed on invoices" error={errors.email}>
              <input {...field('email')} type="email" autoComplete="email" spellCheck={false} autoCapitalize="none" />
            </Field>
            <Field id="setup-invoicePrefix" label="Invoice numbers start with" hint={`Your first invoice will be ${form.invoicePrefix.trim()}0001`} error={errors.invoicePrefix}>
              <input {...field('invoicePrefix')} maxLength={15} />
            </Field>
            <Field id="setup-logo" label="Logo" hint="PNG, JPEG or WebP, up to 250 KB" error={errors.logoUrl} wide>
              <div className="flex flex-wrap items-center gap-4">
                <input id="setup-logo" type="file" accept="image/png,image/jpeg,image/webp" aria-invalid={Boolean(errors.logoUrl)} onChange={(e) => void pickLogo(e)} className="max-w-full text-sm" />
                {form.logoUrl && <img src={form.logoUrl} alt="Your logo" className="h-12 w-auto rounded-lg border border-line bg-white p-1" />}
              </div>
            </Field>
          </section>

          <button type="submit" disabled={busy} className={`${authButton} mt-10`}>{busy ? 'Setting up...' : 'Open my khata'}</button>
        </form>
      </main>
    </div>
  );
}
