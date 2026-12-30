import type { Branch } from './brand';

export const categories = {
  GRILLS: 'مشاوي',
  CHICKEN: 'فروج',
  SANDWICHES: 'سندويش ووجبات',
  SHAWARMA: 'شاورما',
  BURGERS: 'برغر',
  MEALS: 'وجبات',
  PIZZA: 'بيتزا',
  CREPE: 'كريب',
  JUICE: 'عصير',
  DRINKS: 'مشروبات',
  OTHER: 'غير شي',
} as const;
export type Category = keyof typeof categories;
export const categoryKeys = Object.keys(categories) as Category[];

export type Item = {
  id: number;
  name: string;
  size: string | null;
  description: string | null;
  category: Category;
  // null: on the menu, but it cannot be ordered yet
  priceCents: number | null;
  hidden: boolean;
  featured: boolean;
  version: number;
  imageVersion: number | null;
  // Only in the test version, where no server sends the picture
  imageUrl?: string;
};
export type Area = { id: number; name: string; feeCents: number };
export type Shop = {
  usdRate: number | null;
  opensAt: number;
  closesAt: number;
  whatsappMaarakeh: string | null;
  whatsappAbbasiyeh: string | null;
  areas: Area[];
  open: boolean;
};

export const fullName = (item: Pick<Item, 'name' | 'size'>) => (item.size ? `${item.name} (${item.size})` : item.name);
export const picture = (item: Item) => item.imageUrl ?? `/api/v1/items/${item.id}/image?v=${item.imageVersion}`;

/** For search: the same word however it is typed, such as طاووق or طاوُوق, أ or ا, ة or ه */
export const sameText = (text: string) =>
  text
    .toLowerCase()
    .replace(/[\u064b-\u0652\u0640]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/وو/g, 'و')
    .replace(/غ(?=ر)/g, 'ج')
    .trim();

/** One line of the printed menu: a dish with its choices, for example سندويش and وجبة */
export type Dish = { name: string; description: string | null; items: Item[] };
export type Section = { category: Category; dishes: Dish[]; noPrice: Item[] };

export function sections(items: Item[]): Section[] {
  return categoryKeys
    .map((category) => {
      const dishes: Dish[] = [];
      const inside = items.filter((item) => item.category === category);
      for (const item of inside.filter((found) => found.priceCents !== null)) {
        const dish = item.size && dishes.find((found) => found.name === item.name && found.items[0].size);
        if (dish) dish.items.push(item);
        else dishes.push({ name: item.name, description: item.description, items: [item] });
      }
      return { category, dishes, noPrice: inside.filter((item) => item.priceCents === null) };
    })
    .filter(({ dishes, noPrice }) => dishes.length || noPrice.length);
}

const hour = (value: number) => {
  if (value === 24 || value === 0) return '12 بالليل';
  if (value === 12) return '12 الضهر';
  if (value < 12) return `${value} الصبح`;
  return `${value - 12} ${value < 18 ? 'بعد الضهر' : 'المسا'}`;
};
export const opening = ({ opensAt, closesAt }: Pick<Shop, 'opensAt' | 'closesAt'>) => ({
  hours: closesAt - opensAt === 24 ? '24 ساعة' : `من ${hour(opensAt)} لـ ${hour(closesAt)}`,
  opens: hour(opensAt),
});

export type Order = {
  id: number;
  status: 'NEW' | 'PAID' | 'DELIVERED' | 'CANCELLED';
  totalCents: number;
  deliveryFeeCents: number;
  lines: { id: number; name: string; quantity: number; priceCents: number }[];
  fulfilment: 'DELIVERY' | 'PICKUP';
  branch: Branch | null;
  paymentMethod: 'CASH' | 'WHISH' | 'TRANSFER';
  paymentReference: string | null;
  currency: 'LBP' | 'USD';
  usdRate: number | null;
  totalUsdCents: number | null;
  // Empty after the customer deleted their account
  customerName: string | null;
  phone: string | null;
  areaName: string | null;
  address: string | null;
  note: string | null;
  createdAt: string;
};
