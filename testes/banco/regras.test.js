// Confere, no banco de teste local, quem pode ler e gravar cada coisa. Rodar com: npm run test:banco
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { deleteApp, initializeApp } from 'firebase/app';
import { connectDatabaseEmulator, equalTo, get, getDatabase, orderByChild, query, ref, serverTimestamp, set, update } from 'firebase/database';

const NS = 'regras-taskfull';
const URL_BANCO = `http://127.0.0.1:9000`;
const DONO = { Authorization: 'Bearer owner' };
const apps = [];
const como = (sub) => {
  const app = initializeApp({ projectId: 'demo-taskfull', databaseURL: `${URL_BANCO}?ns=${NS}` }, sub ?? 'fora');
  const db = getDatabase(app);
  connectDatabaseEmulator(db, '127.0.0.1', 9000, sub ? { mockUserToken: { sub, email: `${sub}@x.com` } } : {});
  apps.push(app);
  return {
    ler: (c) => get(ref(db, c)).then((s) => s.val()),
    marcados: (c, v) => get(query(ref(db, c), orderByChild('aluno'), equalTo(v))).then((s) => s.val()),
    por: (c, v) => set(ref(db, c), v),
    mudar: (m) => update(ref(db), m),
  };
};
const semear = (dados) => fetch(`${URL_BANCO}/.json?ns=${NS}`, { method: 'PUT', headers: DONO, body: JSON.stringify(dados) });
const nega = (p) => assert.rejects(p, /permission/i);

const turma = { professorId: 'prof', nome: 'A2', dia: 2, horario: '19:00', codigo: 'AAA-222' };
const convite = { turmaId: 't1', professorId: 'prof', nome: 'A2', dia: 2, horario: '19:00', comoChamam: 'Profe', espaco: 'TaskFull', cor: 'azul' };
const futuro = Date.now() + 86_400_000;
const passado = Date.now() - 86_400_000;
const pub = (x) => ({ tipo: 'atividade', titulo: 'Um', texto: 'x', tema: '', link: '', respostas: ['texto'], prazo: futuro, criadaEm: 1, ...x });
const correcao = { marcas: [{ ini: 0, fim: 0, novo: 'a' }], comentario: 'oi', nota: 8.5, entregaEm: 1 };
const entrega = () => ({ texto: 'hola', enviadaEm: serverTimestamp() });
let prof, outro, ana, bia, nova, chefe, fora;

before(async () => {
  const r = await fetch(`${URL_BANCO}/.settings/rules.json?ns=${NS}`, { method: 'PUT', headers: DONO, body: readFileSync('database.rules.json') });
  assert.equal(r.status, 200, await r.text());
  await semear({
    admins: { chefe: true },
    convitesProfessor: Object.fromEntries(['a', 'b', 'c', 'd'].map((l) => [l.repeat(32), { criadoEm: 1, expiraEm: l === 'b' ? passado : futuro }])),
    liberados: { prof: true, outro: true },
    perfis: { prof: { nome: 'P', comoChamam: 'Profe', espaco: 'TaskFull', idioma: 'es-ES', cor: 'azul' } },
    professorTurmas: { prof: { t1: true } }, turmas: { t1: turma }, convites: { 'AAA-222': convite },
    alunos: { t1: { ana: { nome: 'Ana', email: 'ana@x.com', codigo: 'AAA-222' }, bia: { nome: 'Bia', email: 'bia@x.com', codigo: 'AAA-222' } } },
    usuarios: { ana: { turmaId: 't1', professorId: 'prof' }, bia: { turmaId: 't1', professorId: 'prof' } },
    publicacoes: { t1: { p1: pub(), velha: pub({ prazo: passado }), mat: pub({ tipo: 'material', prazo: null }) } },
    rascunhosPub: { prof: { r1: { ...pub(), turmaId: 't1' } } },
    entregas: { t1: { bia: { p1: { texto: 'secreto', enviadaEm: 1 } } } },
    correcoesAbertas: { t1: { bia: { p1: correcao } } },
    correcoes: { t1: { bia: { velha: { ...correcao, devolvidaEm: 1, vista: false } } } },
    aulas: { t1: { a1: { inicio: futuro, minutos: 60, assunto: '', meet: '' } } },
  });
  [prof, outro, ana, bia, nova, chefe] = ['prof', 'outro', 'ana', 'bia', 'nova', 'chefe'].map(como);
  fora = como(null);
});
after(async () => { await Promise.all(apps.map(deleteApp)); });

test('sem login só dá para abrir um convite pelo código', async () => {
  assert.equal((await fora.ler('convites/AAA-222')).nome, 'A2');
  for (const c of ['convites', 'turmas/t1', 'alunos/t1', 'perfis/prof', 'publicacoes/t1', '/']) await nega(fora.ler(c));
  await nega(fora.por('turmas/x', turma));
});

test('convite da aula: sem login vê só aquela aula, sempre igual à agenda e sem o Meet', async () => {
  const aula = { inicio: futuro, minutos: 60, assunto: 'Ser y estar' };
  const c = 'convitesAula/t1/a9';
  await prof.por('aulas/t1/a9', { ...aula, meet: 'https://meet.google.com/abc-defg-hij' });
  await nega(outro.por(c, aula));
  await nega(ana.por(c, aula));
  await nega(prof.por(c, { ...aula, assunto: 'Outra coisa' }));
  await nega(prof.por(c, { ...aula, meet: 'https://meet.google.com/abc-defg-hij' }));
  await nega(prof.por('convitesAula/t1/naoexiste', aula));
  await prof.por(c, aula);
  assert.deepEqual(await fora.ler(c), aula);
  for (const x of ['convitesAula', 'convitesAula/t1', 'aulas/t1/a9']) await nega(fora.ler(x));
  await nega(outro.ler('convitesAula/t1'));
  assert.ok((await prof.ler('convitesAula/t1')).a9);
  const nova9 = { ...aula, inicio: futuro + 1 };
  await prof.mudar({ 'aulas/t1/a9': nova9, [c]: nova9 });
  await prof.mudar({ 'aulas/t1/a9': null, [c]: null });
  assert.equal(await fora.ler(c), null);
});

