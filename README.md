# تشكن طراد · Chicken Trad

The ordering website of a Lebanese restaurant with two branches. Customers read the menu, watch the total grow on a
paper ticket, and order delivery or pickup. The restaurant handles orders, menu, delivery places and opening hours
from a phone. Everything customers and staff see is in Lebanese Arabic, right to left.

| Phone | Laptop |
|---|---|
| ![Home page on a phone](docs/pictures/phone-home.jpg) | ![Menu on a laptop, with the order ticket beside it](docs/pictures/laptop-menu.jpg) |

A free test version without server or online orders runs on Cloudflare: see [docs/CLOUDFLARE.md](docs/CLOUDFLARE.md).

**Not live yet.** It needs a host and some facts from the restaurant: see [docs/GO-LIVE.md](docs/GO-LIVE.md).

**Stack:** React 19, TypeScript, Vite and plain CSS · NestJS REST API · PostgreSQL 17 and Prisma ·
npm workspaces, Docker, Node test runner, Vitest, Playwright

Documents: [report](docs/REPORT.md) · [going live](docs/GO-LIVE.md) · [guide for the restaurant](docs/GUIDE-AR.md) ·
[design](docs/plan/06-design.md) · [portfolio page and interview questions](docs/PORTFOLIO.md) ·
[threat model](THREAT_MODEL.md)

## Three decisions worth a look

1. **The server decides the price, the customer still gets what was promised.** The browser sends the total it showed.
   If a price or a delivery fee changed meanwhile, the order is refused and the new total is shown.
   See `create` in `api/src/orders/orders.service.ts`.
2. **A lost connection cannot order twice.** Every order has an id made in the browser and tied to its exact contents.
   The same order sent again returns the first one; a changed order gets a new id.
   See `idFor` in `web/src/pages/Checkout.tsx`.
3. **Page tags without server rendering.** The site is a normal React app, but the server writes the title, description
   and restaurant data into `index.html` for each address, and answers 404 for pages that do not exist.
   See `api/src/pages/pages.service.ts`.

Known limits: Arabic only, no online payment (cash or Whish at the door), both branches share one order list,
no photos of dishes until the restaurant sends real ones.

## Getting started

Needs Node 22 or newer and Docker.

    npm run up

This makes `.env` with new secrets, installs the packages, starts the database, updates its tables, makes the first
admin, adds the 115 items of the printed menu when the menu is empty, and runs the website. Steps already done are
skipped. The admin's email and password are in `.env`.

Open http://localhost:5173. If port 15532 is taken, change it in both
`docker-compose.yml` and `DATABASE_URL`.

## What is in it

**Accounts:** only for the staff, at `/staff`. No page links to it. The admin adds people by email. Sign in and out, password
reset and change, email change, two-factor login with backup codes, data export, account deletion.

**Security:** roles checked on the server, routes locked by default, bcrypt, secure cookies, CSRF checks,
input validation, security headers, rate limits, account pause after wrong passwords, audit log.

**For customers:** menu by category with sizes, pictures and "ask for the price", a cart that survives a reload,
ordering without an account, delivery by area or pickup, cash or Whish, lira or dollars, an order page with a
WhatsApp button, cancelling, contact form, and a button that makes the site yellow instead of red.

**For the restaurant:** waiting orders first (new ones appear every 30 seconds), menu with hidden and featured items,
delivery places and fees, opening hours, dollar rate, WhatsApp numbers, messages, accounts, audit log.

**Data:** migrations, transactions, database timeouts, backup and restore commands.

**Running it:** versioned API (`/api/v1`), one error format, request logs with IDs, health check,
API documentation in development, Dockerfile, CI (lint, build, tests, audit, secret and code scans),
weekly dependency update requests.

