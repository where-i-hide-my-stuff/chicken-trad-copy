// Needs a migrated test database in DATABASE_URL
const { test, before, after } = require('node:test');
const assert = require('node:assert');

if (!process.env.TEST_DATABASE_URL) throw new Error('Set TEST_DATABASE_URL');
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
process.env.JWT_SECRET = 'test-only-secret-0123456789abcdefghij';
Object.assign(process.env, {
  SMTP_URL: '', // never send real email from tests
  REQUIRE_EMAIL_VERIFICATION: 'true',
  RATE_LIMIT: '100',
  DB_TIMEOUT_MS: '2000',
  TRUST_PROXY: '1', // lets each test use its own IP, so rate limits do not leak between tests
});
let app, url;
const email = `t${Date.now()}@example.com`;
const password = 'blue-river-stone';

const mails = [];
const linkToken = (to) => mails.findLast((mail) => mail.to === to).text.match(/#\w+=([\w-]+)/)[1];
let ips = 0;

before(async () => {
  app = await require('../dist/app').createApp();
  app.get(require('../dist/mail/mail.service').MailService).send = (to, subject, text) =>
    mails.push({ to, subject, text });
  await app.listen(0, '127.0.0.1');
  url = (await app.getUrl()) + '/api/v1/';
});
after(() => app.close());

const call = (path, { body, cookie, headers, method } = {}) =>
  fetch(url + path, {
    method: method ?? (body ? 'POST' : 'GET'),
    headers: {
      'Content-Type': 'application/json',
      'X-Forwarded-For': `10.0.${Math.floor(ips / 250)}.${ips++ % 250}`,
      ...(cookie && { Cookie: cookie }),
      ...headers,
    },
    body: body && JSON.stringify(body),
  });

test('bad input and foreign origins are refused', async () => {
  assert.equal((await call('auth/login', { body: { email: 'x', password: '1' } })).status, 400);
  assert.equal((await call('auth/login', { body: { email, password, role: 'ADMIN' } })).status, 400);
  const res = await call('auth/login', { body: { email, password }, headers: { Origin: 'https://evil.example' } });
  assert.equal(res.status, 403);
});

test('nobody can make an account: the admin adds staff, who choose their own password', async () => {
  for (const path of ['auth/register', 'auth/verify'])
    assert.equal((await call(path, { body: { email, password } })).status, 404, path);
  assert.equal((await call('users', { body: { email } })).status, 401);
  const admin = await makeUser('adder', 'ADMIN');
  const staff = await makeUser('added', 'STAFF');
  assert.equal((await call('users', { cookie: staff.cookie, body: { email } })).status, 403);
  const add = (body) => call('users', { cookie: admin.cookie, body });
  for (const bad of [{ email: 'x' }, { email, role: 'ADMIN' }, { email: 'x@deleted.invalid' }])
    assert.equal((await add(bad)).status, 400, JSON.stringify(bad));
  const made = await add({ email: email.toUpperCase() });
  assert.equal(made.status, 201);
  const user = await made.json();
  assert.deepEqual([user.email, user.role, user.password], [email, 'STAFF', undefined]);
  assert.equal((await add({ email })).status, 409);
  assert.equal(await db().auditLog.count({ where: { action: 'user.added', actorId: admin.id, targetId: user.id } }), 1);
  // No password works before the link is used
  assert.equal((await login(email, password)).status, 401);
  assert.equal(mails.findLast((mail) => mail.to === email).subject, 'You were added to the staff');
  const body = { token: linkToken(email), newPassword: password };
  assert.equal((await call('auth/reset', { body })).status, 200);
  assert.equal((await call('auth/reset', { body })).status, 400);
  assert.equal((await login(email, password)).status, 200);
});

test('an account without a role cannot sign in, and its session ends', async () => {
  const old = await makeUser('old', 'CUSTOMER');
  assert.equal((await call('auth/me', { cookie: old.cookie })).status, 401);
  const refused = await login(old.email, password);
  assert.equal(refused.status, 401);
  // The same words as for a wrong password
  assert.equal((await refused.json()).message, 'Incorrect email or password');
  const before = mails.length;
  assert.equal((await call('auth/forgot', { body: { email: old.email } })).status, 200);
  await new Promise((resolve) => setTimeout(resolve, 200));
  assert.equal(mails.length, before);
});

test('login, roles, logout', async () => {
  assert.equal((await call('auth/me')).status, 401);
  // Not usable until the email is confirmed
  const { email } = await makeUser('worker', 'STAFF');
  await db().user.update({ where: { email }, data: { emailVerified: false } });
  assert.equal((await login(email, password)).status, 403);
  await db().user.update({ where: { email }, data: { emailVerified: true } });
  const signedIn = await login(email, password);
  assert.equal(signedIn.status, 200);
  const cookie = signedIn.headers.get('set-cookie').split(';')[0];
  assert.equal((await call('auth/me', { cookie })).status, 200);
  assert.equal((await call('users', { cookie })).status, 403);

  // Items: staff can read but not create
  const item = { name: 'Coffee', priceCents: 250 };
  assert.equal((await call('items', { cookie })).status, 200);
  assert.equal((await call('items', { cookie, body: item })).status, 403);

  // Roles are read from the database, so promoting applies at once
  await app
    .get(require('../dist/database/prisma.service').PrismaService)
    .user.update({ where: { email }, data: { role: 'ADMIN' } });
  const made = await (await call('items', { cookie, body: item })).json();
  assert.equal((await call('items', { cookie, body: { ...item, name: '   ' } })).status, 400);
  const edit = { ...item, priceCents: 300, version: made.version };
  const path = `items/${made.id}`;
  const saved = await call(path, { cookie, body: edit, method: 'PATCH' });
  assert.equal(saved.status, 200);
  assert.equal((await saved.json()).version, made.version + 1);
  assert.equal((await (await call(path, { cookie })).json()).priceCents, 300);
  await call('items', { cookie, body: item });
  const first = await (await call('items?limit=1', { cookie })).json();
  assert.equal(first.items.length, 1);
  assert.equal(first.hasMore, true);
  assert.equal((await call(path, { cookie, body: edit, method: 'PATCH' })).status, 409);
  // Delete needs the version too, so it cannot remove someone else's newer edit
  assert.equal((await call(path, { cookie, method: 'DELETE' })).status, 400);
  assert.equal((await call(`${path}?version=${made.version}`, { cookie, method: 'DELETE' })).status, 409);
  assert.equal((await call(`${path}?version=${made.version + 1}`, { cookie, method: 'DELETE' })).status, 200);
  assert.equal((await call(`${path}?version=0`, { cookie, method: 'DELETE' })).status, 404);
  assert.equal((await call('items', { cookie, body: { ...item, name: 'a\u0000b' } })).status, 400);
  assert.equal((await call(path, { cookie })).status, 404);
  assert.equal((await call('items/99999999999?version=0', { cookie, method: 'DELETE' })).status, 400);
  assert.equal((await call('auth/logout', { cookie, body: {} })).status, 200);
  assert.equal((await call('auth/me', { cookie })).status, 401);
});

const db = () => app.get(require('../dist/database/prisma.service').PrismaService);
const login = (who, pass) => call('auth/login', { body: { email: who, password: pass } });
const cookieOf = (res) => res.headers.get('set-cookie').split(';')[0];

// Creates a user directly, so tests need no email link
async function makeUser(name, role) {
  const who = `${name}-${Date.now()}@example.com`;
  const { hash } = require('bcryptjs');
  const user = await db().user.create({
    data: { email: who, password: await hash(password, 4), role, emailVerified: true },
  });
  const token = await app.get(require('@nestjs/jwt').JwtService).signAsync({ sub: user.id, v: 0 });
  return { id: user.id, email: who, cookie: `token=${token}` };
}

test('password change signs out other sessions', async () => {
  const me = await makeUser('pw', 'STAFF');
  const change = (currentPassword, newPassword) =>
    call('auth/password', { cookie: me.cookie, body: { currentPassword, newPassword } });
  assert.equal((await change('wrong-password', 'new-password-1')).status, 400);
  assert.equal((await change(password, 'short')).status, 400);
  const done = await change(password, 'new-password-1');
  assert.equal(done.status, 200);
  assert.equal((await call('auth/me', { cookie: me.cookie })).status, 401);
  assert.equal((await call('auth/me', { cookie: cookieOf(done) })).status, 200);
  assert.equal((await login(me.email, password)).status, 401);
  assert.equal((await login(me.email, 'new-password-1')).status, 200);
});

test('admin manages roles and disables users', async () => {
  const admin = await makeUser('boss', 'ADMIN');
  const staff = await makeUser('staff', 'STAFF');
  const patch = (id, body, cookie = admin.cookie) => call(`users/${id}`, { method: 'PATCH', body, cookie });

  assert.equal((await call('users', { cookie: staff.cookie })).status, 403);
  assert.equal((await patch(staff.id, { role: 'ADMIN' }, staff.cookie)).status, 403);
  const list = await (await call('users?limit=1', { cookie: admin.cookie })).json();
  assert.equal(list.items.length, 1);
  assert.equal(list.hasMore, true);
  assert.equal(list.items[0].password, undefined);

  assert.equal((await patch(admin.id, { role: 'CUSTOMER' })).status, 400);
  assert.equal((await patch(staff.id, { role: 'OWNER' })).status, 400);
  assert.equal((await patch(staff.id, { role: null })).status, 400);
  assert.equal((await patch(2147483647, { disabled: true })).status, 404);

  assert.equal((await patch(staff.id, { role: 'CUSTOMER' })).status, 200);
  assert.equal((await call('auth/me', { cookie: staff.cookie })).status, 401);
  assert.equal((await patch(staff.id, { disabled: true })).status, 200);
  assert.equal((await call('auth/me', { cookie: staff.cookie })).status, 401);
  assert.equal((await login(staff.email, password)).status, 401);
  assert.equal((await patch(staff.id, { disabled: false, role: 'STAFF' })).status, 200);
  // Sessions from before the account was disabled stay dead
  assert.equal((await call('auth/me', { cookie: staff.cookie })).status, 401);
});

test('every error has the same shape', async () => {
  const bad = await (await call('auth/login', { body: { email: 'x', password: '1' } })).json();
  assert.equal(bad.statusCode, 400);
  assert.equal(bad.code, 'BAD_REQUEST');
  assert.equal(typeof bad.message, 'string');
  assert.ok(bad.errors.length > 0);
  const missing = await (await call('nope')).json();
  assert.equal(missing.code, 'NOT_FOUND');
  const broken = await fetch(url + 'auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{',
  });
  assert.equal(broken.status, 400);
  assert.equal((await broken.json()).code, 'BAD_REQUEST');
});

