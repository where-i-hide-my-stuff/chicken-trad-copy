import { Dish, picture } from '../menu';
import { amount } from '../money';
import { useStore } from '../store';
import { Link } from '../router';
import { Cell } from './Cell';

/** Dishes with a picture are cards. The others are rows, as on the printed menu */
export function Board({ dishes }: { dishes?: Dish[] }) {
  const { failed, reload } = useStore();
  if (failed)
    return (
      <div className="failed" role="alert">
        <p>{failed}</p>
        <button type="button" className="button second" onClick={() => void reload()}>
          جرّب مرة تانية
        </button>
      </div>
    );
  if (!dishes)
    return (
      <ul className="cards waiting" aria-busy="true" aria-label="المنيو عم يحمّل">
        {[0, 1, 2, 3].map((card) => (
          <li key={card}>
            <span />
            <span />
          </li>
        ))}
      </ul>
    );
  const cards = dishes.filter(({ items }) => items[0].imageVersion);
  const rows = dishes.filter(({ items }) => !items[0].imageVersion);
  return (
    <>
      {cards.length > 0 && (
        <ul className="cards">
          {cards.map((dish) => (
            <Card key={dish.items[0].id} dish={dish} />
          ))}
        </ul>
      )}
      {rows.length > 0 && <Rows dishes={rows} />}
    </>
  );
}

function Card({ dish: { name, description, items } }: { dish: Dish }) {
  const [item] = items;
  const one = items.length === 1;
  const href = `/menu/${item.id}`;
  return (
    <li>
      <div className="photo">
        {/* The name below is the same link, so this one is only for the finger */}
        <Link href={href} tabIndex={-1} aria-hidden="true">
          <img src={picture(item)} alt="" width="320" height="213" loading="lazy" />
        </Link>
        {one && <Cell item={item} />}
      </div>
      <h3>
        <Link href={href}>{name}</Link>
      </h3>
      {(description || (one && item.size)) && <p>{description ?? item.size}</p>}
      {one ? (
        <span className="price">{amount(item.priceCents!)}</span>
      ) : (
        <div className="cells">
          {items.map((choice) => (
            <Cell key={choice.id} item={choice} />
          ))}
        </div>
      )}
    </li>
  );
}

function Rows({ dishes }: { dishes: Dish[] }) {
  // Two sizes for all, such as سندويش and وجبة: each gets one column, and its name is written once
  const sizes = [...new Set(dishes.flatMap(({ items }) => items.map(({ size }) => size)))];
  const columns = dishes.length > 2 && sizes.length === 2 && !sizes.includes(null);
  return (
    <div className={columns ? 'board columns' : 'board'}>
      {columns && (
        // Every button says its own size to screen readers
        <p className="sizes" aria-hidden="true">
          {sizes.map((size) => (
            <span key={size}>{size}</span>
          ))}
        </p>
      )}
      <ul>
        {dishes.map(({ name, description, items }) => (
          <li key={items[0].id}>
            <div className="dish">
              <h3>
                <Link href={`/menu/${items[0].id}`}>{name}</Link>
              </h3>
              {description && <p>{description}</p>}
            </div>
            <div className="cells">
              {columns
                ? sizes.map((size) => {
                    const item = items.find((found) => found.size === size);
                    return item ? <Cell key={size} item={item} /> : <span key={size} />;
                  })
                : items.map((item) => <Cell key={item.id} item={item} />)}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
