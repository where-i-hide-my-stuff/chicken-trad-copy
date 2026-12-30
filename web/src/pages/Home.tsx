import { branches, brand } from '../brand';
import { home } from '../content';
import { categories, categoryKeys, opening, sections } from '../menu';
import { Link, useHeading } from '../router';
import { useStore } from '../store';
import { Board } from '../ui/Board';
import { CartTicket } from '../ui/CartTicket';
import { food, Phone } from '../ui/icons';
import { Rooster } from '../ui/Rooster';
import { OpenNow } from '../ui/OpenNow';

export function Home() {
  const heading = useHeading(brand.name);
  const { items, shop } = useStore();
  const featured = items?.filter((item) => item.featured && item.priceCents !== null);

  return (
    <>
      <section className="hero sign">
        <div className="wrap">
          <div className="say">
            <h1 {...heading}>{home.title}</h1>
            <p>{home.line}</p>
            <Link href="/menu" className="button">
              {home.button}
            </Link>
            <OpenNow />
          </div>
          <div className="badge">
            <Rooster />
          </div>
        </div>
      </section>

      <Kinds />

      <section className="day first" aria-labelledby="board">
        <div className="wrap beside">
          <div className="frame">
            <h2 id="board">{home.board}</h2>
            <Board
              dishes={featured?.map((item) => ({ name: item.name, description: item.description, items: [item] }))}
            />
            <Link href="/menu" className="more">
              {home.all}
            </Link>
          </div>
          <CartTicket />
        </div>
      </section>

      <section className="day" aria-labelledby="doors">
        <div className="wrap">
          <h2 id="doors">{home.branches}</h2>
          <Doors />
        </div>
      </section>

      <section className="sign last">
        <div className="wrap">
          <Rooster />
          <h2>{brand.slogan}</h2>
          <Link href="/menu" className="button">
            {home.button}
          </Link>
          {shop && <p>كل يوم {opening(shop).hours}</p>}
        </div>
      </section>
    </>
  );
}

/** Every part of the menu, one press away */
function Kinds() {
  const { items } = useStore();
  const kinds = items ? sections(items).map(({ category }) => category) : categoryKeys.slice(0, 9);
  return (
    <nav className="wrap kinds" aria-label="أقسام المنيو">
      <ul>
        {kinds.map((category) => {
          const Icon = food[category];
          return (
            <li key={category}>
              <Link href={`/menu#${category}`}>
                <Icon />
                {categories[category]}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** The two branches, each as a door with the numbers to call */
export function Doors() {
  return (
    <div className="doors">
      {Object.values(branches).map((branch) => (
        <article key={branch.name} className="frame">
          <h3>{branch.name}</h3>
          <p>{branch.street}</p>
          {branch.phones.map((phone) => (
            <a key={phone.call} href={`tel:${phone.call}`}>
              <Phone />
              <bdi>{phone.shown}</bdi>
              <span className="sr">دق على فرع {branch.name}</span>
            </a>
          ))}
        </article>
      ))}
    </div>
  );
}
