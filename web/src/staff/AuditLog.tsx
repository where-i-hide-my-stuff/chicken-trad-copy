import { useState } from 'react';
import { time } from '../account/OrderStatus';
import { Pager } from '../ui/Pager';
import { Result } from '../ui/Result';
import { usePages } from '../usePages';

type Entry = {
  id: number;
  action: string;
  actorId: number;
  actorEmail: string | null;
  targetId: number;
  createdAt: string;
};

const actions: Record<string, string> = {
  'item.created': 'ضاف صنف',
  'item.updated': 'عدّل صنف',
  'item.deleted': 'محى صنف',
  'item.image': 'غيّر صورة صنف',
  'item.image.deleted': 'شال صورة صنف',
  'order.status=PAID': 'قبض حق طلب',
  'order.status=DELIVERED': 'سلّم طلب',
  'order.status=CANCELLED': 'لغى طلب',
  'area.created': 'ضاف منطقة توصيل',
  'area.updated': 'عدّل منطقة توصيل',
  'area.deleted': 'شال منطقة توصيل',
  'shop.settings': 'غيّر الدوام أو الدولار أو الواتساب',
  'contact.deleted': 'محى رسالة',
  'account.deleted': 'محى حسابه',
  'user.added': 'ضاف موظف',
  login: 'فات على حسابه',
  'login.failed': 'محاولة دخول غلط',
  'password.changed': 'غيّر كلمة السر',
  'password.reset': 'عمل كلمة سر جديدة',
  'email.changed': 'غيّر الإيميل',
  '2fa.enabled': 'شغّل التحقق بخطوتين',
  '2fa.disabled': 'طفّى التحقق بخطوتين',
};

// Who did what, newest first
export function AuditLog() {
  const [error, setError] = useState('');
  const { items, loading, page, hasMore, setPage } = usePages<Entry>('users/audit', setError);
  return (
    <>
      <Result error={error} />
      {loading && <p aria-busy="true">عم نجيب السجل...</p>}
      <ul className="list log">
        {items.map((entry) => (
          <li key={entry.id}>
            <span>{time(entry.createdAt)}</span>
            <bdi>{entry.actorEmail ?? (entry.actorId ? `حساب ${entry.actorId}` : 'الزبون')}</bdi>
            <span>
              {actions[entry.action] ?? <bdi>{entry.action}</bdi>} (رقم {entry.targetId})
            </span>
          </li>
        ))}
      </ul>
      <Pager page={page} hasMore={hasMore} setPage={setPage} />
    </>
  );
}
