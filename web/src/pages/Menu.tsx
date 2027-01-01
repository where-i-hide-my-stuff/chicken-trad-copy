import { useEffect, useRef, useState } from 'react';
import { branches } from '../brand';
import { categories, sections, sameText } from '../menu';
import { useHeading } from '../router';
import { useStore } from '../store';
import { Board } from '../ui/Board';
import { CartTicket } from '../ui/CartTicket';
import { Search } from '../ui/icons';
import { OpenNow } from '../ui/OpenNow';

export function Menu() {
  const heading = useHeading('المنيو والأسعار');
  const { items } = useStore();
  const [wanted, setWanted] = useState('');
  const words = sameText(wanted).split(' ').filter(Boolean);
  const found = items?.filter((item) => {
    const text = sameText(`${item.name} ${item.description ?? ''} ${item.size ?? ''} ${categories[item.category]}`);
    return words.every((word) => text.includes(word));
  });
  const parts = found ? sections(found) : [];
  const [here, setHere] = useState('');
  const strip = useRef<HTMLElement>(null);
  const loaded = Boolean(items?.length);
  const landed = useRef(false);

  // Marks the part of the menu on the screen. Without the observer the links still work
  useEffect(() => {
    if (!loaded || !('IntersectionObserver' in window)) return;
    const seen = new IntersectionObserver(
      (entries) => entries.forEach((entry) => entry.isIntersecting && setHere(entry.target.id)),
      { rootMargin: '-25% 0px -70% 0px' },
    );
    document.querySelectorAll('.part').forEach((part) => seen.observe(part));
    // The items came after the page opened, so the browser could not find the place itself
    if (location.hash && !landed.current)
      document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: 'instant' });
    landed.current = true;
    return () => seen.disconnect();
  }, [loaded, wanted]);

  useEffect(() => {
    const [box, link] = [strip.current, strip.current?.querySelector<HTMLElement>('[aria-current]')];
    // Only the strip moves, never the page. Not smoothly: that would stop the page on its way to a part
    if (box && link) box.scrollTo?.({ left: link.offsetLeft - (box.clientWidth - link.offsetWidth) / 2 });
  }, [here]);

  return (
    <div className="menu">
      <div className="wrap menu-top">
        <h1 className="sr" {...heading}>
          المنيو
        </h1>
        <label className="search">
          <span className="sr">دوّر بالمنيو</span>
          <Search />
          <input
            type="search"
            placeholder="دوّر على أكلة"
            maxLength={60}
            value={wanted}
            onChange={(e) => setWanted(e.target.value)}
          />
        </label>
        <div className="facts-line">
          <OpenNow />
          <p>الأسعار بالليرة اللبنانية</p>
        </div>
      </div>
      <div className="wrap shelf">
        {/* The empty strip keeps the place, so the menu does not jump when it arrives */}
        {!loaded && <div className="strip" />}
        {loaded && (
          <nav className="strip" aria-label="أقسام المنيو" ref={strip}>
            {parts.map(({ category }) => (
              <a key={category} href={`#${category}`} aria-current={here === category || undefined}>
                {categories[category]}
              </a>
            ))}
          </nav>
        )}
        <div className="parts">
          {!loaded && (
            <div className="coming">
              <Board dishes={items ? [] : undefined} />
              {items && <p>المنيو فاضي هلّق. دقلنا ومنقلك شو في.</p>}
            </div>
          )}
          {loaded && parts.length === 0 && (
            <div className="none" role="status">
              <p>ما لقينا «{wanted.trim()}» بالمنيو.</p>
              <button type="button" className="button second" onClick={() => setWanted('')}>
                شوف المنيو كلّه
              </button>
            </div>
          )}
          {parts.map(({ category, dishes, noPrice }) => (
            <section key={category} id={category} className="part" aria-labelledby={`${category}-title`}>
              <h2 id={`${category}-title`}>{categories[category]}</h2>
              {dishes.length > 0 && <Board dishes={dishes} />}
              {noPrice.length > 0 && (
                <div className="ask">
                  <p>
                    السعر والطلب بالتلفون:{' '}
                    <a href={`tel:${branches.ABBASIYEH.phones[0].call}`}>
                      <bdi>{branches.ABBASIYEH.phones[0].shown}</bdi>
                    </a>
                  </p>
                  <ul>
                    {noPrice.map((item) => (
                      <li key={item.id}>
                        <bdi>{item.name}</bdi>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          ))}
        </div>
        <CartTicket />
      </div>
    </div>
  );
}
