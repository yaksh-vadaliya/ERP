import { createTransport } from 'nodemailer';
import { env } from '../config/env.js';

const { MAIL_USER: user, MAIL_PASSWORD: password, MAIL_HOST: host, MAIL_PORT: port } = env;
const local = ['localhost', '127.0.0.1'].includes(host);

const transport =
  (user && password) || local
    ? createTransport({
        host,
        port,
        secure: port === 465,
        requireTLS: port !== 465 && !local, // never send the password or a code unencrypted
        // Google shows app passwords in groups of four; the spaces are not part of them.
        ...(user && password ? { auth: { user, pass: host === 'smtp.gmail.com' ? password.replace(/\s/g, '') : password } } : {}),
      })
    : null;

export const mailEnabled = transport !== null;

/** Signs in to the mail server without sending anything. */
export async function checkMail(): Promise<void> {
  if (!transport) throw new Error('Set MAIL_USER and MAIL_PASSWORD in apps/api/.env first');
  await transport.verify();
}

async function sendCode(to: string, code: string, minutes: number, what: string, ignore: string): Promise<void> {
  if (!transport) return;
  await transport.sendMail({
    from: { name: 'Khatavo', address: user ?? 'no-reply@localhost' },
    to,
    subject: `${code} is your Khatavo code`,
    text: `Your Khatavo ${what} code is ${code}\n\nIt works for ${minutes} minutes. Never share it: nobody from Khatavo will ask for it.\n\nIf you didn't ask for this, ignore this email. ${ignore}`,
    html: `<div style="font-family:sans-serif;max-width:420px"><p>Your Khatavo ${what} code is</p><p style="font-size:32px;font-weight:bold;letter-spacing:6px;margin:16px 0">${code}</p><p>It works for ${minutes} minutes. Never share it: nobody from Khatavo will ask for it.</p><p style="color:#666">If you didn't ask for this, ignore this email. ${ignore}</p></div>`,
  });
}

export const sendResetCode = (to: string, code: string, minutes: number) =>
  sendCode(to, code, minutes, 'password reset', 'Your password stays the same.');

export const sendSignUpCode = (to: string, code: string, minutes: number) =>
  sendCode(to, code, minutes, 'sign-up', 'No account will be created.');

/** Sent instead of a code when the address already has an account. */
export async function sendAccountExists(to: string): Promise<void> {
  if (!transport) return;
  await transport.sendMail({
    from: { name: 'Khatavo', address: user ?? 'no-reply@localhost' },
    to,
    subject: 'You already have a Khatavo account',
    text: `Someone tried to sign up to Khatavo with this email address, but it already has an account.\n\nIf it was you, sign in instead. If you forgot your password, choose "Forgot password?" on the sign-in page.\n\nIf it wasn't you, ignore this email. Nothing has changed.`,
  });
}
