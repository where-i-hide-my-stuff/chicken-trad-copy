import { Injectable, Logger } from '@nestjs/common';
import type { Category } from '@prisma/client';
import type { Page, Pages } from '../common/website';
import { PrismaService } from '../database/prisma.service';

const name = 'تشكن طراد';

// Addresses of the site. Search engines may list the public ones
const open: Record<string, [title: string, description: string]> = {
  '/': [
    `${name} | فروج ومشاوي وشاورما، دليفري بالعباسية`,
    'فروج عالفحم وبروستد، مشاوي، شاورما، برغر وسندويش. اطلب دليفري بالعباسية وجوارها أو استلم من فرع معركة أو العباسية، وشوف الحساب قبل ما تطلب.',
  ],
  '/menu': [
    `المنيو والأسعار | ${name}`,
    'كل المنيو مع الأسعار بالليرة: مشاوي، فروج، سندويش ووجبات، شاورما، برغر، بيتزا، كريب وعصير. ضيف عالسلة واطلب.',
  ],
  '/about': [`من نحن | ${name}`, 'سناك ومشاوي بفرعين: معركة والعباسية. شو منطبخ وكيف بتطلب.'],
  '/contact': [`فروعنا وأرقامنا | ${name}`, 'أرقام فرع معركة وفرع العباسية، الدوام، وكيف بتراسلنا.'],
};
const legal: Record<string, string> = {
  '/privacy': 'الخصوصية',
  '/terms': 'الشروط',
  '/refunds': 'الإلغاء والاسترجاع',
  '/cookies': 'الكوكيز',
};
// They work, but they are for one person, so search engines leave them out
const personal: Record<string, string> = { '/cart': 'السلة', '/checkout': 'إتمام الطلب', '/order': 'طلبي' };

const phones = { maarakeh: ['+96170937613', '+9613038454'], abbasiyeh: ['+96181606280', '+96176455846'] };
const instagram = 'https://www.instagram.com/chicken_trad/';

const escape = (text: string) =>
  text.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
// Inside a script only "</script" and "<!--" are dangerous
const json = (data: object) => JSON.stringify(data).replace(/</g, '\\u003c');

type MenuItem = { id: number; name: string; size: string | null; description: string | null; category: Category };
type Menu = (MenuItem & { priceCents: bigint | null; imageVersion: number | null })[];
type Shop = { opensAt: number; closesAt: number };
const keep = 60_000;

/** What search engines and link previews read: tags, sitemap and robots.txt */
@Injectable()
export class PagesService implements Pages {
  private log = new Logger('Pages');
  private origin = new URL(process.env.APP_ORIGIN || 'http://localhost:5173').origin;
  private read?: { at: number; data: Promise<{ menu: Menu; shop: Shop }> };

  constructor(private db: PrismaService) {}

  // One read a minute at most, however many visitors come
  private load() {
    if (!this.read || Date.now() - this.read.at > keep) {
      const data = Promise.all([
        this.db.item.findMany({
          where: { hidden: false },
          orderBy: [{ category: 'asc' }, { id: 'asc' }],
          include: { image: { select: { updatedAt: true } } },
        }),
        this.db.shopSettings.findUniqueOrThrow({ where: { id: 1 } }),
      ]).then(([rows, shop]) => ({
        menu: rows.map(({ image, ...item }) => ({ ...item, imageVersion: image?.updatedAt.getTime() ?? null })),
        shop,
      }));
      this.read = { at: Date.now(), data };
      // A failed read is not kept
      data.catch(() => (this.read = undefined));
    }
    return this.read.data;
  }

  robots() {
    return `User-agent: *\nAllow: /\n\nSitemap: ${this.origin}/sitemap.xml\n`;
  }

