// Aluno cadastrado pelo professor, que entra por um link só dele. Rodar com: npm run test:banco
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { deleteApp, initializeApp } from 'firebase/app';
import { connectDatabaseEmulator, get, getDatabase, ref, serverTimestamp, set, update } from 'firebase/database';

const NS = 'aluno-taskfull';
const BANCO = 'http://127.0.0.1:9000';
const DONO = { Authorization: 'Bearer owner' };
const apps = [];
const como = (sub, email = `${sub}@taskfull.local`) => {
  const app = initializeApp({ projectId: 'demo-taskfull', databaseURL: `${BANCO}?ns=${NS}` }, sub ?? 'fora');
  const db = getDatabase(app);
  connectDatabaseEmulator(db, '127.0.0.1', 9000, sub ? { mockUserToken: { sub, email } } : {});
  apps.push(app);
  return { ler: (c) => get(ref(db, c)).then((s) => s.val()), por: (c, v) => set(ref(db, c), v), mudar: (m) => update(ref(db), m) };
};
const nega = (p) => assert.rejects(p, /permission/i);

const F = '-FichaDaMarina000000';
const G = '-FichaDoOutro0000000';
const COD = 'a'.repeat(32);
const NOVO = 'b'.repeat(32);
const futuro = Date.now() + 86_400_000;
const link = (x) => ({ alunoId: F, professorId: 'prof', nome: 'Marina', comoChamam: 'Profe', espaco: 'TaskFull', cor: 'azul', ...x });
const turma = (professorId, codigo) => ({ professorId, nome: 'A2', dia: 2, horario: '19:00', codigo });
const cadastro = (id, professorId, codigo, grupo) => ({
  [`turmas/${id}`]: { professorId, nome: 'Marina', codigo, individual: true, ...(grupo ? { grupo } : {}) }, [`professorTurmas/${professorId}/${id}`]: true,
  [`alunos/${id}/${id}`]: { nome: 'Marina' }, ...(grupo ? { [`alunos/${grupo}/${id}`]: { ficha: true } } : {}), [`convitesAluno/${codigo}`]: link({ alunoId: id, professorId }),
});
const entrar = (uid, codigo = COD, x = {}, id = F) => ({
  [`acessos/${id}`]: uid, [`usuarios/${uid}`]: { alunoId: id, turmaId: id, professorId: 'prof', codigo }, [`alunos/${id}/${id}`]: { nome: 'Marina Silva', usuario: uid }, [`convitesAluno/${codigo}/usado`]: uid, ...x,
});
const pub = { tipo: 'atividade', titulo: 'Um', texto: 'x', respostas: ['texto'], prazo: futuro, criadaEm: 1 };
const entrega = () => ({ texto: 'hola', enviadaEm: serverTimestamp() });
let prof, outro, marina, intruso, ana, fora;

before(async () => {
  const r = await fetch(`${BANCO}/.settings/rules.json?ns=${NS}`, { method: 'PUT', headers: DONO, body: readFileSync('database.rules.json') });
  assert.equal(r.status, 200, await r.text());
  await fetch(`${BANCO}/.json?ns=${NS}`, { method: 'PUT', headers: DONO, body: JSON.stringify({
    liberados: { prof: true, outro: true }, turmas: { t1: turma('prof', 'AAA-222'), t2: turma('outro', 'BBB-333') }, professorTurmas: { prof: { t1: true }, outro: { t2: true } },
    alunos: { t1: { ana: { nome: 'Ana', email: 'ana@x.com', codigo: 'AAA-222' } } }, usuarios: { ana: { turmaId: 't1', professorId: 'prof' } },
    entregas: { t1: { ana: { p1: { texto: 'secreto', enviadaEm: 1 } } } }, publicacoes: { t1: { p1: pub }, t2: { p2: pub } },
  }) });
  [prof, outro, marina, intruso, ana] = ['prof', 'outro', 'marina', 'intruso', 'ana'].map((x) => como(x));
  fora = como(null);
});
after(async () => { await Promise.all(apps.map(deleteApp)); });

