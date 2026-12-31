// Servidor (api/google.js e o Vite): fala com o Google usando a chave secreta, que nunca vai para o navegador.
// A autorização de cada professor volta para ele trancada ("cofre"), e só abre aqui, para a mesma conta.
const EMISSOR = 'https://securetoken.google.com/';
const CHAVES = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
const TROCA = 'https://oauth2.googleapis.com/token';
const SAIR = 'https://oauth2.googleapis.com/revoke';
export const ESCOPO = 'https://www.googleapis.com/auth/calendar.app.created';

const texto = new TextEncoder();
const de64 = (t) => Uint8Array.from(Buffer.from(t, 'base64url'));
const em64 = (b) => Buffer.from(b).toString('base64url');
const ler64 = (t) => JSON.parse(Buffer.from(t, 'base64url').toString());

let chaves = { ate: 0, lista: [] };
async function chavesDoFirebase(kid, buscar) {
  if (chaves.ate < Date.now() || !chaves.lista.some((k) => k.kid === kid)) {
    const r = await buscar(CHAVES);
    if (!r.ok) throw new Error('chaves do Firebase');
    chaves = { ate: Date.now() + 3_600_000, lista: (await r.json()).keys };
  }
  return chaves.lista.find((k) => k.kid === kid);
}

// Quem está pedindo? Confere a assinatura do login do Firebase. Devolve o uid ou null.
export async function conferirLogin(token, projeto, buscar = fetch) {
  const partes = String(token ?? '').split('.');
  if (partes.length !== 3 || !projeto) return null;
  let cabeca, corpo;
  try { [cabeca, corpo] = [ler64(partes[0]), ler64(partes[1])]; } catch { return null; }
  if (cabeca?.alg !== 'RS256' || !cabeca.kid) return null;
  const agora = Date.now() / 1000;
  if (corpo?.aud !== projeto || corpo.iss !== EMISSOR + projeto || !(corpo.exp > agora) || !(corpo.iat <= agora + 300) || typeof corpo.sub !== 'string' || !corpo.sub) return null;
  const jwk = await chavesDoFirebase(cabeca.kid, buscar);
  if (!jwk) return null;
  const alg = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' };
  const chave = await crypto.subtle.importKey('jwk', { kty: jwk.kty, n: jwk.n, e: jwk.e }, alg, false, ['verify']);
  return await crypto.subtle.verify(alg, chave, de64(partes[2]), texto.encode(`${partes[0]}.${partes[1]}`)) ? corpo.sub : null;
}

const chaveDoCofre = async (segredo) => crypto.subtle.deriveKey(
  { name: 'HKDF', hash: 'SHA-256', salt: texto.encode('taskfull'), info: texto.encode('cofre-google-v1') },
  await crypto.subtle.importKey('raw', texto.encode(segredo), 'HKDF', false, ['deriveKey']),
  { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'],
);
export async function trancar(valor, uid, segredo) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const c = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: texto.encode(uid) }, await chaveDoCofre(segredo), texto.encode(valor));
  return `${em64(iv)}.${em64(c)}`;
}
// null: o cofre é de outra conta, foi mexido, ou a chave secreta do site mudou.
export async function destrancar(cofre, uid, segredo) {
  try {
    const [iv, c] = cofre.split('.').map(de64);
    return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv, additionalData: texto.encode(uid) }, await chaveDoCofre(segredo), c));
  } catch { return null; }
}

const responder = (status, corpo) => Response.json(corpo, { status, headers: { 'Cache-Control': 'no-store' } });

// pedido: { acao: 'conectar', code, verificador, volta } | { acao: 'renovar' | 'sair', cofre }
export async function responderGoogle({ metodo, autorizacao, corpo, env, buscar = fetch }) {
  const { VITE_GOOGLE_CLIENT_ID: id, GOOGLE_CLIENT_SECRET: segredo, VITE_FIREBASE_PROJECT_ID: projeto } = env;
  if (metodo !== 'POST') return responder(405, { erro: 'metodo' });
  if (!id || !segredo || !projeto) return responder(503, { erro: 'configurar' });
  try {
    const uid = await conferirLogin(/^Bearer (.+)$/.exec(autorizacao ?? '')?.[1], projeto, buscar);
    if (!uid) return responder(401, { erro: 'login' });
    let p;
    try { p = JSON.parse(corpo); } catch { p = null; }
    const falar = async (dados) => {
      const r = await buscar(TROCA, { method: 'POST', body: new URLSearchParams({ client_id: id, client_secret: segredo, ...dados }) });
      return { ok: r.ok, ...(await r.json().catch(() => ({}))) };
    };
    const recusado = (r) => {
      console.error('Google recusou:', r.error); // só o código do erro, nunca a autorização
      return r.error === 'invalid_grant' ? responder(409, { erro: 'reconectar' }) : responder(502, { erro: r.error === 'invalid_client' ? 'configurar' : 'google' });
    };
    if (p?.acao === 'conectar' && [p.code, p.verificador, p.volta].every((x) => typeof x === 'string' && x.length < 2000)) {
      const r = await falar({ grant_type: 'authorization_code', code: p.code, code_verifier: p.verificador, redirect_uri: p.volta });
      if (!r.ok) return recusado(r);
      if (!r.refresh_token || !String(r.scope).split(' ').includes(ESCOPO)) return responder(409, { erro: 'permissao' });
      let email = '';
      try { email = ler64(r.id_token.split('.')[1]).email ?? ''; } catch { /* só serve para mostrar na tela */ }
      return responder(200, { cofre: await trancar(r.refresh_token, uid, segredo), email, acesso: r.access_token, segundos: r.expires_in });
    }
    if ((p?.acao === 'renovar' || p?.acao === 'sair') && typeof p.cofre === 'string' && p.cofre.length < 4000) {
      const guardado = await destrancar(p.cofre, uid, segredo);
      if (!guardado) return responder(409, { erro: 'reconectar' });
      if (p.acao === 'sair') { await buscar(SAIR, { method: 'POST', body: new URLSearchParams({ token: guardado }) }); return responder(200, {}); }
      const r = await falar({ grant_type: 'refresh_token', refresh_token: guardado });
      return r.ok ? responder(200, { acesso: r.access_token, segundos: r.expires_in }) : recusado(r);
    }
    return responder(400, { erro: 'pedido' });
  } catch (x) {
    console.error('api/google:', x.message);
    return responder(502, { erro: 'google' });
  }
}
