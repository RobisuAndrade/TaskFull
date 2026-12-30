import { comEspacos } from '../src/lib/lacunas.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { desmarcar, dividir, lerNota, marcar, montar } from '../src/lib/correcao.js';
import { arquivoAgenda, conciliar, emSequencias, eventoDaAula, lerEventos, linkArquivo, linkGoogleAgenda, quantasCabem, responderAgenda, seguidas } from '../src/lib/agenda.js';
import { anotacoes, curva, encosta, escreverPontos, fundo, lerPontos, linkGoogle, lousaDeHoje } from '../src/lib/lousa.js';
import { aparece, chaveAtividade, guiasCriadas, guiasProntas } from '../src/lib/guias.js';
import { linkMeet, linkSeguro } from '../src/lib/links.js';
import { deCampos, inicioDaSemana, lerHora, paraCampoData, proximoDiaSemana } from '../src/lib/datas.js';
import { emailDoLogin, montarAdmin, quandoDoId, usuarioPara } from '../src/lib/admin.js';
import { LIMITE_ARQUIVO, nomeCurto, recusaArquivo, rotuloArquivo, semUso, tamanhoArquivo, tipoArquivo } from '../src/lib/arquivos.js';
import { acessoTrocado, aulasDoConvite, caminhos, estaBloqueado, montarEstado, papelDe, semNomeProprio, sugerirEspaco } from '../src/lib/montar.js';
import { aproximar, encaixar, ladoDo, mover, recorteInicial } from '../src/lib/recorte.js';
import { combina } from '../src/lib/busca.js';
import { arquivados, experimentais, mensagemExperimental } from '../src/lib/experimental.js';
import { criarExemplo } from '../src/lib/exemplo.js';
import { correcaoDe, faltamEntregar, media, paraCorrigir, porTema, diasDeAula, proximasAulas, semExcluidas, situacao, todosAlunos, ultimaAtividade } from '../src/lib/consultas.js';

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
    assert.equal(paraCorrigir(e).length, 4);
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

test('cada aluno aparece uma vez, mesmo cadastrado e em turma', () => {
  const e = criarExemplo(agora);
  Object.assign(e.turmas.find((t) => t.id === 'marina'), { grupo: 'a2' });
  e.alunos.push({ ...e.alunos.find((a) => a.id === 'marina'), turmaId: 'a2' });
  const t = todosAlunos(e);
  assert.equal(t.length, 11);
  assert.deepEqual(t.filter((a) => a.id === 'marina').map((a) => a.turma), ['Espanhol A2']);
});

test('financeiro só chega ao professor', () => {
  const raw = { 'liberados/p': true, 'professorTurmas/p': {}, 'financeiro/p': { a: { situacao: 'emDia', em: 1 } } };
  assert.equal(montarEstado(raw, 'p').financeiro.a.situacao, 'emDia');
  assert.ok(caminhos(raw, 'p').includes('financeiro/p'));
  const aluno = { 'liberados/a': null, 'usuarios/a': { turmaId: 't1', professorId: 'p' }, 'turmas/t1': { nome: 'A2' }, 'financeiro/p': raw['financeiro/p'] };
  assert.equal(caminhos(aluno, 'a').some((c) => c.startsWith('financeiro')), false);
  assert.deepEqual(montarEstado(aluno, 'a').financeiro, {});
});

test('entrar com usuário ou com e-mail', () => {
  assert.equal(emailDoLogin(' Chefe '), 'chefe@taskfull.local');
  assert.equal(emailDoLogin('ana@x.com'), 'ana@x.com');
  for (const ruim of ['', 'ab', 'com espaço', 'a/b/c']) assert.equal(emailDoLogin(ruim), '');
});

test('administrador ouve só o que o painel usa', () => {
  const raw = { 'admins/a': true, 'liberados/a': true };
  assert.equal(papelDe(raw, 'a'), 'admin');
  assert.equal(caminhos(raw, 'a').some((c) => /entregas|correcoes/.test(c)), false);
  assert.ok(caminhos({ 'admins/n': null, 'liberados/n': null, 'usuarios/n': null }, 'n').includes('pedidos/n'));
  assert.equal(caminhos({}, 'n').includes('pedidos/n'), false);
});

