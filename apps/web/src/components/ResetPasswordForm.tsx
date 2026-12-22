import React, { useEffect, useState } from 'react';
import { ApiClientError, apiFetch } from '../lib/api.js';
import { AuthBackground } from './AuthBackground.js';

export function ResetPasswordForm() {
  const [token, setToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const t = params.get('token');
    if (t) setToken(t);
  }, []);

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
      await apiFetch('/auth/password-reset/confirm', {
        method: 'POST',
        body: JSON.stringify({ token, newPassword }),
      });
      setDone(true);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to reset password.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen relative isolate olive-auth-bg flex items-center justify-center px-4 py-10">
      <AuthBackground />
      <main className="w-full max-w-md olive-card animate-rise rounded-2xl p-6 sm:p-8">
        <h1 className="text-2xl font-bold text-[#2B3A0A]">Set new password</h1>

        {error && (
          <div role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            ❌ {error}
          </div>
        )}

        {done ? (
          <div role="status" className="mt-5 rounded-xl border border-[#7A9F2A]/50 bg-[#F5FAE6] p-4 text-sm text-[#2B3A0A] space-y-3">
            <p>Your password has been updated and all previous sessions have been signed out.</p>
            <a
              href="/login"
              className="inline-flex items-center justify-center min-h-11 px-5 py-2 rounded-xl bg-[#4D6B17] text-[#F5FAE6] font-semibold hover:bg-[#2B3A0A]"
            >
              Sign In
            </a>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 space-y-5" noValidate>
            <div className="erp-field flex flex-col gap-1.5">
              <label htmlFor="reset-token" className="text-sm font-semibold text-[#2B3A0A]">
                Reset token <span aria-hidden="true" className="text-red-600">*</span>
              </label>
              <input
                id="reset-token"
                name="token"
                type="text"
                required
                minLength={16}
                value={token}
                onChange={(e) => setToken(e.target.value)}
                className="min-h-12 w-full rounded-xl border border-[#7A9F2A]/50 px-3.5 py-2.5 text-sm font-mono bg-white"
              />
              <div className="error-msg">
                <span role="img" aria-label="Error">❌</span> Enter a valid reset token.
              </div>
            </div>

            <div className="erp-field flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="new-password" className="text-sm font-semibold text-[#2B3A0A]">
                  New password <span aria-hidden="true" className="text-red-600">*</span>
                </label>
                <button
                  type="button"
                  aria-pressed={showPassword}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="text-xs font-semibold text-[#4D6B17] hover:underline px-1.5 py-1 rounded"
                >
                  {showPassword ? 'Hide password' : 'Show password'}
                </button>
              </div>
              <ul id="password-rules" className="rules-list text-xs text-[#4D6B17] list-disc pl-4 space-y-0.5">
                <li>At least 8 characters</li>
                <li>One uppercase and one lowercase letter</li>
                <li>One number and one special character</li>
              </ul>
              <input
                id="new-password"
                name="newPassword"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                required
                minLength={8}
                pattern="(?=.*\d)(?=.*[a-z])(?=.*[A-Z])(?=.*[\W_]).{8,}"
                aria-describedby="password-rules"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="min-h-12 w-full rounded-xl border border-[#7A9F2A]/50 px-3.5 py-2.5 text-base bg-white"
              />
              <div className="error-msg">
                <span role="img" aria-label="Error">❌</span> Password must meet all listed requirements.
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="min-h-12 w-full rounded-xl bg-[#4D6B17] px-4 py-2.5 text-base font-semibold text-[#F5FAE6] hover:bg-[#2B3A0A] disabled:opacity-60 transition-colors"
            >
              {submitting ? 'Updating...' : 'Update Password'}
            </button>
          </form>
        )}
      </main>
    </div>
  );
}
