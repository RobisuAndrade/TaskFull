import test from 'node:test';
import assert from 'node:assert/strict';
import { planejarAulas, SEM_REPETIR } from '../src/lib/repetir.js';
import { diaMes, hora } from '../src/lib/datas.js';

const f = { data: '2027-01-05', horario: '19:00', minutos: '60', ...SEM_REPETIR };
const folga = { de: '2027-01-12', ate: '2027-01-12' };
const dias = (p) => p.inicios.map(diaMes);

test('repete por semanas ou até a data, sempre na mesma hora', () => {
  for (const n of ['1', '4', '6', '8']) assert.equal(planejarAulas({ ...f, repetir: n }).inicios.length, Number(n));
  const p = planejarAulas({ ...f, repetir: 'ate', ate: '2027-01-26' });
  assert.deepEqual(dias(p), ['5 de janeiro', '12 de janeiro', '19 de janeiro', '26 de janeiro']);
  assert.ok(p.inicios.every((t) => hora(t) === '19:00'));
  assert.equal(planejarAulas({ ...f, repetir: 'ate', ate: '2027-01-25' }).inicios.length, 3);
});

test('na repetição as folgas são puladas, a não ser que a pessoa peça', () => {
  const p = planejarAulas({ ...f, repetir: '4' }, [folga]);
  assert.deepEqual([p.inicios.length, p.emFolga.map(diaMes)], [3, ['12 de janeiro']]);
  assert.equal(planejarAulas({ ...f, repetir: '4', nasFolgas: true }, [folga]).inicios.length, 4);
  assert.equal(planejarAulas({ ...f, repetir: '4' }, [{ ...folga, horaDe: '08:00', horaAte: '12:00' }]).inicios.length, 4);
  const uma = planejarAulas({ ...f, data: '2027-01-12' }, [folga]);
  assert.deepEqual([uma.inicios.length, uma.emFolga.length, uma.erro], [1, 1, null]);
  assert.match(planejarAulas({ ...f, repetir: '4' }, [{ de: '2027-01-01', ate: '2027-12-31' }]).erro, /folga/);
});

test('data final errada ou longe demais não cria nada', () => {
  for (const ate of ['', '2027-01-04', '2029-01-01']) { const p = planejarAulas({ ...f, repetir: 'ate', ate }); assert.ok(p.erro); assert.equal(p.inicios.length, 0); }
  assert.deepEqual(planejarAulas({ ...f, data: '' }), { inicios: [], emFolga: [], erro: null });
});
