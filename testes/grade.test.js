import test from 'node:test';
import assert from 'node:assert/strict';
import { desfazerMudanca, dividirFaixas, esticar, limitesDaGrade, limitesEnxutos, mudarPara, noMesmoHorario, pontoDeAgora, remarcar, soltarNaColuna, tempo } from '../src/lib/grade.js';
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

test('soltar encaixa de meia em meia hora e não perde o minuto de quem só troca de dia', () => {
  const a = aula('a', as(5, 19, 15));
  const base = { aula: a, dia: as(7, 0), h0: 7, h1: 23, passo: 30 };
  const em = (h, resto = {}) => hora(soltarNaColuna({ ...base, fracao: (h - 7) / 16, ...resto }));
  assert.equal(em(19.8, { pego: 30 }), '19:15');
  assert.equal(em(10.6, { pego: 30 }), '10:00');
  assert.equal(em(0, { pego: 30 }), '07:00');
  assert.equal(em(40, { pego: 30 }), '22:30');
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

test('puxar a borda muda a duração, encaixando a hora em que termina', () => {
  const dura = (h, m, passo = 15, a = aula('a', as(5, 19))) => esticar({ aula: a, fracao: (h + m / 60 - 7) / 16, h0: 7, h1: 23, passo });
  assert.deepEqual([dura(20, 28), dura(20, 5), dura(19, 47), dura(18, 0), dura(30, 0)], [90, 60, 45, 15, 240]);
  assert.deepEqual([dura(20, 40, 30), dura(18, 0, 30)], [90, 30]);
  assert.equal(dura(20, 31, 15, aula('a', as(5, 19, 10))), 80);
  assert.equal(dura(20, 1, 15, aula('a', as(5, 19), 50)), 60);
  assert.deepEqual([tempo(45), tempo(60), tempo(75), tempo(125)], ['45 minutos', '1h', '1h15', '2h05']);
  const m = (x) => mensagemMudanca({ professor: 'P', de: as(5, 19), ...x }).split('19:00, ')[1];
  assert.equal(m({ para: as(5, 19), ate: as(5, 20, 30) }), 'agora vai até as 20:30.');
  assert.equal(m({ para: as(7, 15), ate: as(7, 16) }), 'mudou para quinta, 7 de janeiro, às 15:00 e vai até as 16:00.');
});

test('o aluno vê só as horas em volta das aulas dele', () => {
  assert.deepEqual(limitesEnxutos([]), [9, 17]);
  assert.deepEqual(limitesEnxutos([aula('a', as(5, 8)), aula('b', as(6, 18, 30))]), [7, 21]);
  for (const h of [0, 12, 19, 23]) { const [a, b] = limitesEnxutos([aula('a', as(5, h))]); assert.ok(a >= 0 && b <= 24 && b - a >= 8 && a <= h && b >= h + 1); }
});

test('a linha de agora fica na altura da hora, ou na ponta fora do quadro', () => {
  assert.equal(pontoDeAgora(as(4, 15), [7, 23]), 0.5);
  assert.equal(pontoDeAgora(as(4, 2), [7, 23]), 0);
  assert.equal(pontoDeAgora(as(4, 23, 30), [7, 23]), 1);
});

test('mudar dia, hora e duração de uma vez guarda de quando a aula era', () => {
  const a = { ...aula('x', as(7, 14)), semAula: { marca: 'f' } };
  const { inicio, minutos, remarcadaDe, semAula, id } = mudarPara(a, { inicio: as(7, 19), minutos: 90 });
  assert.deepEqual([inicio, minutos, remarcadaDe, semAula, id], [as(7, 19), 90, as(7, 14), null, undefined]);
  // Só a duração: o horário não conta como mudado.
  assert.equal(mudarPara(aula('x', as(7, 14)), { inicio: as(7, 14), minutos: 90 }).remarcadaDe, undefined);
});
