import { defineConfig } from 'astro/config';
import react from '@astrojs/react';

// Loopback previews have no bucket CORS entry. Only forward the public
// Workshop directory. Static hosting still uses R2 directly.
const proxy = {
  '/web/chara/': {target:'https://r2.manosaba-library.com',changeOrigin:true},
};

export default defineConfig({
  vite: { server: { proxy }, preview: { proxy } },
  output: 'static',
  base: process.env.SITE_BASE || '/',
  integrations: [react()],
  devToolbar: { enabled: false },
});
