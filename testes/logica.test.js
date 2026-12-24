import test from 'node:test';
import assert from 'node:assert/strict';
import { desmarcar, dividir, lerNota, marcar, montar } from '../src/lib/correcao.js';
import { linkGoogleAgenda, linkMeet, linkSeguro } from '../src/lib/links.js';
import { deCampos, inicioDaSemana, paraCampoData, proximoDiaSemana } from '../src/lib/datas.js';
import { criarExemplo } from '../src/lib/exemplo.js';
import { correcaoDe, faltamEntregar, media, paraCorrigir, porTema, proximasAulas, situacao, ultimaAtividade } from '../src/lib/consultas.js';

const agora = new Date(2026, 11, 24, 17, 0).getTime();

test('dividir e juntar devolve o texto igual, com acentos e quebras de linha', () => {
  for (const t of ['¡Hola! Yo preparó la cena.\n\n¿Qué tal, niño?', 'l’école aujourd’hui', '', 'e\u0301l']) assert.equal(dividir(t).join(''), t);
});

test('marcar troca só o pedaço escolhido e guarda o original', () => {
  const texto = 'Ayer yo fue al mercado.';
  const i = dividir(texto).indexOf('fue');
  const marcas = marcar([], { ini: i, fim: i, novo: 'fui' });
  const trechos = montar(texto, marcas);
  assert.equal(trechos.find((t) => t.marca).texto, 'fue');
  assert.equal(trechos.map((t) => t.texto).join(''), texto);
  assert.deepEqual(desmarcar(marcas, i), []);
});

test('marca nova por cima de outra substitui a antiga', () => {
  const m = marcar(marcar([], { ini: 2, fim: 4, novo: 'a' }), { ini: 4, fim: 6, novo: 'b' });
  assert.deepEqual(m, [{ ini: 4, fim: 6, novo: 'b' }]);
});

test('nota aceita vírgula e recusa fora de 0 a 10', () => {
  assert.equal(lerNota('8,5'), 8.5);
  assert.equal(lerNota('10'), 10);
  assert.equal(lerNota('0'), 0);
  for (const t of ['11', '-1', 'abc', '', '8,', '10,5']) assert.equal(lerNota(t), null, t);
});

test('links perigosos são recusados', () => {
  assert.equal(linkSeguro('javascript:alert(1)'), null);
  assert.equal(linkSeguro('data:text/html,oi'), null);
  assert.equal(linkSeguro('youtube.com/watch?v=1'), 'https://youtube.com/watch?v=1');
  assert.equal(linkMeet('https://meet.google.com/abc-defg-hij'), 'https://meet.google.com/abc-defg-hij');
  assert.equal(linkMeet('https://meet.google.com.golpe.com/abc'), null);
  assert.equal(linkMeet('exemplo'), null);
});

test('link da Google Agenda leva o horário certo em UTC', () => {
  const u = new URL(linkGoogleAgenda({ titulo: 'Aula', inicio: Date.UTC(2027, 0, 5, 22), minutos: 60 }));
  assert.equal(u.searchParams.get('dates'), '20270105T220000Z/20270105T230000Z');
});

test('datas: campos, semana começando na segunda e próximo dia', () => {
  const t = deCampos('2027-01-05', '19:00');
  assert.equal(paraCampoData(t), '2027-01-05');
  assert.equal(new Date(inicioDaSemana(new Date(2027, 0, 3).getTime())).getDate(), 28); // domingo pertence à semana de 28/12
  assert.equal(new Date(proximoDiaSemana(agora, 2, '19:00', 2)).getDate(), 29);
});

test('dados de exemplo ficam coerentes em qualquer dia da semana', () => {
  for (let i = 0; i < 7; i++) {
    const t = agora + i * 86_400_000;
    const e = criarExemplo(t);
    const fin = ultimaAtividade(e, 'a2');
    assert.equal(fin.id, 'fin');
    assert.ok(fin.prazo > t);
    assert.equal(paraCorrigir(e).length, 3);
    assert.deepEqual(faltamEntregar(e, fin).map((a) => a.nome), ['Elisa', 'Fábio']);
    assert.ok(proximasAulas(e, t)[0].inicio > t);
    assert.equal(situacao(e, fin, 'elisa', t), 'pendente');
    assert.equal(situacao(e, fin, 'elisa', fin.prazo + 1), 'atrasada');
  }
});

test('correção começada não aparece para o aluno nem entra na média', () => {
  const e = criarExemplo(agora);
  e.correcoes.fin_bruno = { marcas: [], nota: 2, devolvidaEm: null };
  assert.equal(correcaoDe(e, 'fin_bruno'), null);
  assert.equal(media(e, 'bruno'), 9);
  assert.equal(situacao(e, e.publicacoes[0], 'bruno', agora), 'entregue');
});

test('a marca de exemplo cai na palavra certa', () => {
  const e = criarExemplo(agora);
  const x = e.entregas.find((y) => y.id === 'dia_elisa');
  assert.equal(montar(x.texto, e.correcoes.dia_elisa.marcas).find((t) => t.marca).texto, 'en');
});

test('publicação sem tema vai para Geral', () => {
  assert.equal(porTema([{ criadaEm: 1, tema: '' }])[0][0], 'Geral');
});