test('turma excluída some para professor, aluno e painel, e volta inteira', () => {
  const t = (x) => ({ professorId: 'p', nome: 'A2', dia: 2, horario: '19:00', codigo: 'AAA-222', ...x });
  const pub = { tipo: 'atividade', titulo: 'Um', criadaEm: 1 };
  const prof = (x) => ({
    'liberados/p': true, 'professorTurmas/p': { t1: true }, 'turmas/t1': t(x), 'alunos/t1': { a: { nome: 'Ana', email: 'a@x.com' } }, 'publicacoes/t1': { u: pub },
    'aulas/t1': { z: { inicio: 1, minutos: 60 } }, 'entregas/t1': { a: { u: { texto: 'oi', enviadaEm: 1 } } }, 'rascunhosPub/p': { r: { ...pub, turmaId: 't1' } },
  });
  const contar = (e) => ['turmas', 'turmasExcluidas', 'alunos', 'publicacoes', 'aulas', 'entregas'].map((k) => e[k].length);
  assert.deepEqual(contar(montarEstado(prof(), 'p')), [1, 0, 1, 2, 1, 1]);
  assert.deepEqual(contar(montarEstado(prof({ excluidaEm: 5 }), 'p')), [0, 1, 0, 0, 0, 0]);
  assert.ok(caminhos(prof({ excluidaEm: 5 }), 'p').includes('turmas/t1'));
  assert.equal(caminhos(prof({ excluidaEm: 5 }), 'p').includes('entregas/t1'), false);
  const aluno = (x) => ({ 'admins/a': null, 'liberados/a': null, 'usuarios/a': { turmaId: 't1', professorId: 'p' }, 'turmas/t1': t(x) });
  assert.equal(papelDe(aluno(), 'a'), 'aluno');
  assert.equal(papelDe(aluno({ excluidaEm: 5 }), 'a'), 'semTurma');
  assert.ok(caminhos(aluno({ excluidaEm: 5 }), 'a').includes('turmas/t1')); // continua ouvindo, para voltar sozinho
  assert.equal(montarAdmin({ liberados: { p: true }, turmas: { t1: t({ excluidaEm: 5 }) } }).total.turmas, 0);
});

test('painel junta turmas e números por professor', () => {
  // Código de exemplo da documentação do Firebase.
  assert.equal(new Date(quandoDoId('-JhLeOlGIEjaIOFHR0xd')).getUTCFullYear(), 2015);
  assert.equal(quandoDoId('t1'), null);
  const t = (professorId, nome) => ({ professorId, nome, dia: 1, horario: '19:00', codigo: 'AAA-222' });
  const x = montarAdmin({
    liberados: { p: true, semPerfil: true },
    pedidos: { p: { nome: 'Velho', email: 'p@x.com', em: 1 }, novo: { nome: 'Novo', email: 'n@x.com', em: 2 } },
    perfis: { p: { nome: 'Paula' }, b: { nome: 'Beto' } },
    turmas: { t1: t('p', 'A2'), t2: t('p', 'A1'), t3: t('b', 'B1') },
    alunos: { t1: { a: {}, c: {} }, t3: { d: {} } },
    publicacoes: { t1: { x: { tipo: 'atividade', titulo: 'Um', criadaEm: 10 }, y: { tipo: 'material', titulo: 'Dois', criadaEm: 20 } } },
    aulas: { t2: { z: { inicio: 1, minutos: 60 } } },
  });
  const de = (id) => x.professores.find((p) => p.id === id);
  assert.deepEqual(de('p').total, { turmas: 2, alunos: 2, atividades: 1, materiais: 1, aulas: 1 });
  assert.equal(de('p').nome, 'Paula');
  assert.equal(de('p').ultima, 20);
  assert.deepEqual(['p', 'b', 'novo', 'semPerfil'].map((i) => de(i).situacao), ['liberado', 'bloqueado', 'esperando', 'liberado']);
  assert.deepEqual(x.total, { professores: 2, turmas: 3, alunos: 3, atividades: 1, materiais: 1, aulas: 1 });
  assert.equal(x.novidades[0].titulo, 'Dois');
  assert.deepEqual(montarAdmin({}).professores, []);
  const c = montarAdmin({ perfis: { p: { nome: 'Paula' } }, convitesProfessor: { a: { criadoEm: 1, expiraEm: 50 }, b: { criadoEm: 2, expiraEm: 200 }, c: { criadoEm: 3, expiraEm: 50, usadoPor: 'p', usadoEm: 9 } } }, 100).convites;
  assert.deepEqual(c.map((y) => [y.id, y.situacao, y.professor]), [['c', 'usado', 'Paula'], ['b', 'aberto', null], ['a', 'vencido', null]]);
});

