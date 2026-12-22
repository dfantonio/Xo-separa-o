import type { APIRoute } from 'astro';
import { SITE_URL } from '../env';


export const GET: APIRoute = () => {
  const site = SITE_URL;
  const body = `User-agent: *
Allow: /

# AI crawlers: allowed to read public landing content for indexing and answers.
User-agent: GPTBot
Allow: /

User-agent: OAI-SearchBot
Allow: /

User-agent: ChatGPT-User
Allow: /

User-agent: ClaudeBot
Allow: /

User-agent: Claude-Web
Allow: /

User-agent: PerplexityBot
Allow: /

User-agent: Google-Extended
Allow: /

Sitemap: ${site}/sitemap.xml
`;
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
