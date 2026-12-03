// @ts-check
import { defineConfig } from 'astro/config';

import cloudflare from '@astrojs/cloudflare';
import tailwindcss from '@tailwindcss/vite';
import react from '@astrojs/react';

// https://astro.build/config
export default defineConfig({
  output: 'server',
  adapter: cloudflare(),

  // English is the main language (no prefix); Hindi lives under /hi/
  i18n: {
    defaultLocale: 'en',
    locales: ['en', 'hi'],
    routing: {
      prefixDefaultLocale: false,
    },
    // No route-level `fallback`: it turns every Hindi 404 into the English page.
    // Missing Hindi text falls back to English field by field instead (see src/i18n.ts, src/lib/pages.ts).
  },

  vite: {
    plugins: [tailwindcss()],
  },

  integrations: [react()],
});