test('evento da agenda leva o nome certo para cada lado', () => {
  const alunos = [{ id: 'ana', nome: 'Ana' }, { id: 'bia', nome: 'Bia' }];
  const base = { id: 'x', inicio: agora, minutos: 60, assunto: 'Ser y estar', meet: 'exemplo', turmaId: 'a2' };
  const lado = (aula, professor, turma = { nome: 'A2' }) => eventoDaAula({ aula, turma, alunos, comoChamam: 'Profe Lucía', professor });
  assert.equal(lado(base, true).titulo, 'Aula: A2');
  assert.match(lado(base, true).detalhes, /Alunos: Ana, Bia/);
  assert.doesNotMatch(lado(base, false).detalhes, /Ana|Bia/);
  assert.equal(lado(base, true).meet, '');
  assert.equal(lado(base, true, { nome: 'Bia', individual: true }).titulo, 'Aula com Bia');
  assert.doesNotMatch(lado(base, true, { nome: 'Bia', individual: true }).detalhes, /Aluno/);
  assert.equal(lado(base, false, { nome: 'Aula individual', individual: true }).titulo, 'Aula com Profe Lucía');
});

test('sequência para quando falta uma semana ou muda o horário', () => {
  const s = 7 * 86_400_000;
  const a = (n, resto) => ({ inicio: agora + n * s, minutos: 60, turmaId: 'a2', meet: '', ...resto });
  const aulas = [a(0), a(1), a(2, { turmaId: 'b1' }), a(3)];
  assert.equal(seguidas(aulas, aulas[0]).length, 2);
  assert.equal(seguidas(aulas, aulas[3]).length, 1);
  assert.deepEqual(emSequencias(aulas).map((g) => g.map((x) => aulas.indexOf(x))), [[0, 1], [2], [3]]);
});

test('arquivo da agenda: várias aulas vão e voltam pelo endereço, com acentos, vírgulas e linhas curtas', () => {
  const ev = { id: '-Oab_1', titulo: 'Aula com José, o "Zé"', inicio: Date.UTC(2027, 0, 5, 22), minutos: 90, detalhes: `Tema; ${'ñ'.repeat(80)}\nfim`, meet: 'https://meet.google.com/abc-defg-hij' };
  const dois = [ev, { ...ev, id: 'x', inicio: ev.inicio + 7 * 86_400_000 }, { id: 'y', titulo: 'Aula: A2', inicio: ev.inicio, minutos: 30, detalhes: '', meet: '' }];
  assert.deepEqual(lerEventos(new URL(linkArquivo(dois), 'http://x').searchParams), dois);
  const ics = arquivoAgenda(dois);
  for (const l of ics.split('\r\n')) assert.ok(new TextEncoder().encode(l).length <= 75);
  const inteiro = ics.replaceAll('\r\n ', '');
  assert.equal(inteiro.match(/BEGIN:VEVENT/g).length, 3);
  assert.equal(inteiro.match(/BEGIN:VCALENDAR/g).length, 1);
  assert.deepEqual(inteiro.match(/UID:.*/g).map((x) => x.trim()), ['UID:-Oab_1@taskfull', 'UID:x@taskfull', 'UID:y@taskfull']);
  assert.match(inteiro, /DTSTART:20270105T220000Z\r\nDTEND:20270105T233000Z\r\n/);
  assert.match(inteiro, /SUMMARY:Aula com José\\, o "Zé"/);
  assert.match(inteiro, /DESCRIPTION:Tema\\; ñ+\\nfim\\nChamada/);
  assert.match(responderAgenda(linkArquivo(dois)).headers.get('content-type'), /text\/calendar/);
});