// "Forgot password" answers before its email is prepared, so wait for it
async function mailTo(to, subject) {
  for (let i = 0; i < 200; i++) {
    if (mails.some((mail) => mail.to === to && mail.subject === subject)) return;
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  throw new Error(`No "${subject}" email`);
}

test('password reset works once and signs out everywhere', async () => {
  const me = await makeUser('reset', 'STAFF');
  const before = mails.length;
  assert.equal((await call('auth/forgot', { body: { email: 'nobody@example.com' } })).status, 200);
  assert.equal(mails.length, before);
  assert.equal((await call('auth/forgot', { body: { email: me.email } })).status, 200);
  await mailTo(me.email, 'Reset your password');
  const body = { token: linkToken(me.email), newPassword: 'fresh-password-1' };
  assert.equal((await call('auth/reset', { body })).status, 200);
  assert.equal((await call('auth/reset', { body })).status, 400);
  assert.equal((await call('auth/me', { cookie: me.cookie })).status, 401);
  assert.equal((await login(me.email, password)).status, 401);
  assert.equal((await login(me.email, 'fresh-password-1')).status, 200);
});

test('expired links are refused', async () => {
  const me = await makeUser('late', 'STAFF');
  await call('auth/forgot', { body: { email: me.email } });
  await mailTo(me.email, 'Reset your password');
  await db().authToken.updateMany({ where: { userId: me.id }, data: { expiresAt: new Date(0) } });
  const body = { token: linkToken(me.email), newPassword: 'fresh-password-1' };
  assert.equal((await call('auth/reset', { body })).status, 400);
});

// An order to an area without a fee
const delivery = {
  paymentMethod: 'CASH',
  customerName: 'Anna',
  phone: '+961 70 000 000',
  address: 'Main street 1',
  fulfilment: 'DELIVERY',
  currency: 'LBP',
};
let freeArea;
async function deliveryTo(total) {
  // Open all day, so the tests also pass at night
  await db().shopSettings.update({ where: { id: 1 }, data: { opensAt: 0, closesAt: 24 } });
  freeArea ??= await db().deliveryArea.create({ data: { name: `Free ${Date.now()}`, feeCents: 0 } });
  return { ...delivery, areaId: freeArea.id, expectedTotalCents: total };
}

test('orders: no account needed, only the key opens one, server prices, all or nothing', async () => {
  const staff = await makeUser('clerk', 'STAFF');
  const item = await db().item.create({ data: { name: 'Cake', priceCents: 400 } });
  const requestId = require('node:crypto').randomUUID();
  const order = async (lines) => call('orders', { body: { ...(await deliveryTo(1200)), lines, requestId } });

  assert.equal((await order([])).status, 400);
  assert.equal((await order([{ itemId: item.id, quantity: 1, priceCents: 1 }])).status, 400);
  assert.equal(
    (
      await order([
        { itemId: item.id, quantity: 1 },
        { itemId: item.id, quantity: 1 },
      ])
    ).status,
    400,
  );
  assert.equal(
    (
      await order([
        { itemId: item.id, quantity: 1 },
        { itemId: 2147483647, quantity: 1 },
      ])
    ).status,
    400,
  );
  assert.equal(await db().order.count({ where: { requestId } }), 0);

  const created = await order([{ itemId: item.id, quantity: 3 }]);
  assert.equal(created.status, 201);
  const { id, totalCents } = await created.json();
  assert.equal(totalCents, 1200);

  const mine = (key) => call('orders/mine', { body: { requestId: key } });
  assert.equal((await (await mine(requestId)).json()).id, id);
  assert.equal((await mine(require('node:crypto').randomUUID())).status, 404);
  for (const bad of [String(id), '', null, { not: '' }, undefined]) assert.equal((await mine(bad)).status, 400);
  // The number of an order opens nothing without a staff account
  assert.equal((await call(`orders/${id}`)).status, 401);
  assert.equal((await call('orders')).status, 401);
  assert.equal((await call(`orders/${id}`, { cookie: staff.cookie })).status, 200);

  const setStatus = (status, cookie = staff.cookie) =>
    call(`orders/${id}`, { method: 'PATCH', cookie, body: { status } });
  assert.equal((await setStatus('PAID', '')).status, 401);
  assert.equal((await setStatus('PAID')).status, 200);
  assert.equal((await setStatus('PAID')).status, 409);
  assert.equal((await setStatus('CANCELLED')).status, 200);

  // Deleting the item keeps the old order readable
  await db().item.delete({ where: { id: item.id } });
  const kept = await (await mine(requestId)).json();
  assert.equal(kept.lines[0].name, 'Cake');

  // After a week the key opens nothing
  await db().order.update({ where: { id }, data: { createdAt: new Date(Date.now() - 8 * 86_400_000) } });
  assert.equal((await mine(requestId)).status, 404);
  assert.equal((await call(`orders/${id}`, { cookie: staff.cookie })).status, 200);
});

test('a repeated order request creates one order, also when sent at the same moment', async () => {
  const item = await db().item.create({ data: { name: 'Pie', priceCents: 100 } });
  const requestId = require('node:crypto').randomUUID();
  const base = await deliveryTo(100);
  const send = (quantity) => call('orders', { body: { ...base, requestId, lines: [{ itemId: item.id, quantity }] } });
  const ids = await Promise.all([send(1), send(1), send(1)].map(async (res) => (await (await res).json()).id));
  assert.equal(new Set(ids).size, 1);
  assert.equal((await (await send(1)).json()).id, ids[0]);
  assert.equal((await send(2)).status, 409);
  assert.equal(await db().order.count({ where: { requestId } }), 1);
});

test('customers cancel only their own new order; large totals work', async () => {
  const item = await db().item.create({ data: { name: 'Car', priceCents: 900_000_000_000 } });
  const requestId = require('node:crypto').randomUUID();
  const body = { ...(await deliveryTo(1_800_000_000_000)), requestId, lines: [{ itemId: item.id, quantity: 2 }] };
  const order = await (await call('orders', { body })).json();
  assert.equal(order.totalCents, 1_800_000_000_000);
  const cancel = (key) => call('orders/mine/cancel', { body: { requestId: key } });
  assert.equal((await cancel(require('node:crypto').randomUUID())).status, 404);
  assert.equal((await db().order.findUnique({ where: { id: order.id } })).status, 'NEW');
  assert.equal((await (await cancel(requestId)).json()).status, 'CANCELLED');
  assert.equal((await cancel(requestId)).status, 409);
  const entry = { action: 'order.status=CANCELLED', actorId: 0, targetId: order.id };
  assert.equal(await db().auditLog.count({ where: entry }), 1);
});

test('a backup code works once, and two used at the same moment both stay used', async () => {
  const me = await makeUser('codes', 'STAFF');
  const sha = (value) => require('node:crypto').createHash('sha256').update(value).digest('hex');
  const account = app.get(require('../dist/auth/account.service').AccountService);
  await db().user.update({ where: { id: me.id }, data: { backupCodes: [sha('aaaaaaaaaa'), sha('bbbbbbbbbb')] } });
  const user = { id: me.id, totpSecret: null };
  const used = await Promise.all(['aaaaaaaaaa', 'bbbbbbbbbb', 'aaaaaaaaaa'].map((c) => account.useCode(user, c)));
  assert.equal(used.filter(Boolean).length, 2);
  assert.deepEqual((await db().user.findUnique({ where: { id: me.id } })).backupCodes, []);
});

test('changing email needs the password and the link sent to the new address', async () => {
  const me = await makeUser('move', 'STAFF');
  const newEmail = `moved-${Date.now()}@example.com`;
  const ask = (password_, to = newEmail) =>
    call('auth/email', { cookie: me.cookie, body: { password: password_, newEmail: to } });
  assert.equal((await ask('wrong-password')).status, 400);
  assert.equal((await ask(password, 'x@deleted.invalid')).status, 400);
  assert.equal((await ask(password)).status, 200);
  assert.equal(mails.findLast((mail) => mail.to === me.email).subject, 'Your email is being changed');
  const token = linkToken(newEmail);
  const confirm = (pass) => call('auth/email/confirm', { body: { token, password: pass } });
  assert.equal((await confirm('wrong-password')).status, 400);
  assert.equal((await confirm(password)).status, 200);
  assert.equal((await confirm(password)).status, 400);
  assert.equal((await call('auth/me', { cookie: me.cookie })).status, 401);
  assert.equal((await login(me.email, password)).status, 401);
  const signedIn = await login(newEmail, password);
  assert.equal(signedIn.status, 200);
  const data = await (await call('auth/export', { cookie: cookieOf(signedIn) })).json();
  assert.ok(data.activity.some((entry) => entry.action === 'email.changed'));
  assert.ok(data.activity.some((entry) => entry.action === 'login'));
});

test('a deleted account cannot be enabled again', async () => {
  const admin = await makeUser('keeper', 'ADMIN');
  const gone = await makeUser('gone', 'STAFF');
  assert.equal((await call('auth/delete', { cookie: gone.cookie, body: { password } })).status, 200);
  const res = await call(`users/${gone.id}`, { method: 'PATCH', cookie: admin.cookie, body: { disabled: false } });
  assert.equal(res.status, 400);
});

test('cleanup removes expired links and old audit entries only', async () => {
  const me = await makeUser('tidy', 'STAFF');
  const old = new Date(Date.now() - 400 * 86_400_000);
  await db().auditLog.create({ data: { action: 'old', actorId: me.id, targetId: me.id, createdAt: old } });
  await db().auditLog.create({ data: { action: 'new', actorId: me.id, targetId: me.id } });
  await db().authToken.create({
    data: { userId: me.id, type: 'RESET_PASSWORD', tokenHash: `x${me.id}`, expiresAt: old },
  });
  await app.get(require('../dist/common/cleanup.service').CleanupService).run();
  const left = await db().auditLog.findMany({ where: { actorId: me.id } });
  assert.deepEqual(
    left.map((entry) => entry.action),
    ['new'],
  );
  assert.equal(await db().authToken.count({ where: { userId: me.id } }), 0);
});

test('a failed email is saved, encrypted, and sent after a restart', async () => {
  const { MailService } = require('../dist/mail/mail.service');
  const to = `queue-${Date.now()}@example.com`;
  const sent = [];
  const before = new MailService(db());
  before.transport = { sendMail: () => Promise.reject(new Error('service down')) };
  await before.queue(to, 'Reset', 'secret-link');
  const saved = await db().email.findFirst({ where: { to } });
  assert.equal(saved.attempts, 1);
  assert.ok(!saved.text.includes('secret-link'));
  // A new service, as after a restart, finds it in the database
  await db().email.update({ where: { id: saved.id }, data: { nextTryAt: new Date(0) } });
  const after = new MailService(db());
  after.transport = { sendMail: async (mail) => sent.push(mail) };
  await Promise.all([after.processDue(), after.processDue()]);
  assert.deepEqual(
    sent.map((mail) => mail.text),
    ['secret-link'],
  );
  assert.equal(await db().email.count({ where: { to } }), 0);
});

test('every request has an id', async () => {
  const sent = await call('nope', { headers: { 'X-Request-Id': 'abc-123' } });
  assert.equal(sent.headers.get('x-request-id'), 'abc-123');
  assert.equal((await sent.json()).requestId, 'abc-123');
  const bad = await call('health', { headers: { 'X-Request-Id': 'not a valid id!' } });
  assert.notEqual(bad.headers.get('x-request-id'), 'not a valid id!');
});

test('slow database queries are stopped', async () => {
  await assert.rejects(db().$queryRaw`SELECT pg_sleep(5)::text`);
});

test('rate limits: login, and every other route', async () => {
  const from = (ip) => ({ 'X-Forwarded-For': ip });
  const statuses = [];
  for (let i = 0; i < 6; i++) {
    const body = { email: 'nobody@example.com', password };
    statuses.push((await call('auth/login', { body, headers: from('10.9.0.1') })).status);
  }
  assert.deepEqual(statuses, [401, 401, 401, 401, 401, 429]);
  let last;
  // Invented orders
  const orders = [];
  for (let i = 0; i < 11; i++) orders.push((await call('orders', { body: {}, headers: from('10.9.0.3') })).status);
  assert.deepEqual([orders[9], orders[10]], [400, 429]);
  for (let i = 0; i < 101; i++) last = (await call('items', { headers: from('10.9.0.2') })).status;
  assert.equal(last, 429);
  assert.equal((await call('health', { headers: from('10.9.0.2') })).status, 200);
});

test('the API documentation lists routes and input fields', async () => {
  const doc = await (await fetch(url.replace('/v1/', '/') + 'docs-json')).json();
  assert.ok(doc.paths['/api/v1/orders']);
  assert.ok(doc.components.schemas.Credentials.properties.email);
  assert.ok(doc.components.schemas.OrderInput.properties.lines);
});

test('two-factor login, data export, account deletion and audit log', async () => {
  const db = app.get(require('../dist/database/prisma.service').PrismaService);
  const { totp } = require('../dist/auth/totp');
  const address = `z${email}`;
  const hashed = await require('bcryptjs').hash(password, 4);
  await db.user.create({ data: { email: address, password: hashed, role: 'STAFF', emailVerified: true } });
  const signIn = (code) => call('auth/login', { body: { email: address, password, code } });
  const cookie = (await signIn()).headers.get('set-cookie').split(';')[0];

  const { secret } = await (await call('auth/2fa/setup', { cookie, body: { password } })).json();
  const step = Math.floor(Date.now() / 30_000);
  const enabled = await call('auth/2fa/enable', { cookie, body: { code: totp(secret, step) } });
  assert.equal(enabled.status, 200);
  // Turning it on again must not hand out new backup codes without the password
  const { codes } = await enabled.json();
  const [first] = codes;
  assert.match(first, /^[a-f0-9]{20}$/);
  const again = await call('auth/2fa/enable', { cookie, body: { code: first } });
  assert.equal(again.status, 400);
  assert.equal((await signIn()).status, 401);
  assert.equal((await signIn(totp(secret, step))).status, 401); // a used code is refused
  assert.equal((await signIn(totp(secret, step + 1))).status, 200);
  assert.equal((await signIn(codes[1])).status, 200);
  assert.equal((await signIn(codes[1])).status, 401);
  // Shorter codes given out by earlier versions still work
  const user = await db.user.findUnique({ where: { email: address } });
  const backup = 'abcdef0123';
  const saved = require('node:crypto').createHash('sha256').update(backup).digest('hex');
  await db.user.update({ where: { id: user.id }, data: { backupCodes: [saved] } });
  assert.equal((await signIn(backup)).status, 200);
  assert.equal((await signIn(backup)).status, 401);

  const data = await (await call('auth/export', { cookie })).json();
  assert.equal(data.account.email, address);
  assert.equal(data.account.password, undefined);

  assert.equal((await call('users/audit', { cookie })).status, 403);
  assert.equal((await call('auth/delete', { cookie, body: { password: 'wrong-one' } })).status, 400);
  assert.equal((await call('auth/delete', { cookie, body: { password } })).status, 200);
  assert.equal((await call('auth/me', { cookie })).status, 401);
  assert.equal(await db.user.findUnique({ where: { email: address } }), null);
  assert.ok(await db.auditLog.findFirst({ where: { action: 'account.deleted' } }));
});

test('the audit log comes in pages, newest first, and says who did it', async () => {
  const admin = await makeUser('reader', 'ADMIN');
  for (const action of ['first', 'second'])
    await db().auditLog.create({ data: { action, actorId: admin.id, targetId: 5 } });
  // An entry can be about someone who is not in the database
  await db().auditLog.create({ data: { action: 'third', actorId: 2147483647, targetId: 5 } });
  const read = async (page) => (await call(`users/audit?limit=2&page=${page}`, { cookie: admin.cookie })).json();
  const one = await read(1);
  assert.deepEqual(
    one.items.map((entry) => [entry.action, entry.actorEmail]),
    [
      ['third', null],
      ['second', admin.email],
    ],
  );
  assert.equal(one.hasMore, true);
  assert.equal((await read(2)).items[0].action, 'first');
  assert.deepEqual(await read(100000), { items: [], hasMore: false });
});

test('item changes are audited', async () => {
  const db = app.get(require('../dist/database/prisma.service').PrismaService);
  const items = app.get(require('../dist/items/items.service').ItemsService);
  const item = await items.create(7, { name: 'Audited', priceCents: 1 });
  await items.remove(7, item.id);
  assert.equal(
    await db.auditLog.count({ where: { actorId: 7, targetId: item.id, action: { startsWith: 'item.' } } }),
    2,
  );
});

test('secrets are encrypted, admins need 2FA, and wrong passwords pause the account', async () => {
  const db = app.get(require('../dist/database/prisma.service').PrismaService);
  const address = `h${email}`;
  const hashed = await require('bcryptjs').hash(password, 4);
  await db.user.create({ data: { email: address, password: hashed, role: 'ADMIN', emailVerified: true } });
  const signIn = (pass) => call('auth/login', { body: { email: address, password: pass } });
  const cookie = (await signIn(password)).headers.get('set-cookie').split(';')[0];

  process.env.REQUIRE_ADMIN_2FA = 'true';
  assert.equal((await call('users', { cookie })).status, 403);
  const { secret } = await (await call('auth/2fa/setup', { cookie, body: { password } })).json();
  delete process.env.REQUIRE_ADMIN_2FA;
  const saved = (await db.user.findUnique({ where: { email: address } })).totpSecret;
  assert.ok(saved.startsWith('v1.') && !saved.includes(secret));
  assert.equal(require('../dist/auth/secret-box').open(saved), secret);

  for (let i = 0; i < 5; i++) assert.equal((await signIn('wrong-password')).status, 401);
  assert.equal((await signIn(password)).status, 401); // paused
  await db.user.update({ where: { email: address }, data: { lockedUntil: new Date(0) } });
  assert.equal((await signIn(password)).status, 200);
});

test('health and security headers', async () => {
  const res = await call('health');
  assert.equal(res.status, 200);
  assert.ok(res.headers.get('strict-transport-security'));
  assert.equal(res.headers.get('x-powered-by'), null);
});

test('a paused account still lets its owner in from a known browser', async () => {
  const email = `owner-${Date.now()}@example.com`;
  const password = 'correct-horse-battery';
  const { hash } = require('bcryptjs');
  await db().user.create({ data: { email, password: await hash(password, 4), role: 'STAFF', emailVerified: true } });
  const first = await call('auth/login', { body: { email, password } });
  const device = first.headers
    .getSetCookie()
    .find((c) => c.startsWith('device='))
    .split(';')[0];
  await db().user.update({ where: { email }, data: { lockedUntil: new Date(Date.now() + 60_000) } });
  assert.equal((await call('auth/login', { body: { email, password } })).status, 401);
  assert.equal((await call('auth/login', { body: { email, password }, cookie: 'device=wrong' })).status, 401);
  assert.equal((await call('auth/login', { body: { email, password }, cookie: device })).status, 200);
});

test('two admins demoting each other at once still leaves one', async () => {
  const { hash } = require('bcryptjs');
  const password = 'correct-horse-battery';
  await db().user.updateMany({ where: { role: 'ADMIN' }, data: { disabled: true } });
  const admins = [];
  for (const name of ['first', 'second']) {
    const email = `${name}-${Date.now()}@example.com`;
    const data = { email, password: await hash(password, 4), emailVerified: true, role: 'ADMIN' };
    const { id } = await db().user.create({ data });
    admins.push({ id, cookie: cookieOf(await call('auth/login', { body: { email, password } })) });
  }
  const [a, b] = admins;
  const demote = (from, to) =>
    call(`users/${to.id}`, { method: 'PATCH', cookie: from.cookie, body: { role: 'STAFF' } });
  await Promise.all([demote(a, b), demote(b, a)]);
  assert.equal(await db().user.count({ where: { role: 'ADMIN', disabled: false } }), 1);
});

test('a device cookie holding an object is ignored', async () => {
  const body = { email: 'nobody@example.com', password };
  for (const value of ['j:{"a":1}', 'j:{"length":1000}', 'j:[1,2]']) {
    const res = await call('auth/login', { body, cookie: `device=${encodeURIComponent(value)}` });
    assert.equal(res.status, 401);
  }
});

test('an item version that is too large is refused as invalid input', async () => {
  const staff = await makeUser('version', 'ADMIN');
  const item = await (await call('items', { cookie: staff.cookie, body: { name: 'V', priceCents: 1 } })).json();
  const body = { name: 'V', priceCents: 1, version: 9999999999 };
  assert.equal((await call(`items/${item.id}`, { method: 'PATCH', cookie: staff.cookie, body })).status, 400);
});

test('forgot password answers without waiting for the account lookup', async () => {
  const users = db().user;
  const original = users.findUnique;
  let release;
  users.findUnique = () => new Promise((resolve) => (release = () => resolve(null)));
  try {
    const answer = call('auth/forgot', { body: { email: 'nobody@example.com' } });
    const late = new Promise((resolve) => setTimeout(() => resolve({ status: 'waited' }), 1000));
    assert.equal((await Promise.race([answer, late])).status, 200);
  } finally {
    release?.();
    users.findUnique = original;
  }
});

test('the site can see the two-factor state, turn it off, and gets readable errors', async () => {
  const boss = await makeUser('twofactor', 'ADMIN');
  const me = async () => (await call('auth/me', { cookie: boss.cookie })).json();
  let state = await me();
  assert.deepEqual([state.twoFactor, state.needsTwoFactor], [false, false]);
  process.env.REQUIRE_ADMIN_2FA = 'true';
  state = await me();
  delete process.env.REQUIRE_ADMIN_2FA;
  assert.deepEqual([state.role, state.needsTwoFactor], ['ADMIN', true]);

  const { totp } = require('../dist/auth/totp');
  const { secret } = await (await call('auth/2fa/setup', { cookie: boss.cookie, body: { password } })).json();
  const code = totp(secret, Math.floor(Date.now() / 30_000));
  const { codes } = await (await call('auth/2fa/enable', { cookie: boss.cookie, body: { code } })).json();
  assert.equal((await me()).twoFactor, true);
  const off = await call('auth/2fa/disable', { cookie: boss.cookie, body: { password, code: codes[0] } });
  assert.equal(off.status, 200);
  assert.equal((await me()).twoFactor, false);

  const pricey = await call('items', { cookie: boss.cookie, body: { name: 'P', priceCents: 1e15 } });
  assert.deepEqual((await pricey.json()).errors, ['The price is too high']);
  const long = { currentPassword: password, newPassword: 'x'.repeat(80) };
  const refused = await call('auth/password', { cookie: boss.cookie, body: long });
  assert.deepEqual((await refused.json()).errors, ['The password is too long']);
});

test('orders keep delivery details, email the shop, and old ones forget the person when the account is deleted', async () => {
  const me = await makeUser('buyer', 'STAFF');
  const item = await db().item.create({ data: { name: 'Tea', priceCents: 150 } });
  const base = await deliveryTo(300);
  const order = (extra, headers) => {
    const requestId = require('node:crypto').randomUUID();
    const body = { ...base, requestId, lines: [{ itemId: item.id, quantity: 2 }], ...extra };
    return call('orders', { body, headers });
  };
  for (const bad of [{ phone: 'call me' }, { address: '  ' }, { note: 'a\u0000b' }, { paymentMethod: 'CARD' }])
    assert.equal((await order(bad)).status, 400, JSON.stringify(bad));
  assert.equal((await order({ paymentMethod: 'TRANSFER' })).status, 400); // not offered

  process.env.PAYMENT_TRANSFER_INSTRUCTIONS = 'Send to 00 000 000';
  process.env.ORDER_EMAIL = 'shop@example.com';
  const info = await (await call('orders/payment-info')).json();
  assert.equal(info.transferInstructions, 'Send to 00 000 000');
  const extra = { paymentMethod: 'TRANSFER', paymentReference: 'T-1', note: ' Ring twice ' };
  const sent = await order(extra, { 'Accept-Language': 'ar' });
  delete process.env.PAYMENT_TRANSFER_INSTRUCTIONS;
  delete process.env.ORDER_EMAIL;
  assert.equal(sent.status, 201);
  const saved = await sent.json();
  assert.equal(saved.note, 'Ring twice');
  assert.equal(saved.paymentReference, 'T-1');
  // The customer writes in Arabic, the email to the shop has its own language
  assert.equal(mails.findLast((mail) => mail.to === 'shop@example.com').subject, `New order #${saved.id}`);

  // An order from the time of customer accounts has an owner. While it is open, it blocks deletion
  await db().order.update({ where: { id: saved.id }, data: { userId: me.id } });
  assert.equal((await call('auth/delete', { cookie: me.cookie, body: { password } })).status, 400);
  assert.ok((await call('orders/mine/cancel', { body: { requestId: saved.requestId } })).ok);
  assert.equal((await call('auth/delete', { cookie: me.cookie, body: { password } })).status, 200);
  const left = await db().order.findUnique({ where: { id: saved.id } });
  assert.deepEqual(
    [left.customerName, left.phone, left.address, left.areaName, left.note, left.paymentReference],
    [null, null, null, null, null, null],
  );
  assert.equal(left.totalCents, 300n);
});

test('contact messages: anyone sends, staff read, robots are ignored', async () => {
  const staff = await makeUser('desk', 'STAFF');
  const customer = await makeUser('visitor', 'CUSTOMER');
  const note = { name: ' Ben ', email: 'ben@example.com', message: 'Are you open on Sunday?' };
  process.env.CONTACT_EMAIL = 'desk@example.com';
  assert.equal((await call('contact', { body: note })).status, 200);
  assert.equal((await call('contact', { body: { ...note, message: 'BUY NOW', website: 'http://spam' } })).status, 200);
  delete process.env.CONTACT_EMAIL;
  assert.equal(mails.filter((mail) => mail.to === 'desk@example.com').length, 1);
  assert.equal((await call('contact', { body: { ...note, message: 'null \u0000 inside' } })).status, 400);
  assert.equal((await call('contact', { body: { ...note, email: 'nope' } })).status, 400);

  assert.equal((await call('contact')).status, 401);
  assert.equal((await call('contact', { cookie: customer.cookie })).status, 401);
  const { items } = await (await call('contact', { cookie: staff.cookie })).json();
  assert.deepEqual([items[0].name, items[0].message], ['Ben', note.message]);
  const remove = (cookie) => call(`contact/${items[0].id}`, { method: 'DELETE', cookie });
  assert.equal((await remove(customer.cookie)).status, 401);
  assert.equal((await remove(staff.cookie)).status, 200);
  assert.equal((await remove(staff.cookie)).status, 404);
  // Only the delete that worked is in the audit log
  const entry = { action: 'contact.deleted', actorId: staff.id, targetId: items[0].id };
  assert.equal(await db().auditLog.count({ where: entry }), 1);

  const old = { ...note, createdAt: new Date(Date.now() - 400 * 86_400_000) };
  const { id } = await db().contactMessage.create({ data: old });
  await app.get(require('../dist/common/cleanup.service').CleanupService).run();
  assert.equal(await db().contactMessage.findUnique({ where: { id } }), null);
});

test('item pictures: admin only, real pictures only, up to 2 MB', async () => {
  const staff = await makeUser('photos', 'ADMIN');
  const customer = await makeUser('looker', 'CUSTOMER');
  const item = await (await call('items', { cookie: staff.cookie, body: { name: 'Pic', priceCents: 1 } })).json();
  assert.equal(item.imageVersion, null);
  const path = `items/${item.id}/image`;
  const png = (size) => Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), Buffer.alloc(size - 8, 7)]);
  const put = (data, cookie = staff.cookie, to = path) =>
    call(to, { method: 'PUT', cookie, body: { data: data.toString('base64') } });
  const full = png(2 * 1024 * 1024);

  assert.equal((await call(path, { cookie: customer.cookie })).status, 404);
  assert.equal((await put(png(100), customer.cookie)).status, 401);
  assert.equal((await put(Buffer.from('<svg onload="alert(1)">'))).status, 400);
  assert.equal((await put(png(2 * 1024 * 1024 + 1))).status, 400);
  assert.equal((await put(png(100), staff.cookie, 'items/2147483647/image')).status, 404);
  assert.equal((await put(full)).status, 200);

  const shown = await call(path, { cookie: customer.cookie });
  assert.equal(shown.headers.get('content-type'), 'image/png');
  assert.equal(shown.headers.get('x-content-type-options'), 'nosniff');
  assert.ok(Buffer.from(await shown.arrayBuffer()).equals(full));
  // The version tells browsers when to load the picture again, also after an edit
  const edited = await call(`items/${item.id}`, {
    method: 'PATCH',
    cookie: staff.cookie,
    body: { name: 'Pic 2', priceCents: 2, version: 0 },
  });
  assert.ok((await edited.json()).imageVersion > 0);
  // Other routes still refuse large bodies
  const large = await call('contact', { body: { name: 'x'.repeat(200_000) } });
  assert.equal(large.status, 413);

  assert.equal((await call(path, { method: 'DELETE', cookie: customer.cookie })).status, 401);
  assert.equal((await call(path, { method: 'DELETE', cookie: staff.cookie })).status, 200);
  assert.equal((await call(path, { cookie: customer.cookie })).status, 404);
  assert.ok((await db().auditLog.count({ where: { actorId: staff.id, action: { startsWith: 'item.image' } } })) >= 2);
});

