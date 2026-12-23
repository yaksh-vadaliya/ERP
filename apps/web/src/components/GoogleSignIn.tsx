import { useEffect, useState } from 'react';
import type { Auth } from 'firebase/auth';
import type { AuthenticatedUser } from '@erp/shared';
import { ApiClientError, apiFetch } from '../lib/api.js';

interface FirebaseWebConfig {
  projectId: string;
  apiKey: string;
  authDomain: string;
}

/** Closing Google's window is a choice, not an error. */
const CANCELLED = new Set(['auth/popup-closed-by-user', 'auth/cancelled-popup-request', 'auth/user-cancelled']);

const MESSAGES: Record<string, string> = {
  'auth/popup-blocked':
    'Your browser blocked the Google window. Click the button again. If it still does not open, allow pop-ups for this site, or pause your ad blocker here.',
  'auth/network-request-failed': 'Cannot reach Google. Check your connection and try again.',
  'auth/unauthorized-domain':
    'This web address is not allowed yet. Add it in Firebase under Authentication > Settings > Authorized domains.',
  'auth/operation-not-allowed': 'Google is not turned on yet in Firebase under Authentication > Sign-in method.',
  'auth/configuration-not-found': 'Authentication is not turned on yet in Firebase.',
};

interface Props {
  disabled: boolean;
  onStart: () => void;
  onSuccess: (user: AuthenticatedUser) => void;
  onFailure: (message: string | null) => void;
}

/** A "Continue with Google" button. It shows only when the server has Firebase set up. */
export function GoogleSignIn({ disabled, onStart, onSuccess, onFailure }: Props) {
  const [auth, setAuth] = useState<Auth | null>(null);

  // Load Firebase before the click: browsers block a window that opens too long after it.
  useEffect(() => {
    let active = true;
    void (async () => {
      const { google } = (await apiFetch<{ google: FirebaseWebConfig | null }>('/auth/providers')).data;
      if (!google) return;
      const [{ getApps, initializeApp }, { browserPopupRedirectResolver, inMemoryPersistence, initializeAuth, getAuth }] =
        await Promise.all([import('firebase/app'), import('firebase/auth')]);
      const existing = getApps()[0];
      // The app keeps its own session, so Firebase should not remember one as well.
      const ready = existing
        ? getAuth(existing)
        : initializeAuth(initializeApp(google), {
            persistence: inMemoryPersistence,
            popupRedirectResolver: browserPopupRedirectResolver,
          });
      if (!active) return;
      setAuth(ready);
      // Firebase otherwise fetches Google's helper files only after the click. On a slow
      // connection that takes seconds, and browsers block a window that opens so late.
      // Firebase does this itself for Safari, and has no public way to ask for it elsewhere.
      const internals = ready as unknown as { _popupRedirectResolver?: { _initialize?: (auth: Auth) => Promise<unknown> } };
      await internals._popupRedirectResolver?._initialize?.(ready);
    })().catch(() => undefined); // The password form still works without it.
    return () => {
      active = false;
    };
  }, []);

  if (!auth) return null;

  const signIn = async () => {
    onStart();
    try {
      const { GoogleAuthProvider, signInWithPopup, signOut } = await import('firebase/auth');
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      const result = await signInWithPopup(auth, provider);
      const idToken = await result.user.getIdToken();
      void signOut(auth);
      const res = await apiFetch<AuthenticatedUser>('/auth/google', { method: 'POST', body: JSON.stringify({ idToken }) });
      onSuccess(res.data);
    } catch (err) {
      const code = (err as { code?: string }).code ?? '';
      if (CANCELLED.has(code)) onFailure(null);
      else if (err instanceof ApiClientError) onFailure(err.message);
      else onFailure(MESSAGES[code] ?? 'Google sign-in did not work. Try again or use your password.');
    }
  };

  return (
    <div className="mt-6 space-y-6">
      <div className="flex items-center gap-3 text-xs text-muted">
        <span className="h-px flex-1 bg-line" />
        or
        <span className="h-px flex-1 bg-line" />
      </div>
      <button
        type="button"
        disabled={disabled}
        onClick={() => void signIn()}
        className="min-h-12 w-full rounded-xl border border-line-strong/60 bg-surface px-4 py-2.5 text-base font-semibold text-ink hover:bg-soft active:scale-[0.99] disabled:opacity-60 transition-colors flex items-center justify-center gap-3"
      >
        <svg viewBox="0 0 48 48" className="h-5 w-5" aria-hidden="true">
          <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
          <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
          <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
          <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
        </svg>
        Continue with Google
      </button>
    </div>
  );
}