test('endereço da agenda recusa dados estranhos e não deixa criar linhas novas', () => {
  const ev = { id: 'x', titulo: 'Aula: A2', inicio: Date.UTC(2027, 0, 5), minutos: 60, detalhes: '', meet: '' };
  const ler = (d) => lerEventos(new URL(linkArquivo([ev, { ...ev, ...d }]), 'http://x').searchParams);
  for (const d of [{ titulo: 'Seu banco' }, { minutos: 0 }, { inicio: NaN }, { id: 'a\r\nB:1' }, { id: '' }]) assert.equal(ler(d), null);
  assert.equal(ler({ meet: 'https://golpe.com' })[1].meet, '');
  assert.doesNotMatch(arquivoAgenda(ler({ titulo: 'Aula: A2\r\nATTACH:x', detalhes: 'a\r\nATTACH:x' })), /^ATTACH/m);
  assert.equal(responderAgenda('/api/agenda').status, 400);
});

test('muitas aulas: o endereço não passa do limite', () => {
  const evs = Array.from({ length: 600 }, (_, i) => ({ id: `-OabcdefghijklmnO${i}`, titulo: `Aula com Aluno ${i % 20}`, inicio: agora + i * 3_600_000, minutos: 60, detalhes: '', meet: '' }));
  const n = quantasCabem(evs);
  assert.ok(n > 100 && n < 600);
  assert.ok(linkArquivo(evs.slice(0, n)).length <= 8000);
  assert.equal(quantasCabem(evs.slice(0, 30)), 30);
});

test('salvar todas: separa nova, já salva, cancelada e o que é preciso apagar', () => {
  const a = (id, dias, resto) => ({ id, turmaId: 'm', inicio: agora + dias * 86_400_000, minutos: 60, meet: '', ...resto });
  const guardada = (dias, resto) => ({ inicio: agora + dias * 86_400_000, minutos: 60, turmaId: 'm', ...resto });
  const aulas = [a('nova', 1), a('igual', 2), a('mudou', 4), a('folga', 5, { semAula: { tipo: 'folga' } }), a('folgaNova', 6, { semAula: { tipo: 'folga' } }), a('passou', -3), a('outra', 1, { turmaId: 'z' })];
  const c = conciliar(aulas, { igual: guardada(2), mudou: guardada(3), folga: guardada(5), sumiu: guardada(7), velha: guardada(-9), deOutra: guardada(7, { turmaId: 'z' }) }, ['m'], agora);
  assert.deepEqual(c.novas.map((x) => x.id), ['nova', 'mudou']);
  assert.deepEqual(c.salvas.map((x) => x.id), ['igual']);
  assert.deepEqual(c.canceladas.map((x) => x.id), ['folga', 'folgaNova']);
  assert.deepEqual(c.apagar.map((x) => [x.id, x.motivo]), [['mudou', 'mudou'], ['folga', 'cancelada'], ['sumiu', 'desmarcada']]);
  assert.equal(c.apagar[0].inicio, agora + 3 * 86_400_000);
});

test('lousa: desenho vai e volta do banco, e a borracha só pega o que encosta', () => {
  const ps = lerPontos(escreverPontos([[1.4, 2.6], [100, 3]]));
  assert.deepEqual(ps, [[1, 3], [100, 3]]);
  assert.ok(encosta(ps, [50, 8], 6));
  assert.ok(!encosta(ps, [50, 30], 6));
  assert.ok(encosta([[5, 5]], [6, 6], 6));
  assert.match(curva([[1, 1]]), /^M1 1h/);
  assert.equal(curva([[0, 0], [10, 10], [20, 0]]), 'M0 0Q10 10 15 5L20 0');
});

test('lousa: anotações em ordem de leitura, lugar livre embaixo de tudo e lousa do dia', () => {
  const textos = { b: { x: 0, y: 200, texto: 'dois', tam: 'm' }, a: { x: 0, y: 10, texto: 'um ', tam: 'm' } };
  assert.equal(anotacoes({ textos }), 'um\ndois');
  assert.equal(anotacoes({}), '');
  assert.equal(fundo(null, null), 0);
  assert.ok(fundo(textos, null) >= 239);
  assert.equal(fundo(textos, { i: { tipo: 'imagem', y: 300, h: 200 }, r: { tipo: 'caneta', pontos: '0,10 5,400' } }), 500);
  const lousas = { velha: { criadaEm: agora - 86_400_000 }, hoje: { criadaEm: agora - 1000 } };
  assert.equal(lousaDeHoje(lousas, agora).id, 'hoje');
  assert.equal(lousaDeHoje({ velha: lousas.velha }, agora), undefined);
});