test('visitors see items and pictures without signing in, and nothing more', async () => {
  const staff = await makeUser('shopkeeper', 'ADMIN');
  const body = { name: 'Window', priceCents: 700 };
  const item = await (await call('items', { cookie: staff.cookie, body })).json();
  const data = Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), Buffer.alloc(50, 7)]).toString('base64');
  assert.equal(
    (await call(`items/${item.id}/image`, { method: 'PUT', cookie: staff.cookie, body: { data } })).status,
    200,
  );

  assert.equal((await call('items')).status, 200);
  const seen = await (await call(`items/${item.id}`)).json();
  assert.equal(seen.name, 'Window');
  assert.equal((await call(`items/${item.id}/image`)).status, 200);
  // An old or broken cookie must not hide the shop
  assert.equal((await call('items', { cookie: 'token=broken' })).status, 200);

  const path = `items/${item.id}`;
  assert.equal((await call('items', { body })).status, 401);
  assert.equal((await call(path, { method: 'PATCH', body: { ...body, version: 0 } })).status, 401);
  assert.equal((await call(`${path}?version=0`, { method: 'DELETE' })).status, 401);
  assert.equal((await call(`${path}/image`, { method: 'PUT', body: { data } })).status, 401);
  assert.equal((await call(`${path}/image`, { method: 'DELETE' })).status, 401);
  assert.equal((await call('orders')).status, 401);
});

