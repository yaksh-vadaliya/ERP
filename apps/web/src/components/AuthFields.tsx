import { useState, type ChangeEvent, type InputHTMLAttributes, type KeyboardEvent, type Ref } from 'react';

export const authInput =
  'min-h-12 w-full rounded-xl border border-line-strong/60 bg-surface px-4 py-2.5 text-base text-ink transition-shadow focus:border-primary focus:shadow-[0_0_0_4px_var(--soft-strong)] focus:outline-none';
export const authButton =
  'min-h-12 w-full rounded-xl bg-primary px-4 py-2.5 text-base font-semibold text-white hover:brightness-110 active:scale-[0.99] disabled:opacity-60 transition shadow-[0_10px_24px_-12px_var(--primary)]';

export function AuthError({ children }: { children: string }) {
  return (
    <div role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
      {children}
    </div>
  );
}

interface PasswordProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  id: string;
  label: string;
  error: string;
  inputRef?: Ref<HTMLInputElement>;
  onChange: (event: ChangeEvent<HTMLInputElement>) => void;
}

/** A password box with a show/hide button and a Caps Lock warning. */
export function PasswordField({ id, label, error, inputRef, children, ...input }: PasswordProps) {
  const [visible, setVisible] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  const checkCapsLock = (event: KeyboardEvent<HTMLInputElement>) => setCapsLock(event.getModifierState('CapsLock'));
  return (
    <div className="erp-field flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold text-ink">
        {label}
      </label>
      {children}
      <div className="relative">
        <input
          {...input}
          ref={inputRef}
          id={id}
          type={visible ? 'text' : 'password'}
          required
          onKeyDown={checkCapsLock}
          onKeyUp={checkCapsLock}
          onBlur={() => setCapsLock(false)}
          className={`${authInput} pr-12`}
        />
        <button
          type="button"
          aria-pressed={visible}
          aria-label={visible ? 'Hide password' : 'Show password'}
          onClick={() => setVisible((prev) => !prev)}
          className="absolute inset-y-1 right-1 w-10 grid place-items-center rounded-lg text-muted hover:text-ink"
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
            <circle cx="12" cy="12" r="3" />
            {visible && <path d="M4 4l16 16" />}
          </svg>
        </button>
      </div>
      {capsLock && <p role="status" className="text-xs font-semibold text-amber-800">Caps Lock is on</p>}
      <div className="error-msg">{error}</div>
    </div>
  );
}