test('busca no Google leva acentos certos, e as guias de espanhol só aparecem para espanhol', () => {
  assert.equal(linkGoogle('pesquisa', ' ¿qué  tal? & más '), `https://www.google.com/search?q=${encodeURIComponent('¿qué tal? & más')}`);
  assert.match(linkGoogle('traduzir', 'hola', 'es-ES'), /tl=pt/);
  assert.ok(guiasProntas('es-ES').length > 5);
  assert.deepEqual(guiasProntas('fr-FR').map((g) => g.id), ['modelos']);
});

test('usuário feito do nome, sem acento e sempre válido', () => {
  assert.equal(usuarioPara('María José', 'Núñez Díaz'), 'maria.nunez');
  assert.equal(usuarioPara('Ana', 'Lima', 1), 'ana.lima2');
  assert.equal(usuarioPara('美咲', '田中'), 'aluno.aluno');
  for (const [n, s] of [['Bartholomeuzinho', 'Vasconcelosdeoliveira'], ["D'Ávila", 'O-Neil'], ['', '']]) assert.ok(emailDoLogin(usuarioPara(n, s, 70000)));
});

test('aluno cadastrado: espaço individual, turma opcional e senha refeita', () => {
  const F = '-F';
  const base = (x) => ({ 'admins/u': null, 'liberados/u': null, 'usuarios/u': { alunoId: F, turmaId: F, professorId: 'p' }, [`acessos/${F}`]: 'u', [`turmas/${F}`]: { professorId: 'p', nome: 'Marina', codigo: 'x', individual: true, ...x }, [`alunos/${F}/${F}`]: { nome: 'Marina Silva', usuario: 'marina.silva' } });
  assert.equal(papelDe(base(), 'u'), 'aluno');
  assert.equal(caminhos(base(), 'u').some((c) => c.endsWith('/t1')), false);
  const comTurma = { ...base({ grupo: 't1' }), 'turmas/t1': { professorId: 'p', nome: 'A2', dia: 1, horario: '19:00', codigo: 'y' }, [`alunos/t1/${F}`]: { ficha: true }, 'aulas/t1': { a: { inicio: 1, minutos: 60 } }, [`aulas/${F}`]: { b: { inicio: 2, minutos: 60 } } };
  assert.ok(caminhos(comTurma, 'u').includes(`entregas/t1/${F}`));
  const e = montarEstado(comTurma, 'u');
  assert.equal(e.alunoAtual, F);
  assert.deepEqual([e.turmas.length, e.aulas.length, e.alunos.map((a) => a.nome).join()], [2, 2, 'Marina Silva,Marina Silva']);
  const trocado = { ...comTurma, [`acessos/${F}`]: null };
  assert.equal(papelDe(trocado, 'u'), 'semTurma');
  assert.equal(acessoTrocado(trocado, 'u'), true);
  assert.equal(caminhos(trocado, 'u').some((c) => c.startsWith('entregas')), false);
  assert.equal(acessoTrocado({ 'usuarios/a': { turmaId: 't1' } }, 'a'), false);
  // No painel, quem tem espaço individual e turma conta como um aluno e uma turma.
  const x = montarAdmin({ liberados: { p: true }, turmas: { t1: comTurma['turmas/t1'], [F]: comTurma[`turmas/${F}`] }, alunos: { t1: { [F]: {} }, [F]: { [F]: {} } } });
  assert.deepEqual([x.total.turmas, x.total.alunos, x.professores[0].turmas.length], [1, 1, 1]);
});

