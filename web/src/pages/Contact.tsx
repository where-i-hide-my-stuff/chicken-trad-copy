import { FormEvent } from 'react';
import { api } from '../api';
import { instagram } from '../brand';
import { contact } from '../content';
import { Link, useHeading } from '../router';
import { useStore } from '../store';
import { Field } from '../ui/Field';
import { OpenNow } from '../ui/OpenNow';
import { Result } from '../ui/Result';
import { useSend } from '../useSend';
import { Doors } from './Home';

export function Contact() {
  const heading = useHeading(contact.title);
  return (
    <>
      <div className="day">
        <div className="wrap">
          <h1 {...heading}>{contact.title}</h1>
          <p className="lead">{contact.lead}</p>
          <OpenNow />
          <h2 className="sr">الفرعين</h2>
          <Doors />
          <p>
            وعالانستغرام:{' '}
            <a href={instagram} target="_blank" rel="noreferrer">
              <bdi>@chicken_trad</bdi>
            </a>
          </p>
        </div>
      </div>
      {import.meta.env.MODE !== 'static' && <Write />}
    </>
  );
}

function Write() {
  const { user } = useStore();
  const { busy, error, setError, done, send } = useSend();

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    // Only 3 tries a minute, so mistakes are caught here first
    if (!form.checkValidity()) return setError('في خانة ناقصة أو مش صح. شوف يلي بالأحمر.');
    send(async () => {
      await api('contact', 'POST', Object.fromEntries(new FormData(form)));
      form.reset();
      return contact.sent;
    });
  }

  return (
    <div className="day">
      <div className="wrap narrow">
        <form className="panel" onSubmit={submit} noValidate>
          <h2>{contact.form}</h2>
          <p>{contact.formLead}</p>
          <Field label="الاسم" name="name" autoComplete="name" maxLength={100} required />
          <Field
            label="الإيميل"
            name="email"
            type="email"
            dir="ltr"
            autoComplete="email"
            autoCapitalize="none"
            wrong="الإيميل مش مكتوب صح. متلاً: name@example.com"
            defaultValue={user?.email}
            hint="لنرد عليك"
            required
          />
          <Field label="الرسالة" name="message" rows={5} minLength={5} maxLength={2000} required />
          {/* Hidden from people; robots fill it in and are ignored */}
          <input name="website" className="trap" tabIndex={-1} autoComplete="off" aria-hidden="true" />
          <Result error={error} done={done} />
          <button className="button" disabled={busy}>
            {busy ? 'عم تنبعت...' : 'ابعت الرسالة'}
          </button>
          <p className="hint">
            الموظفين بيشوفوا رسالتك ومنمحيها بعد سنة. <Link href="/privacy">الخصوصية</Link>
          </p>
        </form>
      </div>
    </div>
  );
}
