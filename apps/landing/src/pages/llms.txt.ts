import type { APIRoute } from 'astro';
import { APP_URL, SITE_URL } from '../env';
import en from '../i18n/en.json';
import ptBR from '../i18n/pt-BR.json';

interface Catalog {
  [key: string]: string | Catalog;
}

function section(catalog: Catalog, sectionKey: string): Record<string, string> {
  const value = catalog[sectionKey];
  if (typeof value === 'object' && value !== null) return value as Record<string, string>;
  return {};
}

export const GET: APIRoute = () => {
  const site = SITE_URL;
  const appUrl = APP_URL;
  const faq = section(en, 'faq');
  const plans = section(en, 'plans');
  const lines: string[] = [
    '# DuoTidy',
    '',
    '> Free shared-chore PWA for two people. Weekly recurring tasks, fair points (6/10/20/40), weekly catch-up accumulation, and a monthly leaderboard with frozen history. English and Brazilian Portuguese. Works offline and is installable from the browser.',
    '',
    '## Facts',
    `- Product: DuoTidy (${site})`,
    `- App: ${appUrl}`,
    `- Tagline (EN): ${String(((section(en, 'home') as Record<string, string>).heroTitle) ?? '')} · ${String(((section(en, 'home') as Record<string, string>).heroLead) ?? '')}`,
    `- Tagline (PT): ${String(((section(ptBR, 'home') as Record<string, string>).heroTitle) ?? '')} · ${String(((section(ptBR, 'home') as Record<string, string>).heroLead) ?? '')}`,
    `- Price: ${String(plans.freePrice ?? 'Free')} during early access; paid plans are not announced`,
    '- Group size: exactly two people (admin + partner)',
    '- Points: easy 6, medium 10, hard 20, heroic 40; all even so split scoring stays whole',
    '- Languages: English, Portuguese (Brazil)',
    '- Platforms: web PWA (installable), offline via service worker + Firestore local persistence',
    '- Reminders: no scheduled push in early access',
    '',
    '## Pages (English)',
    `- Home: ${site}/`,
    `- How it works: ${site}/how-it-works/`,
    `- Features: ${site}/features/`,
    `- FAQ: ${site}/faq/`,
    `- Plans: ${site}/plans/`,
    `- Guides: ${site}/guides/`,
    `- Privacy: ${site}/privacy/`,
    `- Terms: ${site}/terms/`,
    '',
    '## Páginas (Português)',
    `- Início: ${site}/pt/`,
    `- Como funciona: ${site}/pt/how-it-works/`,
    `- Recursos: ${site}/pt/features/`,
    `- Perguntas: ${site}/pt/faq/`,
    `- Planos: ${site}/pt/plans/`,
    `- Guias: ${site}/pt/guides/`,
    `- Privacidade: ${site}/pt/privacy/`,
    `- Termos: ${site}/pt/terms/`,
    '',
    '## FAQ',
    ...Array.from({ length: 11 }, (_, index) => {
      const n = index + 1;
      return `- Q: ${String(faq[`q${n}q`] ?? '')}\n  A: ${String(faq[`q${n}a`] ?? '')}`;
    }),
    '',
    '',
  ];
  return new Response(lines.join('\n'), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};