test('aula experimental: não conta como aluno até fechar, e quem não fecha fica arquivado', () => {
  const turma = (id, x) => ({ id, nome: id, codigo: id, individual: true, ...x });
  const base = (lista, aulas = []) => semExcluidas({ turmas: lista, alunos: lista.map((t) => ({ id: t.id, nome: t.nome, turmaId: t.id })), aulas, publicacoes: [], entregas: [] });
  const aula = (turmaId, dias, x) => ({ id: `${turmaId}${dias}`, turmaId, inicio: agora + dias * 86_400_000, minutos: 60, ...x });
  const e = base([turma('Ana'), turma('Bia', { experimental: true }), turma('Caio', { experimental: true }), turma('Davi', { experimental: true }), turma('Eva', { experimental: true, excluidaEm: 1 })],
    [aula('Bia', 3), aula('Caio', -1), aula('Davi', 1, { semAula: { tipo: 'folga' } }), aula('Eva', 2)]);
  assert.deepEqual(todosAlunos(e).map((a) => a.nome), ['Ana']);
  assert.deepEqual(experimentais(e, agora).map((x) => [x.ficha.nome, x.fase]), [['Caio', 'decidir'], ['Bia', 'marcada'], ['Davi', 'semAula']]);
  assert.deepEqual(arquivados(e).map((t) => t.nome), ['Eva']);
  assert.equal(e.aulas.some((a) => a.turmaId === 'Eva'), false);
  assert.deepEqual(todosAlunos(base([turma('Bia', { experimental: null })])).map((a) => a.nome), ['Bia']);
  const x = montarAdmin({ liberados: { p: true }, turmas: { '-F': { professorId: 'p', ...turma('Bia', { experimental: true }) } }, alunos: { '-F': { '-F': {} } } });
  assert.equal(x.total.alunos, 0);
});

test('convite da aula experimental leva o horário, a chamada e o link', () => {
  const m = mensagemExperimental({ nome: 'Bia Lima', professor: 'Profe', aula: { inicio: agora }, meet: 'https://meet.google.com/abc-defg-hij', link: 'https://x/acesso/1' });
  for (const t of [/^Oi, Bia! Aqui é Profe\./, /experimental é quinta.*às 17:00/, /meet\.google/, /acesso\/1$/]) assert.match(m, t);
  assert.doesNotMatch(mensagemExperimental({ nome: 'Bia', professor: 'P', aula: false, meet: 'https://meet', link: 'l' }), /chamada|undefined|false/);
  const ev = (professor) => eventoDaAula({ aula: { id: 'a', inicio: agora, minutos: 60, meet: '' }, turma: { nome: 'Bia', individual: true, experimental: true }, comoChamam: 'Profe', professor });
  assert.equal(ev(true).titulo, 'Aula com Bia (experimental)');
  assert.ok(lerEventos(new URL(linkArquivo([ev(false)]), 'http://x').searchParams));
});

test('link do aluno leva só os próximos horários', () => {
  const aulas = Array.from({ length: 12 }, (_, i) => ({ id: `a${i}`, inicio: agora + (i - 1) * 86_400_000, minutos: 60, meet: 'segredo' }));
  const c = aulasDoConvite(aulas, agora);
  assert.equal(Object.keys(c).length, 10);
  assert.equal(c.a0, undefined);
  assert.deepEqual(Object.keys(c.a1), ['inicio', 'minutos']);
  assert.equal(aulasDoConvite([], agora), null);
});

test('arquivos: aceita documentos, recusa programas, páginas, vazios e grandes demais', () => {
  for (const name of ['Prova.DOCX', 'a.pdf', 'lista de verbos.xlsx', 'foto.jpeg']) assert.equal(recusaArquivo({ name, size: 10 }), null, name);
  for (const name of ['a.exe', 'a.html', 'a.svg', 'docx', 'a.docx.js']) assert.match(recusaArquivo({ name, size: 10 }), /tipo aceito/, name);
  assert.match(recusaArquivo({ name: 'a.pdf', size: 0 }), /vazio/);
  assert.equal(recusaArquivo({ name: 'a.pdf', size: LIMITE_ARQUIVO }), null);
  assert.match(recusaArquivo({ name: 'a.pdf', size: LIMITE_ARQUIVO + 1 }), /Google Drive/);
  assert.equal(rotuloArquivo('Prova.DOCX'), 'Word');
  assert.equal(tipoArquivo('a.html'), 'application/octet-stream');
  assert.equal(tamanhoArquivo(1.5 * 1024 * 1024), '1,5 MB');
  assert.equal(nomeCurto(`${'a'.repeat(200)}.docx`).length, 120);
  assert.ok(nomeCurto(`${'a'.repeat(200)}.docx`).endsWith('.docx'));
});

test('só apaga o arquivo que nenhuma outra publicação usa', () => {
  assert.deepEqual(semUso(['x', 'y'], [{ anexos: [{ id: 'x' }] }, {}, { anexos: { 0: { id: 'z' } } }]), ['y']);
});

