import type { AuthenticatedUser } from '@erp/shared';

// Remembers the signed-in user for this tab so a page can start loading its data
// without first waiting for /auth/me. This only decides what to draw: the API
// still checks the session and permissions on every request.
const KEY = 'erp_user';

export function readCachedUser(): AuthenticatedUser | null {
  try {
    const user = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as AuthenticatedUser | null;
    return user && new Date(user.sessionExpiresAt) > new Date() ? user : null;
  } catch {
    return null;
  }
}

export function cacheUser(user: AuthenticatedUser | null): void {
  try {
    if (user) sessionStorage.setItem(KEY, JSON.stringify(user));
    else sessionStorage.clear(); // also drops saved screen data on sign-out
  } catch {
    // Storage can be unavailable; the app then just waits for /auth/me.
  }
}

/** Opens the app after signing in, or the setup page for someone without a business yet. */
export function enterApp(user: AuthenticatedUser): void {
  cacheUser(user);
  window.location.replace(user.business ? '/dashboard' : '/setup');
}
