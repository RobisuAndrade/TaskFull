import test from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, createSign } from 'node:crypto';
import { criarAgendaGoogle, idDoEvento, planejar } from '../src/lib/google.js';
import { conferirLogin, destrancar, ESCOPO, responderGoogle, trancar } from '../src/lib/cofre.js';

const agora = Date.now();
const HORA = 3_600_000;
const MEET = 'https://meet.google.com/abc-defg-hij';
const aula = (x) => ({ id: '-Oa_1', turmaId: 't', inicio: agora + HORA, minutos: 60, assunto: '', meet: '', ...x });
const estado = (...aulas) => ({ turmas: [{ id: 't', nome: 'A2' }], alunos: [{ id: 'ana', turmaId: 't', nome: 'Ana' }], aulas });
const feitoDe = (e, meet = MEET) => Object.fromEntries(planejar(e).enviar.map((x) => [x.aula.id, { s: x.s, fim: x.fim, meet }]));

test('código do evento só usa o que o Google aceita', () => {
  assert.match(idDoEvento('-Oa_Zz9'), /^[a-v0-9]{5,}$/);
  assert.notEqual(idDoEvento('a'), idDoEvento('A'));
});

test('envia uma vez, e de novo só quando a aula muda', () => {
  const e = estado(aula());
  const feito = feitoDe(e);
  assert.equal(planejar(estado(aula({ meet: MEET })), feito).enviar.length, 0);
  assert.equal(planejar(estado(aula({ meet: MEET, inicio: agora + 2 * HORA })), feito).enviar[0].meet, MEET, 'mantém a mesma chamada');
  assert.equal(planejar(estado(aula()), feito).enviar.length, 1, 'o link apagado volta');
  const proprio = planejar(estado(aula({ meet: 'https://meet.google.com/xxx-yyyy-zzz' })), feito).enviar[0];
  assert.equal(proprio.ev.meet, 'https://meet.google.com/xxx-yyyy-zzz');
  assert.equal(proprio.meet, '');
});

test('cancelada ou desmarcada sai da agenda; a que já passou fica no Google', () => {
  const feito = feitoDe(estado(aula()));
  assert.deepEqual(planejar(estado(), feito).apagar, ['-Oa_1']);
  assert.deepEqual(planejar(estado(aula({ semAula: { tipo: 'folga', marca: 'x' } })), feito).apagar, ['-Oa_1']);
  const depois = planejar(estado(aula()), feito, agora + 9 * HORA);
  assert.deepEqual([depois.enviar.length, depois.apagar, depois.esquecer], [0, [], ['-Oa_1']]);
});

// Um Google de mentira, com as mesmas respostas do de verdade.
function googleFalso() {
  const agendas = new Map();
  const pedidos = [];
  const json = (status, x) => (status === 204 ? new Response(null, { status }) : Response.json(x, { status }));
  const buscar = async (url, { method, body }) => {
    const [, ag, ev] = /calendars(?:\/([^/?]+))?(?:\/events(?:\/([^?]+))?)?/.exec(url);
    const d = body && JSON.parse(body);
    pedidos.push([method, d]);
    if (!ag) { const id = `ag${agendas.size + 1}`; agendas.set(id, new Map()); return json(200, { id }); }
    const eventos = agendas.get(ag);
    if (!eventos) return json(404, {});
    if (!/events/.test(url)) return json(200, { id: ag });
    const chamada = (era) => (d.conferenceData?.createRequest ? { hangoutLink: MEET } : d.conferenceData === null ? {} : { hangoutLink: era });
    if (method === 'POST') { if (eventos.has(d.id)) return json(409, {}); eventos.set(d.id, { ...d, ...chamada() }); return json(200, eventos.get(d.id)); }
    const era = eventos.get(ev);
    if (!era) return json(404, {});
    if (method === 'DELETE') { if (era.status === 'cancelled') return json(410, {}); era.status = 'cancelled'; return json(204); }
    if (method === 'PATCH') { const { hangoutLink, ...resto } = era; eventos.set(ev, { ...resto, ...d, ...chamada(hangoutLink) }); }
    return json(200, eventos.get(ev));
  };
  return { agendas, pedidos, buscar };
}
const abrirFalso = () => { const g = googleFalso(); return { ...g, ag: criarAgendaGoogle({ pedirAcesso: async () => 'x', buscar: g.buscar, dormir: async () => {} }) }; };

test('cria com Meet, muda sem trocar a chamada, cancela e volta', async () => {
  const { ag, agendas } = abrirFalso();
  const id = await ag.abrir('', 'America/Sao_Paulo');
  const [x] = planejar(estado(aula())).enviar;
  assert.equal(await ag.enviar(id, x), MEET);
  assert.equal(await ag.enviar(id, x), MEET, 'outra aba enviou a mesma aula');
  assert.equal(agendas.get(id).size, 1);
  const [y] = planejar(estado(aula({ meet: MEET, minutos: 30 })), feitoDe(estado(aula()))).enviar;
  assert.equal(await ag.enviar(id, y), MEET);
  await ag.apagar(id, x.aula.id);
  await ag.apagar(id, x.aula.id);
  assert.equal(await ag.enviar(id, x), MEET);
  assert.equal(agendas.get(id).get(idDoEvento(x.aula.id)).status, 'confirmed');
});