test('fotos: cada lado ouve só as que pode ver', () => {
  const prof = { 'liberados/p': true, 'professorTurmas/p': { t1: true }, 'turmas/t1': { nome: 'A' }, 'alunos/t1': { a: { nome: 'Ana' } }, 'fotos/p': 'FP', 'fotos/a': 'FA' };
  assert.deepEqual(caminhos(prof, 'p').filter((c) => c.startsWith('fotos/')), ['fotos/p', 'fotos/a']);
  const e = montarEstado(prof, 'p');
  assert.equal(e.ajustes.foto, 'FP');
  assert.equal(e.alunos[0].foto, 'FA');
  const aluno = { 'liberados/a': null, 'usuarios/a': { turmaId: 't1', professorId: 'p' } };
  assert.deepEqual(caminhos(aluno, 'a').filter((c) => c.startsWith('fotos/')), ['fotos/a', 'fotos/p']);
});

test('frases da lousa: cada uma tem chave própria e fixa, e aparece até ser desligada', () => {
  const chaves = guiasProntas('es-ES').flatMap((g) => g.partes.map((p) => p.chave));
  assert.equal(new Set(chaves).size, chaves.length);
  assert.ok(chaves.every((c) => /^[a-z-]+_\d+$/.test(c)));
  // A chave não muda quando uma parte é só de espanhol.
  assert.equal(guiasProntas('fr-FR')[0].partes.at(-1).chave, guiasProntas('es-ES')[0].partes.at(-1).chave);
  assert.equal(aparece({}, 'presente_0'), true);
  assert.equal(aparece({ presente_0: false }, 'presente_0'), false);
  assert.equal(aparece({}, chaveAtividade('x')), false);
});

test('frase pronta editada troca o original e não vira uma guia a mais', () => {
  const salvas = { presente_0: { nome: 'Meu -ar', texto: 'yo canto' }, abc: { nome: 'Cores', texto: 'rojo' } };
  const partes = guiasProntas('es-ES', salvas).find((g) => g.id === 'presente').partes;
  assert.deepEqual([partes[0].titulo, partes[0].texto, partes[0].chave, partes[0].editada], ['Meu -ar', 'yo canto', 'presente_0', true]);
  assert.equal(partes[1].editada, undefined);
  assert.deepEqual(guiasCriadas(salvas).map((g) => g.id), ['abc']);
  // O banco só aceita título de até 30 letras: sem isso, editar só o texto falharia.
  assert.ok(guiasProntas('es-ES').every((g) => g.partes.every((p) => p.titulo.length <= 30)));
});

test('atividade na lousa não mostra a resposta', () => {
  const conteudo = 'Tengo un perro y la casa.';
  const l = (k, ini, fim, tipo, resposta, opcoes = []) => ({ k, ini, fim, tipo, resposta, opcoes });
  assert.equal(comEspacos(conteudo, [l('l2', 17, 19, 'escolher', 'la', ['el']), l('l1', 6, 8, 'escrever', 'un'), l('l3', 9, 14, 'destaque', '')]), 'Tengo ____ perro y ____ (el / la) casa.');
});

test('material guardado não some por não ter turma, e só vem para a professora', () => {
  const raw = { 'liberados/p': true, 'materiais/p': { m: { tipo: 'material', titulo: 'Um', criadaEm: 1, anexos: { 0: { id: 'x', nome: 'a.pdf', tamanho: 1 } } } }, 'lousaMostra/p': { a_0: false } };
  const e = montarEstado(raw, 'p');
  assert.deepEqual([e.guardados.length, e.guardados[0].status, e.guardados[0].anexos.length, e.publicacoes.length], [1, 'guardado', 1, 0]);
  assert.deepEqual(e.lousaMostra, { a_0: false });
  assert.ok(caminhos(raw, 'p').includes('materiais/p'));
});

test('nome da página: sugere pelo primeiro nome e cabe no limite', () => {
  assert.equal(sugerirEspaco(' Lucía Pérez '), 'Espaço de Lucía');
  assert.equal(sugerirEspaco('Maximilianofernando'), '');
  assert.ok(semNomeProprio(montarEstado({ 'liberados/p': true, 'perfis/p': null }, 'p').ajustes));
  assert.ok(!semNomeProprio({ espaco: 'Espaço de Lucía' }));
});

