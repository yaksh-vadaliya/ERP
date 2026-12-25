import React, { useEffect, useRef, useState } from 'react';
import type { AuthenticatedUser } from '@erp/shared';
import { ApiClientError, apiFetch } from '../lib/api.js';
import { AuthError, PasswordField, authButton, authInput } from './AuthFields.js';
import { GoogleSignIn } from './GoogleSignIn.js';
import { LandingPage } from './LandingPage.js';
import { LoadingScreen } from './LoadingScreen.js';
import { enterApp, readCachedUser } from '../lib/session.js';

export function LoginForm() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [entering, setEntering] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (emailRef.current?.value) setEmail(emailRef.current.value);
    if (passwordRef.current?.value) setPassword(passwordRef.current.value);
  }, []);

  // Someone who is already signed in goes straight to their khata.
  useEffect(() => {
    const known = readCachedUser();
    if (known) return enterApp(known);
    apiFetch<AuthenticatedUser>('/auth/me').then((res) => enterApp(res.data)).catch(() => undefined);
  }, []);

  const enter = (user: AuthenticatedUser) => {
    setEntering(true);
    enterApp(user);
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
    <LandingPage>
      {entering && <LoadingScreen immediate />}
      <h2 className="text-2xl font-bold tracking-tight">Sign in</h2>
      <p className="mt-1 text-sm text-muted">
        New here? <a href="/sign-up" className="font-semibold text-ink underline underline-offset-4">Create a free account</a>
      </p>
      {serverError && <AuthError>{serverError}</AuthError>}

      <form onSubmit={handleSubmit} className="mt-6 space-y-5" noValidate>
        <div className="erp-field flex flex-col gap-1.5">
          <label htmlFor="email" className="text-sm font-semibold text-ink">
            Email address
          </label>
          <input
            ref={emailRef}
            id="email"
            name="email"
            type="email"
            autoComplete="username"
            spellCheck={false}
            autoCapitalize="none"
            enterKeyHint="next"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={authInput}
          />
          <div className="error-msg">Enter a valid email address.</div>
        </div>

        <PasswordField
          id="password"
          name="password"
          label="Password"
          error="Enter your password."
          inputRef={passwordRef}
          autoComplete="current-password"
          enterKeyHint="done"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />

        <button type="submit" disabled={submitting} className={authButton}>
          {submitting ? 'Signing in...' : 'Sign In'}
        </button>
        <p className="text-center text-sm">
          <a href="/forgot-password" className="font-semibold text-muted hover:text-ink hover:underline">
            Forgot password?
          </a>
        </p>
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
    </LandingPage>
  );
}
