// @vitest-environment jsdom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { admin, changes, customer, item, json, open, order, press, serve, shop, type } from './testing';

// The test browser cannot read pictures
vi.mock('./picture', () => ({ pictureData: async () => 'cGljdHVyZQ==' }));

beforeEach(() => vi.stubGlobal('scrollTo', () => {}));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
const me = { 'GET auth/me': admin };
const list = (...items: object[]) => ({ items, hasMore: false });

test('customers and admins without two-factor login see no staff screens', async () => {
  const sent = serve({ 'GET auth/me': customer });
  open('/staff');
  expect(await screen.findByText(/لموظفين المطعم/)).toBeTruthy();
  cleanup();
  serve({ 'GET auth/me': { ...admin, needsTwoFactor: true } });
  open('/staff');
  fireEvent.click(await screen.findByRole('link', { name: 'تشغّل التحقق بخطوتين' }));
  // The one page that opens for them, to turn it on
  expect(await screen.findByRole('heading', { name: 'الإعدادات' })).toBeTruthy();
  expect(screen.queryByRole('navigation', { name: 'الإدارة' })).toBeNull();
  expect(sent.some(({ route }) => route.includes('orders'))).toBe(false);
});

test('staff do not see the pages of the admin', async () => {
  serve({ 'GET auth/me': { ...admin, role: 'STAFF' } });
  open('/staff/users');
  expect(await screen.findByRole('heading', { name: 'الصفحة مش موجودة' })).toBeTruthy();
  expect(screen.queryByRole('link', { name: 'الحسابات' })).toBeNull();
});

test('delivering or cancelling an order asks first', async () => {
  const sent = serve({ ...me, 'GET orders?show=open&page=1': list(order) });
  open('/staff');
  fireEvent.click(await screen.findByRole('button', { name: 'الغي' }));
  press('لأ، رجاع');
  press('تسلّم وقبضنا');
  expect(changes(sent)).toEqual([]);
  press('إي، تسلّم');
  await vi.waitFor(() => expect(changes(sent)).toEqual([{ route: 'PATCH orders/7', body: { status: 'DELIVERED' } }]));
  expect(screen.getByRole('link', { name: /واتساب/ }).getAttribute('href')).toBe('https://wa.me/96170123456');
});

test('a slow answer for an earlier page does not replace the current page', async () => {
  let releaseSecond = () => {};
  const message = (page: number) => ({ ...order, id: page, name: `Page ${page}`, email: 'a@b.c', message: 'x' });
  const page = (number: number) => json({ items: [message(number)], hasMore: number < 3 });
  serve({
    ...me,
    'GET contact?page=1': () => page(1),
    'GET contact?page=2': async () => {
      await new Promise<void>((resolve) => (releaseSecond = resolve));
      return page(2);
    },
    'GET contact?page=3': () => page(3),
  });
  open('/staff/messages');
  await screen.findByText('Page 1');
  press('الأقدم');
  press('الأقدم');
  await screen.findByText('Page 3');
  releaseSecond();
  await new Promise((resolve) => setTimeout(resolve, 20));
  expect(screen.getByText('Page 3')).toBeTruthy();
});

test('deleting a message and changing an account ask first', async () => {
  const user = { id: 2, email: 'b@example.com', role: 'STAFF', disabled: false };
  const sent = serve({
    ...me,
    'GET contact?page=1': list({ id: 4, name: 'Anna', email: 'x@y.z', message: 'Hi', createdAt: order.createdAt }),
    'GET users?page=1': list(user),
  });
  open('/staff/messages');
  fireEvent.click(await screen.findByRole('button', { name: 'امحي الرسالة' }));
  expect(changes(sent)).toEqual([]);
  press('إي، امحيها');
  await vi.waitFor(() => expect(changes(sent)).toMatchObject([{ route: 'DELETE contact/4' }]));
  fireEvent.click(screen.getByRole('link', { name: 'الحسابات' }));
  fireEvent.click(await screen.findByRole('button', { name: 'خلّيه مدير' }));
  expect(changes(sent)).toHaveLength(1);
  press('لأ، رجاع');
  press('وقّف الحساب');
  press('إي، وقّفه');
  await vi.waitFor(() => expect(changes(sent)[1]).toEqual({ route: 'PATCH users/2', body: { disabled: true } }));
});

