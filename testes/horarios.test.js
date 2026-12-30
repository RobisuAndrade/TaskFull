import test from 'node:test';
import assert from 'node:assert/strict';
import { acertosDeVagas, chaveVaga, opcoesDoDia, pedidosDe, quemPediu, recusaHorario, semChoque, vagasLivres } from '../src/lib/horarios.js';
import { deCampos, hora } from '../src/lib/datas.js';
import { caminhos, montarEstado } from '../src/lib/montar.js';

const dia = '2027-01-05';
const as = (h) => deCampos(dia, h);
const agora = as('07:00');
const oferta = (horas, resto = {}) => ({ codigo: 'c1', minutos: 60, vagas: Object.fromEntries(horas.map((h) => [chaveVaga(as(h)), { inicio: as(h) }])), pedidos: {}, ...resto });
const estado = (x = {}) => ({ aulas: [], folgas: [], turmas: [], contatos: {}, horarios: [], ...x });
const aula = (h, resto) => ({ id: 'a', turmaId: 't', inicio: as(h), minutos: 60, ...resto });
const opcoes = (e, x = {}) => opcoesDoDia(e, { dia: as('00:00'), de: '08:00', ate: '12:00', minutos: 60, escolhidos: [], ...x }, agora).map(hora);

test('só oferece o que está livre: sem aula, folga, pedido nem hora passada', () => {
  assert.deepEqual(opcoes(estado()), ['08:00', '09:00', '10:00', '11:00']);
  assert.deepEqual(opcoes(estado({ aulas: [aula('09:30')] })), ['08:00', '11:00']);
  assert.deepEqual(opcoes(estado({ aulas: [aula('09:30', { semAula: {} })] })).length, 4);
  assert.deepEqual(opcoes(estado({ folgas: [{ de: dia, ate: dia }] })), []);
  assert.deepEqual(opcoes(estado({ folgas: [{ de: dia, ate: dia, horaDe: '08:00', horaAte: '10:00' }] })), ['10:00', '11:00']);
  const comPedido = oferta(['10:00'], { pedidos: { [chaveVaga(as('10:00'))]: { id: 'x', nome: 'Rui', em: 1 } } });
  assert.deepEqual(opcoes(estado({ horarios: [comPedido] })), ['08:00', '09:00', '11:00']);
  assert.deepEqual(opcoesDoDia(estado(), { dia: agora, de: '08:00', ate: '12:00', minutos: 60, escolhidos: [] }, as('09:15')).map(hora), ['10:00', '11:00']);
});

test('o que já foi escolhido fica, e o que bate com ele some', () => {
  assert.deepEqual(opcoes(estado(), { escolhidos: [as('08:30'), as('19:20')] }), ['08:30', '10:00', '11:00', '19:20']);
  assert.deepEqual(semChoque(estado(), [as('09:00'), as('08:00'), as('10:00')], 90).map(hora), ['08:00', '10:00']);
  assert.match(recusaHorario(estado(), as('08:30'), 60, [as('08:00')], agora), /Bate/);
  assert.match(recusaHorario(estado({ aulas: [aula('08:00')] }), as('08:30'), 60, [], agora), /já tem aula/);
  assert.equal(recusaHorario(estado(), as('19:20'), 60, [as('08:00')], agora), null);
});

test('aula marcada depois tira o horário do link, e desmarcar traz de volta', () => {
  const h = oferta(['08:00', '09:00']);
  const e = estado({ horarios: [h], aulas: [aula('08:30', { minutos: 30 })] });
  assert.deepEqual(acertosDeVagas(e, agora), [{ codigo: 'c1', vaga: chaveVaga(as('08:00')), ocupada: true }]);
  h.vagas[chaveVaga(as('08:00'))].ocupada = true;
  assert.deepEqual(acertosDeVagas(e, agora), []);
  assert.deepEqual(vagasLivres(h, agora).map((v) => hora(v.inicio)), ['09:00']);
  assert.deepEqual(acertosDeVagas({ ...e, aulas: [] }, agora).map((x) => x.ocupada), [false]);
});

test('pedido em um link fecha o mesmo horário no outro, mas não o próprio', () => {
  const k = chaveVaga(as('08:00'));
  const a = oferta(['08:00'], { pedidos: { [k]: { id: 'x', nome: 'Rui', em: 1 } } });
  a.vagas[k].tomada = 'x';
  const e = estado({ horarios: [a, oferta(['08:00', '09:00'], { codigo: 'c2' })] });
  assert.deepEqual(acertosDeVagas(e, agora), [{ codigo: 'c2', vaga: k, ocupada: true }]);
  assert.equal(vagasLivres(a, agora).length, 0);
  assert.equal(pedidosDe(e)[0].inicio, as('08:00'));
});

test('reconhece quem pediu pelo link, pelo WhatsApp ou pelo nome, sem chutar entre dois iguais', () => {
  const t = (id, nome) => ({ id, nome, individual: true });
  const e = estado({ turmas: [t('1', 'João Sá'), t('2', 'Bia'), t('3', 'Bia')], contatos: { 2: { telefone: '5511' } } });
  assert.equal(quemPediu(e, { nome: 'joao  sa' }), '1');
  assert.equal(quemPediu(e, { nome: 'Bia' }), null);
  assert.equal(quemPediu(e, { nome: 'Bia', telefone: '5511' }), '2');
  assert.equal(quemPediu(e, { nome: 'Outra', para: '3' }), '3');
});

test('o professor ouve os links dele; os outros, não', () => {
  const raw = { 'liberados/p': true, 'professorHorarios/p': { c1: true }, 'horarios/c1': { minutos: 60, criadoEm: 1 }, 'pedidosHorario/c1': null };
  assert.ok(['horarios/c1', 'pedidosHorario/c1'].every((c) => caminhos(raw, 'p').includes(c)));
  assert.deepEqual(montarEstado(raw, 'p').horarios, [{ recado: '', vagas: {}, minutos: 60, criadoEm: 1, codigo: 'c1', pedidos: {} }]);
});