test('usuário: dá para ver se um existe, nunca a lista; cada conta só marca o seu', async () => {
  const robson = como('robson.freitas');
  await robson.por('logins/robson,freitas', true);
  assert.equal(await fora.ler('logins/robson,freitas'), true);
  assert.equal(await fora.ler('logins/robson,freitas2'), null);
  for (const x of [fora, robson, prof]) await nega(x.ler('logins'));
  await nega(robson.por('logins/robson,freitas2', true));
  await nega(robson.por('logins/robson,freitas', 'robson.freitas'));
  await nega(robson.por('logins/robson,freitas', null));
  await nega(como('falso', 'robson.freitas@x.com').por('logins/robson,freitas', true));
  await nega(fora.por('logins/ana,lima', true));
});

test('só o professor cadastra, e só no que é dele', async () => {
  for (const x of [marina, fora]) await nega(x.mudar(cadastro(F, 'prof', COD)));
  await nega(prof.mudar(cadastro('contaDeAlguem', 'prof', COD))); // o código não pode imitar o de uma conta
  await nega(prof.mudar(cadastro(F, 'prof', COD, 't2'))); // turma de outro professor
  await nega(prof.mudar(cadastro(F, 'prof', 'curto')));
  await prof.mudar(cadastro(F, 'prof', COD));
  await nega(outro.mudar({ [`turmas/${F}/nome`]: 'X' }));
  await nega(outro.mudar({ [`alunos/t2/${F}`]: { ficha: true } }));
  await nega(outro.por(`convitesAluno/${'c'.repeat(32)}`, link({ professorId: 'outro' })));
  await nega(outro.por(`convitesAluno/${COD}`, null));
  await prof.mudar({ [`aulas/${F}/a1`]: { inicio: futuro, minutos: 60, assunto: '', meet: '' }, [`convitesAluno/${COD}/aulas`]: { a1: { inicio: futuro, minutos: 60 } } });
});

test('o link mostra só nome e horário; o resto continua fechado', async () => {
  const c = await fora.ler(`convitesAluno/${COD}`);
  assert.deepEqual([c.nome, c.aulas.a1.minutos], ['Marina', 60]);
  for (const x of ['convitesAluno', `turmas/${F}`, `alunos/${F}`, `aulas/${F}`, `acessos/${F}`, 'acessos']) { await nega(fora.ler(x)); await nega(intruso.ler(x)); }
});

test('entra só com o código do link, na própria conta, e um link serve para uma conta', async () => {
  await nega(intruso.mudar(entrar('intruso', NOVO)));
  await nega(intruso.mudar(entrar('marina')));
  await nega(intruso.por(`acessos/${F}`, 'intruso'));
  await nega(intruso.mudar(entrar('intruso', COD, { [`alunos/${F}/${F}`]: { nome: 'X', usuario: 'outrapessoa' } })));
  await marina.mudar(entrar('marina'));
  await nega(intruso.mudar(entrar('intruso')));
  await nega(intruso.por('usuarios/intruso', { alunoId: F, turmaId: F, professorId: 'prof', codigo: COD }));
  for (const c of [`turmas/${F}`, `aulas/${F}`, `alunos/${F}/${F}`]) { assert.ok(await marina.ler(c)); await nega(intruso.ler(c)); }
  assert.equal(await prof.ler(`acessos/${F}`), 'marina');
});

test('financeiro: a professora marca quem ela cadastrou, e a aluna não vê', async () => {
  const x = { situacao: 'pendente', em: serverTimestamp() };
  await prof.por(`financeiro/prof/${F}`, x);
  await nega(outro.por(`financeiro/outro/${F}`, x));
  await nega(marina.ler(`financeiro/prof/${F}`));
  await nega(marina.por(`financeiro/prof/${F}`, x));
});