test('the admin adds somebody to the staff by email', async () => {
  const sent = serve({ ...me, 'GET users?page=1': list(), 'POST users': { id: 3 } });
  open('/staff/users');
  await screen.findByLabelText('إيميل الموظف');
  type('إيميل الموظف', 'new@example.com');
  press('ابعتله رابط');
  expect(await screen.findByText(/بعتنا رابط لـnew@example.com/)).toBeTruthy();
  expect(changes(sent)).toEqual([{ route: 'POST users', body: { email: 'new@example.com' } }]);
});

const choosePicture = () => {
  const files = [new File(['picture'], 'dish.png', { type: 'image/png' })];
  fireEvent.change(screen.getByLabelText(/^الصورة/), { target: { files } });
};
const save = () => fireEvent.submit(screen.getByRole('button', { name: 'احفظ' }).closest('form')!);

test('a dish is added with its picture, and its price in Arabic digits', async () => {
  const sent = serve({ ...me, 'GET items/all?page=1&limit=100': list(), 'POST items': item(2, 'كبة') });
  open('/staff/menu');
  fireEvent.click(await screen.findByRole('button', { name: 'ضيف صنف' }));
  type('الاسم', 'كبة');
  type(/السعر بالليرة/, '٤٥٠٬٠٠٠');
  choosePicture();
  save();
  await vi.waitFor(() => expect(changes(sent)).toHaveLength(2));
  expect(changes(sent)).toMatchObject([
    { route: 'POST items', body: { name: 'كبة', priceCents: 45_000_000, hidden: false } },
    { route: 'PUT items/2/image', body: { data: 'cGljdHVyZQ==' } },
  ]);
});

test('an empty price is saved as "no price", not as zero', async () => {
  const dish = item(3, 'بيتزا', { priceCents: 100, version: 4 });
  const sent = serve({ ...me, 'GET items/all?page=1&limit=100': list(dish), 'PATCH items/3': dish });
  open('/staff/menu');
  fireEvent.click(await screen.findByRole('button', { name: /عدّل\s*بيتزا/ }));
  expect(document.activeElement).toBe(screen.getByLabelText('الاسم'));
  type(/السعر بالليرة/, '');
  save();
  await vi.waitFor(() => expect(changes(sent)).toMatchObject([{ body: { priceCents: null, version: 4 } }]));
});

test('when only the picture fails, trying again does not add the dish twice', async () => {
  const sent = serve({
    ...me,
    'GET items/all?page=1&limit=100': list(),
    'POST items': item(2, 'كبة'),
    'PATCH items/2': item(2, 'كبة'),
    'PUT items/2/image': () => json({ message: 'x' }, 500),
  });
  open('/staff/menu');
  fireEvent.click(await screen.findByRole('button', { name: 'ضيف صنف' }));
  type('الاسم', 'كبة');
  choosePicture();
  save();
  expect(await screen.findByText(/انحفظ الصنف، بس مش الصورة/)).toBeTruthy();
  save();
  await vi.waitFor(() =>
    expect(changes(sent).map(({ route }) => route)).toEqual(['POST items', 'PUT items/2/image', 'PATCH items/2']),
  );
});

test('the settings of the shop are saved whole, and empty ones as nothing', async () => {
  const sent = serve({ ...me, 'PUT shop': shop });
  open('/staff/shop');
  await screen.findByLabelText('منفتح');
  type(/سعر الدولار/, '89,500');
  type(/واتساب العباسية/, '961 70 123 456');
  press('احفظ');
  expect(await screen.findByText('انحفظ.')).toBeTruthy();
  const body = { usdRate: 89_500, opensAt: 8, closesAt: 24, whatsappMaarakeh: null, whatsappAbbasiyeh: '96170123456' };
  expect(changes(sent)).toEqual([{ route: 'PUT shop', body }]);
});

test('the log shows who did what, page by page', async () => {
  const entry = { id: 9, action: 'item.deleted', actorId: 4, actorEmail: 'a@example.com', targetId: 12 };
  const createdAt = order.createdAt;
  serve({
    ...me,
    'GET users/audit?page=1': { items: [{ ...entry, createdAt }], hasMore: true },
    'GET users/audit?page=2': list({ ...entry, id: 8, action: 'login', actorEmail: null, createdAt }),
  });
  open('/staff/log');
  const row = (await screen.findByText(/محى صنف/)).closest('li')!;
  expect(row.textContent).toMatch(/a@example\.com/);
  expect(row.textContent).toMatch(/12/);
  press('الأقدم');
  expect((await screen.findByText(/فات على حسابه/)).closest('li')!.textContent).toMatch(/حساب 4/);
});
