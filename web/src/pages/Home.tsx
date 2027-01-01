import { branches, brand } from '../brand';
import { home } from '../content';
import { categories, categoryKeys, picture, sections, type Item } from '../menu';
import { amount } from '../money';
import { Link, useHeading } from '../router';
import { useStore } from '../store';
import { Board } from '../ui/Board';
import { food, Phone } from '../ui/icons';
import { OpenNow } from '../ui/OpenNow';

export function Home() {
  const heading = useHeading(brand.name);
  const { items } = useStore();
  const featured = items?.filter((item) => item.featured && item.priceCents !== null);
  const pictured = featured?.filter((item) => item.imageVersion);
  const first = pictured?.find((item) => item.name === home.dish) ?? pictured?.[0];

  return (
    <div className="home">
      <section className="hero">
        <div className="say sign">
          <h1 {...heading}>{home.title}</h1>
          <p>{home.line}</p>
          <Link href="/menu" className="button">
            {home.button}
          </Link>
          <OpenNow />
        </div>
        <div className="shot">{first && <Shot item={first} />}</div>
      </section>

      <Kinds />

      <section className="wrap" aria-labelledby="board">
        <h2 id="board">{home.board}</h2>
        <Board
          dishes={featured
            ?.filter((item) => item !== first)
            .map((item) => ({ name: item.name, description: item.description, items: [item] }))}
        />
        <Link href="/menu" className="more">
          {home.all}
        </Link>
      </section>

      <section className="wrap" aria-labelledby="doors">
        <h2 id="doors">{home.branches}</h2>
        <Doors />
      </section>
    </div>
  );
}

/** The big picture of the first screen, with the price on it like a sign in the shop */
function Shot({ item }: { item: Item }) {
  return (
    <>
      <img src={picture(item)} alt="" width="640" height="427" fetchPriority="high" />
      <Link href={`/menu/${item.id}`} className="tag">
        {item.name}
        <strong>{amount(item.priceCents!)}</strong>
      </Link>
    </>
  );
}

/** Every part of the menu, one press away. The parts with a picture come first and large */
function Kinds() {
  const { items } = useStore();
  const all = items
    ? sections(items).map(({ category }) => ({
        category,
        cover: items.find((item) => item.category === category && item.imageVersion),
      }))
    : categoryKeys.slice(0, 10).map((category) => ({ category, cover: undefined }));
  const large = all.filter(({ cover }) => cover);
  const small = all.filter(({ cover }) => !cover);
  return (
    <nav className="wrap kinds" aria-labelledby="kinds">
      <h2 id="kinds">{home.kinds}</h2>
      {large.length > 0 && (
        <ul className="large">
          {large.map(({ category, cover }) => (
            <li key={category}>
              <Link href={`/menu#${category}`}>
                <img src={picture(cover!)} alt="" width="320" height="213" loading="lazy" />
                {categories[category]}
              </Link>
            </li>
          ))}
        </ul>
      )}
      {small.length > 0 && (
        <ul className="small-kinds">
          {small.map(({ category }) => {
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
      )}
    </nav>
  );
}

/** The two branches, each as a door with the numbers to call */
export function Doors() {
  return (
    <div className="doors">
      {Object.values(branches).map((branch) => (
        <article key={branch.name}>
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