test('aula experimental: cadastra, arquiva, traz de volta e vira aluno com o mesmo link', async () => {
  const E = '-FichaExperimental00';
  const cod = 'f'.repeat(32);
  const m = cadastro(E, 'prof', cod);
  m[`turmas/${E}`].experimental = true;
  m[`convitesAluno/${cod}`].experimental = true;
  await prof.mudar(m);
  await nega(prof.por('turmas/t1/experimental', true)); // uma turma não pode ser experimental
  await nega(prof.por(`turmas/${E}/experimental`, 'sim'));
  await nega(outro.por(`turmas/${E}/experimental`, null));
  assert.equal(await fora.ler(`convitesAluno/${cod}/experimental`), true);
  const rafael = como('rafael');
  await prof.mudar({ [`turmas/${E}/excluidaEm`]: serverTimestamp(), [`convitesAluno/${cod}/fechado`]: true });
  await nega(rafael.mudar(entrar('rafael', cod, {}, E)));
  await prof.mudar({ [`turmas/${E}/excluidaEm`]: null, [`convitesAluno/${cod}/fechado`]: null });
  await rafael.mudar(entrar('rafael', cod, {}, E));
  await nega(rafael.por(`turmas/${E}/experimental`, null));
  await prof.mudar({ [`turmas/${E}/experimental`]: null, [`convitesAluno/${cod}/experimental`]: null });
  assert.equal((await rafael.ler(`turmas/${E}`)).experimental, undefined);
});

test('atividade só para ela: entrega e correção; colegas não veem', async () => {
  await prof.por(`publicacoes/${F}/i1`, pub);
  await nega(ana.ler(`publicacoes/${F}`));
  await marina.por(`entregas/${F}/${F}/i1`, entrega());
  await nega(ana.ler(`entregas/${F}/${F}`));
  await prof.por(`correcoes/${F}/${F}/i1`, { entregaEm: 1, devolvidaEm: 1, vista: false, nota: 9 });
  await marina.por(`correcoes/${F}/${F}/i1/vista`, true);
  await nega(marina.por(`correcoes/${F}/${F}/i1/nota`, 10));
});

test('entra na turma quando o professor põe, e sai quando ele tira', async () => {
  await nega(marina.ler('publicacoes/t1'));
  await nega(marina.por(`alunos/t1/${F}`, { ficha: true }));
  await prof.mudar({ [`turmas/${F}/grupo`]: 't1', [`alunos/t1/${F}`]: { ficha: true } });
  assert.ok(await marina.ler('publicacoes/t1'));
  await marina.por(`entregas/t1/${F}/p1`, entrega());
  await marina.por(`vistos/t1/${F}/p1`, true);
  for (const c of ['alunos/t1', 'entregas/t1', 'entregas/t1/ana', 'publicacoes/t2']) await nega(marina.ler(c));
  await nega(marina.por('entregas/t1/ana/p1', entrega()));
  await prof.mudar({ [`turmas/${F}/grupo`]: null, [`alunos/t1/${F}`]: null });
  await nega(marina.ler('publicacoes/t1'));
});

const foto = 'data:image/jpeg;base64,/9j/AAAA';
test('foto fica no cadastro, não na conta; documentos do professor abrem para ela', async () => {
  await marina.por(`fotos/${F}`, foto);
  assert.equal(await prof.ler(`fotos/${F}`), foto);
  for (const x of [intruso, ana, outro]) { await nega(x.ler(`fotos/${F}`)); await nega(x.por(`fotos/${F}`, foto)); }
  await prof.por('arquivos/prof/f1', 'AAAA');
  assert.equal(await marina.ler('arquivos/prof/f1'), 'AAAA');
  for (const x of [intruso, outro]) await nega(x.ler('arquivos/prof/f1'));
});

