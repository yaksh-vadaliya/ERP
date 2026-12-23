import React, { useEffect, useRef, useState } from 'react';
import type { AuthenticatedUser } from '@erp/shared';
import { ApiClientError, apiFetch } from '../lib/api.js';
import { AuthBackground } from './AuthBackground.js';
import { GoogleSignIn } from './GoogleSignIn.js';
import { cacheUser } from '../lib/session.js';

export function LoginForm() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (emailRef.current?.value) setEmail(emailRef.current.value);
    if (passwordRef.current?.value) setPassword(passwordRef.current.value);
  }, []);

  const enter = (user: AuthenticatedUser) => {
    cacheUser(user);
    window.location.replace('/');
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setServerError(null);

    const form = event.currentTarget;
    if (!form.checkValidity()) {
      const firstInvalid = form.querySelector<HTMLElement>(':invalid');
      firstInvalid?.focus();
      form.reportValidity();
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiFetch<AuthenticatedUser>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      enter(res.data);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setServerError(err.message);
      } else {
        setServerError('Unable to reach the server. Please try again.');
      }
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen relative isolate auth-bg flex items-center justify-center px-4 py-10">
      <AuthBackground />
      <main className="w-full max-w-md bg-surface border border-line shadow-2xl animate-rise rounded-2xl overflow-hidden">
        <div className="bg-strong px-6 sm:px-8 py-6 text-on-strong">
          <div className="flex items-center gap-3">
            <img src="/logo.svg" alt="" className="h-10 w-10" />
            <div>
              <h1 className="text-xl font-bold tracking-tight">Khatavo</h1>
              <p className="text-xs text-on-strong-muted">Sign in to manage operations and records.</p>
            </div>
          </div>
        </div>

        <div className="p-6 sm:p-8">
          {serverError && (
            <div role="alert" className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
              <span role="img" aria-label="Error" className="mr-1.5">
                ❌
              </span>
              {serverError}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5" noValidate>
            <div className="erp-field flex flex-col gap-1.5">
              <label htmlFor="email" className="text-sm font-semibold text-ink">
                Email address <span aria-hidden="true" className="text-red-600">*</span>
              </label>
              <span id="email-hint" className="text-xs text-muted">
                Format: name@company.com
              </span>
              <input
                ref={emailRef}
                id="email"
                name="email"
                type="email"
                autoComplete="username"
                spellCheck={false}
                autoCapitalize="none"
                enterKeyHint="next"
                aria-describedby="email-hint"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="min-h-12 w-full rounded-xl border border-line-strong/50 px-3.5 py-2.5 text-base text-ink bg-surface"
              />
              <div id="email-error" className="error-msg">
                <span role="img" aria-label="Error">❌</span> Enter a valid email address.
              </div>
            </div>

            <div className="erp-field flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="password" className="text-sm font-semibold text-ink">
                  Password <span aria-hidden="true" className="text-red-600">*</span>
                </label>
                <button
                  type="button"
                  aria-pressed={showPassword}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="text-xs font-semibold text-muted hover:text-ink hover:underline px-1.5 py-1 rounded"
                >
                  {showPassword ? 'Hide password' : 'Show password'}
                </button>
              </div>
              <input
                ref={passwordRef}
                id="password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                enterKeyHint="done"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="min-h-12 w-full rounded-xl border border-line-strong/50 px-3.5 py-2.5 text-base text-ink bg-surface"
              />
              <div id="password-error" className="error-msg">
                <span role="img" aria-label="Error">❌</span> Enter your password.
              </div>
            </div>

            <div className="flex items-center justify-between text-sm">
              <a href="/forgot-password" className="font-semibold text-muted hover:text-ink hover:underline py-1">
                Forgot password?
              </a>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="min-h-12 w-full rounded-xl bg-primary px-4 py-2.5 text-base font-semibold text-on-strong hover:bg-strong disabled:opacity-60 transition-colors shadow-xs"
            >
              {submitting ? 'Signing In...' : 'Sign In'}
            </button>
          </form>

          <GoogleSignIn
            disabled={submitting}
            onStart={() => {
              setServerError(null);
              setSubmitting(true);
            }}
            onSuccess={enter}
            onFailure={(message) => {
              setServerError(message);
              setSubmitting(false);
            }}
          />
        </div>
      </main>
    </div>
  );
}
