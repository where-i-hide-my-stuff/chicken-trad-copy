# Going live

What is left before customers can use the site. Only the owner and the restaurant can do these steps.
A box is ticked only when it was really done.

## 1. Facts from the restaurant

Type these into the staff screens (no programmer needed):

- [ ] Delivery places and the fee of each. **Without them the site offers pickup only.**
- [ ] WhatsApp: معركة is probably 70/937613 (on the logo of its WhatsApp status); العباسية is unknown. Send one test message
- [ ] Dollar rate. Empty means customers cannot choose dollars
- [ ] Prices of pizza, crepe and juice (now "السعر بالتلفون"), and drinks (now hidden)
- [ ] Real photos of the food. Now 18 dishes show **temporary** pictures: posters and free photos from the internet (`api/starter-menu/pictures/SOURCES.md`). These plates are not the restaurant's: replace or remove them first

To be confirmed:

- [ ] The spelling of the name: «تشكن طراد» is used, as on the poster; Instagram has «تشيكن طراد»
- [ ] صحن بطاطا: 550 is the large one and 450 the small one
- [ ] Does معركة deliver too? Now all deliveries go to العباسية
- [ ] The original logo file, if there is one. The site has its own drawing of it

For the legal pages (`npm run placeholders` lists them with their place in `web/src/content.ts`):

- [ ] Legal owner, register number, tax number, address, email
- [ ] How an order is confirmed, delivery time, until when it can be cancelled, how long to report a problem, refunds
- [ ] How long orders are kept (the accountant knows)
- [ ] **A Lebanese lawyer reads the four legal pages.** Then remove the "مسودة" line in `web/src/pages/Legal.tsx`

## 2. Accounts to open, in the restaurant's name

| What | Why | About |
|---|---|---|
| Domain | The address of the site | Paid every year |
| Host that runs a `Dockerfile`, with PostgreSQL 17 | Runs the site | Paid every month |
| Email service with SMTP | Confirming accounts, order emails | Often free for a small number |

Give access by inviting people, never by sending a password in a chat.

## 3. Staging, then production

The host is Cloudflare: do the steps of [CLOUDFLARE.md](CLOUDFLARE.md) in place of steps 1 to 5 and 7 below.

Do all of this for a staging copy first. It gets its own database and its own secrets.

1. On the host, make an app from this repository. The host builds it with the `Dockerfile`.
2. Make a PostgreSQL 17 database that is not open to the internet.
3. Fill in the settings:

   | Setting | Value |
   |---|---|
   | `DATABASE_URL` | From the host |
   | `JWT_SECRET`, `TOTP_KEY` | Two different long random values. Command in `.env.example` |
   | `APP_ORIGIN` | `https://` and the exact address |
   | `TRUST_PROXY` | Number of proxies in front, usually `1`. The host's documentation says it |
   | `SMTP_URL`, `MAIL_FROM` | From the email service |
   | `ORDER_EMAIL`, `CONTACT_EMAIL` | Who hears about orders and messages |
   | `CURRENCY=LBP`, `MAIL_LANGUAGE=ar`, `RATE_LIMIT=300` | As written |
   | `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Only for the next step |

4. Run once: `node api/dist/seed.js` (first admin) and `node api/dist/seed.menu.js` (the menu).
5. Sign in, turn on two-factor login, keep the backup codes on paper, then **delete `ADMIN_PASSWORD`** from the settings.
6. Email service: add its SPF, DKIM and DMARC records to the domain. Send a real email to Gmail: it must not be in spam.
7. Put the host's deploy hook in GitHub as the secret `STAGING_DEPLOY_HOOK`.

Checks on staging:

- [ ] `http://` goes to `https://`
- [ ] One real order from a phone: account, email link, order, WhatsApp, staff screen, delivered
- [ ] Password reset email
- [ ] Automatic daily backup, stored somewhere else, with `TOTP_KEY` kept apart from it
- [ ] One restore really tried. Write down how much can be lost and how long it takes
- [ ] Going back to the older version tried once (README, "Staging and deployment")
- [ ] A message arrives when the site is down, when errors happen and when costs rise
- [ ] A small speed test with the number of visitors you expect
- [ ] The security checks once more on staging
- [ ] The five-minute test below with three people

Then the same settings for production, real prices, no test orders, and one real order
on the live address. Paste the address with `/?v=1` at the end into WhatsApp to see the sharing picture.

## 4. Five-minute test with three people

On their own phones, at least one who has never seen the site. Do not help. Write down where they stop, what they press
by mistake, and the time.

1. "Order two طاووق sandwiches and a فروج عالفحم to your home." (stop before sending, or use staging)
2. "How much is it with delivery?"
3. "Call the branch near you."

Then ask: What was hard? Was there a moment when you did not trust it? What did you look for and not find?

## 5. Every month

- [ ] Read the update requests on GitHub (Dependabot) and accept them when the checks are green
- [ ] See that yesterday's backup is there
- [ ] Look at the costs of the host and the email service
- [ ] Check the dollar rate, prices, places and hours
- [ ] Remove the accounts of people who left