test('senha nova: a conta e o link antigos param, e a conta nova recebe tudo', async () => {
  const troca = { [`acessos/${F}`]: null, [`turmas/${F}/codigo`]: NOVO, [`alunos/${F}/${F}`]: { nome: 'Marina Silva' }, [`convitesAluno/${COD}`]: null, [`convitesAluno/${NOVO}`]: link() };
  for (const x of [outro, marina, intruso]) await nega(x.mudar(troca));
  await nega(outro.por(`acessos/${F}`, null));
  await prof.mudar(troca);
  for (const c of [`turmas/${F}`, `entregas/${F}/${F}`, `aulas/${F}`]) await nega(marina.ler(c));
  await nega(marina.mudar(entrar('marina'))); // com o link antigo
  await nega(marina.ler('arquivos/prof/f1'));
  await nega(marina.por(`fotos/${F}`, foto));
  const nova = como('marina2');
  await nova.mudar(entrar('marina2', NOVO));
  assert.equal(await nova.ler(`fotos/${F}`), foto);
  await nova.por(`fotos/${F}`, null);
  assert.equal((await nova.ler(`entregas/${F}/${F}/i1`)).texto, 'hola');
  await nega(marina.ler(`entregas/${F}/${F}`));
});

test('excluir fecha o link e guarda tudo; ninguém toma o cadastro de outro', async () => {
  await prof.mudar(cadastro(G, 'prof', 'd'.repeat(32)));
  await prof.mudar({ [`turmas/${G}/excluidaEm`]: serverTimestamp(), [`convitesAluno/${'d'.repeat(32)}/fechado`]: true });
  await nega(intruso.mudar(entrar('intruso', 'd'.repeat(32), {}, G)));
  await prof.mudar({ [`turmas/${G}/excluidaEm`]: null, [`convitesAluno/${'d'.repeat(32)}/fechado`]: null });
  await nega(outro.mudar(cadastro(G, 'outro', 'e'.repeat(32))));
  await nega(outro.mudar(cadastro('ana', 'outro', 'e'.repeat(32)))); // não abre as respostas da Ana
  await intruso.mudar(entrar('intruso', 'd'.repeat(32), {}, G));
  await nega(intruso.ler(`entregas/${F}/${F}`));
});

test('aluno cadastrado recebe, responde e vê a correção de uma atividade predefinida', async () => {
  const A = '-FichaDaAtividade000';
  const cod = 'd'.repeat(32);
  const lia = como('lia');
  await prof.mudar(cadastro(A, 'prof', cod, 't1'));
  await lia.mudar(entrar('lia', cod, {}, A));
  const copia = { ...pub, respostas: null, prazo: null, partes: [{ t: 'Tengo ' }, { k: 'l1', tipo: 'escrever' }] };
  await prof.mudar({ [`publicacoes/${A}/ex`]: copia, [`gabaritos/${A}/ex`]: { l1: { resposta: 'un' } }, [`publicacoesAluno/t1/${A}/so`]: copia });
  assert.ok((await lia.ler(`publicacoesAluno/t1/${A}`)).so);
  await nega(lia.ler(`gabaritos/${A}/ex`));
  for (const [t, p] of [[A, 'ex'], ['t1', 'so']]) {
    await lia.por(`andamento/${t}/${A}/${p}`, { respostas: { l1: 'u' }, em: serverTimestamp() });
    await nega(ana.ler(`andamento/${t}/${A}/${p}`));
    await lia.por(`entregas/${t}/${A}/${p}`, { respostas: { l1: 'un' }, enviadaEm: serverTimestamp() });
    await prof.por(`correcoes/${t}/${A}/${p}`, { itens: { l1: { ok: true, sobre: 'un' } }, entregaEm: 1, devolvidaEm: 1, vista: false });
    await lia.por(`correcoes/${t}/${A}/${p}/vista`, true);
  }
});

