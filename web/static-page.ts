import type { HtmlTagDescriptor } from 'vite';

// The full version gets its headers and page tags from the server. The test version on Cloudflare gets them here.
// noindex keeps it out of Google
export const headers = `/*
  X-Robots-Tag: noindex
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Strict-Transport-Security: max-age=31536000
  Cross-Origin-Opener-Policy: same-origin
  Content-Security-Policy: default-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'
`;

const title = 'تشكن طراد | فروج ومشاوي وشاورما، دليفري بالعباسية';
const description =
  'فروج عالفحم وبروستد، مشاوي، شاورما، برغر وسندويش. اختار من المنيو وابعت طلبك عالواتساب. فرعين: معركة والعباسية.';

/** What WhatsApp and others show when somebody shares the link. A picture needs the full address of the site */
export function tags(address: string): HtmlTagDescriptor[] {
  const og = (property: string, content: string) => ({ tag: 'meta', attrs: { property: `og:${property}`, content } });
  const picture = [
    og('url', `${address}/`),
    og('image', `${address}/og-image.jpg?v=1`),
    og('image:width', '1200'),
    og('image:height', '630'),
    { tag: 'meta', attrs: { name: 'twitter:card', content: 'summary_large_image' } },
  ];
  return [
    { tag: 'meta', attrs: { name: 'description', content: description } },
    og('type', 'website'),
    og('locale', 'ar_LB'),
    og('site_name', 'تشكن طراد'),
    og('title', title),
    og('description', description),
    ...(address ? picture : []),
  ];
}
