import { checkMail } from '../src/lib/mail.js';

/** Checks the email settings by signing in to the mail server. It sends nothing. */
checkMail().then(
  () => console.log('Email is ready: the mail server accepted the sign-in.'),
  (err: Error) => {
    console.error('Email is not ready:', err.message);
    process.exitCode = 1;
  }
);
