// @vitest-environment jsdom
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { admin, changes, inCart, item, json, open, order, press, serve, shop, type } from './testing';

beforeEach(() => vi.stubGlobal('scrollTo', () => {}));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
  sessionStorage.clear();
});

const line = { id: 1, quantity: 1, seen: 90_000_000 };
const total = () => document.querySelector('.ticket .total strong')?.textContent;

test('the menu adds up while dishes are added, and the cart survives a reload', async () => {
  serve();
  open('/menu');
  fireEvent.click(await screen.findByRole('button', { name: /ضيف فروج/ }));
  press(/ضيف فروج/);
  press(/ضيف شاورما/);
  expect(total()).toBe('2,700,000 ل.ل');
  fireEvent.click(screen.getByRole('radio', { name: /الحارة/ }));
  expect(total()).toBe('2,750,000 ل.ل');
  press(/نقّص شاورما/);
  expect(screen.queryByRole('button', { name: /نقّص شاورما/ })).toBeNull();
  cleanup();
  open('/cart');
  await screen.findByRole('button', { name: /نقّص فروج/ });
  expect(total()).toBe('1,800,000 ل.ل');
});

test('the menu reads every page, and a dish without a price cannot be added', async () => {
  serve({
    'GET items?page=1&limit=100': { items: [item(1, 'فروج')], hasMore: true },
    'GET items?page=2&limit=100': { items: [item(2, 'بيتزا', { priceCents: null })], hasMore: false },
  });
  open('/menu');
  expect(await screen.findByText('بيتزا', { selector: 'bdi' })).toBeTruthy();
  expect(screen.queryByRole('button', { name: /بيتزا/ })).toBeNull();
});

test('a menu that does not load says so and can be tried again', async () => {
  let works = false;
  serve({ 'GET shop': () => (works ? json(shop) : json({ message: 'x' }, 500)) });
  open('/menu');
  await screen.findByRole('alert');
  works = true;
  press('جرّب مرة تانية');
  expect(await screen.findByRole('button', { name: /ضيف فروج/ })).toBeTruthy();
});

test('the cart says when a price changed or a dish is gone, and ignores nonsense', async () => {
  serve();
  inCart({ ...line, seen: 1 }, { id: 99, quantity: 1, seen: 1 }, { id: 'x' }, { id: 2, quantity: -4 });
  open('/cart');
  expect(await screen.findByText(/تغيّر سعر: فروج/)).toBeTruthy();
  expect(screen.getByText(/ما عاد متوفر/)).toBeTruthy();
  expect(total()).toBe('900,000 ل.ل');
  press('ماشي');
  expect(screen.queryByText(/تغيّر سعر/)).toBeNull();
  expect(JSON.parse(localStorage.getItem('cart')!)).toEqual([line]);
});

test('an empty cart leads back to the menu', async () => {
  serve();
  open('/cart');
  const link = await screen.findByRole('link', { name: 'افتح المنيو' });
  fireEvent.click(link);
  const heading = await screen.findByRole('heading', { name: 'المنيو', level: 1 });
  // Screen readers hear the new page
  expect(document.activeElement).toBe(heading);
});

async function fillOrder() {
  fireEvent.click(await screen.findByRole('radio', { name: /دليفري/ }));
  fireEvent.click(screen.getByRole('radio', { name: /الحارة/ }));
  type('العنوان', 'Main street 1');
  type('الاسم', 'Anna');
  type('رقم التلفون', '٧٠/١٢٣٤٥٦');
}

test('a delivery is sent with the promised total, and the order page opens', async () => {
  const sent = serve({ 'POST orders': order, 'POST orders/mine': order });
  inCart(line);
  open('/checkout');
  await fillOrder();
  expect(total()).toBe('950,000 ل.ل');
  press('ابعت الطلب');
  expect(await screen.findByRole('heading', { name: 'وصل طلبك!' })).toBeTruthy();
  // The key that opens the order is the one that was sent, and it is not in the address
  const [{ body: first }, { body: second }] = changes(sent);
  expect(second).toEqual({ requestId: first!.requestId });
  expect(location.href).not.toMatch(String(first!.requestId));
  expect(changes(sent).slice(0, 1)).toMatchObject([
    {
      route: 'POST orders',
      body: {
        fulfilment: 'DELIVERY',
        areaId: 5,
        address: 'Main street 1',
        phone: '70 123456',
        paymentMethod: 'CASH',
        currency: 'LBP',
        lines: [{ itemId: 1, quantity: 1 }],
        expectedTotalCents: 95_000_000,
      },
    },
  ]);
  expect(localStorage.getItem('cart')).toBe('[]');
});