test('delivered: cash goes straight there, a transfer is paid first, and it is final', async () => {
  const staff = await makeUser('courier', 'STAFF');
  const old = await makeUser('buyer', 'CUSTOMER');
  const make = (paymentMethod, userId) => db().order.create({ data: { userId, totalCents: 100, paymentMethod } });
  const move = async (order, status, cookie = staff.cookie) =>
    (await call(`orders/${order.id}`, { cookie, body: { status }, method: 'PATCH' })).status;

  // Whish is paid at the door too
  for (const method of ['CASH', 'WHISH']) {
    const door = await make(method);
    assert.equal(await move(door, 'DELIVERED', old.cookie), 401);
    assert.equal(await move(door, 'DELIVERED'), 200);
    for (const status of ['PAID', 'CANCELLED', 'DELIVERED']) assert.equal(await move(door, status), 409, status);
  }

  const transfer = await make('TRANSFER');
  assert.equal(await move(transfer, 'DELIVERED'), 409);
  assert.equal(await move(transfer, 'PAID'), 200);
  // The waiting list: paid ones still need a driver, delivered ones are done
  const waiting = async () => (await (await call('orders?show=open&limit=100', { cookie: staff.cookie })).json()).items;
  assert.ok((await waiting()).some((order) => order.id === transfer.id));
  assert.ok((await waiting()).every((order) => ['NEW', 'PAID'].includes(order.status)));
  assert.equal((await call('orders?show=all', { cookie: staff.cookie })).status, 400);
  assert.equal(await move(transfer, 'DELIVERED'), 200);
  assert.ok(!(await waiting()).some((order) => order.id === transfer.id));

  // An old order with an owner: paid but not delivered still blocks deleting the account
  const owner = await makeUser('owner-of-order', 'STAFF');
  const theirs = await make('TRANSFER', owner.id);
  const erase = () => call('auth/delete', { cookie: owner.cookie, body: { password } });
  assert.equal(await move(theirs, 'PAID'), 200);
  assert.equal((await erase()).status, 400);
  assert.equal(await move(theirs, 'DELIVERED'), 200);
  assert.equal((await erase()).status, 200);
});

