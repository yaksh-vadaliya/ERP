import React, { useState } from 'react';
import { ApiClientError, apiFetch } from '../lib/api.js';
import { AuthBackground } from './AuthBackground.js';

export function ForgotPasswordForm() {
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ message: string; devResetToken?: string } | null>(null);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    const form = event.currentTarget;
    if (!form.checkValidity()) {
      form.querySelector<HTMLElement>(':invalid')?.focus();
      form.reportValidity();
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiFetch<{ message: string; devResetToken?: string }>('/auth/password-reset/request', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
      setResult(res.data);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Request failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen relative isolate auth-bg flex items-center justify-center px-4 py-10">
      <AuthBackground />
      <main className="w-full max-w-md bg-surface border border-line shadow-2xl animate-rise rounded-2xl p-6 sm:p-8">
        <h1 className="text-2xl font-bold text-ink">Reset your password</h1>
        <p className="mt-1 text-sm text-muted">Enter your account email to request a password reset token.</p>

        {error && (
          <div role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            ❌ {error}
          </div>
        )}

        {result ? (
          <div role="status" className="mt-5 space-y-4 rounded-xl border border-line-strong/50 bg-canvas p-4 text-sm text-ink">
            <p>{result.message}</p>
            {result.devResetToken && (
              <div className="rounded-lg bg-surface border border-line p-3 text-xs text-ink break-all">
                <p className="font-semibold mb-1">Development Reset Link:</p>
                <a
                  href={`/reset-password?token=${encodeURIComponent(result.devResetToken)}`}
                  className="text-muted font-semibold underline"
                >
                  Open Password Reset Form
                </a>
              </div>
            )}
            <a href="/login" className="inline-block font-semibold text-muted hover:underline">
              Back to Sign In
            </a>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 space-y-5" noValidate>
            <div className="erp-field flex flex-col gap-1.5">
              <label htmlFor="reset-email" className="text-sm font-semibold text-ink">
                Email address <span aria-hidden="true" className="text-red-600">*</span>
              </label>
              <input
                id="reset-email"
                name="email"
                type="email"
                autoComplete="email"
                spellCheck={false}
                autoCapitalize="none"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="min-h-12 w-full rounded-xl border border-line-strong/50 px-3.5 py-2.5 text-base bg-surface"
              />
              <div className="error-msg">
                <span role="img" aria-label="Error">❌</span> Enter a valid email address.
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="min-h-12 w-full rounded-xl bg-primary px-4 py-2.5 text-base font-semibold text-on-strong hover:bg-strong disabled:opacity-60 transition-colors"
            >
              {submitting ? 'Sending...' : 'Request Reset'}
            </button>

            <div className="text-center text-sm">
              <a href="/login" className="text-muted font-semibold hover:underline">
                Back to Sign In
              </a>
            </div>
          </form>
        )}
      </main>
    </div>
  );
}