test('ninguém se libera como professor', async () => {
  await nega(nova.por('liberados/nova', true));
  await nega(prof.por('liberados/nova', true));
  await nega(nova.mudar({ 'turmas/t9': { ...turma, professorId: 'nova' }, 'professorTurmas/nova/t9': true }));
  await nega(nova.por('perfis/nova', { nome: 'N', comoChamam: 'N', espaco: 'x', idioma: 'es-ES', cor: 'azul' }));
});

test('professor liberado cria turma com convite; não mexe na turma de outro', async () => {
  await outro.mudar({ 'turmas/t2': { ...turma, professorId: 'outro', codigo: 'BBB-333' }, 'professorTurmas/outro/t2': true, 'convites/BBB-333': { ...convite, turmaId: 't2', professorId: 'outro' } });
  await nega(outro.por('turmas/t1', { ...turma, professorId: 'outro' }));
  await nega(outro.por('convites/AAA-222', { ...convite, turmaId: 't2', professorId: 'outro' }));
  await nega(outro.por('convites/CCC-444', { ...convite, professorId: 'outro' }));
  for (const c of ['alunos/t1', 'entregas/t1', 'correcoes/t1', 'publicacoes/t1', 'rascunhosPub/prof', 'aulas/t1']) await nega(outro.ler(c));
  await nega(outro.por('publicacoes/t1/x', pub()));
  await nega(outro.por('rascunhosPub/outro/x', { ...pub(), turmaId: 't1' }));
});

test('aluno entra só com o código certo, com o próprio e-mail, e uma vez', async () => {
  const dados = (codigo, email = 'nova@x.com', t = 't1') => ({ [`alunos/${t}/nova`]: { nome: 'Nova', email, codigo }, 'usuarios/nova': { turmaId: t, professorId: 'prof' } });
  await nega(nova.mudar(dados('ZZZ-999')));
  await nega(nova.mudar(dados('AAA-222', 'nova@x.com', 't2')));
  await nega(nova.mudar(dados('AAA-222', 'ana@x.com')));
  await nega(nova.por('usuarios/nova', { turmaId: 't1', professorId: 'prof' }));
  await nega(nova.ler('publicacoes/t1'));
  await nova.mudar(dados('AAA-222'));
  assert.ok(await nova.ler('publicacoes/t1'));
  await nega(nova.por('alunos/t1/nova/nome', 'Outra'));
});

test('aluno não vê nada dos colegas nem rascunhos do professor', async () => {
  for (const c of ['alunos/t1', 'alunos/t1/bia', 'entregas/t1', 'entregas/t1/bia', 'correcoes/t1/bia', 'correcoesAbertas/t1', 'rascunhosPub/prof', 'vistos/t1', 'lembretes/t1']) await nega(ana.ler(c));
  await nega(bia.ler('correcoesAbertas/t1/bia'));
  assert.equal((await bia.ler('correcoes/t1/bia/velha')).nota, 8.5);
  assert.ok(await ana.ler('aulas/t1'));
});

test('financeiro: só o próprio professor vê e marca, e só alunos dele', async () => {
  const x = (situacao = 'pendente') => ({ situacao, em: serverTimestamp() });
  await prof.por('financeiro/prof/ana', x());
  await prof.por('financeiro/prof/ana', x('emDia'));
  assert.equal((await prof.ler('financeiro/prof')).ana.situacao, 'emDia');
  for (const y of [ana, bia, outro, chefe, fora]) for (const c of ['financeiro', 'financeiro/prof', 'financeiro/prof/ana']) await nega(y.ler(c));
  for (const y of [ana, outro, chefe, fora]) await nega(y.por('financeiro/prof/ana', x('emDia')));
  await nega(ana.por('financeiro/ana/ana', x()));
  await nega(outro.por('financeiro/outro/ana', x()));
  await nega(prof.por('financeiro/prof/ninguem', x()));
  await nega(prof.por('financeiro/prof/bia', x('pago')));
  await nega(prof.por('financeiro/prof/bia', { situacao: 'emDia', em: 5 }));
  await nega(prof.por('financeiro/prof/bia', { ...x(), valor: 100 }));
  // A observação vai sozinha ou junto da marcação, e uma não apaga a outra.
  await prof.por('financeiro/prof/bia/obs', 'Paga no dia 10');
  await prof.mudar({ 'financeiro/prof/bia/situacao': 'pendente', 'financeiro/prof/bia/em': serverTimestamp() });
  assert.deepEqual(Object.keys(await prof.ler('financeiro/prof/bia')).sort(), ['em', 'obs', 'situacao']);
  for (const y of [ana, bia, outro, chefe]) { await nega(y.ler('financeiro/prof/bia/obs')); await nega(y.por('financeiro/prof/bia/obs', 'x')); }
  await nega(prof.por('financeiro/prof/ninguem/obs', 'x'));
  await nega(prof.por('financeiro/prof/bia/obs', 'x'.repeat(501)));
  await prof.por('financeiro/prof/bia/obs', null);
});

