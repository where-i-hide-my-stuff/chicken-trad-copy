import { branches, brand, instagram } from '../brand';
import { legal } from '../content';
import { opening } from '../menu';
import { Link } from '../router';
import { useStore } from '../store';
import { Rooster } from './Rooster';

export function Footer() {
  const { shop } = useStore();
  return (
    <footer className="bottom">
      <div className="wrap">
        <div className="who">
          <Rooster />
          <p>
            <strong>{brand.name}</strong>
            {brand.slogan}
          </p>
        </div>
        {Object.values(branches).map((branch) => (
          <div key={branch.name}>
            <h2>فرع {branch.name}</h2>
            <p>{branch.street}</p>
            {branch.phones.map((phone) => (
              <a key={phone.call} href={`tel:${phone.call}`}>
                <bdi>{phone.shown}</bdi>
              </a>
            ))}
          </div>
        ))}
        <nav aria-label="روابط آخر الصفحة">
          <Link href="/menu">المنيو</Link>
          <Link href="/contact">فروعنا</Link>
          <Link href="/about">من نحن</Link>
          <a href={instagram} target="_blank" rel="noreferrer">
            Instagram
          </a>
        </nav>
        <p className="small">
          {shop && <span>كل يوم {opening(shop).hours}</span>}
          {Object.entries(legal).map(([href, { title }]) => (
            <Link key={href} href={href}>
              {title}
            </Link>
          ))}
        </p>
      </div>
    </footer>
  );
}
