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

- **First screen:** one big photo with its price on it, what we sell, one button, then every part of the menu with a photo.
- **Dishes with a photo** are cards with a red plus on the photo. **Dishes without one** are rows, as on the printed menu.
  When all of them have the same two sizes (سندويش and وجبة), the sizes are columns and the price itself is the button.
- **The page of a dish:** size, how many, and a note for the kitchen of at most 80 letters. The note stays in the browser
  with the cart. It goes into the WhatsApp message, or in the full version into the note of the order.
- **Bar at the bottom of phones:** home, menu, cart, branches. In the menu, with food inside, it becomes one wide button
  with the total. It is hidden on the page of a dish, in a full cart, during checkout, in the staff screens and while typing.
- **On a laptop** the menu has three parts: the list of its parts, the dishes, and the ticket.
- **Search** forgives spelling.
- **The ticket** with a torn edge adds up: menu, checkout, order.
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
