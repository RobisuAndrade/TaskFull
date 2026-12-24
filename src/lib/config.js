// As chaves vêm das variáveis de ambiente (Vercel ou .env.local). Nenhuma fica no código.
const env = import.meta.env;
export const usarEmulador = env.MODE === 'emulador';
export const config = usarEmulador
  ? { apiKey: 'teste', projectId: 'demo-taskfull', databaseURL: 'http://127.0.0.1:9000?ns=demo-taskfull-default-rtdb' }
  : {
    apiKey: env.VITE_FIREBASE_API_KEY,
    authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
    databaseURL: env.VITE_FIREBASE_DATABASE_URL,
    projectId: env.VITE_FIREBASE_PROJECT_ID,
    appId: env.VITE_FIREBASE_APP_ID,
  };
const NOMES = { apiKey: 'VITE_FIREBASE_API_KEY', authDomain: 'VITE_FIREBASE_AUTH_DOMAIN', databaseURL: 'VITE_FIREBASE_DATABASE_URL', projectId: 'VITE_FIREBASE_PROJECT_ID', appId: 'VITE_FIREBASE_APP_ID' };
export const faltando = usarEmulador ? [] : Object.keys(NOMES).filter((k) => !config[k]).map((k) => NOMES[k]);
// Nenhuma variável: demonstração. Só algumas: erro de configuração, avisado na tela.
export const semBanco = faltando.length === Object.keys(NOMES).length || env.MODE === 'previa';
