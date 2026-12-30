import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

// Production URL (commented out for local testing):
// const backendProxyTarget = 'https://api.hopkid.hariharibol.com';
const backendProxyTarget =
  process.env.VITE_BACKEND_PROXY_TARGET || 'http://localhost:5005';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  server: {
    proxy: {
      '/api': {
        target: backendProxyTarget,
        changeOrigin: true,
        secure: false,
      },
    },
  },
});