test('recorte da foto: nunca sai da imagem e aproxima no ponto escolhido', () => {
  const img = { w: 1200, h: 1800 };
  const r = recorteInicial(img);
  assert.deepEqual(r, { zoom: 1, x: 600, y: 780 });
  assert.equal(mover(img, r, 0, 5).y, 600);
  assert.equal(mover(img, r, 0, -5).y, 1200);
  assert.equal(encaixar(img, { ...r, zoom: 99 }).zoom, 4);
  // O ponto embaixo do dedo continua no mesmo lugar do quadro.
  const noQuadro = (q, px) => q.x + (px - 0.5) * ladoDo(img, q.zoom);
  const z = aproximar(img, r, 2, 0.3, 0.6);
  assert.ok(Math.abs(noQuadro(z, 0.3) - noQuadro(r, 0.3)) < 1e-9);
  assert.equal(aproximar(img, aproximar(img, r, 4, 0, 0), 1).x, 600);
});

test('busca ignora acento, maiúscula e ordem', () => {
  for (const b of ['', 'JOAO', 'silva jo', 'terca']) assert.ok(combina(b, 'João Silva', 'Terça'), b);
  assert.equal(combina('joao souza', 'João Silva'), false);
});

test('dias de aula: horário da turma e aulas marcadas, sem repetir, de segunda a domingo', () => {
  const t = (dia, h) => proximoDiaSemana(agora, dia, h);
  const aula = (id, turmaId, inicio, x) => ({ id, turmaId, inicio, minutos: 60, ...x });
  const e = { turmas: [{ id: 't', dia: 2, horario: '19:00' }, { id: '-f', individual: true, grupo: 't' }], aulas: [
    aula('1', 't', t(2, '19:00')), aula('2', '-f', t(0, '09:00')), aula('3', '-f', t(1, '08:00')), aula('4', '-f', t(5, '08:00'), { semAula: { tipo: 'folga' } }), aula('5', '-f', t(3, '08:00') + 40 * 86_400_000), aula('6', 'x', t(4, '08:00')),
  ] };
  assert.deepEqual(diasDeAula(e, ['-f', 't'], agora), [{ dia: 1, horario: '08:00' }, { dia: 2, horario: '19:00' }, { dia: 0, horario: '09:00' }]);
});

test('aluno bloqueado sai do lado do aluno e para de ouvir a turma; a professora continua vendo que ele já tinha entrado', () => {
  const F = '-Ficha';
  for (const [usuario, onde] of [[{ turmaId: 't', professorId: 'p' }, 'bloqueados/t/u'], [{ turmaId: F, alunoId: F, professorId: 'p' }, `bloqueados/${F}/${F}`]]) {
    const raw = { 'admins/u': null, 'liberados/u': null, 'usuarios/u': usuario, [`acessos/${F}`]: 'u' };
    assert.equal(papelDe(raw, 'u'), 'aluno');
    assert.ok(caminhos(raw, 'u').includes(onde));
    raw[onde] = true;
    assert.ok(estaBloqueado(raw, 'u'));
    assert.equal(papelDe(raw, 'u'), 'semTurma');
    assert.deepEqual(caminhos(raw, 'u').slice(3), [onde]);
  }
  const e = montarEstado({ 'liberados/p': true, 'professorTurmas/p': { [F]: true }, [`turmas/${F}`]: { nome: 'M', individual: true, professorId: 'p' }, [`alunos/${F}`]: { [F]: { nome: 'M' } }, [`bloqueados/${F}`]: { [F]: 'u' }, [`ultimosAcessos/${F}`]: { [F]: 7 } }, 'p');
  assert.equal(e.turmas[0].entrou, true);
  assert.deepEqual([e.alunos[0].bloqueado, e.alunos[0].ultimoAcesso], [true, 7]);
});

test('o horário digitado vira HH:MM, e o que está pela metade não vira nada', () => {
  assert.deepEqual(['7', '19:30', '1930', '730', '19h30', '19h', ' 9.05 ', '00:00'].map(lerHora), ['07:00', '19:30', '19:30', '07:30', '19:30', '19:00', '09:05', '00:00']);
  assert.deepEqual(['', '24', '19:60', '193', '19:3', 'abc', '19300'].map(lerHora), Array(7).fill(null));
});
