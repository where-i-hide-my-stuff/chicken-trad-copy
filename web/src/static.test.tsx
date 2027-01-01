// @vitest-environment jsdom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { open, press, type } from './testing';

const online = vi.fn();
beforeEach(() => {
  vi.stubEnv('MODE', 'static');
  vi.stubGlobal('fetch', online);
  vi.stubGlobal('scrollTo', () => {});
});
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  localStorage.clear();
});

test('the test version adds up the real menu without a server, and the cart writes the WhatsApp message', async () => {
  open('/menu');
  fireEvent.click(await screen.findByRole('button', { name: /ضيف فروج عالفحم/ }));
  expect(screen.queryByText('سفن أب')).toBeNull();
  cleanup();
  open('/cart');
  const send = await screen.findByRole('link', { name: /واتساب/ });
  // Nothing chosen: WhatsApp stays closed and the page says what is missing
  expect(fireEvent.click(send)).toBe(false);
  expect(screen.getByRole('alert').textContent).toBe('اختار دليفري أو استلام.');

  fireEvent.click(screen.getByRole('radio', { name: /دليفري/ }));
  type(/العنوان/, '   ');
  expect(fireEvent.click(send)).toBe(false);
  expect(screen.getByRole('alert').textContent).toMatch('العنوان');
  type(/العنوان/, ' الحارة، بناية 1 & طابق 2 ');
  expect(fireEvent.click(send)).toBe(true);
  expect(screen.getByRole('alert').textContent).toBe('');
  const message = () => {
    const link = new URL(send.getAttribute('href')!);
    expect(link.origin + link.pathname).toBe('https://wa.me/96170769793');
    return link.searchParams.get('text');
  };
  expect(message()).toBe(
    [
      'مرحبا تشكن طراد، بدي أطلب:',
      '1 × فروج عالفحم: 1,100,000 ل.ل',
      'دليفري، العنوان: الحارة، بناية 1 & طابق 2',
      'المجموع بلا توصيل: 1,100,000 ل.ل',
      'ناطر تأكيدكم للسعر النهائي.',
    ].join('\n'),
  );

  fireEvent.click(screen.getByRole('radio', { name: /استلام/ }));
  expect(fireEvent.click(send)).toBe(false);
  fireEvent.click(screen.getByRole('radio', { name: /معركة/ }));
  expect(fireEvent.click(send)).toBe(true);
  expect(message()).toMatch('استلام من فرع معركة\nالمجموع: 1,100,000 ل.ل');
  // The address of the first choice is not sent, and never saved
  expect(message()).not.toMatch('بناية');
  expect(JSON.stringify({ ...localStorage, ...sessionStorage })).not.toMatch('بناية');
  expect(document.querySelector('.ticket .total strong')?.textContent).toBe('1,100,000 ل.ل');
  expect(document.querySelector('.ticket a[href^="tel:"]')).toBeNull();
  expect(screen.queryByRole('button', { name: /كمّل/ })).toBeNull();
  expect(online).not.toHaveBeenCalled();
});

test('a note for the kitchen goes from the dish to the message, and a wrong one in the browser does no harm', async () => {
  localStorage.setItem('cart', JSON.stringify([{ id: 8, quantity: 1, seen: 1, note: { bad: 1 } }]));
  open('/menu/4');
  fireEvent.click(await screen.findByRole('radio', { name: /كيلو/ }));
  type(/ملاحظة/, '  بلا توم   <b>حر</b>  ');
  fireEvent.click(screen.getByRole('radio', { name: /سندويش/ }));
  press('زيد العدد');
  press(/^ضيف .*800,000$/);
  // Back in the menu, and the plus there does not lose the note
  press(/ضيف طاووق \(سندويش\)/);
  cleanup();
  open('/cart');
  fireEvent.click(await screen.findByRole('radio', { name: /دليفري/ }));
  const href = screen.getByRole('link', { name: /واتساب/ }).getAttribute('href')!;
  expect(new URL(href).searchParams.get('text')).toMatch(
    '1 × فروج عالفحم: 1,100,000 ل.ل\n3 × طاووق (سندويش): 1,200,000 ل.ل\n   ملاحظة: بلا توم <b>حر</b>\nدليفري',
  );
  expect(document.querySelector('.kitchen b')).toBeNull();
});

test('the test version has no form and no links to pages that need the server', async () => {
  open('/contact');
  await screen.findByRole('heading', { level: 1 });
  expect(document.querySelector('form')).toBeNull();
  expect(document.querySelector('a[href="/account"], a[href^="/staff"]')).toBeNull();
});
