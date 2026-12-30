import { api } from '../api';
import { useStore } from '../store';
import { Result } from '../ui/Result';
import { useSend } from '../useSend';
import { Settings } from '../account/Settings';

/** The settings of the person who is signed in */
export function Account() {
  const { user, setUser } = useStore();
  const { busy, error, send } = useSend();
  return (
    <>
      {user!.needsTwoFactor && (
        <p className="message">
          شاشات الإدارة مقفولة لحتى <a href="#two-factor">تشغّل التحقق بخطوتين</a>.
        </p>
      )}
      <Settings />
      <Result error={error} />
      <button
        type="button"
        className="button second"
        disabled={busy}
        onClick={() =>
          send(async () => {
            try {
              await api('auth/logout', 'POST', {});
            } catch (e) {
              throw new Error(`بعدك فايت على حسابك. ${(e as Error).message}`, { cause: e });
            }
            setUser(null);
          })
        }
      >
        اطلع من الحساب عن كل الأجهزة
      </button>
    </>
  );
}
