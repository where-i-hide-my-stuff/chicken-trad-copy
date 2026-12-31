// One whole order in a real browser: a customer orders, the restaurant delivers.
// Only for a test copy on this computer: it adds a delivery area and an order.
// Needs Playwright, which is not part of the project: npm install --no-save playwright@1
//   ADMIN_EMAIL=... ADMIN_PASSWORD=... node scripts/browser-test.mjs
// CHANNEL=msedge uses the Edge of this computer. SHOTS=folder also saves pictures. WIDTH=1440 and SCHEME=dark change the screen.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const { ADMIN_EMAIL, ADMIN_PASSWORD, SHOTS, SCHEME = 'light', WIDTH = '390' } = process.env;
const site = process.env.SITE ?? 'http://localhost:3000';
assert(['localhost', '127.0.0.1'].includes(new URL(site).hostname), 'Only on this computer: this test changes data');
assert(ADMIN_EMAIL && ADMIN_PASSWORD, 'Set ADMIN_EMAIL and ADMIN_PASSWORD of the test admin');

const browser = await chromium.launch({ channel: process.env.CHANNEL });
const problems = [];
let step = 0;

async function open() {
  const context = await browser.newContext({
    baseURL: site,
    colorScheme: SCHEME,
    reducedMotion: 'reduce',
    viewport: { width: Number(WIDTH), height: 844 },
  });
  const page = await context.newPage();
  page.setDefaultTimeout(10_000);
  page.on('pageerror', (error) => problems.push(error.message));
  // A blocked script or style shows up here. 401 only means "nobody is signed in yet"
  page.on('console', (line) => line.type() === 'error' && !/ 401 /.test(line.text()) && problems.push(line.text()));
  return page;
}

// Someone types, then presses the button low on the screen. The bar at the bottom must not come back and take that press
async function pressAfterTyping(page, field, press) {
  await page.getByLabel(field).fill('تجربة');
  const { x, y } = await press.evaluate((el) => {
    el.scrollIntoView({ block: 'end', behavior: 'instant' });
    window.pressed = false;
    el.addEventListener('click', () => (window.pressed = true));
    const box = el.getBoundingClientRect();
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  });
  await page.mouse.click(x, y);
  assert(await page.evaluate(() => window.pressed), 'the press on the button was lost');
}

