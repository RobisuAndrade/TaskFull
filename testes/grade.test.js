import test from 'node:test';
import assert from 'node:assert/strict';
import { desfazerMudanca, dividirFaixas, limitesDaGrade, noMesmoHorario, remarcar, soltarNaLinha } from '../src/lib/grade.js';
import { aulasNoPeriodo, mensagemMudanca, pegaAula, periodoFolga } from '../src/lib/folgas.js';
import { hora } from '../src/lib/datas.js';

const as = (dia, h, m = 0) => new Date(2027, 0, dia, h, m).getTime();
const aula = (id, inicio, minutos = 60) => ({ id, turmaId: 't', inicio, minutos, assunto: '', meet: '' });
const agora = as(4, 8);

test('folga com horas pega só as aulas que encostam nesse horário', () => {
  const f = { de: '2027-01-05', ate: '2027-01-06', horaDe: '14:00', horaAte: '16:00' };
  const pega = (d, h, m, min) => pegaAula(f, aula('x', as(d, h, m), min));
  assert.deepEqual([pega(5, 13, 0, 60), pega(5, 13, 30, 60), pega(5, 15, 30, 60), pega(5, 16, 0, 60), pega(6, 14, 0, 30), pega(7, 14, 0, 30)], [false, true, true, false, true, false]);
  assert.equal(pegaAula({ de: '2027-01-05', ate: '2027-01-05' }, aula('x', as(5, 22))), true);
  const e = { aulas: [aula('1', as(5, 10)), aula('2', as(5, 15))] };
  assert.deepEqual(aulasNoPeriodo(e, f, undefined, agora).map((a) => a.id), ['2']);
  assert.equal(periodoFolga({ ...f, ate: f.de }), 'Terça, 5 de janeiro, das 14:00 às 16:00');
});

test('a grade vai das 7 às 23 e cresce se houver algo fora', () => {
  assert.deepEqual(limitesDaGrade([]), [7, 23]);
  assert.deepEqual(limitesDaGrade([aula('1', as(5, 6, 30)), aula('2', as(5, 23, 30))]), [6, 24]);
  assert.deepEqual(limitesDaGrade([], [{ horaDe: '05:15', horaAte: '06:00' }, { de: 'x' }]), [5, 23]);
});

test('aulas no mesmo horário dividem a linha; as outras ficam inteiras', () => {
  assert.deepEqual(dividirFaixas([aula('a', as(5, 10)), aula('b', as(5, 10, 30)), aula('c', as(5, 11)), aula('d', as(5, 15))]), { a: [0, 2], b: [1, 2], c: [0, 2], d: [0, 1] });
});

test('soltar cai na janelinha certa e não perde o minuto de quem só troca de dia', () => {
  const a = aula('a', as(5, 19, 15));
  const base = { aula: a, dia: as(7, 0), h0: 7, h1: 23, passo: 30 };
  const em = (h, resto = {}) => hora(soltarNaLinha({ ...base, fracao: (h - 7) / 16, ...resto }));
  assert.equal(em(15.2), '15:00');
  assert.equal(em(15.7), '15:30');
  assert.equal(em(15.7, { passo: 60 }), '15:00');
  assert.equal(em(19.8, { pego: 30 }), '19:15');
  assert.equal(em(10.6, { pego: 30 }), '10:00');
  assert.equal(em(0), '07:00');
  assert.equal(em(40), '22:30');
});

test('mudar guarda de quando era, volta a valer se estava cancelada, e desfazer deixa como antes', () => {
  const a = { ...aula('a', as(5, 19)), semAula: { tipo: 'folga', marca: 'f' } };
  const b = { id: 'a', ...remarcar(a, as(7, 15)) };
  assert.deepEqual([b.inicio, b.remarcadaDe, b.semAula], [as(7, 15), as(5, 19), null]);
  assert.equal(remarcar(b, as(8, 9)).remarcadaDe, as(5, 19));
  assert.equal(remarcar(b, as(5, 19)).remarcadaDe, null);
  assert.deepEqual(remarcar(a, a.inicio).semAula, a.semAula);
  assert.deepEqual({ ...b, ...desfazerMudanca(a) }, { ...a, remarcadaDe: null });
  assert.match(mensagemMudanca({ nome: 'Ana Lima', professor: 'P', de: as(5, 19), para: as(7, 15) }), /^Oi, Ana!.*\n\nA aula de terça, 5 de janeiro, às 19:00, mudou para quinta, 7 de janeiro, às 15:00\.$/);
});

test('avisa quando já há outra aula ou folga no horário novo', () => {
  const a = aula('a', as(5, 15));
  const e = { aulas: [a, aula('b', as(5, 15, 30)), aula('c', as(5, 16)), { ...aula('d', as(5, 15)), semAula: {} }], folgas: [{ id: 'f', de: '2027-01-05', ate: '2027-01-05', horaDe: '08:00', horaAte: '12:00' }, { id: 'g', de: '2027-01-05', ate: '2027-01-05' }] };
  const r = noMesmoHorario(e, a);
  assert.deepEqual([r.aulas.map((x) => x.id), r.folgas.map((x) => x.id)], [['b'], ['g']]);
});
