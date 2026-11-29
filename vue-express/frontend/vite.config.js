import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';

// Το frontend (5173) στέλνει όλα τα /api στο backend (3000): μία διεύθυνση για τον browser,
// χωρίς CORS, και τα cookies (συσκευή, συνεδρία) δουλεύουν όπως σε παραγωγή.
export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    port: 5173,
    host: true, // για δοκιμή από κινητό στο ίδιο Wi‑Fi (http://<ip-υπολογιστή>:5173)
    proxy: {
      '/api': { target: process.env.API_URL || 'http://localhost:3000', changeOrigin: false },
    },
  },
  build: {
    target: 'es2022',
    // Χωρίς source maps στην παραγωγή: ο πηγαίος κώδικας δεν δημοσιεύεται μαζί με τη σελίδα.
    sourcemap: false,
  },
});
