import { FormEvent, useState } from 'react';
import { api, ApiError } from '../api';
import { branches, Branch } from '../brand';
import { fullName, opening, Order } from '../menu';
import { dollars, inDollars, money } from '../money';
import { setMyOrder } from '../myOrder';
import { requestId } from '../requestId';
import { go, Link, useHeading } from '../router';
import { useStore } from '../store';
import { Choice } from '../ui/Choice';
import { Field, PhoneField, phoneNumber } from '../ui/Field';
import { Result } from '../ui/Result';
import { Ticket } from '../ui/Ticket';
import { useSend } from '../useSend';

type Details = {
  fulfilment: 'DELIVERY' | 'PICKUP' | null;
  branch: Branch | null;
  customerName: string;
  phone: string;
  address: string;
  note: string;
  paymentMethod: 'CASH' | 'WHISH';
  currency: 'LBP' | 'USD';
};
const blank: Details = {
  fulfilment: null,
  branch: null,
  customerName: '',
  phone: '',
  address: '',
  note: '',
  paymentMethod: 'CASH',
  currency: 'LBP',
};

// The server accepts no more
const maxOrderNote = 500;

// Kept in this tab only, so a reload or a lost connection loses nothing
const draftKey = 'order-draft';
const sentKey = 'order-sent';
function keep(key: string, value: unknown) {
  try {
    sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Without storage the form still works until the page closes
  }
}
function kept<T>(key: string): T | null {
  try {
    return JSON.parse(sessionStorage.getItem(key) ?? 'null') as T | null;
  } catch {
    return null;
  }
}

// The same order sent again keeps its id, so the server cannot save it twice. A changed order gets a new one
function idFor(order: object) {
  const text = JSON.stringify(order);
  const last = kept<{ text: string; id: string }>(sentKey);
  if (last?.text === text) return last.id;
  const id = requestId();
  keep(sentKey, { text, id });
  return id;
}

export function Checkout() {
  const heading = useHeading('إتمام الطلب');
  const { lines, items, shop, failed } = useStore();
  const ready = (items && shop) || failed;

  return (
    <div className="day">
      <div className="wrap checkout">
        <h1 {...heading}>إتمام الطلب</h1>
        {!ready && <p aria-busy="true">لحظة...</p>}
        {ready && failed && <Result error={failed} />}
        {ready && !failed && lines.length === 0 && (
          <div className="empty">
            <p>السلة فاضية، ما في شي ينبعت.</p>
            <Link href="/menu" className="button">
              افتح المنيو
            </Link>
          </div>
        )}
        {ready && !failed && lines.length > 0 && <Form />}
      </div>
    </div>
  );
}

const rows = (lines: ReturnType<typeof useStore>['lines']) =>
  lines.map(({ item, quantity, note }) => ({
    key: item.id,
    name: fullName(item),
    quantity,
    cents: item.priceCents!,
    note,
  }));

