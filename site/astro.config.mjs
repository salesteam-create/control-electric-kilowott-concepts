import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://controlandelectric.com.au',
  trailingSlash: 'always',
  build: { format: 'directory', inlineStylesheets: 'auto' },
  compressHTML: true,
  devToolbar: { enabled: false },
});