test('entrega: só a própria, só atividade, com a hora do servidor', async () => {
  await nega(ana.por('entregas/t1/bia/p1', entrega()));
  await nega(ana.por('entregas/t1/ana/mat', entrega()));
  await nega(ana.por('entregas/t1/ana/nada', entrega()));
  await nega(ana.por('entregas/t1/ana/p1', { texto: 'x', enviadaEm: 5 }));
  await nega(ana.por('entregas/t1/ana/p1', { ...entrega(), nota: 10 }));
  await nega(ana.por('entregas/t1/ana/p1', { texto: 'x'.repeat(8001), enviadaEm: serverTimestamp() }));
  await ana.por('entregas/t1/ana/p1', entrega());
  await ana.por('entregas/t1/ana/p1', entrega()); // editar antes do prazo
  await ana.por('entregas/t1/ana/velha', entrega()); // entregar atrasado pode
  await nega(ana.por('entregas/t1/ana/velha', entrega())); // editar depois do prazo não
  await nega(ana.por('entregas/t1/ana/p1', null));
  await nega(prof.por('entregas/t1/ana/p1', entrega()));
});

test('correção: só o professor escreve; o aluno só marca como vista', async () => {
  const pronta = { ...correcao, devolvidaEm: 1, vista: false };
  await nega(ana.por('correcoes/t1/ana/p1', pronta));
  await nega(outro.por('correcoes/t1/ana/p1', pronta));
  await nega(prof.por('correcoes/t1/ana/p1', { ...pronta, nota: 11 }));
  await nega(prof.por('correcoes/t1/ana/p1', { ...pronta, marcas: [{ ini: 5, fim: 2, novo: '' }] }));
  await prof.por('correcoesAbertas/t1/ana/p1', correcao);
  await nega(ana.por('correcoes/t1/ana/p1/vista', true)); // ainda não devolvida
  await prof.mudar({ 'correcoes/t1/ana/p1': pronta, 'correcoesAbertas/t1/ana/p1': null });
  await ana.por('correcoes/t1/ana/p1/vista', true);
  await nega(ana.por('correcoes/t1/ana/p1/nota', 10));
  await nega(ana.por('entregas/t1/ana/p1', entrega())); // já corrigida
});

test('visto, lembrete e aula', async () => {
  await ana.por('vistos/t1/ana/mat', true);
  await nega(ana.por('vistos/t1/bia/mat', true));
  await prof.por('lembretes/t1/ana/p1', 5);
  await nega(ana.por('lembretes/t1/ana/p1', 9));
  await ana.por('lembretes/t1/ana/p1', null);
  await nega(ana.por('aulas/t1/x', { inicio: 1, minutos: 60 }));
  await nega(prof.por('aulas/t1/x', { inicio: 1, minutos: 60, meet: 'https://golpe.com' }));
  await prof.por('aulas/t1/x', { inicio: 1, minutos: 60, assunto: '', meet: 'https://meet.google.com/abc-defg-hij' });
  await nega(prof.por('publicacoes/t1/x', pub({ link: 'javascript:alert(1)' })));
});

const jpg = (n = 100) => `data:image/jpeg;base64,/9j/${'A'.repeat(n)}`;
test('foto: cada um troca a sua; o professor vê a dos seus alunos e os alunos veem a do professor', async () => {
  await prof.por('fotos/prof', jpg());
  await ana.por('fotos/ana', jpg());
  await nega(ana.por('fotos/bia', jpg()));
  await nega(prof.por('fotos/ana', jpg()));
  await nega(como('solto').por('fotos/solto', jpg())); // conta sem turma nem liberação
  await nega(ana.por('fotos/ana', 'data:image/svg+xml;base64,/9j/AAAA'));
  await nega(ana.por('fotos/ana', 'https://x.com/a.jpg'));
  await nega(ana.por('fotos/ana', jpg(80_000)));
  assert.ok(await prof.ler('fotos/ana'));
  assert.ok(await ana.ler('fotos/prof'));
  for (const x of [bia, outro, fora, chefe]) await nega(x.ler('fotos/ana'));
  await nega(fora.ler('fotos/prof'));
  await nega(prof.ler('fotos'));
  await ana.por('fotos/ana', null);
});

test('arquivo: só o professor guarda; só ele e os alunos dele baixam', async () => {
  const leo = como('leoOutro');
  await outro.mudar({ 'turmas/t5': { ...turma, professorId: 'outro', codigo: 'EEE-666' }, 'professorTurmas/outro/t5': true, 'convites/EEE-666': { ...convite, turmaId: 't5', professorId: 'outro' } });
  await leo.mudar({ 'alunos/t5/leoOutro': { nome: 'Leo', email: 'leoOutro@x.com', codigo: 'EEE-666' }, 'usuarios/leoOutro': { turmaId: 't5', professorId: 'outro' } });
  const grande = 'A'.repeat(6_990_508); // 5 MB em base64
  await prof.por('arquivos/prof/f1', grande);
  assert.equal((await ana.ler('arquivos/prof/f1')).length, grande.length);
  for (const x of [outro, leo, como('solto2'), fora, chefe]) await nega(x.ler('arquivos/prof/f1'));
  for (const x of [ana, prof]) await nega(x.ler('arquivos/prof'));
  await nega(prof.por('arquivos/prof/f1', 'BBBB')); // não troca o conteúdo
  await nega(prof.por('arquivos/prof/f2', 'A'.repeat(7_000_001)));
  for (const x of [ana, outro]) { await nega(x.por('arquivos/prof/f3', 'AAAA')); await nega(x.por('arquivos/prof/f1', null)); }
  await nega(ana.por('arquivos/ana/f1', 'AAAA'));

  const com = (x) => pub({ tipo: 'material', prazo: null, anexos: [{ id: 'f1', nome: 'Prova.docx', tamanho: 5, ...x }] });
  await prof.por('publicacoes/t1/doc', com());
  await prof.por('rascunhosPub/prof/doc', { ...com(), turmaId: 't1' });
  assert.equal((await ana.ler('publicacoes/t1/doc')).anexos[0].nome, 'Prova.docx');
  for (const x of [{ id: 'naoexiste' }, { id: '../x' }, { nome: 'a.exe' }, { nome: 'a.html' }, { tamanho: 6_000_000 }, { dados: 'x' }]) await nega(prof.por('publicacoes/t1/doc2', com(x)));
  await nega(prof.por('publicacoes/t1/doc2', pub({ anexos: Array(6).fill({ id: 'f1', nome: 'a.pdf', tamanho: 5 }) })));
  await prof.mudar({ 'publicacoes/t1/doc': null, 'arquivos/prof/f1': null });
  await prof.por('rascunhosPub/prof/doc', null);
});

