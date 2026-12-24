import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// O modo "previa" gera uma versão que cabe em um arquivo só (npm run previa).
export default defineConfig(({ mode }) => {
  const previa = mode === 'previa';
  return {
    plugins: [react()],
    server: { port: 5173 },
    build: previa
      ? { outDir: 'dist-previa', assetsInlineLimit: 10_000_000, cssCodeSplit: false, modulePreload: false }
      : {},
  };
});