function Form() {
  const { lines, subtotal, shop: loaded, area, setArea, empty, settle, reload } = useStore();
  const shop = loaded!;
  const [details, setDetails] = useState<Details>(() => ({ ...blank, ...kept<Details>(draftKey) }));
  const { busy, error, setError, send } = useSend();
  // No answer came: the order may have arrived
  const [unsure, setUnsure] = useState(false);

  const change = (part: Partial<Details>) =>
    setDetails((before) => {
      const next = { ...before, ...part };
      keep(draftKey, next);
      return next;
    });

  const delivery = details.fulfilment === 'DELIVERY';
  const pickup = details.fulfilment === 'PICKUP';
  const currency = shop.usdRate ? details.currency : 'LBP';
  const total = subtotal + (delivery ? (area?.feeCents ?? 0) : 0);

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!e.currentTarget.checkValidity()) return setError('في خانة ناقصة أو مش صح. شوف يلي بالأحمر.');
    // The order has one note: the notes of the dishes come first, each with its dish
    const note = [
      ...lines.filter((line) => line.note).map((line) => `${fullName(line.item)}: ${line.note}`),
      details.note.trim(),
    ]
      .filter(Boolean)
      .join('، ');
    if (note.length > maxOrderNote) return setError('الملاحظات طويلة كتير. قصّرها شوي، أو خبرنا ياها عالتلفون.');
    const order = {
      fulfilment: details.fulfilment,
      ...(delivery ? { areaId: area?.id, address: details.address.trim() } : { branch: details.branch }),
      customerName: details.customerName.trim(),
      phone: phoneNumber(details.phone),
      note,
      paymentMethod: details.paymentMethod,
      currency,
      lines: lines.map(({ item, quantity }) => ({ itemId: item.id, quantity })),
      expectedTotalCents: total,
    };
    setUnsure(false);
    send(
      async () => {
        const id = idFor(order);
        await api<Order>('orders', 'POST', { ...order, requestId: id });
        setMyOrder(id);
        sessionStorage.removeItem(draftKey);
        sessionStorage.removeItem(sentKey);
        empty();
        go('/order?new', true);
      },
      (failure) => {
        const { status } = failure as ApiError;
        setUnsure(status === 0 || status >= 500);
        // Closed, a new price or a removed area: show what is true now
        if (status === 409 || status === 400) {
          settle();
          void reload();
        }
      },
    );
  }

  return (
    <form className="beside" onSubmit={submit} noValidate>
      <div className="panel">
        <Choice
          legend="كيف بدك الأكل؟"
          name="fulfilment"
          value={details.fulfilment}
          onChange={(fulfilment) => change({ fulfilment })}
          options={[
            {
              value: 'DELIVERY',
              title: 'دليفري',
              text: shop.areas.length ? 'لباب بيتك' : `دق على ${branches.ABBASIYEH.phones[0].shown}`,
              disabled: !shop.areas.length,
            },
            { value: 'PICKUP', title: 'استلام من الفرع', text: 'بلا أجرة توصيل' },
          ]}
        />
        {delivery && (
          <>
            <Choice
              legend="وين منوصّل؟"
              name="area"
              value={area?.id ?? null}
              onChange={setArea}
              options={shop.areas.map(({ id, name, feeCents }) => ({
                value: id,
                title: name,
                text: feeCents ? money(feeCents) : 'بلا أجرة',
              }))}
            />
            <Field
              label="العنوان"
              name="address"
              autoComplete="street-address"
              hint="الشارع، البناية، الطابق، وشي معروف حدك"
              maxLength={300}
              required
              value={details.address}
              onChange={(e) => change({ address: e.target.value })}
            />
          </>
        )}
        {pickup && (
          <Choice
            legend="من أي فرع؟"
            name="branch"
            value={details.branch}
            onChange={(branch) => change({ branch })}
            options={(Object.keys(branches) as Branch[]).map((key) => ({
              value: key,
              title: branches[key].name,
              text: branches[key].street,
            }))}
          />
        )}
        <Field
          label="الاسم"
          name="customerName"
          autoComplete="name"
          maxLength={100}
          required
          value={details.customerName}
          onChange={(e) => change({ customerName: e.target.value })}
        />
        <PhoneField
          hint="مندق عليه إذا في سؤال عن الطلب"
          value={details.phone}
          onChange={(e) => change({ phone: e.target.value })}
        />
        <Field
          label="ملاحظة"
          name="note"
          rows={2}
          hint="متلاً: بلا بصل"
          maxLength={maxOrderNote}
          value={details.note}
          onChange={(e) => change({ note: e.target.value })}
        />
        <Choice
          legend="كيف بتدفع وقت الاستلام؟"
          name="paymentMethod"
          value={details.paymentMethod}
          onChange={(paymentMethod) => change({ paymentMethod })}
          options={[
            { value: 'CASH', title: 'كاش' },
            { value: 'WHISH', title: 'Whish' },
          ]}
        />
        {shop.usdRate && (
          <Choice
            legend="بأي عملة؟"
            name="currency"
            value={currency}
            onChange={(next) => change({ currency: next })}
            options={[
              { value: 'LBP', title: 'ليرة لبنانية' },
              { value: 'USD', title: 'دولار', text: `على سعر ${shop.usdRate.toLocaleString('en')}` },
            ]}
          />
        )}
      </div>
      <Ticket
        live
        title="طلبك"
        rows={rows(lines)}
        fee={
          delivery && area
            ? { name: `توصيل ${area.name}`, cents: area.feeCents }
            : pickup
              ? { name: 'استلام من الفرع', cents: 0 }
              : undefined
        }
        total={total}
        extra={currency === 'USD' ? dollars(inDollars(total, shop.usdRate!)) : undefined}
      >
        <Link href="/cart" className="more">
          عدّل السلة
        </Link>
        <Result error={error} />
        {unsure && (
          <p className="message">يمكن الطلب وصلنا. فيك تكبس الزر مرة تانية بلا خوف، نفس الطلب ما بينحفظ مرتين.</p>
        )}
        {shop.open ? (
          <button className="button wide" disabled={busy}>
            {busy ? 'عم ينبعت...' : 'ابعت الطلب'}
          </button>
        ) : (
          <p className="message">مسكّرين هلّق. منستلم طلبات {opening(shop).hours}. السلة بتضل محفوظة.</p>
        )}
        <p className="hint">ما بتدفع شي هلّق. بتدفع وقت الاستلام.</p>
      </Ticket>
    </form>
  );
}
