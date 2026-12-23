import { useEffect, useRef, useState, type SyntheticEvent } from 'react';
import { ApiClientError, apiFetch } from '../lib/api.js';
import { AuthError, PasswordField, authButton, authInput } from './AuthFields.js';
import { AuthLayout } from './AuthLayout.js';

const RESEND_SECONDS = 60;

/** Password reset on one page: ask for a code by email, then enter it with a new password. */
export function ForgotPasswordForm() {
  const [step, setStep] = useState<'email' | 'code' | 'done'>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState('');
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
      const res = await apiFetch<{ message: string }>('/auth/password-reset/request', { method: 'POST', body: JSON.stringify({ email }) });
      setMessage(res.data.message);
      setCode('');
      setWait(RESEND_SECONDS);
      setStep('code');
    });

  const savePassword = () =>
    run(async () => {
      await apiFetch('/auth/password-reset/confirm', { method: 'POST', body: JSON.stringify({ email, code, newPassword }) });
      setStep('done');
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

  const titles = { email: 'Reset your password', code: 'Enter your code', done: 'Password changed' };
  const intros = {
    email: 'Enter your account email and we will send you a 6-digit code.',
    code: (
      <div role="status" className="space-y-2">
        <p>{message} It works for 10 minutes.</p>
        <p>
          <strong className="text-ink">Nothing after a minute?</strong> Check your spam folder and the spelling above. Codes only go to people an administrator has added.
        </p>
      </div>
    ),
    done: 'You can now sign in with your new password. Any other devices have been signed out.',
  };

  return (
    <AuthLayout title={titles[step]} intro={intros[step]}>
      {error && <AuthError>{error}</AuthError>}

      {step === 'email' && (
        <form onSubmit={submit(sendCode)} className="mt-7 space-y-5" noValidate>
          <div className="erp-field flex flex-col gap-1.5">
            <label htmlFor="reset-email" className="text-sm font-semibold text-ink">
              Email address
            </label>
            <input id="reset-email" type="email" autoComplete="email" spellCheck={false} autoCapitalize="none" required value={email} onChange={(e) => setEmail(e.target.value)} className={authInput} />
            <div className="error-msg">Enter a valid email address.</div>
          </div>
          <button type="submit" disabled={busy} className={authButton}>
            {busy ? 'Sending...' : 'Send Code'}
          </button>
        </form>
      )}

      {step === 'code' && (
        <form onSubmit={submit(savePassword)} className="mt-7 space-y-5" noValidate>
          <div className="erp-field flex flex-col gap-1.5">
            <label htmlFor="reset-code" className="text-sm font-semibold text-ink">
              6-digit code
            </label>
            <input
              ref={codeRef}
              id="reset-code"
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
          <PasswordField
            id="new-password"
            label="New password"
            error="The password must meet all the rules above."
            autoComplete="new-password"
            minLength={8}
            pattern="(?=.*\d)(?=.*[a-z])(?=.*[A-Z])(?=.*[\W_]).{8,}"
            aria-describedby="password-rules"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
          >
            <p id="password-rules" className="rules-list text-xs text-muted">
              At least 8 characters, with a capital letter, a small letter, a number and a symbol.
            </p>
          </PasswordField>
          <button type="submit" disabled={busy} className={authButton}>
            {busy ? 'Saving...' : 'Change Password'}
          </button>
          <div className="flex justify-between text-sm">
            <button type="button" disabled={busy || wait > 0} onClick={() => void sendCode()} className="font-semibold text-muted hover:text-ink hover:underline disabled:no-underline disabled:opacity-60">
              {wait > 0 ? `Send a new code in ${wait}s` : 'Send a new code'}
            </button>
            <button type="button" onClick={() => { setStep('email'); setError(null); }} className="font-semibold text-muted hover:text-ink hover:underline">
              Change email
            </button>
          </div>
        </form>
      )}

      {step === 'done' ? (
        <a href="/login" className={`${authButton} mt-7 inline-flex items-center justify-center`}>
          Sign In
        </a>
      ) : (
        <p className="mt-6 text-center text-sm">
          <a href="/login" className="font-semibold text-muted hover:text-ink hover:underline">
            Back to Sign In
          </a>
        </p>
      )}
    </AuthLayout>
  );
}