test('excluir atividade apaga as respostas junto', async () => {
  const m = { 'publicacoes/t1/p1': null };
  for (const a of ['ana', 'bia']) for (const no of ['entregas', 'correcoes', 'correcoesAbertas', 'vistos', 'lembretes']) m[`${no}/t1/${a}/p1`] = null;
  await prof.mudar(m);
  assert.equal(await prof.ler('entregas/t1/bia'), null);
});

test('excluir turma: só o dono, fecha o convite, guarda tudo e dá para restaurar', async () => {
  const c9 = { ...convite, turmaId: 't9' };
  await prof.mudar({ 'turmas/t9': { ...turma, codigo: 'DDD-555' }, 'professorTurmas/prof/t9': true, 'convites/DDD-555': c9 });
  const lia = como('lia');
  const entrar = (uid, t = 't9', codigo = 'DDD-555') => ({ [`alunos/${t}/${uid}`]: { nome: uid, email: `${uid}@x.com`, codigo }, [`usuarios/${uid}`]: { turmaId: t, professorId: 'prof' } });
  await lia.mudar(entrar('lia'));
  await prof.mudar({ 'turmas/t9/nome': 'Novo', 'convites/DDD-555': { ...c9, nome: 'Novo' } });
  assert.equal((await fora.ler('convites/DDD-555')).nome, 'Novo');
  const excluir = { 'turmas/t9/excluidaEm': serverTimestamp(), 'convites/DDD-555': null };
  for (const x of [outro, lia, chefe, fora]) { await nega(x.mudar(excluir)); await nega(x.por('turmas/t9/nome', 'X')); }
  await nega(prof.por('turmas/t9/excluidaEm', 5));
  await prof.mudar(excluir);
  await nega(como('leo').mudar(entrar('leo')));
  assert.ok(await prof.ler('alunos/t9/lia'));
  assert.ok((await lia.ler('turmas/t9')).excluidaEm);
  await lia.mudar(entrar('lia', 't1', 'AAA-222')); // pode ir para outra turma
  await prof.mudar({ 'turmas/t9/excluidaEm': null, 'convites/DDD-555': c9 });
  await como('leo2').mudar(entrar('leo2'));
});

test('ninguém vira administrador pelo site, nem o próprio administrador cria outro', async () => {
  for (const x of [nova, prof, ana, chefe]) await nega(x.por('admins/nova', true));
  await nega(chefe.por('admins/chefe', null));
  await nega(fora.por('admins/nova', true));
  await nega(prof.ler('admins'));
  await nega(prof.ler('admins/chefe'));
  assert.equal(await chefe.ler('admins/chefe'), true);
});

test('só o administrador vê as listas do painel, e nunca as respostas dos alunos', async () => {
  const painel = ['liberados', 'pedidos', 'perfis', 'turmas', 'alunos', 'publicacoes', 'aulas'];
  for (const c of painel) {
    await chefe.ler(c);
    for (const x of [prof, ana, nova, fora]) await nega(x.ler(c));
  }
  for (const c of ['entregas', 'entregas/t1', 'correcoes/t1', 'correcoesAbertas/t1', 'rascunhosPub/prof', '/']) await nega(chefe.ler(c));
  await nega(chefe.por('turmas/t1/nome', 'X'));
  await nega(chefe.por('publicacoes/t1/x', pub()));
});

test('pedido de professor: só o próprio cria, uma vez, com o próprio e-mail; só o administrador apaga', async () => {
  const novo = como('novo');
  const pedido = (x) => ({ nome: 'Novo', email: 'novo@x.com', em: serverTimestamp(), ...x });
  await nega(novo.por('pedidos/nova', pedido()));
  await nega(novo.por('pedidos/novo', pedido({ email: 'ana@x.com' })));
  await nega(novo.por('pedidos/novo', pedido({ em: 5 })));
  await nega(novo.por('pedidos/novo', pedido({ admin: true })));
  await novo.por('pedidos/novo', pedido());
  await nega(novo.por('pedidos/novo', pedido()));
  await nega(novo.por('pedidos/novo', null));
  await nega(prof.ler('pedidos/novo'));
  await nega(novo.por('liberados/novo', true));
  await nega(chefe.por('liberados/novo', 'sim'));
  await chefe.por('liberados/novo', true);
  await novo.por('perfis/novo', { nome: 'N', comoChamam: 'N', espaco: 'x', idioma: 'es-ES', cor: 'azul' });
  await chefe.por('pedidos/novo', null);
});

test('professor bloqueado perde tudo; os alunos continuam vendo; liberar de novo devolve', async () => {
  await chefe.por('liberados/prof', null);
  for (const c of ['turmas/t1', 'alunos/t1', 'publicacoes/t1', 'entregas/t1', 'correcoes/t1', 'aulas/t1']) await nega(prof.ler(c));
  await nega(prof.por('publicacoes/t1/x', pub()));
  await nega(prof.por('aulas/t1/y', { inicio: 1, minutos: 60 }));
  await nega(prof.por('convites/AAA-222', { ...convite, nome: 'Z' }));
  const eva = como('eva');
  const entrar = { 'alunos/t1/eva': { nome: 'Eva', email: 'eva@x.com', codigo: 'AAA-222' }, 'usuarios/eva': { turmaId: 't1', professorId: 'prof' } };
  await nega(eva.mudar(entrar));
  assert.ok(await ana.ler('publicacoes/t1'));
  await chefe.por('liberados/prof', true);
  await eva.mudar(entrar);
  await prof.por('publicacoes/t1/x', pub());
});

