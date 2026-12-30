import { defineConfig } from 'vite';

// Uses the live Vercel address for share images; set SITE_URL once a custom domain is connected.
const host = process.env.SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'http://localhost:4173');

export default defineConfig({
  plugins: [{ name: 'site-url', transformIndexHtml: { order: 'pre', handler: (html) => html.replaceAll('%SITE_URL%', host.replace(/\/$/, '')) } }],
  build: { chunkSizeWarningLimit: 700 },
});
