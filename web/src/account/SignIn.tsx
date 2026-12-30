import { FormEvent, useState } from 'react';
import { api, ApiError } from '../api';
import { useStore } from '../store';
import { Field } from '../ui/Field';
import { Result } from '../ui/Result';
import { useSend } from '../useSend';

/** For the staff only. Customers order without an account, and the admin adds new people */
export function SignIn() {
  const { reloadUser, ended, notice, setNotice } = useStore();
  const [forgot, setForgot] = useState(false);
  const [needsCode, setNeedsCode] = useState(false);
  // Kept here, so nobody types the email twice
  const [email, setEmail] = useState('');
  const { busy, error, setError, done, send } = useSend();

  function change() {
    setForgot(!forgot);
    setError('');
  }

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!e.currentTarget.checkValidity()) return;
    const fields = new FormData(e.currentTarget);
    const code = String(fields.get('code') ?? '').trim();
    setNotice('');
    send(
      async () => {
        if (forgot) {
          await api('auth/forgot', 'POST', { email });
          setForgot(false);
          return 'إذا في حساب على هالإيميل، بعتناله رابط.';
        }
        await api('auth/login', 'POST', { email, password: fields.get('password'), ...(code && { code }) });
        return reloadUser();
      },
      (failure) => {
        if (/6-digit code/.test((failure as ApiError).reason)) setNeedsCode(true);
      },
    );
  }

  return (
    <form onSubmit={submit} noValidate className="signin">
      <h2>{forgot ? 'نسيت كلمة السر' : 'دخول الموظفين'}</h2>
      {ended && <p className="message">انتهت الجلسة. فوت مرة تانية.</p>}
      {notice && <p className="message good">{notice}</p>}
      <Field
        label="الإيميل"
        name="email"
        type="email"
        dir="ltr"
        autoComplete="email"
        autoCapitalize="none"
        spellCheck={false}
        wrong="الإيميل مش مكتوب صح. متلاً: name@example.com"
        required
        value={email}
        onChange={(e) => setEmail(e.target.value)}
      />
      {!forgot && (
        <Field
          label="كلمة السر"
          name="password"
          type="password"
          dir="ltr"
          autoComplete="current-password"
          autoCapitalize="none"
          minLength={8}
          required
        />
      )}
      {!forgot && needsCode && (
        <Field
          label="رمز التحقق"
          name="code"
          dir="ltr"
          autoComplete="one-time-code"
          hint="6 أرقام من تطبيق التوثيق، أو رمز احتياطي"
          required
        />
      )}
      <Result error={error} done={done} />
      <button className="button wide" disabled={busy}>
        {busy ? 'لحظة...' : forgot ? 'ابعتلي رابط' : 'فوت'}
      </button>
      <button type="button" className="link" onClick={change}>
        {forgot ? 'رجاع' : 'نسيت كلمة السر؟'}
      </button>
    </form>
  );
}
