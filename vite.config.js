import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { assertProductionBackendUrl } from './src/utils/productionBackendGuard.js';

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  assertProductionBackendUrl(process.env.VITE_BACKEND_URL ?? env.VITE_BACKEND_URL, { command, mode });
  return {
  plugins: [react()],
 
  server: {
    port: 5174,
    proxy: {
      '/api': 'http://localhost:4000'
    }
  }
  };
});