const usar = (uid, letra, x) => ({
  [`convitesProfessor/${letra.repeat(32)}/usadoPor`]: uid, [`convitesProfessor/${letra.repeat(32)}/usadoEm`]: serverTimestamp(),
  [`pedidos/${uid}`]: { nome: 'C', email: `${uid}@x.com`, em: serverTimestamp(), convite: letra.repeat(32) }, [`liberados/${uid}`]: true, ...x,
});

test('link de professor: só o administrador cria, lista e cancela', async () => {
  const c = (x) => ({ para: 'Marta', criadoEm: serverTimestamp(), expiraEm: futuro, ...x });
  for (const x of [prof, nova, ana, fora]) { await nega(x.por(`convitesProfessor/${'e'.repeat(32)}`, c())); await nega(x.ler('convitesProfessor')); await nega(x.por(`convitesProfessor/${'a'.repeat(32)}`, null)); }
  await nega(chefe.por('convitesProfessor/curto', c()));
  await nega(chefe.por(`convitesProfessor/${'e'.repeat(32)}`, c({ expiraEm: Date.now() + 90 * 86_400_000 })));
  await nega(chefe.por(`convitesProfessor/${'e'.repeat(32)}`, c({ outro: 1 })));
  await chefe.por(`convitesProfessor/${'e'.repeat(32)}`, c());
  // Quem tem o link confere se ele vale, mas não vê para quem o administrador anotou.
  const link = `convitesProfessor/${'e'.repeat(32)}`;
  assert.equal(await fora.ler(`${link}/expiraEm`), futuro);
  assert.equal(await fora.ler(`${link}/usadoPor`), null);
  for (const x of [fora, nova, prof]) { await nega(x.ler(link)); await nega(x.ler(`${link}/para`)); }
  assert.equal((await chefe.ler(link)).para, 'Marta');
  await chefe.por(`convitesProfessor/${'e'.repeat(32)}`, null);
  await nega(como('zeca').mudar(usar('zeca', 'e'))); // cancelado
});

test('link de professor: libera uma conta só, e só dentro do prazo', async () => {
  const [c1, c2] = ['c1', 'c2'].map(como);
  await nega(fora.mudar(usar('c1', 'a')));
  await nega(c1.mudar(usar('c1', 'b'))); // vencido
  await nega(c1.mudar(usar('c1', 'f'))); // não existe
  await nega(c1.mudar(usar('c2', 'a'))); // para outra pessoa
  await nega(c1.por('liberados/c1', true));
  await nega(c1.mudar(usar('c1', 'a', { [`convitesProfessor/${'a'.repeat(32)}/usadoPor`]: null }))); // sem gastar o convite
  await nega(c1.mudar(usar('c1', 'a', { [`convitesProfessor/${'a'.repeat(32)}/expiraEm`]: futuro + 1 })));
  await c1.por('pedidos/c1', { nome: 'C', email: 'c1@x.com', em: serverTimestamp() }); // já tinha pedido antes
  await c1.mudar(usar('c1', 'a'));
  await c1.por('perfis/c1', { nome: 'N', comoChamam: 'N', espaco: 'x', idioma: 'es-ES', cor: 'azul' });
  await nega(c2.mudar(usar('c2', 'a'))); // já usado
  await nega(c2.por(`convitesProfessor/${'a'.repeat(32)}/usadoPor`, 'c2'));
});

test('professor bloqueado não volta sozinho com um link', async () => {
  const c1 = como('c1b');
  await c1.mudar(usar('c1b', 'c'));
  await chefe.por('liberados/c1b', null);
  await nega(c1.mudar(usar('c1b', 'c'))); // o mesmo link de novo
  await nega(c1.por('liberados/c1b', true));
  const bloqueado = como('c1');
  await chefe.por('liberados/c1', null);
  await nega(bloqueado.mudar(usar('c1', 'd'))); // link novo
  await chefe.por('liberados/c1', true);
});

test('lousa do aluno: lê só as que estão ligadas, da turma dele, e nunca grava', async () => {
  const lousa = (x) => ({ criadaEm: 1, mudadaEm: 1, titulo: '', textos: { a: { x: 1, y: 1, texto: 'Hola' } }, ...x });
  const risco = { r: { tipo: 'caneta', cor: 'tinta', pontos: '1,2 3,4' } };
  await prof.mudar({ 'lousas/t1/sim': lousa({ aluno: true }), 'lousas/t1/nao': lousa({ aluno: false }), 'lousas/t1/antiga': lousa(), 'lousasDesenhos/t1/sim': risco, 'lousasDesenhos/t1/nao': risco, 'lousasDesenhos/t1/antiga': risco });
  assert.deepEqual(Object.keys(await ana.marcados('lousas/t1', true)), ['sim']);
  assert.ok((await ana.ler('lousasDesenhos/t1/sim')).r);
  for (const l of ['nao', 'antiga']) for (const c of [`lousas/t1/${l}`, `lousasDesenhos/t1/${l}`]) await nega(ana.ler(c));
  await nega(ana.marcados('lousas/t1', false));
  await nega(ana.ler('lousas/t1'));
  await nega(ana.por('lousas/t1/nao/aluno', true));
  await nega(ana.por('lousasDesenhos/t1/sim/r', null));
  await nega(prof.por('lousas/t1/sim/aluno', 'sim'));
  for (const quem of [outro, chefe, fora]) { await nega(quem.marcados('lousas/t1', true)); await nega(quem.ler('lousasDesenhos/t1/sim')); }
  await prof.por('bloqueados/t1/ana', true);
  await nega(ana.marcados('lousas/t1', true));
  await nega(ana.ler('lousasDesenhos/t1/sim'));
  await prof.por('bloqueados/t1/ana', null);
  await prof.por('lousas/t1/sim/aluno', false);
  await nega(ana.ler('lousasDesenhos/t1/sim'));
  for (const l of ['sim', 'nao', 'antiga']) await prof.mudar({ [`lousas/t1/${l}`]: null, [`lousasDesenhos/t1/${l}`]: null });
});

