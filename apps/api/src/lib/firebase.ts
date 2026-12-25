import { createRemoteJWKSet, errors, jwtVerify } from 'jose';
import { env } from '../config/env.js';
import { AppError, UnauthorizedError } from './errors.js';

/** What the sign-in page needs to open Google's window, or null when it is not set up. */
export const firebaseWebConfig =
  env.FIREBASE_PROJECT_ID && env.FIREBASE_API_KEY
    ? {
        projectId: env.FIREBASE_PROJECT_ID,
        apiKey: env.FIREBASE_API_KEY,
        authDomain: env.FIREBASE_AUTH_DOMAIN ?? `${env.FIREBASE_PROJECT_ID}.firebaseapp.com`,
      }
    : null;

// Google's public keys. They are fetched on first use and cached, so no secret key is needed.
const googleKeys = createRemoteJWKSet(
  new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com')
);

const MAX_SIGN_IN_AGE_SECONDS = 5 * 60;

/** Checks a Firebase ID token and returns the Google email address it proves, and the person's name. */
export async function verifyGoogleSignIn(idToken: string): Promise<{ email: string; name: string }> {
  if (!firebaseWebConfig) throw new AppError(404, 'GOOGLE_SIGN_IN_OFF', 'Google sign-in is not set up');
  const { projectId } = firebaseWebConfig;

  let claims;
  try {
    claims = (
      await jwtVerify(idToken, googleKeys, {
        algorithms: ['RS256'],
        issuer: `https://securetoken.google.com/${projectId}`,
        audience: projectId,
        requiredClaims: ['sub', 'exp', 'iat', 'auth_time'],
      })
    ).payload;
  } catch (err) {
    const rejected =
      err instanceof errors.JWTClaimValidationFailed ||
      err instanceof errors.JWTExpired ||
      err instanceof errors.JWTInvalid ||
      err instanceof errors.JWSInvalid ||
      err instanceof errors.JWSSignatureVerificationFailed ||
      err instanceof errors.JOSEAlgNotAllowed ||
      err instanceof errors.JOSENotSupported ||
      err instanceof errors.JWKSNoMatchingKey;
    if (rejected) throw new UnauthorizedError('Google sign-in could not be verified. Please try again.');
    console.error('[Firebase] Could not fetch the signing keys:', err);
    throw new AppError(503, 'GOOGLE_UNAVAILABLE', 'Cannot reach Google right now. Please try again or use your password.');
  }

  const provider = (claims.firebase as { sign_in_provider?: string } | undefined)?.sign_in_provider;
  const age = Date.now() / 1000 - Number(claims.auth_time);
  // Anyone can register any address as a Firebase password account, so trust only Google
  // accounts whose address Google has verified.
  if (
    !claims.sub ||
    provider !== 'google.com' ||
    claims.email_verified !== true ||
    typeof claims.email !== 'string' ||
    !(age < MAX_SIGN_IN_AGE_SECONDS)
  ) {
    throw new UnauthorizedError('Google sign-in could not be verified. Please try again.');
  }
  return { email: claims.email.trim().toLowerCase(), name: typeof claims.name === 'string' ? claims.name.trim().slice(0, 100) : '' };
}
