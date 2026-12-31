// Tentativas de ataque direto no banco, sem passar pelas telas. Rodar com: npm run test:banco
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { deleteApp, initializeApp } from 'firebase/app';
import { connectDatabaseEmulator, get, getDatabase, ref, serverTimestamp, set, update } from 'firebase/database';

const NS = 'seguranca-taskfull';
const BANCO = 'http://127.0.0.1:9000';
const DONO = { Authorization: 'Bearer owner' };
const apps = [];
const como = (sub) => {
  const app = initializeApp({ projectId: 'demo-taskfull', databaseURL: `${BANCO}?ns=${NS}` }, sub ?? 'fora');
  const db = getDatabase(app);
  connectDatabaseEmulator(db, '127.0.0.1', 9000, sub ? { mockUserToken: { sub, email: `${sub}@x.com` } } : {});
  apps.push(app);
  return { ler: (c) => get(ref(db, c)).then((s) => s.val()), por: (c, v) => set(ref(db, c), v), mudar: (m) => update(ref(db), m) };
};
const nega = (p) => assert.rejects(p, /permission/i);
const SCRIPT = '<script>alert(1)</script>';
const COD = 'a'.repeat(32);
const futuro = Date.now() + 86_400_000;
const perfil = { nome: 'P', comoChamam: 'Profe', espaco: 'TaskFull', idioma: 'es-ES', cor: 'azul' };
const turma = { professorId: 'prof', nome: 'A2', dia: 2, horario: '19:00', codigo: 'AAA-222' };
const convite = { turmaId: 't1', professorId: 'prof', nome: 'A2', dia: 2, horario: '19:00', comoChamam: 'Profe', espaco: 'TaskFull', cor: 'azul' };
const partes = [{ t: 'Oi ' }, { k: 'l1', tipo: 'escrever' }];
let prof, outro, ana, intruso, fora, regras;

before(async () => {
  regras = readFileSync('database.rules.json', 'utf8');
  const r = await fetch(`${BANCO}/.settings/rules.json?ns=${NS}`, { method: 'PUT', headers: DONO, body: regras });
  assert.equal(r.status, 200, await r.text());
  await fetch(`${BANCO}/.json?ns=${NS}`, { method: 'PUT', headers: DONO, body: JSON.stringify({
    admins: { chefe: true }, liberados: { prof: true, outro: true }, perfis: { prof: perfil }, professorTurmas: { prof: { t1: true } },
    turmas: { t1: turma }, convites: { 'AAA-222': convite },
    alunos: { t1: { ana: { nome: 'Ana', email: 'ana@x.com', codigo: 'AAA-222' } } }, usuarios: { ana: { turmaId: 't1', professorId: 'prof' } },
    publicacoes: { t1: { p1: { tipo: 'atividade', titulo: 'Um', criadaEm: 1, prazo: futuro, partes } } },
    entregas: { t1: { bia: { p1: { texto: 'secreto', enviadaEm: 1 } } } },
    horarios: { [COD]: { professorId: 'prof', comoChamam: 'P', espaco: 'E', cor: 'azul', minutos: 60, criadoEm: 1, vagas: { v1: { inicio: futuro } } } },
  }) });
  [prof, outro, ana, intruso] = ['prof', 'outro', 'ana', 'intruso'].map(como);
  fora = como(null);
});
after(async () => { await Promise.all(apps.map(deleteApp)); });

test('nenhuma parte do banco abre inteira, nem com conta', async () => {
  for (const no of Object.keys(JSON.parse(regras).rules).filter((k) => !k.startsWith('.'))) {
    for (const quem of [fora, intruso, ana, prof]) { await nega(quem.ler(no)); await nega(quem.por(no, { x: 1 })); }
  }
});

test('trocar o código na URL não abre nada de outra pessoa', async () => {
  for (const c of ['turmas/t1', 'alunos/t1', 'publicacoes/t1', 'entregas/t1', 'aulas/t1', 'financeiro/prof', 'contatos/prof', 'arquivos/prof/x', 'liberados/prof', 'admins/chefe', 'usuarios/ana', `pedidosHorario/${COD}`]) {
    await nega(fora.ler(c)); await nega(intruso.ler(c)); await nega(outro.ler(c));
  }
  await nega(ana.ler('entregas/t1/bia'));
});

