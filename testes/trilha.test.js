import test from 'node:test';
import assert from 'node:assert/strict';
import { anotar, NOVA, passosAte, passosAteAnterior } from '../src/lib/trilha.js';
import { diaEHora } from '../src/lib/datas.js';

const andar = (...passos) => passos.reduce((t, [tipo, key, caminho]) => anotar(t, tipo, { key, caminho }), NOVA);

test('voltar vai para a tela anterior, e não para o início', () => {
  const t = andar(['POP', 'a', '/professor'], ['PUSH', 'b', '/professor/agenda'], ['PUSH', 'c', '/professor/publicar/1']);
  assert.equal(passosAteAnterior(t, '/professor'), -1);
  assert.equal(t.lista[t.pos - 1].caminho, '/professor/agenda');
});

test('link aberto direto não tem anterior, e voltar não sai da área', () => {
  assert.equal(passosAteAnterior(andar(['POP', 'a', '/professor/alunos/1']), '/professor/alunos'), 0);
  assert.equal(passosAteAnterior(andar(['POP', 'a', '/entrar/ABC-DEF'], ['PUSH', 'b', '/aluno/conta']), '/aluno'), 0);
});

test('voltar e seguir por outro caminho esquece o caminho antigo', () => {
  const t = andar(['POP', 'a', '/aluno'], ['PUSH', 'b', '/aluno/notas'], ['POP', 'a', '/aluno'], ['PUSH', 'c', '/aluno/agenda']);
  assert.deepEqual(t.lista.map((x) => x.key), ['a', 'c']);
  assert.equal(t.pos, 1);
});

test('recarregar continua na mesma posição, e tela desconhecida recomeça', () => {
  const t = andar(['POP', 'a', '/aluno'], ['PUSH', 'b', '/aluno/notas'], ['POP', 'b', '/aluno/notas']);
  assert.equal(t.pos, 1);
  assert.deepEqual(anotar(t, 'POP', { key: 'z', caminho: '/aluno' }), { lista: [{ key: 'z', caminho: '/aluno' }], pos: 0 });
});

test('concluir acha a tela de destino, e sair da lousa pula as outras lousas', () => {
  const t = andar(['POP', 'a', '/professor/turmas'], ['PUSH', 'b', '/professor/turmas/1'], ['PUSH', 'c', '/professor/lousa/1/x'], ['PUSH', 'd', '/professor/lousa/1/y']);
  assert.equal(passosAteAnterior(t, '/professor/turmas/1/lousa', '/professor/lousa/'), -2);
  assert.equal(passosAte(t, '/professor/turmas'), 0);
  assert.equal(passosAte(t, '/professor/turmas', true), -3);
});

test('dia e hora da próxima aula em uma linha', () => {
  const agora = new Date(2027, 0, 4, 10, 0).getTime(); // segunda
  const em = (d, h) => diaEHora(new Date(2027, 0, d, h, 0).getTime(), agora);
  assert.equal(em(4, 19), 'hoje, 19:00');
  assert.equal(em(5, 0), 'amanhã, 00:00');
  assert.equal(em(10, 9), 'domingo, 09:00');
  assert.equal(em(11, 9), '11 de janeiro, 09:00');
});
