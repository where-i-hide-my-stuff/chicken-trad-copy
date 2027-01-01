import { branches, brand, type Branch } from './brand';
import { fullName, type Order, type Shop } from './menu';
import { dollars, money } from './money';
import type { Line } from './store';

const payment = { CASH: 'كاش', WHISH: 'Whish', TRANSFER: 'تحويل' };
export const paymentText = (order: Order) =>
  `${payment[order.paymentMethod]}${order.currency === 'USD' ? '، بالدولار' : ''}`;

/** The branch that handles the order answers. Deliveries belong to العباسية. If it has no number, the other one */
export function restaurantNumber(order: Pick<Order, 'branch'>, shop: Shop) {
  const { whatsappMaarakeh: maarakeh, whatsappAbbasiyeh: abbasiyeh } = shop;
  return order.branch === 'MAARAKEH' ? (maarakeh ?? abbasiyeh) : (abbasiyeh ?? maarakeh);
}

export function orderMessage(order: Order) {
  const rows = [
    `مرحبا ${brand.name}، هيدا طلبي رقم ${order.id}:`,
    ...order.lines.map((line) => `${line.quantity} × ${line.name}: ${money(line.priceCents * line.quantity)}`),
    order.fulfilment === 'DELIVERY'
      ? `دليفري${order.areaName ? ` عـ${order.areaName}` : ''}: ${money(order.deliveryFeeCents)}`
      : `استلام من فرع ${branches[order.branch!].name}`,
    `المجموع: ${money(order.totalCents)}${order.totalUsdCents === null ? '' : ` (${dollars(order.totalUsdCents)})`}`,
    `الدفع: ${paymentText(order)}`,
    `الاسم: ${order.customerName}`,
    `التلفون: ${order.phone}`,
    order.address && `العنوان: ${order.address}`,
    order.note && `ملاحظة: ${order.note}`,
  ];
  return rows.filter(Boolean).join('\n');
}

export type Where = { fulfilment: Order['fulfilment'] | null; branch: Branch | null; address: string };

/** For the test version, where the order exists only in this message. Its prices can be old, so the restaurant confirms */
export function cartMessage(lines: Line[], subtotal: number, where: Where) {
  const pickup = where.fulfilment === 'PICKUP' && where.branch;
  return [
    `مرحبا ${brand.name}، بدي أطلب:`,
    ...lines.map(
      ({ item, quantity, note }) =>
        `${quantity} × ${fullName(item)}: ${money(item.priceCents! * quantity)}${note ? `\n   ملاحظة: ${note}` : ''}`,
    ),
    pickup ? `استلام من فرع ${branches[pickup].name}` : `دليفري، العنوان: ${where.address.trim().replace(/\s+/g, ' ')}`,
    `${pickup ? 'المجموع' : 'المجموع بلا توصيل'}: ${money(subtotal)}`,
    'ناطر تأكيدكم للسعر النهائي.',
  ].join('\n');
}

export const whatsappLink = (number: string, text: string) =>
  `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