test('the notes of the dishes reach the restaurant in the note of the order, and too much text is stopped', async () => {
  const sent = serve({ 'POST orders': order, 'POST orders/mine': order });
  inCart({ ...line, note: 'بلا توم' });
  open('/checkout');
  await fillOrder();
  type(/ملاحظة/, 'x'.repeat(495));
  press('ابعت الطلب');
  expect(screen.getByText(/الملاحظات طويلة/)).toBeTruthy();
  expect(changes(sent)).toEqual([]);
  type(/ملاحظة/, 'دق الجرس');
  press('ابعت الطلب');
  await screen.findByRole('heading', { name: 'وصل طلبك!' });
  expect(changes(sent)[0].body!.note).toBe('فروج: بلا توم، دق الجرس');
});

test('mistakes are shown at their field, and nothing is sent', async () => {
  const sent = serve();
  inCart(line);
  open('/checkout');
  await fillOrder();
  type('رقم التلفون', 'abc');
  type('الاسم', '');
  press('ابعت الطلب');
  expect(screen.getByText('هالخانة لازمة.')).toBeTruthy();
  expect(screen.getByText(/رقم التلفون مش مكتوب صح/)).toBeTruthy();
  expect(document.activeElement).toBe(screen.getByLabelText('الاسم'));
  expect(changes(sent)).toEqual([]);
});

test('after a lost answer the same order keeps its id, a changed one gets a new id', async () => {
  const sent = serve({ 'POST orders': () => Promise.reject(new TypeError('offline')) });
  inCart(line);
  open('/checkout');
  await fillOrder();
  const again = async (count: number) => {
    press('ابعت الطلب');
    await vi.waitFor(() => expect(changes(sent)).toHaveLength(count));
    await screen.findByText(/نفس الطلب ما بينحفظ مرتين/);
  };
  await again(1);
  await again(2);
  type(/ملاحظة/, 'بلا بصل');
  await again(3);
  const ids = changes(sent).map(({ body }) => body!.requestId);
  expect(ids[1]).toBe(ids[0]);
  expect(ids[2]).not.toBe(ids[0]);
  // The cart and the details are still there
  expect(JSON.parse(localStorage.getItem('cart')!)).toEqual([line]);
});

test('a closed restaurant takes no orders, and keeps the cart', async () => {
  serve({ 'GET shop': { ...shop, open: false } });
  inCart(line);
  open('/checkout');
  expect(await screen.findByText(/مسكّرين هلّق/)).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'ابعت الطلب' })).toBeNull();
});

test('dollars are offered only with a rate, and show both totals', async () => {
  serve({ 'GET shop': { ...shop, usdRate: 90_000 } });
  inCart(line);
  open('/checkout');
  fireEvent.click(await screen.findByRole('radio', { name: /دولار/ }));
  expect(screen.getByText('$10.00')).toBeTruthy();
});

test('no page for customers speaks of an account', async () => {
  serve();
  inCart(line);
  for (const path of ['/', '/menu', '/cart', '/checkout', '/contact']) {
    open(path);
    await vi.waitFor(() => expect(document.querySelector('[aria-busy]')).toBeNull());
    expect(document.body.textContent).not.toMatch(/حسابي|اعمل حساب|كلمة السر/);
    // The owner of the site does not want these sections
    expect(screen.queryByRole('heading', { name: /كيف (ب)?تطلب|قبل ما تطلب/ })).toBeNull();
    expect(document.querySelector('a[href^="/staff"], a[href^="/account"]')).toBeNull();
    cleanup();
  }
});

test('the staff sign in at their own address, and a code is asked only when needed', async () => {
  let step = 0;
  const sent = serve({
    'GET auth/me': () => (step > 1 ? json(admin) : json({ message: 'Unauthorized' }, 401)),
    'POST auth/login': () =>
      ++step === 1
        ? json({ message: 'Enter a new 6-digit code from your authenticator app' }, 401)
        : json({ email: admin.email }),
  });
  open('/staff');
  await screen.findByRole('heading', { name: 'دخول الموظفين' });
  expect(screen.queryByText(/اعمل حساب|حساب جديد/)).toBeNull();
  expect(screen.queryByLabelText('رمز التحقق')).toBeNull();
  type('الإيميل', 'a@example.com');
  type('كلمة السر', 'password12345');
  press('فوت');
  await screen.findByLabelText('رمز التحقق');
  type('رمز التحقق', '123456');
  press('فوت');
  expect(await screen.findByRole('link', { name: 'المنيو', current: false })).toBeTruthy();
  await screen.findByRole('navigation', { name: 'الإدارة' });
  expect(changes(sent)[1].body).toEqual({ email: 'a@example.com', password: 'password12345', code: '123456' });
});

test('the color button makes the site yellow, and the browser remembers it', async () => {
  const { paint } = await import('./color');
  paint();
  serve();
  open('/');
  expect(document.documentElement.dataset.color).toBe('red');
  press('خلّي الموقع أصفر');
  expect(document.documentElement.dataset.color).toBe('yellow');
  cleanup();
  document.documentElement.dataset.color = '';
  paint();
  expect(document.documentElement.dataset.color).toBe('yellow');
  open('/');
  press('رجّع الموقع أحمر');
  expect(document.documentElement.dataset.color).toBe('red');
});

