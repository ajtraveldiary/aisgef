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
    fallback: {
      hi: 'en',
    },
  },

  vite: {
    plugins: [tailwindcss()],
  },

  integrations: [react()],
});
