import type { APIRoute } from 'astro';
import { SITE_URL } from '../env';
import { localePath, locales, pagePaths } from '../i18n';
import type { PageKey } from '../i18n';


export const GET: APIRoute = ({ site: astroSite }) => {
  const base = (astroSite?.toString() ?? SITE_URL).replace(/\/$/, '');
  const urls: string[] = [];
  const pages = Object.keys(pagePaths) as PageKey[];
  for (const locale of locales) {
    for (const page of pages) {
      const loc = `${base}${localePath(locale, page)}`;
      const alternates = locales
        .map((alt) => `    <xhtml:link rel="alternate" hreflang="${alt}" href="${base}${localePath(alt, page)}"/>`)
        .join('\n');
      urls.push(
        `  <url>\n    <loc>${loc}</loc>\n${alternates}\n    <xhtml:link rel="alternate" hreflang="x-default" href="${base}${localePath('en', page)}"/>\n  </url>`,
      );
    }
  }
  const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join('\n')}\n</urlset>\n`;
  return new Response(body, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
