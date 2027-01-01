import { ReactNode } from 'react';
import { amount, money } from '../money';
import { Rooster } from './Rooster';

type Row = { key: number; name: string; quantity: number; cents: number; note?: string };
type Props = {
  title: string;
  rows: Row[];
  /** undefined: not known yet, so it is not in the total */
  fee?: { name: string; cents: number };
  total: number;
  /** The total in the currency the customer pays with */
  extra?: string;
  /** Under the total: buttons, notes */
  children?: ReactNode;
  /** Read out when it changes. Only one on a page */
  live?: boolean;
  empty?: ReactNode;
  heading?: 'h1' | 'h2';
};

/** The paper that adds up: in the menu, the checkout, and later as the order itself */
export function Ticket({ title, rows, fee, total, extra, children, live, empty, heading: Heading = 'h2' }: Props) {
  return (
    <section className="ticket">
      <div className="head">
        <Rooster />
        <Heading>{title}</Heading>
      </div>
      {rows.length === 0 ? (
        <div className="empty">{empty}</div>
      ) : (
        <>
          <ul className="rows">
            {rows.map((row) => (
              <li key={row.key}>
                <span className="count">{row.quantity}×</span>
                <span>
                  {row.name}
                  {row.note && <small className="kitchen">{row.note}</small>}
                </span>
                <span className="sum">{amount(row.cents * row.quantity)}</span>
              </li>
            ))}
            {fee && (
              <li>
                <span className="count" />
                <span>{fee.name}</span>
                <span className="sum">{fee.cents ? amount(fee.cents) : 'بلا أجرة'}</span>
              </li>
            )}
          </ul>
          <p className="total" role={live ? 'status' : undefined}>
            <span>المجموع</span>
            <strong>{money(total)}</strong>
            {extra && <span className="extra">{extra}</span>}
          </p>
        </>
      )}
      {children}
    </section>
  );
}
