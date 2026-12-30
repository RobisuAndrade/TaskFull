import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { responderAgenda } from './src/lib/agenda.js';

// Na Vercel, quem responde é api/agenda.js. No computador, é o próprio Vite.
const agendaLocal = (servidor) => {
  servidor.middlewares.use('/api/agenda', async (pedido, saida) => {
    const r = responderAgenda(pedido.originalUrl);
    saida.writeHead(r.status, Object.fromEntries(r.headers));
    saida.end(await r.text());
  });
};

// O modo "previa" gera uma versão que cabe em um arquivo só (npm run previa).
export default defineConfig(({ mode }) => {
  const previa = mode === 'previa';
  return {
    plugins: [react(), { name: 'agenda-local', configureServer: agendaLocal, configurePreviewServer: agendaLocal }],
    server: { port: 5173 },
    build: previa
      ? { outDir: 'dist-previa', assetsInlineLimit: 10_000_000, cssCodeSplit: false, modulePreload: false }
      : {},
  };
});
