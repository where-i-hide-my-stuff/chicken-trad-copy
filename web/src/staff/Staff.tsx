import { isStaff } from '../api';
import { Link, useHeading, usePath } from '../router';
import { useStore } from '../store';
import { SignIn } from '../account/SignIn';
import { Account } from './Account';
import { AuditLog } from './AuditLog';
import { Items } from './Items';
import { Messages } from './Messages';
import { Orders } from './Orders';
import { ShopSettings } from './ShopSettings';
import { Users } from './Users';

const pages = [
  { path: '/staff', title: 'الطلبات', admin: false, content: Orders },
  { path: '/staff/menu', title: 'المنيو', admin: true, content: Items },
  { path: '/staff/shop', title: 'التوصيل والدوام', admin: true, content: ShopSettings },
  { path: '/staff/messages', title: 'الرسائل', admin: false, content: Messages },
  { path: '/staff/users', title: 'الحسابات', admin: true, content: Users },
  { path: '/staff/log', title: 'السجل', admin: true, content: AuditLog },
  { path: '/staff/account', title: 'حسابي', admin: false, content: Account },
];

export default function Staff() {
  const { user, userKnown } = useStore();
  const path = usePath();
  const mine = pages.filter((page) => !page.admin || user?.role === 'ADMIN');
  const page = mine.find((one) => one.path === path);
  // The server checks every request too: this only decides what is worth showing
  const allowed = isStaff(user);
  // Two-factor login is turned on here, so this page opens without it
  const own = !!user && path === '/staff/account';

  return (
    <div className="day staff">
      <div className="wrap">
        {allowed && (
          <nav aria-label="الإدارة">
            {mine.map((one) => (
              <Link key={one.path} href={one.path}>
                {one.title}
              </Link>
            ))}
          </nav>
        )}
        {/* The key gives each page its own heading, so the focus moves */}
        <Title key={path} title={allowed || own ? (page?.title ?? 'الصفحة مش موجودة') : 'الإدارة'} />
        {!userKnown && <p aria-busy="true">لحظة...</p>}
        {userKnown && !user && (
          <div className="panel narrow">
            <SignIn />
          </div>
        )}
        {user && !allowed && !own && (
          <p className="message">
            {user.needsTwoFactor ? (
              <>
                لازم <Link href="/staff/account">تشغّل التحقق بخطوتين</Link> لتفتح الإدارة.
              </>
            ) : (
              <>
                هالصفحة لموظفين المطعم. <Link href="/">رجاع عالصفحة الأولى</Link>
              </>
            )}
          </p>
        )}
        {(allowed || own) && page && <page.content />}
      </div>
    </div>
  );
}

function Title({ title }: { title: string }) {
  return <h1 {...useHeading(title)}>{title}</h1>;
}
