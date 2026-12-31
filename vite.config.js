import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { responderAgenda } from './src/lib/agenda.js';
import { responderGoogle } from './src/lib/cofre.js';

// Na Vercel, quem responde é api/agenda.js. No computador, é o próprio Vite.
const agendaLocal = (servidor) => {
  servidor.middlewares.use('/api/agenda', async (pedido, saida) => {
    const r = responderAgenda(pedido.originalUrl);
    saida.writeHead(r.status, Object.fromEntries(r.headers));
    saida.end(await r.text());
  });
};

// Na Vercel, api/google.js. No computador, a chave secreta vem do .env.local e fica só neste servidor.
const googleLocal = (env) => (servidor) => {
  servidor.middlewares.use('/api/google', async (pedido, saida) => {
    let corpo = '';
    for await (const parte of pedido) if ((corpo += parte).length > 20_000) break;
    const r = await responderGoogle({ metodo: pedido.method, autorizacao: pedido.headers.authorization, corpo, env });
    saida.writeHead(r.status, Object.fromEntries(r.headers));
    saida.end(await r.text());
  });
};

// O modo "previa" gera uma versão que cabe em um arquivo só (npm run previa).
export default defineConfig(({ mode }) => {
  const previa = mode === 'previa';
  const google = googleLocal(loadEnv(mode, process.cwd(), ''));
  return {
    plugins: [react(), { name: 'agenda-local', configureServer: agendaLocal, configurePreviewServer: agendaLocal }, { name: 'google-local', configureServer: google, configurePreviewServer: google }],
    server: { port: 5173 },
    build: previa
      ? { outDir: 'dist-previa', assetsInlineLimit: 10_000_000, cssCodeSplit: false, modulePreload: false }
      : {},
  };
});
