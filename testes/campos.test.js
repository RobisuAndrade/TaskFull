import { test } from 'node:test';
import assert from 'node:assert/strict';
import { arrumarEmail, arrumarLogin, arrumarMeet, arrumarNome, arrumarTelefone, conferirEmail, conferirMeet, conferirSenhaNova, conferirTelefone, sugerirEmail, sugerirLogin } from '../src/lib/campos.js';
import { passosDaCarga } from '../src/lib/carga.js';

test('telefone: aceita de qualquer jeito e mostra de um jeito só', () => {
  for (const t of ['11912345678', '11 91234 5678', '(11)91234-5678', '11.91234.5678', '011 91234-5678', '0 15 11 91234-5678', '+55 (0)11 91234-5678', '(+55) 11 91234-5678', '0055 11 912345678',
    'tel: 11-91234-5678', 'https://wa.me/5511912345678', '11 91234-5678 (mãe)', '１１９１２３４５６７８']) assert.equal(arrumarTelefone(t), '(11) 91234-5678', t);
  assert.equal(arrumarTelefone('1132654321'), '(11) 3265-4321');
  assert.equal(arrumarTelefone('55 99123-4567'), '(55) 99123-4567'); // DDD 55, do Rio Grande do Sul
  assert.equal(arrumarTelefone('0034 612 345 678'), '+34612345678');
});

test('telefone: diz o que falta, e enquanto digita só reclama do que não tem conserto', () => {
  assert.equal(conferirTelefone(''), '');
  assert.match(conferirTelefone('91234-5678'), /DDD/);
  assert.equal(conferirTelefone('91234-5678', true), '');
  assert.match(conferirTelefone('robson', true), /só o número/);
  assert.match(conferirTelefone('11912345678 11988887777', true), /um telefone só/);
  assert.notEqual(conferirTelefone('10 91234-5678'), '');
  assert.notEqual(conferirTelefone('+55 11 1234'), '');
});

test('e-mail: arruma o que só tem um sentido', () => {
  for (const t of ['  Ana@Gmail.com ', 'ana @ gmail.com', 'ana@gmail,com', 'ana@gmail.con', 'ana@gmail', 'ana@@gmail.com', 'Ana Paula <ana@gmail.com>', 'mailto:ana@gmail.com?subject=oi', 'ana arroba gmail.com', 'ana@gmail.com.', 'ana\u200b@gmail.com', 'ana@gmail..com']) assert.equal(arrumarEmail(t), 'ana@gmail.com', t);
  assert.equal(arrumarEmail('ana@escola.combr'), 'ana@escola.com.br');
  assert.equal(arrumarEmail('ana.b+aula@escola.edu.br'), 'ana.b+aula@escola.edu.br');
  assert.equal(arrumarEmail(''), '');
});

test('e-mail: pergunta quando pode ser outro endereço, e confere na hora', () => {
  assert.equal(sugerirEmail('ana@gmial.com'), 'ana@gmail.com');
  assert.equal(sugerirEmail('joão@gmail.com'), 'joao@gmail.com');
  assert.equal(sugerirEmail('ana@gmail.com'), null);
  assert.equal(sugerirEmail('ana'), null);
  assert.match(conferirEmail('ana'), /@/);
  assert.equal(conferirEmail('ana', true), '');
  assert.match(conferirEmail('joão@gmail.com', true), /acento/);
  assert.match(conferirEmail('ana@taskfull.local'), /de verdade/);
  assert.notEqual(conferirEmail('ana@b.com,bia@c.com', true), '');
});

test('login, nome, Meet e senha', () => {
  assert.equal(arrumarLogin(' Marina.Silva '), 'marina.silva');
  assert.equal(arrumarLogin('marina silva'), 'marina.silva');
  assert.equal(arrumarLogin(' Ana@gmail.con'), 'ana@gmail.con'); // a conta pode ter sido criada assim
  assert.equal(sugerirLogin('ana@gmail.con'), 'ana@gmail.com');
  assert.equal(sugerirLogin('ana@gmail.com'), null);
  assert.equal(sugerirLogin('marina.silva'), null);
  assert.equal(arrumarNome('  Ana   Paula '), 'Ana Paula');
  assert.equal(arrumarMeet('abc-defg-hij'), 'https://meet.google.com/abc-defg-hij');
  assert.equal(conferirMeet('meet.google.com/abc-defg-hij'), '');
  assert.notEqual(conferirMeet('https://zoom.us/j/1'), '');
  assert.match(conferirSenhaNova('1234567'), /Falta 1/);
  assert.equal(conferirSenhaNova('123', true), '');
});

test('espera: um passo só fica pronto quando tudo dele chegou, e na ordem', () => {
  const prontos = (raw, c) => passosDaCarga(raw, c).map((p) => p.pronto);
  assert.deepEqual(prontos({}, []), [false, false, false, false]);
  const c = ['admins/a', 'usuarios/a', 'turmas/t', 'aulas/t', 'entregas/t', 'fotos/a'];
  assert.deepEqual(prontos({ 'admins/a': null, 'usuarios/a': null, 'aulas/t': {} }, c), [true, false, false, false]);
  assert.deepEqual(prontos({ 'admins/a': null, 'usuarios/a': null, 'turmas/t': {}, 'aulas/t': null, 'entregas/t': null }, c), [true, true, true, true]);
});