// Nothing may stick out at the side, on any screen of the flow
async function look(page, name) {
  await page.waitForLoadState('networkidle');
  const wider = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  assert(wider <= 0, `${name}: ${wider}px wider than the screen`);
  step++;
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${step}-${name}-${WIDTH}-${SCHEME}.png`, fullPage: true });
}

const button = (page, name) => page.getByRole('button', { name, exact: true });
async function signIn(page, email, password) {
  await page.getByLabel('الإيميل', { exact: true }).fill(email);
  await page.getByLabel('كلمة السر', { exact: true }).fill(password);
  await button(page, 'فوت').click();
}

try {
  // The restaurant: open all day, one place to deliver to
  const staff = await open();
  await staff.goto('/staff');
  await signIn(staff, ADMIN_EMAIL, ADMIN_PASSWORD);
  await staff.getByRole('link', { name: 'التوصيل والدوام' }).click();
  await staff.getByLabel('منفتح').selectOption('0');
  await staff.getByLabel('منسكّر').selectOption('24');
  await staff.getByRole('button', { name: 'احفظ' }).click();
  await staff.getByText('انحفظ.').waitFor();
  const place = `حي ${Date.now() % 100_000}`;
  await staff.getByLabel('اسم المنطقة').fill(place);
  await staff.getByLabel('أجرة التوصيل بالليرة').fill('٥٠٬٠٠٠');
  await button(staff, 'ضيف المنطقة').click();
  await staff.getByText(`انحفظ: ${place}`).waitFor();
  await look(staff, 'shop');

  // The customer: from the first page to two dishes
  const page = await open();
  await page.goto('/');
  await look(page, 'home');
  await page.getByRole('main').getByRole('link', { name: 'اطلب هلّق' }).first().click();
  const add = page.locator('.cell .plus');
  await add.first().click();
  await add.first().click();
  await add.nth(1).click();
  await look(page, 'menu');
  await page.getByRole('link', { name: /السلة/ }).filter({ visible: true }).first().click();
  await look(page, 'cart');
  await button(page, 'كمّل: دليفري أو استلام').click();

  // No account: straight to the details
  // Sent too early: it says what is missing and sends nothing
  await button(page, 'ابعت الطلب').click();
  await page.getByText('في خانة ناقصة').waitFor();
  await page.getByText('دليفري', { exact: true }).click();
  await page.locator('.choice').getByText(place).click();
  await page.getByLabel('العنوان').fill('شارع التجربة، ط 2');
  await page.getByLabel('الاسم').fill('زبون تجربة');
  await page.getByLabel('رقم التلفون').fill('٧٠/١٢٣٤٥٦');
  await page.getByLabel(/ملاحظة/).fill('بلا بصل');
  // The details survive a reload
  await page.reload();
  await page.getByLabel('الاسم').waitFor();
  assert.equal(await page.getByLabel('الاسم').inputValue(), 'زبون تجربة');
  const promised = await page.locator('.ticket .total strong').innerText();
  await look(page, 'checkout');
  await button(page, 'ابعت الطلب').click();
  await page.getByRole('heading', { name: 'وصل طلبك!' }).waitFor();
  assert.equal(await page.locator('.ticket .total strong').innerText(), promised, 'the order costs what was promised');
  await look(page, 'order');
  const id = (await page.locator('.ticket h2').innerText()).match(/\d+/)[0];

  // The restaurant sees it and delivers it
  await staff.getByRole('link', { name: 'الطلبات' }).click();
  const card = staff.locator('.work > li').filter({ has: staff.getByRole('heading', { name: id, exact: true }) });
  await card.getByText('بلا بصل').waitFor();
  await look(staff, 'orders');
  await card.getByRole('button', { name: 'تسلّم وقبضنا' }).click();
  await card.getByRole('button', { name: 'إي، تسلّم' }).click();
  await staff.getByText(`طلب ${id}: تسلّم.`).waitFor();

  // And the customer sees that
  await page.goto('/order');
  await page.getByText('تسلّم', { exact: true }).waitFor();
  await look(page, 'my-order');
  // The other color fits too, and stays
  await button(page, 'خلّي الموقع أصفر').click();
  await page.goto('/');
  await button(page, 'رجّع الموقع أحمر').waitFor();
  await look(page, 'yellow-home');
  await page.goto('/menu');
  await add.first().click();
  await look(page, 'yellow-menu');
  await page.goto('/checkout');
  await look(page, 'yellow-checkout');

  for (const [path, name] of [
    ['/staff/menu', 'staff-menu'],
    ['/staff/messages', 'messages'],
    ['/staff/users', 'users'],
    ['/staff/log', 'log'],
    ['/staff/account', 'staff-account'],
  ]) {
    await staff.goto(path);
    await look(staff, name);
  }
  for (const path of ['about', 'contact', 'privacy', 'nothing-here', 'menu/1']) {
    await page.goto(`/${path}`);
    await look(page, path.replace('/', '-'));
  }
  await page.goto('/contact');
  await pressAfterTyping(page, 'الرسالة', button(page, 'ابعت الرسالة'));

  // Leave the test copy without the extra place
  await staff.goto('/staff/shop');
  const row = staff.locator('.list > li').filter({ hasText: place });
  await row.getByRole('button', { name: 'شيل' }).click();
  await row.getByRole('button', { name: 'إي، شيلها' }).click();
  await staff.getByText(`انشالت: ${place}`).waitFor();

  // 404 pages log their own status: expected once
  const real = problems.filter((text) => !/ 404 /.test(text));
  assert.deepEqual(real, [], 'errors in the browser console');
  console.log(`OK: order ${id} placed and delivered, ${step} screens checked at ${WIDTH}px, ${SCHEME}`);
} finally {
  await browser.close();
}
