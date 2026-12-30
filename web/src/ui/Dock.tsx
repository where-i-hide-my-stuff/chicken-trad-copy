import { money } from '../money';
import { Link, usePath } from '../router';
import { useStore } from '../store';
import { Bag, Cutlery, House, Person, Phone } from './icons';

/** The bar under the thumb on phones. With food in the cart, it shows how much and the total */
export function Dock() {
  const path = usePath();
  const { count, subtotal } = useStore();
  // Nothing leads away while someone finishes an order, and the staff have their own tabs
  if (path === '/checkout' || path.startsWith('/staff')) return null;
  return (
    <nav className="dock" aria-label="تنقّل سريع">
      <Link href="/">
        <House />
        الرئيسية
      </Link>
      <Link href="/menu">
        <Cutlery />
        المنيو
      </Link>
      <Link href="/cart" className={count ? 'full' : undefined}>
        {count ? (
          <>
            <span className="n" key={count}>
              {count}
            </span>
            <span>السلة</span>
            <strong style={{ gridColumn: '1 / -1' }}>{money(subtotal)}</strong>
          </>
        ) : (
          <>
            <Bag />
            السلة
          </>
        )}
      </Link>
      {import.meta.env.MODE !== 'static' ? (
        <Link href="/account">
          <Person />
          حسابي
        </Link>
      ) : (
        <Link href="/contact">
          <Phone />
          فروعنا
        </Link>
      )}
    </nav>
  );
}
