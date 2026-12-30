import { useCallback, useEffect, useState } from 'react';
import { api, ApiError } from '../api';
import { branches } from '../brand';
import type { Order } from '../menu';
import { dollars } from '../money';
import { setMyOrder, useMyOrder } from '../myOrder';
import { Link, useHeading } from '../router';
import { useStore } from '../store';
import { Confirm } from '../ui/Confirm';
import { Chat, Phone } from '../ui/icons';
import { Result } from '../ui/Result';
import { Ticket } from '../ui/Ticket';
import { useSend } from '../useSend';
import { orderMessage, paymentText, restaurantNumber, whatsappLink } from '../whatsapp';
import { Status, time } from '../account/OrderStatus';

/** The last order of this browser: the confirmation right after sending it, and later the place to follow it */
export function OrderPage() {
  const { shop } = useStore();
  const [order, setOrder] = useState<Order | null>(null);
  const { busy, error, setError, done, send } = useSend();
  const isNew = new URLSearchParams(location.search).has('new');
  const key = useMyOrder();
  const heading = useHeading('طلبي');

  const load = useCallback(
    () =>
      api<Order>('orders/mine', 'POST', { requestId: key })
        .then(setOrder)
        .catch((e: ApiError) => (e.status === 404 ? setMyOrder('') : setError(e.message))),
    [key, setError],
  );
  useEffect(() => {
    if (key) void load();
  }, [key, load]);

  if (!key)
    return (
      <div className="day">
        <div className="wrap narrow">
          <h1 {...heading}>طلبي</h1>
          <p>ما في طلب من هالمتصفح. إذا بعتت طلب من تلفون تاني، افتحه من هونيك.</p>
          <Link href="/menu" className="button">
            افتح المنيو
          </Link>
        </div>
      </div>
    );

  const number = order && shop && restaurantNumber(order, shop);
  const branch = branches[order?.branch ?? 'ABBASIYEH'];
  const cancel = () =>
    send(async () => {
      setOrder(await api<Order>('orders/mine/cancel', 'POST', { requestId: key }));
      return 'التغى الطلب.';
    });

  return (
    <div className="day">
      <div className="wrap narrow">
        <h1 {...heading}>{isNew && order?.status === 'NEW' ? 'وصل طلبك!' : 'طلبي'}</h1>
        {!order && !error && <p aria-busy="true">لحظة...</p>}
        {!order && <Result error={error} />}
        {order && (
          <>
            {order.status === 'NEW' && (
              <div className="next">
                {number ? (
                  <>
                    <p>
                      الطلب محفوظ عنا برقم <b>{order.id}</b>. ابعته عالواتساب كمان، والمطعم بيرد عليك هونيك.
                    </p>
                    <a
                      className="button wide"
                      href={whatsappLink(number, orderMessage(order))}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <Chat /> ابعت الطلب عالواتساب
                    </a>
                  </>
                ) : (
                  <p>
                    الطلب محفوظ عند المطعم برقم <b>{order.id}</b>. إذا في سؤال مندقلك.
                  </p>
                )}
                <a className="button second wide" href={`tel:${branch.phones[0].call}`}>
                  <Phone /> دق على فرع {branch.name}
                </a>
              </div>
            )}
            <Ticket
              title={`طلب رقم ${order.id}`}
              rows={order.lines.map((line) => ({ ...line, key: line.id, cents: line.priceCents }))}
              fee={
                order.fulfilment === 'DELIVERY'
                  ? { name: `توصيل ${order.areaName ?? ''}`, cents: order.deliveryFeeCents }
                  : { name: `استلام من ${branch.name}`, cents: 0 }
              }
              total={order.totalCents}
              extra={order.totalUsdCents === null ? undefined : dollars(order.totalUsdCents)}
            >
              <dl className="facts">
                <dt>وين صار</dt>
                <dd>
                  <Status status={order.status} />
                </dd>
                <dt>انبعت</dt>
                <dd>{time(order.createdAt)}</dd>
                <dt>الدفع</dt>
                <dd>{paymentText(order)}</dd>
                {order.address && (
                  <>
                    <dt>لوين</dt>
                    <dd>{order.address}</dd>
                  </>
                )}
                {order.note && (
                  <>
                    <dt>ملاحظة</dt>
                    <dd>{order.note}</dd>
                  </>
                )}
              </dl>
              <Result error={error} done={done} />
              {order.status === 'NEW' && (
                <Confirm
                  danger
                  label="الغي الطلب"
                  question="بدك تلغي هالطلب؟"
                  yes="إي، الغيه"
                  disabled={busy}
                  onYes={cancel}
                />
              )}
            </Ticket>
            <Link href="/menu" className="more">
              رجاع عالمنيو
            </Link>
          </>
        )}
      </div>
    </div>
  );
}
