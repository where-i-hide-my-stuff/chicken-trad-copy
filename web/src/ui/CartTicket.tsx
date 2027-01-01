import { fullName } from '../menu';
import { money } from '../money';
import { Link } from '../router';
import { useStore } from '../store';
import { Ticket } from './Ticket';

/** The cart as it fills up, beside the menu. Choosing a place adds its delivery fee */
export function CartTicket() {
  const { lines, subtotal, shop, area, setArea } = useStore();
  const areas = shop?.areas ?? [];
  return (
    <Ticket
      live
      title="طلبك"
      rows={lines.map(({ item, quantity, note }) => ({
        key: item.id,
        name: fullName(item),
        quantity,
        cents: item.priceCents!,
        note,
      }))}
      fee={area ? { name: `توصيل ${area.name}`, cents: area.feeCents } : undefined}
      total={subtotal + (area?.feeCents ?? 0)}
      empty={
        <p>
          اكبس <b>+</b> عند أي صنف، وبيطلع الحساب هون.
        </p>
      }
    >
      {areas.length > 0 && (
        <fieldset className="chips">
          <legend>وين منوصّل؟</legend>
          {areas.map((one) => (
            <label key={one.id}>
              <input type="radio" name="ticket-area" checked={area?.id === one.id} onChange={() => setArea(one.id)} />
              <span>
                {one.name} <small>{one.feeCents ? money(one.feeCents) : 'بلا أجرة'}</small>
              </span>
            </label>
          ))}
        </fieldset>
      )}
      {lines.length > 0 && (
        <Link href="/cart" className="button wide">
          كمّل الطلب
        </Link>
      )}
    </Ticket>
  );
}
