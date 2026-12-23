import { defineConfig } from 'vite';
export default defineConfig({
  server: { port: 5173, strictPort: true, proxy: { '/api': { target: 'http://127.0.0.1:2567', ws: true, rewrite: p => p.replace(/^\/api/, '') } } },
  build: { outDir: 'dist/client', chunkSizeWarningLimit: 900 },
});