test('ninguém vira administrador nem professor pelo cadastro', async () => {
  for (const quem of [fora, intruso, ana, prof]) await nega(quem.por('admins/intruso', true));
  await nega(intruso.por('liberados/intruso', true));
  await nega(intruso.mudar({ 'liberados/intruso': true, 'pedidos/intruso': { nome: 'X', email: 'intruso@x.com', em: serverTimestamp(), convite: 'f'.repeat(32) } }));
  await nega(intruso.por('pedidos/intruso', { nome: 'X', email: 'intruso@x.com', em: serverTimestamp(), admin: true }));
});

test('nome com código (<script>) é recusado em todo lugar', async () => {
  for (const k of ['nome', 'comoChamam', 'espaco']) {
    await nega(prof.por('perfis/prof', { ...perfil, [k]: SCRIPT.slice(0, 20) }));
    await nega(prof.por('convites/AAA-222', { ...convite, [k]: SCRIPT.slice(0, 20) }));
  }
  await nega(prof.por('turmas/t1', { ...turma, nome: SCRIPT }));
  await nega(intruso.por('pedidos/intruso', { nome: SCRIPT, email: 'intruso@x.com', em: serverTimestamp() }));
  await nega(intruso.mudar({ 'alunos/t1/intruso': { nome: SCRIPT, email: 'intruso@x.com', codigo: 'AAA-222' }, 'usuarios/intruso': { turmaId: 't1', professorId: 'prof' } }));
  const id = 'b'.repeat(32);
  const pedir = (nome) => fora.mudar({ [`horarios/${COD}/vagas/v1/tomada`]: id, [`pedidosHorario/${COD}/v1`]: { id, nome, em: serverTimestamp() } });
  await nega(pedir(SCRIPT));
  await pedir("Ana d'Ávila & Cia");
  await prof.por('perfis/prof', { ...perfil, nome: 'José "Zé" Ñandú' });
});

test('foto: só JPEG de verdade; PHP, HTML e SVG disfarçados não entram', async () => {
  const b64 = (t) => Buffer.from(t).toString('base64');
  const jpeg = `data:image/jpeg;base64,${Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]).toString('base64')}`;
  for (const f of [`data:image/jpeg;base64,${b64('<?php system($_GET[0]);')}`, `data:image/jpeg;base64,${b64('<svg onload=alert(1)>')}`, `${jpeg}" onerror="alert(1)`, `data:image/svg+xml;base64,${b64('<svg/>')}`, `data:text/html,${SCRIPT}`]) {
    await nega(ana.por('fotos/ana', f));
    await nega(prof.por('lousasDesenhos/t1/l1/d1', { tipo: 'imagem', x: 0, y: 0, w: 10, h: 10, src: f }));
  }
  await ana.por('fotos/ana', jpeg);
  await prof.por('lousasDesenhos/t1/l1/d1', { tipo: 'imagem', x: 0, y: 0, w: 10, h: 10, src: jpeg });
  await nega(intruso.por('fotos/intruso', jpeg));
  await nega(prof.por('arquivos/prof/x', '<?php echo 1; ?>'));
  await prof.por('arquivos/prof/x', b64('%PDF-1.7'));
});

test('aluno não consegue encher o banco pelo campo de respostas', async () => {
  const grande = 'x'.repeat(50_000);
  for (const no of ['entregas', 'andamento']) {
    const v = (respostas) => ({ respostas, [no === 'entregas' ? 'enviadaEm' : 'em']: serverTimestamp() });
    await nega(ana.por(`${no}/t1/ana/p1`, v(grande)));
    await nega(ana.por(`${no}/t1/ana/p1`, v({ l1: grande })));
    await nega(ana.por(`${no}/t1/ana/p1`, v({ l123456789: 'x' })));
    await ana.por(`${no}/t1/ana/p1`, v({ l1: 'hola' }));
  }
});

test('texto parecido com comando de SQL é só texto', async () => {
  const t = "'; DROP TABLE alunos; -- ' OR '1'='1";
  await ana.por('entregas/t1/ana/p1', { texto: t, enviadaEm: serverTimestamp() });
  assert.equal((await ana.ler('entregas/t1/ana/p1')).texto, t);
  assert.ok(await prof.ler('alunos/t1/ana'));
});