test('lousa e guias: só o professor da turma lê e grava', async () => {
  const c = 'lousas/t1/l1';
  const d = 'lousasDesenhos/t1/l1';
  const texto = { x: 10, y: 20, texto: 'Hola', cor: 'azul', tam: 'm' };
  const risco = { tipo: 'caneta', cor: 'tinta', pontos: '1,2 3,4' };
  const foto = { tipo: 'imagem', x: 0, y: 0, w: 10, h: 10, src: 'data:image/jpeg;base64,/9j/AAAA' };
  await prof.mudar({ [`${c}/criadaEm`]: 1, [`${c}/mudadaEm`]: 1, [`${c}/titulo`]: '', [`${c}/textos/a`]: texto, [`${d}/r`]: risco, [`${d}/f`]: foto });
  await prof.mudar({ [`${c}/mudadaEm`]: 2, [`${c}/textos/a`]: { ...texto, texto: 'Hola, Ana' } });
  assert.equal((await prof.ler('lousas/t1')).l1.textos.a.texto, 'Hola, Ana');
  assert.equal(Object.keys(await prof.ler(d)).length, 2);
  for (const quem of [outro, ana, chefe, fora]) {
    await nega(quem.ler('lousas/t1'));
    await nega(quem.ler(d));
    await nega(quem.por(`${c}/mudadaEm`, 3));
    await nega(quem.por(`${d}/x`, risco));
  }
  await nega(prof.por(`${c}/textos/b`, { ...texto, texto: 'a'.repeat(4001) }));
  await nega(prof.por(`${c}/textos/b`, { ...texto, extra: 1 }));
  await nega(prof.por(`${d}/x`, { ...foto, src: 'https://exemplo.com/a.jpg' }));
  await nega(prof.por(`${d}/x`, { tipo: 'imagem', cor: 'azul', pontos: '1,2' }));
  await nega(prof.por(`${d}/x`, { ...risco, pontos: 'oi' }));
  await prof.mudar({ [c]: null, [d]: null });

  await prof.por('guias/prof/g1', { nome: 'Cores', texto: 'rojo, azul' });
  assert.ok((await prof.ler('guias/prof')).g1);
  // Frase pronta editada: mesma gaveta, com a chave da frase.
  await prof.por('guias/prof/ser-estar_0', { nome: 'Ser', texto: 'soy' });
  await nega(outro.ler('guias/prof'));
  await nega(outro.por('guias/prof/g2', { nome: 'x', texto: 'y' }));
  await nega(ana.por('guias/ana/g1', { nome: 'x', texto: 'y' }));
});

test('atividade predefinida: original e gabarito só da professora, cópia só de quem recebeu', async () => {
  const modelo = { titulo: 'Artigos', texto: '', conteudo: 'Tengo un perro', lacunas: [{ k: 'l1', ini: 6, fim: 8, tipo: 'escrever', resposta: 'un', porque: '', opcoes: [] }], mudadoEm: 1 };
  await prof.por('modelos/prof/m1', modelo);
  await nega(ana.por('modelos/ana/m1', modelo));
  await nega(prof.por('modelos/prof/m2', { ...modelo, outro: 1 }));
  for (const x of [ana, outro, fora]) await nega(x.ler('modelos/prof/m1'));

  const copia = { tipo: 'atividade', titulo: 'Artigos', texto: '', criadaEm: 1, modeloId: 'm1', partes: [{ t: 'Tengo ' }, { k: 'l1', tipo: 'escrever' }] };
  await prof.mudar({ 'publicacoes/t1/ex': copia, 'gabaritos/t1/ex': { l1: { resposta: 'un' } }, 'publicacoesAluno/t1/ana/so': copia, 'gabaritos/t1/so': { l1: { resposta: 'un' } } });
  await nega(outro.por('publicacoes/t1/ex2', copia));
  await nega(prof.por('publicacoes/t1/ex2', { ...copia, partes: [{ k: 'l1', tipo: 'escrever', resposta: 'un' }] }));
  await nega(prof.por('publicacoesAluno/t1/naoexiste/x', copia));
  assert.equal((await ana.ler('publicacoesAluno/t1/ana')).so.titulo, 'Artigos');
  for (const c of ['publicacoesAluno/t1/ana', 'gabaritos/t1/ex', 'gabaritos/t1']) await nega(bia.ler(c));
  await nega(ana.ler('gabaritos/t1/so'));
});

