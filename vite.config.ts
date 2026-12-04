import { resolve } from 'node:path';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import { escapeHtmlAttribute, parseRegisterFormUrl, parseSiteUrl } from './config/site-env.ts';

const DEV_FORM_PLACEHOLDER = '#form-link-missing';
const DEV_SITE_URL = 'http://localhost:5173';

// Injects validated URLs into index.html. A production build fails loudly
// instead of shipping a page whose main button goes nowhere.
function siteEnvPlugin(mode: string, isBuild: boolean): Plugin {
  const env = loadEnv(mode, process.cwd(), '');
  const rawSiteUrl =
    env.VITE_SITE_URL ||
    (env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${env.VERCEL_PROJECT_PRODUCTION_URL}` : undefined);

  let registerFormUrl: string;
  let siteUrl: string;
  try {
    registerFormUrl = parseRegisterFormUrl(env.VITE_REGISTER_FORM_URL);
    siteUrl = parseSiteUrl(rawSiteUrl);
  } catch (error) {
    if (isBuild) throw error;
    console.warn(`[site-env] ${(error as Error).message} Using dev placeholders.`);
    registerFormUrl = env.VITE_REGISTER_FORM_URL ? safeOrPlaceholder(env.VITE_REGISTER_FORM_URL) : DEV_FORM_PLACEHOLDER;
    siteUrl = DEV_SITE_URL;
  }

  return {
    name: 'site-env',
    transformIndexHtml(html) {
      return html
        .replaceAll('__REGISTER_FORM_URL__', escapeHtmlAttribute(registerFormUrl))
        .replaceAll('__SITE_URL__', escapeHtmlAttribute(siteUrl));
    },
    // robots.txt and sitemap.xml need the site's absolute URL, which is only
    // known at build time, so they are written here instead of kept in public/.
    generateBundle() {
      if (!isBuild) return;
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: renderRobots(siteUrl) });
      this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: renderSitemap(siteUrl) });
    },
  };
}

function renderRobots(siteUrl: string): string {
  return ['User-agent: *', 'Allow: /', '', `Sitemap: ${siteUrl}/sitemap.xml`, ''].join('\n');
}

// One page only. siteUrl is a parsed origin (scheme, host, port), so it holds no
// character that needs escaping in XML.
function renderSitemap(siteUrl: string): string {
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    `  <url><loc>${siteUrl}/</loc></url>`,
    '</urlset>',
    '',
  ].join('\n');
}

function safeOrPlaceholder(raw: string): string {
  try {
    return parseRegisterFormUrl(raw);
  } catch {
    return DEV_FORM_PLACEHOLDER;
  }
}

export default defineConfig(({ mode, command }) => ({
  plugins: [siteEnvPlugin(mode, command === 'build')],
  build: {
    target: 'es2022',
    // Vercel serves dist/404.html, with a 404 status, for any path that has no file
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        notFound: resolve(import.meta.dirname, '404.html'),
      },
    },
    // The only large chunk is three.js (~140 KB gzip). It is lazy-loaded when
    // the zone map scrolls into view, so it never blocks the first paint.
    chunkSizeWarningLimit: 600,
  },
}));
