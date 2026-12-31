export const brand = {
  name: 'تشكن طراد',
  latin: 'Chicken Trad',
  slogan: 'الطعم الأصلي .. على أصوله',
  currency: 'LBP',
};

// TEMPORARY: orders of the test version go here. Change it to the restaurant's number before customers use the site
export const testWhatsapp = '96170769793';

// The address of the test version, https:// included and no / at the end. Change it when the site gets its own name,
// or a link shared on WhatsApp shows no picture
export const siteAddress = 'https://chicken-trad-copy.abedsaeed17.workers.dev';

export const instagram = 'https://www.instagram.com/chicken_trad/';

// Printed on the menu. "call" is what the phone dials
export const branches = {
  ABBASIYEH: {
    name: 'العباسية',
    street: 'الشارع العام',
    phones: [
      { shown: '81/606280', call: '+96181606280' },
      { shown: '76/455846', call: '+96176455846' },
    ],
  },
  MAARAKEH: {
    name: 'معركة',
    street: 'الشارع العام',
    phones: [
      { shown: '70/937613', call: '+96170937613' },
      { shown: '03/038454', call: '+9613038454' },
    ],
  },
} as const;
export type Branch = keyof typeof branches;
