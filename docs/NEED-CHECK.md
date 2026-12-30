# Need check: Chicken Trad

Made on 30 December 2026 from the code at `819e61e`, with the rules files `full-stack-rules` (master prompt v4).

**Already agreed by the owner:** RLS is added to the full version, more servers come when we scale up,
a mobile app is built if the owner asks, and video, 3D and dark mode are optional for later.
**New since then, not agreed yet:** the lines marked **NEW**.

## Questions that decide the size

| Question | Free version | Full version |
|---|---|---|
| Must the site save anything? | no | yes, orders |
| Do staff change prices or orders themselves? | no | yes |
| Do customers sign in? | no | no, only the staff |
| Is money paid on the site? | no | no, cash or Whish at the door |
| Many separate businesses in one system? | no | no, two branches of one business |
| Scale up, or more than one server can carry? | no | no numbers yet: ask the restaurant |
| Contract, law or several teams that ask for proof? | no | no |

## Size

There are two versions, and each has its own size.

| Version | Size | What it does |
|---|---|---|
| Free version (`npm run build:static`) | **S** small | Menu and cart. The order goes to WhatsApp and is not saved |
| Full version (server and database) | **M** medium | Saves orders, with a private staff area, delivery fees and opening hours |

**Recommendation: go live with S first.** The restaurant already answers customers by phone and WhatsApp.
M is built and tested, so it can wait until it is needed. Sizes L (large) and E (enterprise) are not needed.

**Move to M when one of these is true:**

- Orders get lost or mixed up in WhatsApp.
- The restaurant wants to change prices or hide a dish without asking a programmer.
- The restaurant wants a saved list of orders.
- Customers often ask about a wrong total or delivery fee.

## Layers

"Has it" is what the code has today.

| Layer | For S | For M | Has it? | Why, and what it affects |
|---|---|---|---|---|
| Frontend | yes | yes | yes | Customers order from it |
| API and business rules | no | yes | M only | In S nothing checks the total, so the restaurant confirms the price on WhatsApp |
| Database | no | yes | M only | S keeps no personal data, so there is less to protect |
| Sign-in and rights | no | yes | M only | S has no staff screens |
| Hosting and HTTPS | yes | yes | not online yet | S is free. M has a monthly cost |
| Tests before publishing | yes | yes | yes, with the right build command | Cloudflare must use `npm run build:cloudflare` (see `CLOUDFLARE.md`). Then a failed website test stops the publishing |
| Security | headers | all of `40-security.md` | yes | Tested on the laptop, not on a live address |
| Database user | no database | not a superuser | **no** | On the laptop the app signs in as a superuser, and PostgreSQL ignores RLS for it. It needs its own small user first |
| Row rules (RLS) | no database | **yes** | **no** | A second lock behind the checks on the server. It touches every query, so it is one separate change |
| Request limits | no | yes | M only | Counted in the memory of one server, which is enough |
| Caching and CDN | yes | yes | in the code | The CDN comes with Cloudflare |
| Speed | yes | yes | yes | S loads about 84 KB of compressed JavaScript; the limit is 150 KB. Pictures are at most 73 KB |
| Accessibility | yes | yes | checked by a machine only | No person has tried it with a screen reader |
| Search and sharing | yes | yes | M yes; S needs its address | See "Sharing picture" below |
| More servers | no | later | no | When the owner wants to scale up. Request limits must then be shared between servers |
| Logs | no | yes | M only | |
| Error alerts and uptime check | uptime | both | **no** | Nobody hears when the site is down |
| Automatic backup | no | yes | **by hand only** | In S, git is the copy. In M, orders could be lost |

## Features

| Feature | Answer | Why | Sign to add it later |
|---|---|---|---|
| Menu, sizes, cart | yes, done | The main job | |
| Branch, delivery or pickup, and address in the S message | yes, done | The address goes only into WhatsApp; the site does not save it | |
| "The final price is confirmed on WhatsApp" | yes, done | Prices are in a file and can be old, and delivery is not in the total | |
| **Sharing picture in S** | **yes, needs the address** | Title and text are done. The picture appears when the address of the site is in `siteAddress` (`web/src/brand.ts`) | |
| Page not found in S | later. NEW | A wrong address shows the right page but answers "200 OK" | Google lists wrong addresses |
| **The restaurant's WhatsApp number in S** | **yes, missing** | Orders go to the test number now | |
| **Visible in Google** | **yes, at launch** | S is hidden from Google on purpose while testing | |
| Real food photos | yes, missing | 18 pictures are temporary, and some plates are not theirs | |
| Prices of pizza, crepe and juice | yes, missing | Customers must phone for them | |
| Legal pages | S done, M drafts | S has its own short pages. Both still need a lawyer. 10 facts are missing for M | |
| Real email service | M only | Links for new staff, and an email for each order | |
| Orders without an account | yes, done | Customers never need one. Their browser can see and cancel the last order for 7 days | |
| Erase a customer's details on request | M only, missing | Without accounts nobody can erase them alone, and the staff have no button for it | Before M goes live |
| Filter orders by branch | later | Both branches share one list | M goes live and staff open the wrong orders |
| "Closed today" switch | later | Now the hours must be changed by hand | The first holiday after M goes live |
| Order steps ("in the kitchen") | no | The owner skipped it | Customers keep asking "where is my order?" |
| Search in the menu | later | 115 items, but 10 categories help | People in the test cannot find a dish |
| Online card payment | no | They take cash and Whish at the door | The restaurant asks for it |
| Discount codes, stock, newsletter | no | Nobody asked | The restaurant asks |
| English | later | Customers read Arabic | The restaurant has customers who do not |
| Analytics | later | Nobody has a question for it yet | The owner asks which dishes people look at |
| Mobile app | if the owner asks | The website works on phones and has an icon for the home screen | The owner asks. It needs the full version |

## Design ideas

| Idea | Answer | Why |
|---|---|---|
| Remove the clutter | yes, done | One message and one main button |
| Large photo as the hero | yes, when we have a real one | Phones show no picture at the top. A temporary photo there would show food that is not theirs |
| Background from the photo | no | The shop has its own red |
| Special font and simple font | yes, done | Lalezar and Cairo |
| Very large name | no | What they sell is large instead, which helps new customers |
| Video, 3D, dark mode | optional, later | Not in version 1. Good photos help more |

## What to do, in order

**Code for S: done on 30 December 2026**

1. Branch, delivery or pickup, and address in the WhatsApp message, with "the final price is confirmed on WhatsApp".
2. Sharing tags and the two missing headers. The picture needs the address of the site.
3. Short, true legal pages for S.
4. The build for Cloudflare stops when a test of the website fails. The build command must be set there.

**Before S goes live: from the restaurant**

5. WhatsApp number of each branch, or one for both. Which branch handles delivery (now: العباسية)?
6. Prices of the 35 items without a price.
7. Real photos in place of the 18 temporary ones, and the spelling of the name.
8. Who changes a price in S, and how fast? It needs a programmer.

**On the day**

9. Put in the real number, the photos and the address of the site, and let Google see the site.
10. Uptime check, and a test on a real iPhone and a real Android phone.

**Only when we move to M**

11. Ask for the numbers: orders on a normal day and on the busiest day, and how much lost work is acceptable.
12. Automatic backup stored elsewhere, and one restore tried.
13. Error alerts. Also one when no order came during a busy hour.
14. Own database user for the app, then RLS, before real customer data is saved.
15. Real email, delivery places and fees, and legal pages read by a lawyer.
16. Decide about the branch filter.
