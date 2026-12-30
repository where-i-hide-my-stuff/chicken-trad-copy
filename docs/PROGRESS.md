# Task board

**On 29 December 2026 the owner decided: one worker does all remaining tasks and pushes to `main`.**
Claiming tasks and the `website` branch are no longer used. Every task has its notes in `docs/progress/NN.md`.

Everything that can be done without a host is done. Open: staging (33) and production (34), and the facts from the
restaurant. Both are in [GO-LIVE.md](GO-LIVE.md). What was tested is in [REPORT.md](REPORT.md).

| Task | What | Needs |
|---|---|---|
| 01 | Check the copy, read the code, run build and tests | - |
| 02 | Ask the questions and save the answers | 01 |
| 03 | Customer, pages and home page text | 02 |
| 04 | Headlines and two design directions | 03 |
| 05 | Still opening, backend changes and packages (OWNER OK) | 04 |
| 06 | Item description, category, hidden, languages | 05 |
| 07 | Order steps (skipped by owner) | 06 |
| 08 | Delivery cost | 06 |
| 09 | Page tags, sitemap and 404 from the server | 06 |
| 10 | Faster files | 05 |
| 11 | Router and items page | 08 |
| 12 | Cart | 11 |
| 13 | Sign-in during checkout | 12 |
| 14 | Checkout and order confirmation | 13 |
| 15 | Styling tool, colors, type and spacing | 14 |
| 16 | Header, footer and buttons | 15 |
| 17 | Home page (OWNER OK) | 16, 09 |
| 18 | Items and cart pages design | 17 |
| 19 | Account pages and my orders | 17 |
| 20 | About, contact and not-found | 17 |
| 21 | Legal pages | 17 |
| 22 | Staff orders and items | 17 |
| 23 | Messages, users and audit log | 17 |
| 28 | Accessibility and screen sizes | 18, 19, 20, 21, 22, 23 |
| 29 | Speed, search and sharing | 18, 19, 20, 10 |
| 30 | Privacy | 21 |
| 31 | Security: accounts and input | 23 |
| 32 | Security: browser, business rules, scans | 31 |
| 33 | Staging steps | 28, 29, 30, 32 |
| 34 | Production checks (OWNER OK before starting) | 33 |
| 35 | Final checks and report | 34 |
| 36 | Client guide | 35 |
| 37 | Portfolio page and interview questions | 35 |

Numbers 24 to 27 (effects, video, 3D) are version 2. Add them only when the owner asks.

## Answers from the owner

From the owner (014):
- Real client: the website is made at their request.
- Open 8 AM to 12 midnight, both branches.
- The site is in Arabic.
- Payment: they also take Whish on delivery.

Added by the owner:
- Main currency: Lebanese lira (confirmed). They also take US dollars, in cash and by Whish.
- Delivery or pickup. A delivery order's total includes the delivery fee; pickup has none.
- Dollar exchange rate: [PLACEHOLDER: the restaurant's rate].
- The repository stays public for now (owner's decision). This replaces the private-repository step in the master prompt. Do not raise it again.

Order by WhatsApp (from the owner): the customer fills the basket, presses order, and WhatsApp opens with the order written, to the restaurant's number. The restaurant answers there.

How to build it (proposal):
- The site saves the order first, so it is in the staff list with prices from the server. Then a button "ابعت الطلب عالواتساب" opens `https://wa.me/<number>?text=<order>`. The customer still presses send inside WhatsApp.
- The message has the order number, items, quantities, total, delivery or pickup, name, phone, address and note. Encode it with `encodeURIComponent`.
- "My orders" keeps the button, in case the message was not sent. An order in the staff list may have no WhatsApp message yet.
- No WhatsApp Business API and no package.
- WhatsApp number: [PLACEHOLDER: which number, one for both branches or one each].
- Affects tasks 05 (plan), 14 (confirmation), 19 (my orders) and 30 (privacy: the order details go to WhatsApp).

For task 05: pickup (no address, no fee) and showing the total in dollars are new backend and screen work.

Recommendations, used with the owner's permission (restaurant to confirm):
- Menu 700 means 700,000.
- Arabic name «تشكن طراد». Arabic only, no English for now.
- Customers order on the site. Both branches share one staff order list.
- Payment: cash or Whish, both paid on delivery.
- Delivery fee by area. Area (from the owner): العباسية and places near it. Names of the nearby places and fees: [PLACEHOLDER].
- Items without a price are shown but cannot be ordered.
- Real phone photos. Until they arrive, design without photos.
- Colors: black and yellow, like the menu.
- Extras (part 5): categories, hide item, page tags, faster files.

Juices (from the menu): كوكتيل، منجا، ليمون، جزر، تفاح، ليموناضه. Show them as their own category. Sizes, prices and ingredients: [PLACEHOLDER].

For task 05: the template has CASH and TRANSFER, and a transfer order must be paid before delivery. Whish on delivery should not use TRANSFER as it is. Add it as a method that works like cash.

## Decisions and reasons

- Master prompt is `docs/MASTER-PROMPT.md` (the v2 text). The older version is not used: it forces video and 3D.
- Owner: the photos in `docs/business/` are the business information. See `docs/business/BRIEF.md`.
- `main` was first filled with the template at `afc51d7`, the one push to main, so the empty repository had code.