| Route | Access |
|---|---|
| `POST /api/v1/auth/login` | Anyone, but only staff accounts exist |
| `POST /api/v1/orders` | Anyone, 10 a minute |
| `POST /api/v1/orders/mine`, `/api/v1/orders/mine/cancel` | Who has the random `requestId` of the order, for 7 days |
| `GET /api/v1/orders`, `GET` and `PATCH /api/v1/orders/:id` | Staff |
| `POST /api/v1/auth/logout` | Signed in |
| `GET /api/v1/auth/me` | Signed in |
| `POST /api/v1/auth/password` | Signed in |
| `GET /api/v1/users?page=1&limit=20` | Admin |
| `POST /api/v1/users` (`email`): adds staff and sends a link | Admin |
| `PATCH /api/v1/users/:id` (`role`, `disabled`) | Admin |
| `GET /api/v1/users/audit?page=1&limit=20` (newest first) | Admin |
| `GET /api/v1/health` | Anyone |
| `POST /api/v1/auth/verify`, `/forgot`, `/reset`, `/email/confirm` | Anyone |
| `POST /api/v1/auth/email` (change email) | Signed in |
| `POST /api/v1/orders/:id/cancel` | Owner, while new |
| `GET` (`?show=open`: only new and paid), `POST /api/v1/orders`, `GET /api/v1/orders/:id` | Signed in (own orders; staff see all) |
| `PATCH /api/v1/orders/:id` (`status`) | Admin, staff |
| `GET /api/v1/items?page=1&limit=20` (returns `items` and `hasMore`) | Anyone |
| `GET /api/v1/items/:id` | Anyone |
| `GET /api/v1/orders/payment-info` | Signed in |
| `GET /api/v1/items/:id/image` | Anyone |
| `PUT` (`data`: base64 JPEG, PNG or WebP, up to 2 MB), `DELETE /api/v1/items/:id/image` | Admin |
| `POST /api/v1/contact` | Anyone |
| `GET /api/v1/contact`, `DELETE /api/v1/contact/:id` | Admin, staff |
| `POST /api/v1/items`, `PATCH` and `DELETE /api/v1/items/:id` (delete needs `?version=`) | Admin |
| `GET /api/v1/items/all`, `GET /api/v1/items/:id/image/preview` (hidden items too) | Admin |
| `GET /api/v1/shop` (hours, open now, dollar rate, WhatsApp, delivery places) | Anyone |
| `PUT /api/v1/shop`, `POST /api/v1/shop/areas`, `PATCH` and `DELETE /api/v1/shop/areas/:id` | Admin |

## Adding a feature

Copy the menu items:

1. Add a model to `schema.prisma` and a migration. Migrations run in alphabetical order, and `10_` comes before
   `1_`: name the next ones `a01_...`, `a02_...`.
2. Copy the `api/src/items/` folder: module, controller (routes and roles),
   service (database code) and DTO (input rules).
3. Add the new module to `app.ts`.
4. Add a screen like `web/src/staff/Items.tsx`, its address in `web/src/App.tsx` and
   `api/src/pages/pages.service.ts`, and a test.

Limit a route or a controller with `@Roles(...)`. When users own records, check
ownership on every read and change.

    api/src/auth       sign-in, two-factor login, account
    api/src/users      user management and audit log
    api/src/orders     orders: prices, fees, opening hours, status
    api/src/items      menu and pictures
    api/src/shop       hours, dollar rate, WhatsApp numbers, delivery places
    api/src/pages      titles, sharing tags, sitemap, 404
    api/src/mail       sending email, and its texts in English and Arabic
    api/src/contact    contact form messages
    api/src/common     shared helpers
    api/prisma         database schema and migrations
    web/src/pages      what customers see
    web/src/account    sign-in and settings of the staff
    web/src/staff      loaded only by staff
    web/src/ui         ticket, menu board, fields, buttons
    web/src/store.tsx  menu, cart and signed-in user
    web/src/content.ts all long texts
    web/src/styles.css colors, type and layout, in one file

## Tests

With the database running (`npm run db:up`):

    npm test

This creates and migrates a separate test database (your database name plus `_test`)
and never touches your development data. Set `TEST_DATABASE_URL` to use another one.

`scripts/browser-test.mjs` places and delivers one order in a real browser. Its first lines say how to run it.
`npm run placeholders` lists the facts the restaurant still has to give.
CI runs all of this, the migration check, audit, secret and code scans and a Docker start on every push.

## Production

    npm ci
    npm run build
    npm run db:deploy -w api
    npm start

`npm start` always runs in production mode. Or build the `Dockerfile`, which applies migrations at start.
One server serves both the API and the built website. Put it behind HTTPS: the login cookie needs it.

