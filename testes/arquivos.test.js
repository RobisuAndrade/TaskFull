import test from 'node:test';
import assert from 'node:assert/strict';
import { ACEITOS, formatoNovo, leitorDe, siglaDe } from '../src/lib/arquivos.js';
import { colunaDe, formatar, letra } from '../src/leitor/numeros.js';
import { contorno } from '../src/leitor/formas.js';

test('todo tipo aceito abre no site ou diz em qual formato salvar', () => {
  for (const x of ACEITOS.split(',')) assert.ok(leitorDe(`a${x}`) || formatoNovo(`a${x}`), x);
  assert.equal(leitorDe('AULA.DOCX'), 'documento');
  assert.equal(leitorDe('programa.exe'), null);
  assert.equal(siglaDe('aula.pptx'), 'PPTX');
});

test('planilha: letras das colunas', () => {
  for (const [n, l] of [[1, 'A'], [26, 'Z'], [27, 'AA'], [52, 'AZ'], [703, 'AAA']]) { assert.equal(letra(n), l); assert.equal(colunaDe(`${l}12`), n); }
});

test('planilha: números, dinheiro, porcentagem e datas como no Excel', () => {
  const limpa = (x) => x.replace(/\u00a0/g, ' ');
  assert.equal(formatar(8.5, 0), '8,5');
  assert.equal(formatar(0.1 + 0.2, 0), '0,3');
  assert.equal(formatar(1234.5, 4), '1.234,50');
  assert.equal(formatar(0.875, 9), '88%');
  assert.equal(limpa(formatar(1500, '"R$" #,##0.00')), '1.500,00'.replace(/^/, 'R$ '));
  assert.equal(limpa(formatar(-20, '[$R$-416] #,##0.00;-[$R$-416] #,##0.00')), '-R$ 20,00');
  assert.equal(formatar(46383, 14), '27/12/2026');
  assert.equal(formatar(46383.5, 'dd/mm/yyyy hh:mm'), '27/12/2026 12:00');
  assert.equal(formatar(0.75, 'h:mm'), '18:00');
  assert.equal(formatar(5, '@'), '5');
});

test('apresentação: forma desconhecida vira retângulo', () => {
  assert.equal(contorno('naoExiste', 10, 5), contorno('rect', 10, 5));
  assert.match(contorno('straightConnector1', 10, 5), /^M0 0L10 5$/);
});