test('deleting an account removes its contact messages only', async () => {
  const me = await makeUser('writer', 'STAFF');
  const other = `other-${me.email}`;
  const write = (address) =>
    db().contactMessage.create({ data: { name: 'N', email: address, message: 'Hello there' } });
  // Capital letters in the typed address make no difference
  await write(me.email.toUpperCase());
  await write(other);
  assert.equal((await call('auth/delete', { cookie: me.cookie, body: { password } })).status, 200);
  const left = await db().contactMessage.findMany({ where: { email: { in: [me.email.toUpperCase(), other] } } });
  assert.deepEqual(
    left.map((message) => message.email),
    [other],
  );
});

test('menu: hidden items stay hidden, items without a price cannot be ordered, only the admin changes it', async () => {
  const admin = await makeUser('chef', 'ADMIN');
  const staff = await makeUser('waiter', 'STAFF');
  const buyer = await makeUser('hungry', 'CUSTOMER');
  const name = `Taouk ${Date.now()}`;
  const make = async (extra) =>
    (
      await call('items', { cookie: admin.cookie, body: { name, priceCents: 500, category: 'GRILLS', ...extra } })
    ).json();
  assert.equal((await call('items', { cookie: staff.cookie, body: { name, priceCents: 1 } })).status, 403);
  for (const bad of [
    { category: 'SOUP' },
    { size: 'x'.repeat(41) },
    { description: 'x'.repeat(501) },
    { hidden: 'no' },
  ])
    assert.equal((await call('items', { cookie: admin.cookie, body: { name, priceCents: 1, ...bad } })).status, 400);

  const hidden = await make({ hidden: true });
  const noPrice = await make({ priceCents: null });
  const meal = await make({ size: 'Meal', description: 'With bread' });
  const data = Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), Buffer.alloc(50, 7)]).toString('base64');
  await call(`items/${hidden.id}/image`, { method: 'PUT', cookie: admin.cookie, body: { data } });

  assert.equal((await call(`items/${hidden.id}`, { cookie: buyer.cookie })).status, 404);
  assert.equal((await call(`items/${hidden.id}/image`)).status, 404);
  assert.equal((await call(`items/${hidden.id}/image/preview`, { cookie: staff.cookie })).status, 403);
  assert.equal((await call(`items/${hidden.id}/image/preview`, { cookie: admin.cookie })).status, 200);
  const all = async (path, cookie) => {
    const found = [];
    for (let page = 1, more = true; more; page++) {
      const part = await (await call(`${path}?limit=100&page=${page}`, { cookie })).json();
      found.push(...part.items);
      more = part.hasMore;
    }
    return found.filter((item) => item.name === name).map((item) => item.id);
  };
  assert.deepEqual(await all('items'), [noPrice.id, meal.id]);
  assert.deepEqual(await all('items/all', admin.cookie), [hidden.id, noPrice.id, meal.id]);
  assert.equal((await call('items/all', { cookie: buyer.cookie })).status, 401);

  const base = await deliveryTo(500);
  const order = (itemId) => {
    const requestId = require('node:crypto').randomUUID();
    return call('orders', { body: { ...base, requestId, lines: [{ itemId, quantity: 1 }] } });
  };
  assert.equal((await order(hidden.id)).status, 400);
  assert.equal((await order(noPrice.id)).status, 400);
  // The choice is written on the order, or the kitchen would not know it
  assert.equal((await (await order(meal.id)).json()).lines[0].name, `${name} (Meal)`);
});

