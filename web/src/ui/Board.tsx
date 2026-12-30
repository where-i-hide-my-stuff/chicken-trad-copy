import { Dish, picture } from '../menu';
import { useStore } from '../store';
import { Link } from '../router';
import { Cell } from './Cell';

/** Rows of the printed menu: dish at one side, prices at the other */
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
      <ul className="board waiting" aria-busy="true" aria-label="المنيو عم يحمّل">
        {[0, 1, 2, 3, 4].map((row) => (
          <li key={row}>
            <span />
            <span />
          </li>
        ))}
      </ul>
    );
  return (
    <ul className="board">
      {dishes.map(({ name, description, items }) => (
        <li key={items[0].id} data-many={items.length > 1 || undefined}>
          {items[0].imageVersion && <img src={picture(items[0])} alt="" width="80" height="80" loading="lazy" />}
          <div className="dish">
            <h3>{description ? <Link href={`/menu/${items[0].id}`}>{name}</Link> : name}</h3>
            {description && <p>{description}</p>}
          </div>
          <div className="cells">
            {items.map((item) => (
              <Cell key={item.id} item={item} />
            ))}
          </div>
        </li>
      ))}
    </ul>
  );
}