| Setting | Value |
|---|---|
| `DATABASE_URL` | Your production database |
| `JWT_SECRET` | 32+ random characters, different from development |
| `TOTP_KEY` | Another long random value; it encrypts two-factor secrets |
| `APP_ORIGIN` | The public address, for example `https://example.com` |
| `HOST` | `0.0.0.0` on most hosts. Already set in the Dockerfile |
| `PORT` | Only if your host does not set it (default 3000) |
| `TRUST_PROXY` | Number of proxies in front, usually `1` |
| `SMTP_URL`, `MAIL_FROM` | From your email service. Needed, unless `REQUIRE_EMAIL_VERIFICATION=false` |
| `ORDER_EMAIL`, `CONTACT_EMAIL` | Who hears about new orders and messages (default: `ADMIN_EMAIL`) |
| `PAYMENT_TRANSFER_INSTRUCTIONS` | Where to send a transfer. Empty means cash on delivery only |
| `CURRENCY`, `MAIL_LANGUAGE` | For emails: `LBP` and `ar` |
| `RATE_LIMIT` | Requests a minute from one address. `300`: phones in Lebanon often share one address |

Before going live follow [docs/GO-LIVE.md](docs/GO-LIVE.md). Create the first admin with `node --env-file-if-exists=.env api/dist/seed.js`
(needs `ADMIN_EMAIL` and `ADMIN_PASSWORD`).

## Changing secrets

- `JWT_SECRET`: replace it and restart. Everyone signs in again. If `TOTP_KEY` was never set,
  first set `TOTP_KEY` to the old `JWT_SECRET`, or two-factor login stops working.
- `TOTP_KEY`: changing it breaks two-factor login for everyone. Each user has to set it up again.
- Database and email passwords: create the new one, update the settings, restart, then delete the old one.

## Email

New staff get a link to choose their password (3 days). A forgotten password is reset by a link (1 hour).
In development, without `SMTP_URL`, emails are printed in the terminal: open the link from there.
In production the app does not start without `SMTP_URL` and `MAIL_FROM`, because new staff
could not choose a password. Set them from any email service, or set
`REQUIRE_EMAIL_VERIFICATION=false` to skip confirmation.

## Records that belong to a user

Orders have no owner: customers order without an account. For something that does belong to a signed-in user, take the owner from the signed-in user (never from the request),
filter every read and change by owner, and use `$transaction` when several rows must
be saved together. The staff screen is `web/src/staff/Orders.tsx`.

## Errors

Every error has the same shape; `errors` appears only for invalid input:

    { "statusCode": 400, "code": "BAD_REQUEST", "message": "Invalid input", "requestId": "...", "errors": ["email must be an email"] }

## Backups

For the local Docker database (`npm run db:up`):

    npm run db:backup
    npm run db:restore -- backups/<file>.dump --yes

Restore overwrites the database. Backups are **not automatic**: schedule the backup
command on the server, copy the files to another machine, and test a restore now and then.
A hosted database needs the host's own backups.

## Staging and deployment

No Docker image is stored on GitHub. The host makes the app from the code, with the `Dockerfile`. For Cloudflare
see [docs/CLOUDFLARE.md](docs/CLOUDFLARE.md). For another host:

1. Create a staging app from this repository, with its own database and secrets. Turn off the host's own automatic
   deploys, so only tested code goes out.
2. In the GitHub repository, add the host's deploy hook as the secret `STAGING_DEPLOY_HOOK`.
   CI calls it after all checks pass on `main`.
3. For production, make a second app without automatic deploys, and deploy the commit you tested on staging from the
   host's own page.

To go back, deploy the older commit. This brings back the code only, not the database.

## Going back after a bad update

1. Back up the database before every update (`npm run db:backup`, or your host's backup).
2. If only the code is wrong, run the previous version again (your host's "rollback", or `git revert`).
3. If a migration damaged data, stop the app, restore the backup, then run the previous version.
   Data saved after the backup is lost, so update at a quiet time.

Never edit a migration that already ran. Fix it with a new one.

## Orders and duplicates

Each order is sent with a `requestId` (a new UUID). Sending the same one again returns the first
order, so a double click or a retry cannot order twice. "Paid" is set by staff; with online
payment, set it only from the payment company's signed confirmation.

Staff move an order from new to paid to delivered. A cash order can go straight to delivered, because
the money is collected at the door. A delivered order cannot be changed. An account with a new or paid
order cannot be deleted, so the delivery details are not lost.

## Email delivery

Emails are saved in the database until they are sent, so a restart does not lose them.
A failed email is tried again for about 2.5 hours, then dropped and logged.

## Lost authenticator

Sign in with a backup code. Without one, after checking who is asking, run in the database:

    UPDATE "User" SET "totpEnabled" = false, "totpSecret" = NULL WHERE email = 'admin@example.com';

Sessions end after 30 idle minutes (one day at most). Five wrong passwords pause an account for a short time. A browser that already signed in to it is
not paused.
Outside development, admins and staff must turn on two-factor login to use the staff screens.
