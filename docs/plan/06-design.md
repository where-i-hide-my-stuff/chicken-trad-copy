# Design

**The moment:** evening, the family is hungry, one person holds the phone and the others call out what they want.
So: prices first, one thumb, and a total everybody can trust.

## Three colors, each with one job

| Color | Job |
|---|---|
| Red, from the posters | What you press, and the first screen |
| White | Where you read: pages, cards, the ticket |
| Black | Text and the rooster |

Everything else is a lighter or darker shade of the same red. There are no dark pages, also when the phone is in dark mode.

## Like a food app

- **First screen:** what we sell, one button, then every part of the menu as a drawing.
- **Bar at the bottom of phones:** home, menu, cart, account. With food inside, the cart grows and shows the total.
  It is hidden during checkout, in the staff screens and while typing.
- **Menu:** white cards, the parts of the menu stay at the top, and a search that forgives spelling.
- **The ticket** with a torn edge adds up: cart, checkout, order, staff.
- The site can be added to the home screen of a phone (`web/public/app.webmanifest`).

The rooster is traced from the printed menu until the restaurant sends its logo file (`web/src/ui/Rooster.tsx`).

## Rules

- **Colors** are at the top of `web/src/styles.css`.
- **Type:** Lalezar for headings (it looks painted, like a shop sign), Cairo for everything else. Both are free fonts
  (OFL) and are served from our own site. Digits are 0-9, as on the printed menu.
- **Touch:** everything is at least 44 px. A price is one button; after the first press it becomes − 1 + in the same place.
- **Motion:** the printing line, the number in the cart, small button moves. Nothing moves when the phone asks for less.
- **Icons** are our own drawings (`web/src/ui/icons.tsx`).
- **Photos:** 18 dishes show temporary pictures (`api/starter-menu/pictures/SOURCES.md`) until the restaurant sends real ones. A picture added in
  the staff screen replaces it.
- **Never:** gradients, glow, glass, emoji as icons, invented reviews, numbers or badges.

Left for version 2, only when the owner asks: video, 3D and larger effects (tasks 24 to 27).