test('orders: delivery fee, pickup, dollars, opening hours and a price that changed', async () => {
  const admin = await makeUser('owner', 'ADMIN');
  const staff = await makeUser('phone', 'STAFF');
  const base = await deliveryTo(0);
  const item = await db().item.create({ data: { name: 'Mix', priceCents: 190_000_000 } });
  const send = (extra, requestId = require('node:crypto').randomUUID()) => {
    const body = { ...base, requestId, lines: [{ itemId: item.id, quantity: 1 }], ...extra };
    return call('orders', { body });
  };

  // Areas and settings: admin only, checked, in the audit log
  const area = { name: `Near ${Date.now()}`, feeCents: 10_000_000 };
  assert.equal((await call('shop/areas', { cookie: staff.cookie, body: area })).status, 403);
  assert.equal((await call('shop/areas', { cookie: admin.cookie, body: { ...area, feeCents: -1 } })).status, 400);
  const near = await (await call('shop/areas', { cookie: admin.cookie, body: area })).json();
  assert.equal((await call('shop/areas', { cookie: admin.cookie, body: area })).status, 409);
  const save = (extra, cookie = admin.cookie) => {
    const body = { usdRate: null, opensAt: 0, closesAt: 24, whatsappMaarakeh: null, whatsappAbbasiyeh: null, ...extra };
    return call('shop', { method: 'PUT', cookie, body });
  };
  assert.equal((await save({}, staff.cookie)).status, 403);
  for (const bad of [{ usdRate: 0 }, { opensAt: 24 }, { opensAt: 5, closesAt: 5 }, { whatsappMaarakeh: '70/937613' }])
    assert.equal((await save(bad)).status, 400, JSON.stringify(bad));

  // Delivery: the server adds the fee and keeps a copy
  const total = 200_000_000;
  const sent = await send({ areaId: near.id, expectedTotalCents: total });
  assert.equal(sent.status, 201);
  const order = await sent.json();
  assert.deepEqual([order.totalCents, order.deliveryFeeCents, order.areaName], [total, area.feeCents, area.name]);
  await call(`shop/areas/${near.id}`, { method: 'PATCH', cookie: admin.cookie, body: { ...area, feeCents: 1 } });
  const kept = await (await call(`orders/${order.id}`, { cookie: staff.cookie })).json();
  assert.equal(kept.deliveryFeeCents, area.feeCents);
  // The fee is lower now: an order with the old total is refused, not saved with another price
  assert.equal((await send({ areaId: near.id, expectedTotalCents: total })).status, 409);
  assert.equal((await send({ areaId: 2147483647, expectedTotalCents: 190_000_000 })).status, 400);
  assert.equal((await send({ areaId: undefined, expectedTotalCents: 190_000_000 })).status, 400);

  // Pickup: a branch, no address and no fee
  const pickup = { fulfilment: 'PICKUP', address: undefined, areaId: undefined, expectedTotalCents: 190_000_000 };
  assert.equal((await send(pickup)).status, 400);
  assert.equal((await send({ ...pickup, branch: 'BEIRUT' })).status, 400);
  assert.equal((await send({ ...pickup, branch: 'MAARAKEH', areaId: near.id })).status, 400);
  const requestId = require('node:crypto').randomUUID();
  const taken = await (await send({ ...pickup, branch: 'MAARAKEH' }, requestId)).json();
  assert.deepEqual([taken.branch, taken.deliveryFeeCents, taken.address], ['MAARAKEH', 0, null]);
  // Another branch is another order
  assert.equal((await send({ ...pickup, branch: 'ABBASIYEH' }, requestId)).status, 409);
  assert.equal((await (await send({ ...pickup, branch: 'MAARAKEH' }, requestId)).json()).id, taken.id);

  // Dollars: only with a rate, which stays on the order
  const dollars = { ...pickup, branch: 'MAARAKEH', currency: 'USD', paymentMethod: 'WHISH' };
  assert.equal((await send(dollars)).status, 400);
  assert.equal((await save({ usdRate: 89_500 })).status, 200);
  const paid = await (await send(dollars)).json();
  assert.deepEqual([paid.usdRate, paid.totalUsdCents, paid.totalCents], [89_500, 2123, 190_000_000]);

  // Closed: refused, but a repeated request still gets its answer
  const hour = Number(
    new Intl.DateTimeFormat('en', { hour: 'numeric', hourCycle: 'h23', timeZone: 'Asia/Beirut' }).format(),
  );
  const later = (hour + 2) % 24;
  await save({ opensAt: later, closesAt: later + 1 });
  assert.equal((await (await call('shop')).json()).open, false);
  assert.equal((await send({ ...pickup, branch: 'MAARAKEH' })).status, 409);
  assert.equal((await send({ ...pickup, branch: 'MAARAKEH' }, requestId)).status, 201);
  await save({});

  assert.equal((await call(`shop/areas/${near.id}`, { method: 'DELETE', cookie: staff.cookie })).status, 403);
  assert.equal((await call(`shop/areas/${near.id}`, { method: 'DELETE', cookie: admin.cookie })).status, 200);
  assert.equal((await call(`shop/areas/${near.id}`, { method: 'DELETE', cookie: admin.cookie })).status, 404);
  const actions = await db().auditLog.findMany({ where: { actorId: admin.id }, select: { action: true } });
  for (const action of ['area.created', 'area.updated', 'area.deleted', 'shop.settings'])
    assert.ok(
      actions.some((entry) => entry.action === action),
      action,
    );
});

