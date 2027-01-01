import { lazy, Suspense } from 'react';
import { EmailLink, emailLink } from './account/EmailLink';
import { legal } from './content';
import { About } from './pages/About';
import { Cart } from './pages/Cart';
import { Checkout } from './pages/Checkout';
import { Contact } from './pages/Contact';
import { Dish } from './pages/Dish';
import { Home } from './pages/Home';
import { Legal } from './pages/Legal';
import { Menu } from './pages/Menu';
import { NotFound } from './pages/NotFound';
import { OrderPage } from './pages/OrderPage';
import { usePath } from './router';
import { StoreProvider } from './store';
import { Dock } from './ui/Dock';
import { Footer } from './ui/Footer';
import { Header } from './ui/Header';

// Customers never download the staff screens
const Staff = lazy(() => import('./staff/Staff'));
// These need the server
const online = import.meta.env.MODE !== 'static';

// The server knows the same addresses: api/src/pages/pages.service.ts
function Page({ path }: { path: string }) {
  if (path === '/') {
    const link = emailLink();
    return link ? <EmailLink type={link[1] as 'reset' | 'email'} token={link[2]} /> : <Home />;
  }
  if (path === '/menu') return <Menu />;
  if (path === '/cart') return <Cart />;
  if (online && path === '/checkout') return <Checkout />;
  if (online && path === '/order') return <OrderPage />;
  if (path === '/about') return <About />;
  if (path === '/contact') return <Contact />;
  if (Object.hasOwn(legal, path)) return <Legal path={path as keyof typeof legal} />;
  if (online && /^\/staff(\/[a-z]+)?$/.test(path)) return <Staff />;
  const dish = path.match(/^\/menu\/([1-9]\d{0,9})$/);
  if (dish) return <Dish key={dish[1]} id={Number(dish[1])} />;
  return <NotFound />;
}

export function App() {
  const path = usePath();
  // One key for all staff pages, so their tabs do not load again
  const key = path.startsWith('/staff') ? '/staff' : path;
  return (
    <StoreProvider>
      <a className="skip" href="#main">
        روح دغري عالمحتوى
      </a>
      <Header />
      <main id="main" tabIndex={-1}>
        <Suspense fallback={<p aria-busy="true">لحظة...</p>}>
          <Page key={key} path={path} />
        </Suspense>
      </main>
      {/* Nothing extra under the last step of an order, or under the staff's work */}
      {path !== '/checkout' && !path.startsWith('/staff') && <Footer />}
      <Dock />
    </StoreProvider>
  );
}