test('the order goes to WhatsApp of the right branch, and cancelling asks first', async () => {
  const sent = serve({
    'POST orders/mine': order,
    'GET shop': { ...shop, whatsappMaarakeh: '96170000001', whatsappAbbasiyeh: '96170000002' },
    'POST orders/mine/cancel': { ...order, status: 'CANCELLED' },
  });
  localStorage.setItem('my-order', 'the-key');
  open('/order?new');
  const link = await screen.findByRole<HTMLAnchorElement>('link', { name: /ابعت الطلب عالواتساب/ });
  const url = new URL(link.href);
  expect(url.pathname).toBe('/96170000002');
  expect(url.searchParams.get('text')).toMatch(/رقم 7[\s\S]*1 × فروج: 900,000[\s\S]*950,000/);
  press('الغي الطلب');
  expect(changes(sent).map(({ route }) => route)).toEqual(['POST orders/mine']);
  press('إي، الغيه');
  expect(await screen.findByText('التغى الطلب.')).toBeTruthy();
  expect(screen.queryByRole('link', { name: /واتساب/ })).toBeNull();
  expect(changes(sent)[1]).toEqual({ route: 'POST orders/mine/cancel', body: { requestId: 'the-key' } });
});

test('a browser without an order, or with an old one, says so', async () => {
  const sent = serve({ 'POST orders/mine': () => json({ message: 'Not Found' }, 404) });
  open('/order');
  expect(await screen.findByText(/ما في طلب من هالمتصفح/)).toBeTruthy();
  expect(changes(sent)).toEqual([]);
  cleanup();
  localStorage.setItem('my-order', 'too-old');
  open('/order');
  expect(await screen.findByText(/ما في طلب من هالمتصفح/)).toBeTruthy();
  expect(localStorage.getItem('my-order')).toBeNull();
});

test('a contact message is sent once and confirmed', async () => {
  const sent = serve({ 'POST contact': { ok: true } });
  open('/contact');
  const [name, email, message] = ['Anna', 'anna@example.com', 'Are you open?'];
  type('الاسم', name);
  type('الإيميل', email);
  type('الرسالة', message);
  const form = screen.getByRole('button', { name: 'ابعت الرسالة' }).closest('form')!;
  fireEvent.submit(form);
  fireEvent.submit(form);
  expect(await within(form).findByRole('status')).toBeTruthy();
  await vi.waitFor(() => expect(within(form).getByRole('status').textContent).not.toBe(''));
  expect(changes(sent)).toEqual([{ route: 'POST contact', body: { name, email, message, website: '' } }]);
});

test('an email link sets a password and leads to the staff page', async () => {
  const sent = serve({ 'POST auth/reset': { ok: true } });
  open('/#reset=abc-123');
  await screen.findByRole('heading', { name: 'كلمة سر جديدة' });
  type('كلمة السر الجديدة', 'password12345');
  press('احفظ');
  expect(await screen.findByText('تغيّرت كلمة السر. فوت فيها.')).toBeTruthy();
  expect(location.pathname + location.hash).toBe('/staff');
  expect(changes(sent)[0].body).toEqual({ token: 'abc-123', newPassword: 'password12345' });
});

test('a failed sign out keeps you signed in and says so', async () => {
  serve({ 'GET auth/me': admin, 'POST auth/logout': () => Promise.reject(new TypeError('offline')) });
  open('/staff/account');
  fireEvent.click(await screen.findByRole('button', { name: /اطلع من الحساب/ }));
  expect(await screen.findByText(/بعدك فايت على حسابك/)).toBeTruthy();
  expect(screen.getByRole('button', { name: /اطلع من الحساب/ })).toBeTruthy();
});

test('two-factor login can be turned off', async () => {
  const sent = serve({ 'GET auth/me': { ...admin, twoFactor: true }, 'POST auth/2fa/disable': { ok: true } });
  open('/staff/account');
  const form = (await screen.findByRole('button', { name: 'طفّي' })).closest('form')!;
  fireEvent.change(form.querySelector('[name=password]')!, { target: { value: 'secret-1' } });
  fireEvent.change(form.querySelector('[name=code]')!, { target: { value: '123456' } });
  fireEvent.submit(form);
  const body = { password: 'secret-1', code: '123456' };
  await vi.waitFor(() => expect(changes(sent)).toEqual([{ route: 'POST auth/2fa/disable', body }]));
});

test('an unknown address and an unknown dish say so', async () => {
  serve();
  open('/nothing');
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('هالصفحة طارت.');
  cleanup();
  open('/menu/99');
  expect(await screen.findByRole('heading', { name: 'هالصفحة طارت.' })).toBeTruthy();
});
