import test from 'node:test';
import assert from 'node:assert/strict';
import { acompanharTexto, avaliar, comEspacos, compilar, conferir, criarLacuna, embaixo, itensDevolvidos, linhas, notaSugerida, novaQuestao, pedeResposta, porLacuna, problema, problemaDaQuestao, questoesDe, separar, tituloDe } from '../src/lib/lacunas.js';

const texto = 'Ayer yo fui al cine.\nQuiero ___ manzana.';
const achar = (t, p) => [t.indexOf(p), t.indexOf(p) + p.length];
const comFui = () => { const l = acompanharTexto('', texto, []); return porLacuna(l, criarLacuna(texto, l, ...achar(texto, 'fui'))); };
const trecho = (t, l) => t.slice(l.ini, l.fim);

test('três riscos viram um espaço sozinhos, sem resposta', () => {
  const [l] = acompanharTexto('', texto, []);
  assert.equal(trecho(texto, l), '___');
  assert.equal(l.resposta, '');
});

test('os espaços acompanham o texto quando a professora escreve antes, no meio e depois', () => {
  for (const depois of [`Hola. ${texto}`, texto.replace('al cine', 'al gran cine'), `${texto}\nFin`, texto.replace('Ayer ', '')]) {
    assert.deepEqual(acompanharTexto(texto, depois, comFui()).map((l) => trecho(depois, l)), ['fui', '___']);
  }
});

test('completar a palavra destacada estica o destaque e a resposta; apagar tira', () => {
  const mais = texto.replace('fui', 'fuimos');
  // Letra por letra, como quem digita
  let [t, l] = [texto, comFui()];
  for (const novo of ['fuim', 'fuimo', 'fuimos']) { const d = texto.replace('fui', novo); l = acompanharTexto(t, d, l); t = d; }
  assert.equal(t, mais);
  assert.equal(trecho(mais, l[0]), 'fuimos');
  assert.equal(l[0].resposta, 'fuimos');
  assert.deepEqual(acompanharTexto(texto, texto.replace('fui ', ''), comFui()).map((x) => x.resposta), ['']);
  assert.deepEqual(acompanharTexto(texto, '', comFui()), []);
});

test('digitar risco por risco cria um espaço só', () => {
  let [t, l] = ['a ', []];
  for (const d of ['a _', 'a __', 'a ___', 'a ____', 'a ____ b']) { l = acompanharTexto(t, d, l); t = d; }
  assert.equal(l.length, 1);
  assert.equal(trecho(t, l[0]), '____');
});

test('a cópia do aluno não leva resposta nem explicação', () => {
  const ls = comFui().map((l) => (l.resposta === 'fui' ? { ...l, porque: 'segredo' } : { ...l, tipo: 'escolher', resposta: 'una', opcoes: ['un', 'la', ''] }));
  const { partes, gabarito } = separar(texto, ls);
  assert.ok(!/fui|segredo|resposta/.test(JSON.stringify(partes)));
  assert.deepEqual(partes.find((p) => p.tipo === 'escolher').opcoes, ['la', 'un', 'una']);
  assert.deepEqual(Object.values(gabarito).map((g) => g.resposta), ['fui', 'una']);
  assert.equal(linhas(partes).length, 2);
});

test('confere maiúscula, espaço, ponto, acento e mais de uma resposta certa', () => {
  assert.equal(conferir(' Fui. ', 'fui'), 'certa');
  assert.equal(conferir('el', 'un / el'), 'certa');
  assert.equal(conferir('esta', 'está'), 'acento');
  assert.equal(conferir('ano', 'año'), 'acento');
  assert.equal(conferir('fue', 'fui'), 'errada');
  assert.equal(conferir('  ', 'fui'), 'vazia');
  assert.equal(conferir('y/o', 'y/o', 'escolher'), 'certa');
});

test('a decisão da professora vale só para a resposta que ela viu', () => {
  const partes = [{ k: 'l1', tipo: 'escrever' }, { k: 'l2', tipo: 'escrever' }];
  const gab = { l1: { resposta: 'fui' }, l2: { resposta: 'un', porque: 'masculino' } };
  const itens = { l1: { ok: true, sobre: 'iba', comentario: 'Também serve' } };
  const a = avaliar(partes, gab, { l1: 'iba', l2: 'una' }, itens);
  assert.deepEqual(a.map((i) => i.certo), [true, false]);
  assert.equal(notaSugerida(a), 5);
  assert.deepEqual(itensDevolvidos(a), { l1: { ok: true, sobre: 'iba', comentario: 'Também serve' }, l2: { ok: false, sobre: 'una', certa: 'un', porque: 'masculino' } });
  assert.equal(avaliar(partes, gab, { l1: 'ido' }, itens)[0].certo, false);
});

