import test from 'node:test';
import assert from 'node:assert/strict';
import { aulasNoPeriodo, contatoDe, emailValido, lerTelefone, linkEmail, linkWhats, mensagemFolga, mostrarTelefone, periodoFolga, quemAvisar, turmasAvisar } from '../src/lib/folgas.js';
import { aulasDoConvite, caminhos, montarEstado } from '../src/lib/montar.js';
import { proximasAulas } from '../src/lib/consultas.js';
import { seguidas } from '../src/lib/agenda.js';

const agora = new Date(2027, 0, 4, 8, 0).getTime();
const as = (dia, h) => new Date(2027, 0, dia, h, 0).getTime();
const base = () => ({
  turmas: [{ id: 'm', nome: 'Marina', individual: true }, { id: 'a2', nome: 'A2' }],
  alunos: [{ id: 'm', turmaId: 'm', nome: 'Marina Silva' }, { id: 'm', turmaId: 'a2', nome: 'Marina Silva' }, { id: 'ana', turmaId: 'a2', nome: 'Ana' }],
  aulas: [
    { id: '1', turmaId: 'm', inicio: as(5, 10), minutos: 60, meet: '' }, { id: '2', turmaId: 'a2', inicio: as(5, 19), minutos: 60, meet: '' },
    { id: '3', turmaId: 'm', inicio: as(12, 10), minutos: 60, meet: '' }, { id: 'velha', turmaId: 'm', inicio: as(2, 10), minutos: 60, meet: '' },
  ],
});
const cancelar = (e, ids, marca = 'f') => { for (const a of e.aulas) if (ids.includes(a.id)) a.semAula = { tipo: 'folga', recado: '', marca }; return e; };

test('a folga alcança só as aulas do período que ainda não passaram e que outra folga não cancelou', () => {
  const ids = (e, de, ate, f) => aulasNoPeriodo(e, { de, ate }, f, agora).map((a) => a.id).join();
  assert.equal(ids(base(), '2027-01-05', '2027-01-05'), '1,2');
  assert.equal(ids(base(), '2027-01-01', '2027-01-31'), '1,2,3');
  assert.equal(ids(base(), '', ''), '');
  assert.equal(ids(cancelar(base(), ['1']), '2027-01-05', '2027-01-05', 'outra'), '2');
  assert.equal(ids(cancelar(base(), ['1']), '2027-01-05', '2027-01-05', 'f'), '1,2');
});

test('avisa cada aluno uma vez, com todas as aulas que ele perde', () => {
  const e = cancelar(base(), ['1', '2']);
  assert.deepEqual(quemAvisar(e, 'f', agora).map((p) => [p.nome, p.aulas.map((a) => a.id).join()]), [['Ana', '2'], ['Marina Silva', '1,2']]);
  assert.deepEqual(turmasAvisar(e, 'f', agora).map((t) => t.id), ['a2']);
  assert.deepEqual(quemAvisar(e, 'outra', agora), []);
});

test('a mensagem diz quando, por quê e o recado', () => {
  const { aulas } = base();
  const m = mensagemFolga({ nome: 'Marina Silva', professor: 'Profe Lucía', tipo: 'imprevisto', recado: 'Até sexta!', aulas: [aulas[0]] });
  assert.equal(m, 'Oi, Marina! Aqui é Profe Lucía.\n\nA aula de terça, 5 de janeiro, às 10:00, não vai acontecer, porque tive um imprevisto.\n\nAté sexta!');
  const g = mensagemFolga({ professor: 'P', tipo: 'folga', recado: '', aulas: aulas.slice(0, 2) });
  assert.match(g, /^Oi, pessoal!.*\n\nEstas aulas.*folga:\n- terça.*10:00\n- terça.*19:00$/);
  assert.equal(periodoFolga({ de: '2027-01-05', ate: '2027-01-05' }), 'Terça, 5 de janeiro');
  assert.equal(periodoFolga({ de: '2027-01-30', ate: '2027-02-02' }), '30 de janeiro a 2 de fevereiro');
});

test('telefone do Brasil ganha o 55; de fora precisa do +', () => {
  for (const t of ['(11) 91234-5678', '011 91234 5678', '+55 11 91234-5678', '5511912345678']) assert.equal(lerTelefone(t), '5511912345678');
  assert.equal(lerTelefone('+34 612 345 678'), '34612345678');
  for (const t of ['', '91234-5678', '123', 'abc', '+1']) assert.equal(lerTelefone(t), null);
  assert.equal(lerTelefone(mostrarTelefone('34612345678')), '34612345678');
  assert.equal(lerTelefone(mostrarTelefone('5511912345678')), '5511912345678');
});

test('os links levam a mensagem inteira e nada escapa do endereço', () => {
  const u = new URL(linkWhats('5511912345678', 'Oi & tchau\n#1'));
  assert.deepEqual([u.pathname, u.searchParams.get('text')], ['/5511912345678', 'Oi & tchau\n#1']);
  assert.equal(new URL(linkWhats('', 'Oi')).pathname, '/');
  assert.equal(new URL(linkEmail('a@b.com', 'x', 'é & y', false)).searchParams.get('body'), 'é & y');
  assert.match(linkEmail('a@b.com', 'x', 'a\nb', true), /^mailto:a%40b\.com\?subject=x&body=a%0D%0Ab$/);
  assert.equal(emailValido('a@b.com?bcc=c@d.com'), false);
});

test('aula cancelada não é a próxima, não vai no link do aluno e quebra a sequência', () => {
  const e = cancelar(base(), ['1']);
  assert.deepEqual(proximasAulas(e, agora, 'm').map((a) => a.id), ['3']);
  assert.deepEqual(Object.keys(aulasDoConvite(e.aulas.filter((a) => a.turmaId === 'm'), agora)), ['3']);
  assert.equal(seguidas(base().aulas, base().aulas[0]).length, 2);
  assert.equal(seguidas(cancelar(base(), ['3']).aulas, e.aulas[0]).length, 1);
});

test('folgas e contatos chegam só para o professor', () => {
  const raw = { 'liberados/p': true, 'diasFora/p': { f: { tipo: 'folga', de: '2027-01-05', ate: '2027-01-05' } }, 'contatos/p': { ana: { telefone: '55', email: '' } } };
  const e = montarEstado(raw, 'p');
  assert.deepEqual(e.folgas, [{ id: 'f', recado: '', avisados: {}, tipo: 'folga', de: '2027-01-05', ate: '2027-01-05' }]);
  assert.equal(e.contatos.ana.telefone, '55');
  assert.ok(caminhos(raw, 'p').includes('contatos/p'));
  assert.equal(caminhos({ 'admins/a': null, 'liberados/a': null, 'usuarios/a': { turmaId: 't', professorId: 'p' } }, 'a').some((c) => /diasFora|contatos/.test(c)), false);
});

test('o e-mail que o aluno informou vale mais do que o que o professor escreveu', () => {
  const e = { contatos: { a: { telefone: '5511912345678', email: 'antigo@x.com' } } };
  assert.deepEqual(contatoDe(e, { id: 'a', email: 'meu@x.com' }), { telefone: '5511912345678', email: 'meu@x.com' });
  assert.equal(contatoDe(e, { id: 'a', email: '' }).email, 'antigo@x.com');
  assert.deepEqual(contatoDe(e, { id: 'b' }), { telefone: '', email: '' });
});
