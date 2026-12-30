import { about } from '../content';
import { Link, useHeading } from '../router';
import { Rooster } from '../ui/Rooster';
import { Doors } from './Home';

export function About() {
  const heading = useHeading(about.title);
  return (
    <>
      <div className="day">
        <article className="wrap text about">
          <Rooster />
          <h1 {...heading}>{about.title}</h1>
          <p className="lead">{about.lead}</p>
          {about.parts.map(([title, text]) => (
            <section key={title}>
              <h2>{title}</h2>
              <p>{text}</p>
            </section>
          ))}
          <Link href="/menu" className="button">
            شوف المنيو
          </Link>
        </article>
      </div>
      <section className="day">
        <div className="wrap">
          <h2>وين بتلاقينا</h2>
          <Doors />
        </div>
      </section>
    </>
  );
}