test('link colado pelo professor vai no evento, sem criar outra chamada', async () => {
  const { ag, pedidos } = abrirFalso();
  const [x] = planejar(estado(aula({ meet: 'https://meet.google.com/xxx-yyyy-zzz' }))).enviar;
  assert.equal(await ag.enviar(await ag.abrir('', 'UTC'), x), '');
  assert.equal(pedidos.at(-1)[1].location, 'https://meet.google.com/xxx-yyyy-zzz');
  assert.equal(pedidos.at(-1)[1].conferenceData, undefined);
});

test('agenda apagada no Google: cria outra. Autorização recusada: pede uma nova, uma vez', async () => {
  const { ag } = abrirFalso();
  const id = await ag.abrir('', 'UTC');
  assert.equal(await ag.abrir(id, 'UTC'), id);
  assert.notEqual(await ag.abrir('sumiu', 'UTC'), 'sumiu');
  const novos = [];
  const teimoso = criarAgendaGoogle({ pedirAcesso: async (novo) => { novos.push(novo); return 'x'; }, buscar: async () => Response.json({}, { status: 401 }), dormir: async () => {} });
  await assert.rejects(teimoso.abrir('a', 'UTC'), { status: 401 });
  assert.deepEqual(novos, [false, true]);
});

const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const b64 = (x) => Buffer.from(JSON.stringify(x)).toString('base64url');
const login = (x = {}, chave = privateKey, cab = { alg: 'RS256', kid: 'k' }) => {
  const s = Math.floor(Date.now() / 1000);
  const t = `${b64(cab)}.${b64({ aud: 'proj', iss: 'https://securetoken.google.com/proj', sub: 'prof', iat: s, exp: s + 600, ...x })}`;
  return `${t}.${createSign('RSA-SHA256').update(t).sign(chave).toString('base64url')}`;
};
const comChaves = (resto) => async (url, op) => (String(url).includes('/jwk/') ? Response.json({ keys: [{ ...publicKey.export({ format: 'jwk' }), kid: 'k' }] }) : resto(url, op));

test('servidor: só aceita login verdadeiro deste projeto', async () => {
  const f = comChaves();
  assert.equal(await conferirLogin(login(), 'proj', f), 'prof');
  const falsa = generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey;
  for (const mau of ['', 'a.b.c', login({ aud: 'outro' }), login({ iss: 'x' }), login({ exp: 1 }), login({ sub: '' }), login({}, falsa), login({}, privateKey, { alg: 'none', kid: 'k' }), login({}, privateKey, { alg: 'RS256', kid: 'z' })]) assert.equal(await conferirLogin(mau, 'proj', f), null);
});

test('cofre só abre para a mesma conta e com a mesma chave', async () => {
  const c = await trancar('segredo', 'prof', 'k1');
  assert.ok(!c.includes('segredo') && /^[A-Za-z0-9_.-]+$/.test(c));
  assert.equal(await destrancar(c, 'prof', 'k1'), 'segredo');
  for (const [x, u, k] of [[c, 'outro', 'k1'], [c, 'prof', 'k2'], [`${c}x`, 'prof', 'k1'], ['lixo', 'prof', 'k1']]) assert.equal(await destrancar(x, u, k), null);
});

test('servidor: conecta, renova e nunca devolve a autorização aberta', async () => {
  const env = { VITE_GOOGLE_CLIENT_ID: 'id', GOOGLE_CLIENT_SECRET: 'chave', VITE_FIREBASE_PROJECT_ID: 'proj' };
  let resposta = { refresh_token: 'RT', access_token: 'AT', expires_in: 3600, scope: `openid ${ESCOPO}`, id_token: `x.${b64({ email: 'a@b.com' })}.x` };
  let status = 200;
  const pedir = async (corpo, mais) => { const r = await responderGoogle({ metodo: 'POST', autorizacao: `Bearer ${login()}`, corpo: JSON.stringify(corpo), env, buscar: comChaves(async () => Response.json(resposta, { status })), ...mais }); return [r.status, await r.json()]; };
  const conectar = { acao: 'conectar', code: 'c', verificador: 'v', volta: 'http://localhost:5173/professor/google' };
  const [s, d] = await pedir(conectar);
  assert.equal(s, 200);
  assert.equal(d.email, 'a@b.com');
  assert.ok(!JSON.stringify(d).includes('RT'));
  assert.deepEqual(await pedir({ acao: 'renovar', cofre: d.cofre }), [200, { acesso: 'AT', segundos: 3600 }]);
  assert.equal((await pedir({ acao: 'renovar', cofre: d.cofre }, { autorizacao: `Bearer ${login({ sub: 'outro' })}` }))[0], 409);
  assert.equal((await pedir(conectar, { autorizacao: '' }))[0], 401);
  assert.equal((await pedir(conectar, { env: {} }))[0], 503);
  assert.equal((await pedir({ acao: 'x' }))[0], 400);
  resposta = { ...resposta, scope: 'openid' };
  assert.deepEqual(await pedir(conectar), [409, { erro: 'permissao' }]);
  resposta = { error: 'invalid_grant' }; status = 400;
  assert.deepEqual(await pedir({ acao: 'renovar', cofre: d.cofre }), [409, { erro: 'reconectar' }]);
});
