import { useEffect, useRef, useState, type SyntheticEvent } from 'react';
import type { AuthenticatedUser } from '@erp/shared';
import { ApiClientError, apiFetch } from '../lib/api.js';
import { enterApp } from '../lib/session.js';
import { AuthError, PasswordField, authButton, authInput } from './AuthFields.js';
import { AuthLayout } from './AuthLayout.js';
import { GoogleSignIn } from './GoogleSignIn.js';
import { LoadingScreen } from './LoadingScreen.js';

const RESEND_SECONDS = 60;

/** Makes an account. The emailed code proves the address is theirs; setting up the business comes next. */
export function SignUpForm() {
  const [step, setStep] = useState<'details' | 'code'>('details');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [entering, setEntering] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [wait, setWait] = useState(0);
  const codeRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (step === 'code') codeRef.current?.focus();
  }, [step]);

  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  const enter = (user: AuthenticatedUser) => {
    setEntering(true);
    enterApp(user);
  };

  const run = async (work: () => Promise<void>) => {
    setError(null);
    setBusy(true);
    try {
      await work();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to reach the server. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const sendCode = () =>
    run(async () => {
      await apiFetch('/auth/sign-up/request', { method: 'POST', body: JSON.stringify({ email }) });
      setCode('');
      setWait(RESEND_SECONDS);
      setStep('code');
    });

  const confirm = () =>
    run(async () => {
      enter((await apiFetch<AuthenticatedUser>('/auth/sign-up/confirm', { method: 'POST', body: JSON.stringify({ email, code, fullName, password }) })).data);
    });

  const submit = (work: () => Promise<void>) => (event: SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    if (!form.checkValidity()) {
      form.querySelector<HTMLElement>(':invalid')?.focus();
      form.reportValidity();
      return;
    }
    void work();
  };

  const intro =
    step === 'details' ? (
      'Free to use. You set up your business on the next page.'
    ) : (
      <div role="status" className="space-y-2">
        <p>
          We sent a 6-digit code to <strong className="text-ink">{email.trim()}</strong>. It works for 10 minutes.
        </p>
        <p>Nothing after a minute? Check your spam folder and the spelling above.</p>
      </div>
    );

  return (
    <AuthLayout title={step === 'details' ? 'Create your account' : 'Check your email'} intro={intro}>
      {entering && <LoadingScreen immediate />}
      {error && <AuthError>{error}</AuthError>}

      {step === 'details' ? (
        <>
          <form onSubmit={submit(sendCode)} className="mt-7 space-y-5" noValidate>
            <div className="erp-field flex flex-col gap-1.5">
              <label htmlFor="su-name" className="text-sm font-semibold text-ink">Your name</label>
              <input id="su-name" autoComplete="name" required minLength={2} maxLength={100} value={fullName} onChange={(e) => setFullName(e.target.value)} className={authInput} />
              <div className="error-msg">Enter your name.</div>
            </div>
            <div className="erp-field flex flex-col gap-1.5">
              <label htmlFor="su-email" className="text-sm font-semibold text-ink">Email address</label>
              <input id="su-email" type="email" autoComplete="username" spellCheck={false} autoCapitalize="none" required value={email} onChange={(e) => setEmail(e.target.value)} className={authInput} />
              <div className="error-msg">Enter a valid email address.</div>
            </div>
            <PasswordField
              id="su-password"
              label="Password"
              error="The password must meet all the rules above."
              autoComplete="new-password"
              minLength={8}
              pattern="(?=.*\d)(?=.*[a-z])(?=.*[A-Z])(?=.*[\W_]).{8,}"
              aria-describedby="su-rules"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            >
              <p id="su-rules" className="text-xs text-muted">At least 8 characters, with a capital letter, a small letter, a number and a symbol.</p>
            </PasswordField>
            <button type="submit" disabled={busy} className={authButton}>{busy ? 'Sending code...' : 'Create account'}</button>
            <p className="text-center text-xs text-muted">
              By creating an account, you agree to the <a href="/terms" className="text-ink underline underline-offset-2">terms of use</a> and <a href="/privacy" className="text-ink underline underline-offset-2">privacy policy</a>.
            </p>
          </form>
          <GoogleSignIn
            disabled={busy}
            onStart={() => { setError(null); setBusy(true); }}
            onSuccess={enter}
            onFailure={(message) => { setError(message); setBusy(false); }}
          />
          <p className="mt-6 text-center text-sm text-muted">
            Already have an account? <a href="/login" className="font-semibold text-ink underline underline-offset-4">Sign in</a>
          </p>
        </>
      ) : (
        <form onSubmit={submit(confirm)} className="mt-7 space-y-5" noValidate>
          <div className="erp-field flex flex-col gap-1.5">
            <label htmlFor="su-code" className="text-sm font-semibold text-ink">6-digit code</label>
            <input
              ref={codeRef}
              id="su-code"
              inputMode="numeric"
              autoComplete="one-time-code"
              required
              pattern="\d{6}"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              className={`${authInput} text-center text-2xl font-mono tracking-[0.5em]`}
            />
            <div className="error-msg">Enter all 6 digits.</div>
          </div>
          <button type="submit" disabled={busy} className={authButton}>{busy ? 'Checking...' : 'Continue'}</button>
          <div className="flex justify-between text-sm">
            <button type="button" disabled={busy || wait > 0} onClick={() => void sendCode()} className="font-semibold text-muted hover:text-ink hover:underline disabled:no-underline disabled:opacity-60">
              {wait > 0 ? `Send a new code in ${wait}s` : 'Send a new code'}
            </button>
            <button type="button" onClick={() => { setStep('details'); setError(null); }} className="font-semibold text-muted hover:text-ink hover:underline">Change details</button>
          </div>
        </form>
      )}
    </AuthLayout>
  );
}
