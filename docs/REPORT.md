# Report

29 December 2026. Everything was tested on a local copy with sample data. **The site is not live.**

## 1. What was built

- **For customers:** home, menu with 115 items from the printed menu, dish pages, cart, sign-in inside the checkout,
  checkout (delivery by area or pickup, cash or Whish, lira or dollars), order page with a WhatsApp button, my orders,
  account settings, branches and contact form, about, four legal drafts, a not-found page.
- **For the restaurant:** orders, menu, delivery places, hours, dollar rate, WhatsApp numbers, messages, accounts, log.
- **On the server:** all prices and rules, page titles and sharing tags, sitemap, real 404 answers.

The code map is in the [README](../README.md), the design in [plan/06-design.md](plan/06-design.md).

| Phone | Tablet, dark | Laptop |
|---|---|---|
| ![](pictures/phone-home.jpg) | ![](pictures/tablet-home.jpg) | ![](pictures/laptop-home.jpg) |
| ![](pictures/phone-checkout.jpg) | ![](pictures/tablet-menu.jpg) | ![](pictures/laptop-menu.jpg) |

## 2. What was tested

| Check | Result |
|---|---|
| Server tests | 50 of 50 pass |
| Screen tests | 34 of 34 pass |
| A whole order in a real browser (Chromium), customer to delivered | Passes at 360, 390, 768 and 1440 px, light and dark. Runs on every push |
| Accessibility (axe) on 22 screens, light and dark | No faults. Not a replacement for a person with a screen reader |
| Keyboard only, skip link, focus after changing page or removing a dish | Works, the focus is always visible |
| Letters at 200%, and a 320 px phone | Nothing sticks out at the side |
| Lighthouse, phone setting, home and menu | Speed 100, accessibility 100, search 100, best practices 96 |
| First visit | About 244 KB in all, 90 KB of it code. The staff screens are not downloaded |
| Slow 3G | A dish can be added after about 7 seconds |
| The answer to an order is lost, then the button is pressed twice | One order |
| All inside links | Work |
| `npm audit`, secret scan, code scan (Semgrep), Docker start, backup and restore | Pass on GitHub |

Best practices is 96 and not 100 because the browser notes a harmless "401" when it asks if a visitor is signed in.

### Security

48 attacks were tried on the local copy, for example: reading and cancelling another customer's order, 26 staff and
admin requests as a visitor and a customer, extra fields such as `role` and `totalCents`, negative and huge amounts,
8 equal orders at the same moment, false and expired sign-in tokens, sign-in after sign-out, guessing which emails have
an account, requests from another website, SQL and scripts in names and notes, very long tricky text, fake pictures,
reading server files, and avoiding the request limit with a false address. **All were refused.**
The server tests also cover using reset links and backup codes twice.

## 3. Weaknesses found and fixed

| How bad | Before | After |
|---|---|---|
| Medium | The menu page jumped while loading (0.73; the limit is 0.1) | 0 |
| Medium | Saving the shop settings wiped the "saved" message | Stays |
| Medium | With very large letters, dish names broke into single letters | Prices go under the name |
| Low | The browser rules allowed styles and fonts from any https site, and framing by our own pages | Only our own site, no framing |
| Low | Some links were narrower than a finger (31 to 41 px) | At least 44 px |
| Low | The home page was 16 px too wide at 1024 px | Fits |

No High or Critical weakness was found.

## 4. Not tested, skipped or assumed

- **No real phones**, and no Safari or Firefox: only Chromium.
- No real email was sent, and no real WhatsApp message: the restaurant's number is missing. The link was checked.
- No host, so no HTTPS, staging, live backup, rollback or load test (tasks 33 and 34 are written steps, not done work).
- No person with a screen reader and no test with real customers. The test for three people is in [GO-LIVE.md](GO-LIVE.md).
- The Arabic was not read by a Lebanese editor, nor the legal pages by a lawyer.
- Assumed: 700 means 700,000 L.L.; the spelling «تشكن طراد»; the larger صحن بطاطا is 550.
- Skipped because the owner said so: order steps such as "in the kitchen" (07), video and 3D (24 to 27).

## 5. What you must do

Follow [GO-LIVE.md](GO-LIVE.md) from the top. The first three things to ask the restaurant for:
**delivery places with fees, the WhatsApp number, and the missing prices.**

## 6. Still open, by severity

- **High, before going live:** the legal pages are drafts with 10 missing facts (`npm run placeholders`).
- **Medium:** anyone with an email address can send a false order. Staff should call before a large first order.
- **Low:** both branches share one list. If it gets busy, orders should be filtered by branch.
- **Low:** no "closed today" switch for holidays. Until then, change the hours.
- **Low:** the repository is public (the owner's decision).

## 7. Live address

None yet. After going live, paste `https://<address>/?v=1` into WhatsApp to see the sharing picture
(`web/public/og-image.jpg`).

## 8. Worth taking back into the template

- The browser test and its GitHub job
- `api/src/pages`: titles, sharing tags and real 404 answers without server rendering
- The order id tied to the exact order, and `expectedTotalCents`
- `Confirm`, `Field` and `useSend`: ask first, errors at the field, one clear result
- The stricter browser rules in `api/src/app.ts`
- `npm run placeholders`