test('atividade predefinida: respostas ao vivo, entrega sem prazo e correção por item', async () => {
  const vivo = (r) => ({ respostas: { l1: r }, em: serverTimestamp() });
  await ana.por('andamento/t1/ana/ex', vivo('u'));
  await ana.por('andamento/t1/ana/so', vivo('un'));
  assert.equal((await prof.ler('andamento/t1/ana/ex')).respostas.l1, 'u');
  await nega(bia.ler('andamento/t1/ana/ex'));
  await nega(bia.por('andamento/t1/ana/ex', vivo('x')));
  await nega(bia.por('andamento/t1/bia/so', vivo('x')));
  await nega(prof.por('andamento/t1/ana/ex', vivo('x')));
  await nega(ana.por('andamento/t1/ana/p1', vivo('x')));

  const entregar = (r) => ({ respostas: { l1: r }, enviadaEm: serverTimestamp() });
  await nega(ana.por('entregas/t1/ana/ex', { enviadaEm: serverTimestamp() }));
  await nega(bia.por('entregas/t1/bia/so', entregar('un')));
  await ana.mudar({ 'entregas/t1/ana/ex': entregar('una'), 'andamento/t1/ana/ex': null });
  await ana.por('entregas/t1/ana/ex', entregar('un')); // sem prazo, dá para trocar até a correção
  await ana.por('entregas/t1/ana/so', entregar('un'));

  const itens = { l1: { ok: false, sobre: 'un', certa: 'el', porque: 'x', comentario: 'Cuidado' } };
  await prof.por('correcoesAbertas/t1/ana/ex', { itens, comentario: '', entregaEm: 0 });
  await nega(ana.ler('correcoesAbertas/t1/ana/ex'));
  await nega(ana.por('correcoes/t1/ana/ex', { itens, entregaEm: 1, devolvidaEm: 1 }));
  await prof.por('correcoes/t1/ana/ex', { itens, comentario: '', nota: 0, entregaEm: 1, devolvidaEm: 1, vista: false });
  assert.equal((await ana.ler('correcoes/t1/ana/ex')).itens.l1.certa, 'el');
  await nega(ana.por('entregas/t1/ana/ex', entregar('el')));
  await nega(ana.por('andamento/t1/ana/ex', vivo('el')));
});

test('folga e contato: só o professor vê; o aluno vê apenas a aula cancelada dele', async () => {
  const folga = { tipo: 'folga', de: '2027-01-05', ate: '2027-01-06', recado: 'Volto logo' };
  const semAula = { tipo: 'folga', recado: 'Volto logo', marca: 'f1' };
  await prof.por('aulas/t1/cancela', { inicio: futuro, minutos: 60, assunto: '', meet: '' });
  await prof.mudar({ 'diasFora/prof/f1': folga, 'aulas/t1/cancela/semAula': semAula });
  await prof.por('diasFora/prof/f1/avisados/ana', 1);
  assert.equal((await ana.ler('aulas/t1')).cancela.semAula.recado, 'Volto logo');
  await prof.por('contatos/prof/ana', { telefone: '5511912345678', email: 'ana@x.com' });
  for (const x of [ana, outro, fora, chefe]) for (const c of ['diasFora/prof', 'contatos/prof', 'contatos/prof/ana']) await nega(x.ler(c));
  for (const x of [ana, outro]) {
    await nega(x.por('contatos/prof/ana', { telefone: '1', email: '' }));
    await nega(x.por('diasFora/prof/f2', folga));
    await nega(x.por('aulas/t1/cancela/semAula', null));
  }
  await nega(ana.por('contatos/ana/bia', { telefone: '1', email: '' }));
  await nega(prof.por('diasFora/prof/f2', { ...folga, tipo: 'outro' }));
  await nega(prof.por('diasFora/prof/f2', { ...folga, ate: '2027-01-04' }));
  await prof.por('diasFora/prof/f3', { ...folga, horaDe: '14:00', horaAte: '16:30' });
  for (const horas of [{ horaDe: '14:00' }, { horaAte: '16:00' }, { horaDe: '16:00', horaAte: '14:00' }, { horaDe: '14:00', horaAte: '25:00' }]) await nega(prof.por('diasFora/prof/f3', { ...folga, ...horas }));
  await prof.por('diasFora/prof/f3', null);
  await prof.por('aulas/t1/cancela/remarcadaDe', futuro);
  await nega(prof.por('aulas/t1/cancela/remarcadaDe', 'ontem'));
  await nega(ana.por('aulas/t1/cancela/remarcadaDe', 1));
  await nega(prof.por('aulas/t1/cancela/semAula', { ...semAula, recado: 'x'.repeat(301) }));
  await nega(prof.por('contatos/prof/ana', { telefone: 'javascript:', email: '' }));
  await prof.mudar({ 'diasFora/prof/f1': null, 'aulas/t1/cancela/semAula': null, 'contatos/prof/ana': null });
});

test('material sem aluno e escolhas da lousa: só a própria professora', async () => {
  const m = { tipo: 'material', titulo: 'Verbos', texto: 'x', tema: '', link: '', criadaEm: 1 };
  await prof.por('materiais/prof/m1', m);
  assert.equal((await prof.ler('materiais/prof')).m1.titulo, 'Verbos');
  await nega(prof.por('materiais/prof/m2', { ...m, tipo: 'atividade' }));
  await nega(prof.por('materiais/prof/m2', { ...m, turmaId: 't1' }));
  await nega(prof.por('materiais/prof/m2', { ...m, anexos: [{ id: 'naoexiste', nome: 'a.pdf', tamanho: 1 }] }));
  await prof.por('lousaMostra/prof/presente_0', false);
  await nega(prof.por('lousaMostra/prof/presente_0', 'sim'));
  for (const quem of [outro, ana, chefe, fora]) {
    await nega(quem.ler('materiais/prof'));
    await nega(quem.ler('lousaMostra/prof'));
    await nega(quem.por('materiais/prof/m3', m));
    await nega(quem.por('lousaMostra/prof/presente_1', false));
  }
  await nega(ana.por('materiais/ana/m1', m));
});

