export const SITE = 'https://khatavo.vercel.app';

/** Shown on the privacy policy and terms. Both must be real: people use them to reach you. */
export const OPERATOR = 'Yaksh Vadaliya';
/** Set PUBLIC_CONTACT_EMAIL in Vercel's environment variables, so the address is not in the code. */
export const CONTACT_EMAIL = (import.meta.env.PUBLIC_CONTACT_EMAIL as string | undefined) ?? '';
export const POLICY_DATE = '25 December 2026';
