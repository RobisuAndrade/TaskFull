import test from 'node:test';
import assert from 'node:assert/strict';
import { acompanharTexto, avaliar, conferir, criarLacuna, itensDevolvidos, linhas, notaSugerida, porLacuna, problema, separar } from '../src/lib/lacunas.js';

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