  async sitemap() {
    const { menu } = await this.load();
    // An item gets a line only when its page says more than the menu does
    const items = menu.filter((item) => item.description).map((item) => `/menu/${item.id}`);
    const urls = [...Object.keys(open), ...Object.keys(legal), ...items];
    const lines = urls.map((path) => `  <url><loc>${this.origin}${path}</loc></url>`).join('\n');
    return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${lines}\n</urlset>\n`;
  }

  async page(path: string): Promise<Page> {
    const missing = { status: 404, head: this.private(`الصفحة مش موجودة | ${name}`) };
    if (path !== '/' && path.endsWith('/')) return missing;
    if (Object.hasOwn(open, path)) {
      const [title, description] = open[path];
      return { status: 200, head: this.public(path, title, description) + (await this.data(path)) };
    }
    if (Object.hasOwn(legal, path)) {
      const text = `${legal[path]} عند ${name}: قواعد واضحة وقصيرة.`;
      return { status: 200, head: this.public(path, `${legal[path]} | ${name}`, text) };
    }
    if (Object.hasOwn(personal, path)) return { status: 200, head: this.private(`${personal[path]} | ${name}`) };
    if (/^\/staff(\/[a-z]+)?$/.test(path)) return { status: 200, head: this.private(`الإدارة | ${name}`) };
    const id = path.match(/^\/menu\/([1-9]\d{0,9})$/)?.[1];
    if (!id) return missing;
    const { menu } = await this.load();
    const item = menu.find((found) => found.id === Number(id));
    if (!item) return missing;
    const title = item.size ? `${item.name} (${item.size})` : item.name;
    const price = item.priceCents === null ? '' : `${Number(item.priceCents / 100n).toLocaleString('en')} ل.ل. `;
    const picture = item.imageVersion && `/api/v1/items/${item.id}/image?v=${item.imageVersion}`;
    const text = `${price}${item.description || `${title} من ${name}. اطلب دليفري أو استلام.`}`;
    return { status: 200, head: this.public(path, `${title} | ${name}`, text, picture || undefined) };
  }

  private private(title: string) {
    return `<title>${escape(title)}</title>\n    <meta name="robots" content="noindex" />`;
  }

  private public(path: string, title: string, description: string, picture?: string) {
    const url = escape(this.origin + path);
    const image = escape(this.origin + (picture ?? '/og-image.jpg?v=1'));
    const size = picture
      ? ''
      : `<meta property="og:image:width" content="1200" />\n    <meta property="og:image:height" content="630" />`;
    return [
      `<title>${escape(title)}</title>`,
      `<meta name="description" content="${escape(description)}" />`,
      `<link rel="canonical" href="${url}" />`,
      `<meta property="og:type" content="website" />`,
      `<meta property="og:locale" content="ar_LB" />`,
      `<meta property="og:site_name" content="${name}" />`,
      `<meta property="og:title" content="${escape(title)}" />`,
      `<meta property="og:description" content="${escape(description)}" />`,
      `<meta property="og:url" content="${url}" />`,
      `<meta property="og:image" content="${image}" />`,
      size,
      `<meta name="twitter:card" content="summary_large_image" />`,
    ]
      .filter(Boolean)
      .join('\n    ');
  }

  // Facts for Google. Without the database the page still opens, only without them
  private async data(path: string) {
    if (path !== '/' && path !== '/menu') return '';
    try {
      const { menu, shop } = await this.load();
      const graph = path === '/' ? this.branches(shop) : this.menu(menu);
      return `\n    <script type="application/ld+json">${json({ '@context': 'https://schema.org', ...graph })}</script>`;
    } catch (error) {
      this.log.error((error as Error).message);
      return '';
    }
  }

  private branches({ opensAt, closesAt }: Shop) {
    const time = (hour: number) => (hour === 24 ? '23:59' : `${String(hour).padStart(2, '0')}:00`);
    const branch = (place: string, telephone: string[]) => ({
      '@type': 'Restaurant',
      name: `${name}، فرع ${place}`,
      url: this.origin + '/',
      image: this.origin + '/og-image.jpg',
      telephone,
      servesCuisine: ['Lebanese', 'Grill', 'Chicken'],
      currenciesAccepted: 'LBP, USD',
      address: {
        '@type': 'PostalAddress',
        streetAddress: 'الشارع العام',
        addressLocality: place,
        addressCountry: 'LB',
      },
      openingHoursSpecification: {
        '@type': 'OpeningHoursSpecification',
        dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
        opens: time(opensAt),
        closes: time(closesAt),
      },
      hasMenu: this.origin + '/menu',
      sameAs: instagram,
    });
    return { '@graph': [branch('معركة', phones.maarakeh), branch('العباسية', phones.abbasiyeh)] };
  }

  private menu(menu: Menu) {
    return {
      '@type': 'Menu',
      name: `منيو ${name}`,
      inLanguage: 'ar',
      hasMenuItem: menu
        .filter((item) => item.priceCents !== null)
        .map((item) => ({
          '@type': 'MenuItem',
          name: item.size ? `${item.name} (${item.size})` : item.name,
          offers: { '@type': 'Offer', price: String(item.priceCents! / 100n), priceCurrency: 'LBP' },
        })),
    };
  }
}
