import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const productionPath = (relative) => fileURLToPath(new URL(relative, import.meta.url));

export default defineConfig(({ command }) => ({
  plugins: [react()],
  resolve: {
    // react-router's package entry ships development warnings by default in some
    // releases; use its production bundle for builds so dead code is dropped.
    alias: command === 'build'
      ? [
          { find: /^react-router$/, replacement: productionPath('./node_modules/react-router/dist/production/index.mjs') },
          { find: /^react-router\/dom$/, replacement: productionPath('./node_modules/react-router/dist/production/dom-export.mjs') },
        ]
      : [],
  },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:8787',
        changeOrigin: true,
      },
    },
  },
  build: {
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;
          if (/[\\/]node_modules[\\/](react|react-dom|scheduler|react-router|react-router-dom)[\\/]/.test(id)) {
            return 'react';
          }
          return undefined;
        },
      },
    },
  },
}));
