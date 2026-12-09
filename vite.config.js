import { resolve } from 'path';
import { defineConfig } from 'vite';

const CLEAN_PAGE_ROUTES = new Set(['/how-it-works', '/privacy', '/terms']);

function cleanUrlsDevPlugin() {
  return {
    name: 'clean-urls-dev',
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        const cleanPath = req.url?.split('?')[0];
        if (cleanPath && CLEAN_PAGE_ROUTES.has(cleanPath)) {
          req.url = `${cleanPath}.html`;
        }
        next();
      });
    },
  };
}

export default defineConfig({
  plugins: [cleanUrlsDevPlugin()],
  build: {
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        howItWorks: resolve(import.meta.dirname, 'how-it-works.html'),
        privacy: resolve(import.meta.dirname, 'privacy.html'),
        terms: resolve(import.meta.dirname, 'terms.html'),
      },
    },
  },
  server: {
    host: '0.0.0.0',
    port: 5173,
    strictPort: true,
    allowedHosts: true,
    headers: {
      'Cross-Origin-Opener-Policy': 'same-origin',
      'Cross-Origin-Embedder-Policy': 'credentialless',
    },
  },
  preview: {
    host: '0.0.0.0',
    port: 5173,
    strictPort: true,
    allowedHosts: true,
    headers: {
      'Cross-Origin-Opener-Policy': 'same-origin',
      'Cross-Origin-Embedder-Policy': 'credentialless',
    },
  },
  optimizeDeps: {
    exclude: ['@imgly/background-removal'],
  },
});