test('avisa o que falta antes de enviar', () => {
  assert.ok(problema('', []));
  assert.ok(problema('Hola', []));
  const ls = comFui();
  assert.equal(problema(texto, ls).k, ls[1].k);
  const cheia = ls.map((l) => ({ ...l, resposta: l.resposta || 'una' }));
  assert.equal(problema(texto, cheia), null);
  assert.ok(problema(texto, cheia.map((l) => ({ ...l, tipo: 'escolher' }))));
});

const q = (tipo, frase, x) => ({ ...novaQuestao(tipo, frase), ...x });
const mistas = () => [
  q('completar', 'Yo ___ aquí.', { lacunas: [{ k: 'l1', ini: 3, fim: 6, tipo: 'escrever', resposta: 'vivo', opcoes: [], porque: '' }] }),
  q('completar', 'Hola, ___.', { lacunas: [{ k: 'l1', ini: 6, fim: 9, tipo: 'escrever', resposta: 'Ana', opcoes: [], porque: '' }] }),
  q('escolher', '¿Cuál es correcta?', { resposta: 'el problema', opcoes: ['la problema'] }),
  q('escolher', 'Ella ___ en Madrid.', { resposta: 'vive', opcoes: ['vivo', ''] }),
  q('traduzir', 'Tengo sueño.', { resposta: 'Estou com sono' }),
  q('sentido', 'Me da igual.', { modo: 'escrever', porque: 'segredo' }),
];

test('questões viram uma atividade só, sem repetir enunciado nem mostrar a resposta', () => {
  const { conteudo, lacunas, partes, gabarito } = compilar(mistas());
  assert.deepEqual(partes.filter((p) => p.tipo === 'titulo').map((p) => p.t), ['Complete a frase', 'Escolha a opção correta', 'Traduza a frase', 'Qual é o sentido desta frase?']);
  assert.deepEqual(Object.keys(gabarito), ['l1', 'l2', 'l3', 'l4', 'l5', 'l6']);
  assert.ok(!/sono|segredo|Ana/.test(JSON.stringify(partes)));
  assert.equal(linhas(partes).length, 6);
  assert.deepEqual(partes.filter(pedeResposta).map(embaixo), [false, false, true, false, true, true]);
  assert.equal(conteudo.slice(lacunas[3].ini, lacunas[3].fim), '___');
  assert.ok(comEspacos(conteudo, lacunas).endsWith('Tengo sueño.\nMe da igual.'));
});

test('tradução igual passa sozinha; diferente espera a professora', () => {
  const { partes, gabarito } = compilar(mistas());
  const r = { l5: 'estou com sono!', l6: 'Tanto faz' };
  const a = avaliar(partes, gabarito, r);
  assert.deepEqual([a[4].certo, a[4].pendente, a[5].certo, a[5].pendente], [true, false, false, true]);
  const b = avaliar(partes, gabarito, r, { l6: { ok: true, sobre: 'Tanto faz' } });
  assert.deepEqual([b[5].certo, b[5].pendente], [true, false]);
  assert.equal(avaliar(partes, gabarito, {})[5].pendente, false); // em branco não espera ninguém
});

test('cada questão avisa o que falta', () => {
  assert.ok(mistas().every((x) => !problemaDaQuestao(x)));
  assert.ok(problemaDaQuestao(q('traduzir', ' ')));
  assert.ok(problemaDaQuestao(q('completar', 'Sin espacios')));
  assert.ok(problemaDaQuestao(q('escolher', 'Hola', { resposta: 'a' })));
  assert.equal(problemaDaQuestao(q('traduzir', 'Hola')), null);
});

test('atividade antiga abre como questões, com os destaques no lugar', () => {
  const antigas = questoesDe({ conteudo: texto, lacunas: comFui() });
  assert.deepEqual(antigas.map((x) => [x.tipo, trecho(x.frase, x.lacunas[0])]), [['completar', 'fui'], ['completar', '___']]);
  assert.equal(compilar(antigas).conteudo, texto);
});

test('o nome automático não entrega a resposta', () => {
  assert.equal(tituloDe(q('completar', texto.split('\n')[0], { lacunas: [comFui()[0]] })), 'Completar a frase: Ayer yo ___ al cine.');
  assert.equal(tituloDe(q('escolher', 'Ella ___ en Madrid.', { resposta: 'vive' })), 'Escolher a correta: Ella ___ en Madrid.');
});
