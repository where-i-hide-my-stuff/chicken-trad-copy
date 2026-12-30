import { FormEvent } from 'react';
import { api } from '../api';
import { go, useHeading } from '../router';
import { useStore } from '../store';
import { Result } from '../ui/Result';
import { useSend } from '../useSend';
import { Password } from './Settings';

type Type = 'reset' | 'email';

const pages = {
  reset: { path: 'auth/reset', title: 'كلمة سر جديدة', button: 'احفظ', done: 'تغيّرت كلمة السر. فوت فيها.' },
  email: { path: 'auth/email/confirm', title: 'أكّد إيميلك الجديد', button: 'أكّد', done: 'تغيّر الإيميل. فوت فيه.' },
};

// Links sent by email look like /#reset=... or /#email=...
export const emailLink = () => location.hash.match(/^#(reset|email)=([\w-]+)$/);

/** The page opened from an email */
export function EmailLink({ type, token }: { type: Type; token: string }) {
  const { path, title, button, done } = pages[type];
  const heading = useHeading(title);
  const { setNotice, setUser } = useStore();
  const { busy, error, send } = useSend();
  const reset = type === 'reset';

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!e.currentTarget.checkValidity()) return;
    const password = String(new FormData(e.currentTarget).get('password'));
    send(async () => {
      await api(path, 'POST', reset ? { token, newPassword: password } : { token, password });
      setUser(null);
      setNotice(done);
      go('/staff', true);
    });
  }

  return (
    <div className="day">
      <div className="wrap narrow">
        <form className="panel" onSubmit={submit} noValidate>
          <h1 {...heading}>{title}</h1>
          <Password label={reset ? 'كلمة السر الجديدة' : 'كلمة السر'} fresh={reset} />
          <Result error={error} />
          <button className="button wide" disabled={busy}>
            {button}
          </button>
          <button type="button" className="link" onClick={() => go('/staff', true)}>
            رجاع
          </button>
        </form>
      </div>
    </div>
  );
}