test('atividade por questões: grava o original e a cópia com tradução e múltipla escolha', async () => {
  const l = { k: 'l1', ini: 4, fim: 4, tipo: 'livre', resposta: 'Olá', porque: '', opcoes: [] };
  const m = { titulo: 'Mista', texto: '', conteudo: 'Hola', lacunas: [l, { ...l, k: 'l2', tipo: 'escolher', fora: true, opcoes: ['a'] }], questoes: [{ tipo: 'traduzir', frase: 'Hola', modo: 'escolher', resposta: 'Olá', porque: '', opcoes: [], lacunas: [] }], mudadoEm: 1 };
  await prof.por('modelos/prof/mista', m);
  await nega(prof.por('modelos/prof/mista', { ...m, questoes: [{ tipo: 'outro', frase: 'x' }] }));
  await prof.por('publicacoes/t1/mista', { tipo: 'atividade', titulo: 'Mista', criadaEm: 1, partes: [{ tipo: 'titulo', t: 'Traduza a frase' }, { t: 'Hola' }, { k: 'l1', tipo: 'livre' }, { k: 'l2', tipo: 'escolher', fora: true, opcoes: ['a', 'b'] }] });
  await ana.por('entregas/t1/ana/mista', { respostas: { l1: 'x'.repeat(2000) }, enviadaEm: serverTimestamp() });
  await nega(ana.por('entregas/t1/ana/mista', { respostas: { l1: 'x'.repeat(2001) }, enviadaEm: serverTimestamp() }));
});

test('horários livres: sem login vê e pede uma vaga, uma pessoa por vaga, e só a professora vê quem pediu', async () => {
  const c = 'e'.repeat(32);
  const [id1, id2] = ['1'.repeat(32), '2'.repeat(32)];
  const oferta = { professorId: 'prof', comoChamam: 'Profe', espaco: 'TaskFull', cor: 'azul', minutos: 60, recado: '', criadoEm: 1, vagas: { [`v${futuro}`]: { inicio: futuro }, [`v${futuro + 1}`]: { inicio: futuro + 1, ocupada: true }, [`v${passado}`]: { inicio: passado } } };
  await nega(ana.mudar({ [`horarios/${c}`]: oferta }));
  await nega(outro.mudar({ [`horarios/${c}`]: oferta }));
  await nega(prof.mudar({ [`horarios/${c}`]: { ...oferta, para: 't2', nome: 'X' } }));
  await prof.mudar({ [`horarios/${c}`]: oferta, [`professorHorarios/prof/${c}`]: true });
  assert.equal((await fora.ler(`horarios/${c}`)).minutos, 60);
  for (const x of ['horarios', 'professorHorarios/prof', `pedidosHorario/${c}`]) await nega(fora.ler(x));

  const pedir = (quem, v, id, resto) => quem.mudar({ [`horarios/${c}/vagas/${v}/tomada`]: id, [`pedidosHorario/${c}/${v}`]: { id, nome: 'Rui', telefone: '5511912345678', recado: '', em: serverTimestamp(), ...resto } });
  const v = `v${futuro}`;
  await nega(pedir(fora, `v${futuro + 1}`, id1)); // já ocupada
  await nega(pedir(fora, `v${passado}`, id1));
  await nega(pedir(fora, 'v123', id1)); // não foi oferecida
  await nega(pedir(fora, v, id1, { nome: '' }));
  await nega(pedir(fora, v, id1, { extra: 1 }));
  await nega(fora.por(`horarios/${c}/vagas/${v}/tomada`, id1)); // sem o pedido
  await nega(fora.por(`pedidosHorario/${c}/${v}`, { id: id1, nome: 'Rui', em: serverTimestamp() })); // sem a vaga
  await nega(fora.por(`horarios/${c}/vagas/${v}/confirmada`, true));
  await nega(fora.por(`horarios/${c}/vagas/${v}/inicio`, futuro + 5));
  await pedir(fora, v, id1);
  await nega(pedir(fora, v, id2));
  await nega(pedir(ana, v, id2));
  await nega(fora.por(`horarios/${c}/vagas/${v}/tomada`, null));
  for (const quem of [fora, ana, outro]) { await nega(quem.ler(`pedidosHorario/${c}`)); await nega(quem.por(`pedidosHorario/${c}/${v}`, null)); }
  assert.equal((await prof.ler(`pedidosHorario/${c}`))[v].nome, 'Rui');

  await prof.mudar({ [`pedidosHorario/${c}/${v}`]: null, [`horarios/${c}/vagas/${v}/tomada`]: null }); // recusou: a vaga volta
  await pedir(fora, v, id2);
  await prof.mudar({ [`pedidosHorario/${c}/${v}`]: null, [`horarios/${c}/vagas/${v}`]: { inicio: futuro, tomada: id2, confirmada: true } });
  await nega(pedir(fora, v, id1)); // confirmada não abre de novo
  await nega(outro.por(`horarios/${c}`, null));
  await prof.mudar({ [`horarios/${c}`]: null, [`pedidosHorario/${c}`]: null, [`professorHorarios/prof/${c}`]: null });
  assert.equal(await fora.ler(`horarios/${c}`), null);
});

test('conta Google: só o próprio professor lê e grava a autorização', async () => {
  const dados = { cofre: 'abc.DEF_-', email: 'p@x.com', agendaId: 'x@group.calendar.google.com', aulas: { a1: { s: 'abc', fim: 1, meet: '' } } };
  await prof.por('google/prof', dados);
  assert.deepEqual(await prof.ler('google/prof'), dados);
  for (const quem of [outro, ana, chefe, fora]) { await nega(quem.ler('google/prof')); await nega(quem.por('google/prof/cofre', 'x')); }
  await nega(ana.por('google/ana', { cofre: 'x' }));
  await nega(prof.por('google/prof/aulas/a1', { s: 'abc', fim: 1, meet: 'https://mau.com' }));
  await nega(prof.por('google/prof/outro', 'x'));
  await prof.por('google/prof/cofre', null);
});
