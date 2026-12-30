import { fullName } from '../menu';
import { amount, money } from '../money';
import { go, Link, useHeading } from '../router';
import { useStore } from '../store';
import { Cell } from '../ui/Cell';
import { OpenNow } from '../ui/OpenNow';
import { Rooster } from '../ui/Rooster';
import { SendOrder } from '../ui/SendOrder';

export function Cart() {
  const heading = useHeading('السلة');
  const { items, lines, subtotal, gone, changedPrice, settle, failed, reload } = useStore();

  return (
    <div className="day">
      <div className="wrap narrow">
        <section className="ticket">
          <div className="head">
            <Rooster />
            <h1 {...heading}>السلة</h1>
          </div>
          {failed && (
            <div role="alert" className="message bad">
              <p>{failed}</p>
              <button type="button" className="button second" onClick={() => void reload()}>
                جرّب مرة تانية
              </button>
            </div>
          )}
          {!items && !failed && <p aria-busy="true">عم نجيب الأسعار...</p>}
          {(gone > 0 || changedPrice.length > 0) && (
            <div role="status" className="message">
              {gone > 0 && <p>في صنف كان بالسلة وما عاد متوفر. شلناه من الحساب.</p>}
              {changedPrice.length > 0 && <p>تغيّر سعر: {changedPrice.map(fullName).join('، ')}. هيدا السعر الجديد.</p>}
              <button type="button" className="button second" onClick={settle}>
                ماشي
              </button>
            </div>
          )}
          {items && lines.length === 0 && (
            <div className="empty">
              <p>السلة فاضية. شو جايي عبالك؟</p>
              <Link href="/menu" className="button">
                افتح المنيو
              </Link>
            </div>
          )}
          {lines.length > 0 && (
            <>
              <ul className="edit">
                {lines.map(({ item, quantity }) => (
                  <li key={item.id}>
                    <span className="name">
                      {fullName(item)}
                      <small>{amount(item.priceCents!)} للواحد</small>
                    </span>
                    <Cell item={{ ...item, size: null }} />
                    <span className="sum">{amount(item.priceCents! * quantity)}</span>
                  </li>
                ))}
              </ul>
              <p className="total" role="status">
                <span>المجموع بلا توصيل</span>
                <strong>{money(subtotal)}</strong>
              </p>
              <OpenNow />
              {import.meta.env.MODE === 'static' ? (
                <SendOrder />
              ) : (
                <button
                  type="button"
                  className="button wide"
                  onClick={() => {
                    settle();
                    go('/checkout');
                  }}
                >
                  كمّل: دليفري أو استلام
                </button>
              )}
              <Link href="/menu" className="more">
                ضيف شي تاني
              </Link>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