test('bloquear vale no banco: a conta perde tudo, o link não reabre, e desbloquear devolve', async () => {
  const B = '-FichaDoBloqueio000';
  const cod = 'f'.repeat(32);
  const rui = como('rui');
  await prof.mudar(cadastro(B, 'prof', cod, 't1'));
  await rui.mudar(entrar('rui', cod, {}, B));
  await prof.por('arquivos/prof/f2', 'AAAA');
  const bloqueio = { [`bloqueados/${B}/${B}`]: 'rui', [`acessos/${B}`]: null };
  for (const x of [rui, outro, ana]) await nega(x.mudar(bloqueio));
  await nega(prof.por(`bloqueados/${B}/${B}`, 'intruso')); // só guarda a conta que já era dele
  await prof.mudar(bloqueio);
  for (const c of [`turmas/${B}`, `aulas/${B}`, 'turmas/t1', 'publicacoes/t1', `entregas/t1/${B}`, 'arquivos/prof/f2']) await nega(rui.ler(c));
  await nega(rui.por(`entregas/t1/${B}/p1`, entrega()));
  await nega(rui.por(`ultimosAcessos/${B}/${B}`, serverTimestamp()));
  await nega(rui.mudar(entrar('rui', cod, {}, B)));
  await nega(intruso.mudar(entrar('intruso', cod, {}, B)));
  await nega(rui.por(`bloqueados/${B}/${B}`, null));
  assert.equal(await rui.ler(`bloqueados/${B}/${B}`), 'rui'); // para a tela dizer que está pausado
  await nega(ana.ler(`bloqueados/${B}/${B}`));
  await nega(prof.por(`acessos/${B}`, 'intruso'));
  await prof.mudar({ [`bloqueados/${B}/${B}`]: null, [`acessos/${B}`]: 'rui' });
  assert.ok(await rui.ler('publicacoes/t1'));
});

test('bloquear quem entrou pelo link da turma', async () => {
  assert.ok(await ana.ler('publicacoes/t1'));
  await nega(outro.por('bloqueados/t1/ana', true));
  await nega(prof.por('bloqueados/t2/ana', true));
  await prof.por('bloqueados/t1/ana', true);
  for (const c of ['turmas/t1', 'publicacoes/t1', 'aulas/t1', 'alunos/t1/ana', 'entregas/t1/ana', 'arquivos/prof/f1']) await nega(ana.ler(c));
  await nega(ana.por('vistos/t1/ana/p1', true));
  await nega(ana.por('bloqueados/t1/ana', null));
  await nega(ana.por('alunos/t1/ana', { nome: 'Ana', email: 'ana@taskfull.local', codigo: 'AAA-222' }));
  await prof.por('bloqueados/t1/ana', null);
  assert.ok(await ana.ler('publicacoes/t1'));
});

test('último acesso: o aluno anota só o dele, com a hora do banco, e só o professor lê', async () => {
  await ana.por('ultimosAcessos/t1/ana', serverTimestamp());
  await nega(ana.por('ultimosAcessos/t1/ana', 5));
  await nega(ana.por('ultimosAcessos/t1/ana', null));
  await nega(intruso.por('ultimosAcessos/t1/ana', serverTimestamp()));
  await nega(prof.por('ultimosAcessos/t1/ana', serverTimestamp()));
  assert.equal(typeof (await prof.ler('ultimosAcessos/t1')).ana, 'number');
  for (const x of [ana, intruso, outro]) { await nega(x.ler('ultimosAcessos/t1')); await nega(x.ler('ultimosAcessos/t1/ana')); }
});

test('e-mail novo: vai no link, e sai dele quando o aluno entra', async () => {
  const E = '-FichaDoEmail000000';
  const cod = '9'.repeat(32);
  const eva = como('eva', 'eva@x.com');
  await prof.mudar(cadastro(E, 'prof', cod));
  await prof.por(`convitesAluno/${cod}/email`, 'eva@x.com');
  await nega(intruso.por(`convitesAluno/${cod}/email`, null));
  await eva.mudar({ ...entrar('eva', cod, {}, E), [`alunos/${E}/${E}`]: { nome: 'Eva', email: 'eva@x.com' }, [`convitesAluno/${cod}/usado`]: '', [`convitesAluno/${cod}/email`]: null });
  assert.equal((await fora.ler(`convitesAluno/${cod}`)).email, undefined);
  await nega(eva.por(`convitesAluno/${cod}/email`, 'outra@x.com'));
});