test('page tags: escaped names, 404 for missing pages, no hidden items in the sitemap', async () => {
  const { PagesService } = require('../dist/pages/pages.service');
  const evil = '"><script>alert(1)</script>';
  const shown = await db().item.create({ data: { name: evil, description: `${evil} $& $1`, priceCents: 27_000_000 } });
  const hidden = await db().item.create({ data: { name: 'Secret', description: 'Secret', hidden: true } });
  // A new one, so nothing is remembered from before
  const pages = new PagesService(db());
  const item = await pages.page(`/menu/${shown.id}`);
  assert.equal(item.status, 200);
  assert.ok(!item.head.includes('<script>'));
  assert.match(item.head, /270,000/);
  assert.equal((await pages.page(`/menu/${hidden.id}`)).status, 404);
  const menu = (await pages.page('/menu')).head;
  // Exactly the one script that we wrote ourselves
  assert.equal(menu.match(/<script/g).length, 1);
  assert.equal(menu.match(/<\/script/g).length, 1);
  for (const path of [
    '/nothing',
    '/menu/',
    '/menu/0',
    '/menu/abc',
    '/menu/99999999999',
    '/constructor',
    '/__proto__',
    '/account',
  ])
    assert.equal((await pages.page(path)).status, 404, path);
  for (const path of ['/checkout', '/order', '/staff', '/staff/menu', '/staff/account']) {
    const { status, head } = await pages.page(path);
    assert.equal(status, 200);
    assert.match(head, /noindex/);
  }
  const home = (await pages.page('/')).head;
  assert.match(home, /rel="canonical" href="http:\/\/localhost:5173\/"/);
  assert.equal(JSON.parse(home.match(/ld\+json">(.*)<\/script>/)[1])['@graph'].length, 2);
  const map = await pages.sitemap();
  assert.ok(map.includes(`/menu/${shown.id}<`) && !map.includes(`/menu/${hidden.id}<`) && !map.includes('/staff'));
  await db().item.deleteMany({ where: { id: { in: [shown.id, hidden.id] } } });
});

test('passwords that are easy to guess are refused, old ones still sign in', async () => {
  const address = `easy-${email}`;
  const user = await db().user.create({ data: { email: address, password: 'x', role: 'STAFF', emailVerified: true } });
  await call('auth/forgot', { body: { email: address } });
  while (!mails.some((mail) => mail.to === address)) await new Promise((resolve) => setTimeout(resolve, 20));
  const token = linkToken(address);
  for (const easy of ['password', 'Password123', 'P@ssw0rd!', '12345678', 'aaaaaaaa', 'qwertyuiop', 'letmein123']) {
    const res = await call('auth/reset', { body: { token, newPassword: easy } });
    assert.equal(res.status, 400, easy);
    assert.match((await res.json()).errors.join(), /easy to guess/);
  }
  assert.equal((await db().user.findUnique({ where: { id: user.id } })).password, 'x');

  // An account from before this rule can sign in, but cannot choose another easy password
  const old = await require('bcryptjs').hash('password', 4);
  await db().user.update({ where: { id: user.id }, data: { password: old } });
  const login = await call('auth/login', { body: { email: address, password: 'password' } });
  assert.equal(login.status, 200);
  const cookie = login.headers.get('set-cookie').split(';')[0];
  const change = { currentPassword: 'password', newPassword: 'welcome2026' };
  assert.equal((await call('auth/password', { cookie, body: change })).status, 400);
  await db().authToken.deleteMany({ where: { userId: user.id } });
});

test('staff need two-factor login too, and see nothing until then', async () => {
  const address = `staff2fa-${email}`;
  const hashed = await require('bcryptjs').hash(password, 4);
  await db().user.create({ data: { email: address, password: hashed, role: 'STAFF', emailVerified: true } });
  const login = await call('auth/login', { body: { email: address, password } });
  const cookie = login.headers.get('set-cookie').split(';')[0];
  process.env.REQUIRE_ADMIN_2FA = 'true';
  try {
    assert.equal((await (await call('auth/me', { cookie })).json()).needsTwoFactor, true);
    for (const path of ['contact', 'orders', 'orders/1'])
      assert.equal((await call(path, { cookie })).status, 403, path);
    await db().user.update({ where: { email: address }, data: { totpEnabled: true } });
    assert.equal((await call('contact', { cookie })).status, 200);
  } finally {
    delete process.env.REQUIRE_ADMIN_2FA;
  }
});

test('the database itself refuses impossible prices, fees and quantities', async () => {
  const order = (data, line) =>
    db().order.create({ data: { totalCents: 1, ...data, lines: { create: [{ name: 'x', ...line }] } } });
  const good = { priceCents: 1, quantity: 1 };
  await assert.rejects(db().item.create({ data: { name: 'x', priceCents: -1 } }), /Item_priceCents_check/);
  await assert.rejects(order({ totalCents: -1 }, good), /Order_totalCents_check/);
  await assert.rejects(order({ deliveryFeeCents: -1 }, good), /Order_deliveryFeeCents_check/);
  await assert.rejects(order({}, { priceCents: -1, quantity: 1 }), /OrderLine_priceCents_check/);
  await assert.rejects(order({}, { priceCents: 1, quantity: 0 }), /OrderLine_quantity_check/);
  await assert.rejects(
    db().deliveryArea.create({ data: { name: `x${Date.now()}`, feeCents: -1 } }),
    /DeliveryArea_feeCents_check/,
  );
});
