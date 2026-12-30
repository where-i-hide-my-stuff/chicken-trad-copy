import { branches } from '../brand';
import { categories, picture } from '../menu';
import { Link, useHeading } from '../router';
import { useStore } from '../store';
import { Cell } from '../ui/Cell';
import { CartTicket } from '../ui/CartTicket';
import { NotFound } from './NotFound';

/** One dish with all its choices. The address is short enough to send to a friend */
export function Dish({ id }: { id: number }) {
  const { items, failed } = useStore();
  const item = items?.find((found) => found.id === id);
  const heading = useHeading(item?.name ?? 'المنيو');
  if (items && !item) return <NotFound />;
  const choices = item?.size
    ? items!.filter((one) => one.name === item.name && one.category === item.category && one.size)
    : [item!];

  return (
    <div className="menu">
      <div className="wrap beside">
        <article className="frame one">
          <h1 {...heading}>{item?.name ?? (failed || 'عم نحمّل...')}</h1>
          {item && (
            <>
              {item.imageVersion && <img src={picture(item)} alt={item.name} width="600" height="600" />}
              {item.description && <p>{item.description}</p>}
              {item.priceCents === null ? (
                <p>
                  السعر والطلب بالتلفون:{' '}
                  <a href={`tel:${branches.ABBASIYEH.phones[0].call}`}>
                    <bdi>{branches.ABBASIYEH.phones[0].shown}</bdi>
                  </a>
                </p>
              ) : (
                <div className="cells">
                  {choices
                    .filter((one) => one.priceCents !== null)
                    .map((one) => (
                      <Cell key={one.id} item={one} />
                    ))}
                </div>
              )}
              <Link href={`/menu#${item.category}`} className="more">
                باقي المنيو: {categories[item.category]}
              </Link>
            </>
          )}
        </article>
        <CartTicket />
      </div>
    </div>
  );
}
