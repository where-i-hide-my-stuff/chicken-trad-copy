import { useEffect, useState } from 'react';
import { isStaff } from '../api';
import { branches, brand } from '../brand';
import { useColor } from '../color';
import { useMyOrder } from '../myOrder';
import { Link, usePath } from '../router';
import { useStore } from '../store';
import { Bag, Cross, Lines, Phone } from './icons';
import { Rooster } from './Rooster';

export function Header() {
  const path = usePath();
  const { count, user } = useStore();
  const [open, setOpen] = useState(false);
  const myOrder = useMyOrder();
  const [color, changeColor] = useColor();
  const calm = path === '/checkout';

  useEffect(() => {
    setOpen(false);
  }, [path]);
  useEffect(() => {
    if (!open) return;
    const close = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [open]);

  const pages = [
    ['/menu', 'المنيو'],
    ...(myOrder ? [['/order', 'طلبي']] : []),
    ['/contact', 'فروعنا'],
    ...(isStaff(user) ? [['/staff', 'الإدارة']] : []),
  ];

  return (
    <header className={path === '/' ? 'top sign' : 'top'}>
      <div className="wrap">
        <Link href="/" className="logo">
          <Rooster />
          <span>{brand.name}</span>
        </Link>
        {/* Nothing leads away while someone finishes an order */}
        {!calm && (
          <>
            <nav aria-label="الصفحات" className={open ? 'open' : undefined} id="pages">
              {pages.map(([href, title]) => (
                <Link key={href} href={href} onClick={() => setOpen(false)}>
                  {title}
                </Link>
              ))}
              <a className="call" href={`tel:${branches.ABBASIYEH.phones[0].call}`}>
                <Phone /> <bdi>{branches.ABBASIYEH.phones[0].shown}</bdi>
              </a>
            </nav>
            <Link href="/cart" className="bag">
              <Bag />
              السلة{count > 0 && <b key={count}>{count}</b>}
            </Link>
            <button type="button" className="paint" onClick={changeColor}>
              <i />
              <span className="sr">{color === 'red' ? 'خلّي الموقع أصفر' : 'رجّع الموقع أحمر'}</span>
            </button>
            <button
              type="button"
              className="burger"
              aria-expanded={open}
              aria-controls="pages"
              onClick={() => setOpen(!open)}
            >
              {open ? <Cross /> : <Lines />}
              <span className="sr">{open ? 'سكّر القائمة' : 'افتح القائمة'}</span>
            </button>
          </>
        )}
      </div>
    </header>
  );
}
