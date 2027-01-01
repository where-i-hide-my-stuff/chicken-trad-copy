import { useState } from 'react';
import { branches } from '../brand';
import { categories, picture, type Item } from '../menu';
import { amount } from '../money';
import { go, Link, useHeading } from '../router';
import { maxNote, maxQuantity, useStore } from '../store';
import { CartTicket } from '../ui/CartTicket';
import { Choice } from '../ui/Choice';
import { Field } from '../ui/Field';
import { Minus, Plus } from '../ui/icons';
import { NotFound } from './NotFound';

/** One dish: its size, how many, and a note for the kitchen. The address is short enough to send to a friend */
export function Dish({ id }: { id: number }) {
  const { items, failed } = useStore();
  const item = items?.find((found) => found.id === id);
  const heading = useHeading(item?.name ?? 'المنيو');
  const [wanted, setWanted] = useState(id);
  if (items && !item) return <NotFound />;
  const choices = item?.size
    ? items!.filter(
        (one) => one.name === item.name && one.category === item.category && one.size && one.priceCents !== null,
      )
    : [];
  const chosen = choices.find((one) => one.id === wanted) ?? item;
  // A dish often has one picture for all its sizes
  const shown = [item, ...choices].find((one) => one?.imageVersion);

  return (
    <div className="menu">
      <div className="wrap beside">
        <article className="one">
          {shown && <img src={picture(shown)} alt={shown.name} width="640" height="427" />}
          <h1 {...heading}>{item?.name ?? (failed || 'عم نحمّل...')}</h1>
          {item?.description && <p>{item.description}</p>}
          {item && (
            <Link href={`/menu#${item.category}`} className="more">
              باقي المنيو: {categories[item.category]}
            </Link>
          )}
          {choices.length > 1 && (
            <Choice
              legend="كيف بدك ياه؟"
              name="size"
              value={chosen!.id}
              onChange={setWanted}
              options={choices.map((one) => ({ value: one.id, title: one.size!, text: amount(one.priceCents!) }))}
            />
          )}
          {chosen &&
            (chosen.priceCents === null ? (
              <p>
                السعر والطلب بالتلفون:{' '}
                <a href={`tel:${branches.ABBASIYEH.phones[0].call}`}>
                  <bdi>{branches.ABBASIYEH.phones[0].shown}</bdi>
                </a>
              </p>
            ) : (
              <Pick item={chosen} />
            ))}
        </article>
        <CartTicket />
      </div>
    </div>
  );
}

/** How many and the note. Starts from the cart, so the same form also changes an order */
function Pick({ item }: { item: Item }) {
  const { lines, setQuantity } = useStore();
  const line = lines.find((found) => found.item.id === item.id);
  // What was typed stays when the size changes
  const [count, setCount] = useState<number>();
  const [typed, setTyped] = useState<string>();
  const quantity = count ?? line?.quantity ?? 1;
  const note = typed ?? line?.note ?? '';

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        setQuantity(item, quantity, note);
        go(`/menu#${item.category}`);
      }}
    >
      <Field
        label="ملاحظة للمطبخ"
        name="note"
        hint="متلاً: بلا توم. إذا عندك حساسية دقلنا."
        maxLength={maxNote}
        autoComplete="off"
        value={note}
        onChange={(e) => setTyped(e.target.value)}
      />
      <div className="foot">
        <div className="cell" data-on>
          <button type="button" disabled={quantity === 1} onClick={() => setCount(quantity - 1)}>
            <Minus />
            <span className="sr">نقّص العدد</span>
          </button>
          <span className="what" role="status">
            <b>{quantity}</b>
          </span>
          <button type="button" disabled={quantity === maxQuantity} onClick={() => setCount(quantity + 1)}>
            <Plus />
            <span className="sr">زيد العدد</span>
          </button>
        </div>
        <button className="button">
          {line ? 'احفظ' : 'ضيف'} <strong>{amount(item.priceCents! * quantity)}</strong>
        </button>
      </div>
    </form>
  );
}
