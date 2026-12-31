# The site on Cloudflare

## Test version (free, used now)

Like the Oriental Patisserie site: only the pages and the menu file `api/starter-menu/menu.json`. No server, database,
accounts, staff screens or online orders. The cart adds up, the customer chooses delivery or pickup, and sends the order by WhatsApp to
`testWhatsapp` in `web/src/brand.ts`. The site saves no order and no address. **That number is temporary: put the restaurant's number before customers use the site.**

The Worker is called `chicken-trad-copy`, so it never replaces the site of the original repository.

Cloudflare: import this repository, build command `npm run build:cloudflare`, deploy command `npx wrangler deploy`. No settings.
This build command tests the website first. If a test fails, the build stops and the old site stays. With `npm run build` nothing
is tested. The other checks (server, secrets, risky code) run on GitHub, and Cloudflare does not wait for them.
Every push to `main` updates it.
Its address is in `siteAddress` in `web/src/brand.ts`. Change it there when the address changes, or a shared link shows no picture. It is hidden from Google (`noindex` in `web/vite.config.ts`).

## Full version (later)

`cloudflare/wrangler.jsonc` tells Cloudflare how to run it. Make a second Worker for it, with the name `chicken-trad-copy-full`.

1. **Plan:** turn on Workers Paid. Containers do not run on the free plan.
2. **Database:** Cloudflare dashboard, Hyperdrive, Create PlanetScale, and choose **Postgres**. Any other PostgreSQL
   database works too. Copy its address (the direct one, port 5432).
3. **Build settings** of the Worker: build command empty, deploy command
   `npx wrangler deploy -c cloudflare/wrangler.jsonc`, branch `main`.
4. **Settings:** the Worker, Settings, Variables and Secrets. Add each as a **Secret**:

   | Name | Value |
   |---|---|
   | `DATABASE_URL` | The address from step 2 |
   | `JWT_SECRET` | 40 random letters and numbers from a password maker |
   | `TOTP_KEY` | 40 others. Never change it later |
   | `APP_ORIGIN` | The address of the site, `https://` included. The site shows it to you while it is missing |
   | `REQUIRE_EMAIL_VERIFICATION` | `false`, only while testing |
   | `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Your sign-in for the staff screens, 12 characters or more |

5. Open the address. The first start makes the tables, the admin and the menu. A page that says
   "الموقع بعدو مش جاهز" lists the settings that are still missing.
6. Sign in at `/staff`, turn on two-factor login, then **delete `ADMIN_PASSWORD`**.

Before real customers: an email service (`SMTP_URL`, `MAIL_FROM`), then delete `REQUIRE_EMAIL_VERIFICATION`,
and the rest of [GO-LIVE.md](GO-LIVE.md).

After 30 minutes without visitors the site sleeps, and the next visitor waits some seconds. `sleepAfter` in
`cloudflare/worker.mjs` changes that; staying awake costs more. If it does not open, read the Worker's logs.
