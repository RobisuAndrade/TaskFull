// Perguntas que as telas fazem aos dados. Sem React, para dar para testar.
import { DIA, hora } from './datas.js';

// Cada aluno cadastrado tem um espaço individual, que funciona como uma turma só dele.
export const gruposDe = (e) => e.turmas.filter((t) => !t.individual);
export const fichasDe = (e) => e.turmas.filter((t) => t.individual);
export const casaDaTurma = (turma) => `/professor/${turma?.individual ? 'alunos' : 'turmas'}/${turma?.id}`;
export const turmasDoAluno = (e, alunoId) => e.turmas.filter((t) => e.alunos.some((a) => a.id === alunoId && a.turmaId === t.id));
export const alunosDa = (e, turmaId) => e.alunos.filter((a) => a.turmaId === turmaId).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
// Quando este aluno ou turma costuma ter aula: o horário fixo da turma e o que está marcado nas próximas quatro semanas.
// Vem de segunda a domingo, sem repetir o mesmo dia e horário.
export function diasDeAula(e, turmaIds, agora = Date.now()) {
  const vistos = new Map();
  const por = (dia, horario) => vistos.set(`${(dia + 6) % 7} ${horario}`, { dia, horario });
  for (const t of gruposDe(e)) if (turmaIds.includes(t.id)) por(t.dia, t.horario);
  for (const a of proximasAulas(e, agora, turmaIds)) if (a.inicio < agora + 28 * DIA) por(new Date(a.inicio).getDay(), hora(a.inicio));
  return [...vistos].sort(([a], [b]) => a.localeCompare(b)).map(([, x]) => x);
}
// Cada pessoa uma vez só: quem foi cadastrado e quem entrou pelo link da turma.
export function todosAlunos(e) {
  const de = (id) => { const { foto, email = '', usuario = '', bloqueado = false, ultimoAcesso = null } = e.alunos.find((a) => a.id === id) ?? {}; return { foto, email, usuario, bloqueado, ultimoAcesso }; };
  // Quem está em aula experimental ainda não é aluno: fica só na tela Experimentais.
  const fichas = fichasDe(e).map((t) => ({ id: t.id, nome: t.nome, ...de(t.id), turmaIds: [t.id, t.grupo].filter(Boolean), para: `/professor/alunos/${t.id}`, turma: gruposDe(e).find((g) => g.id === t.grupo)?.nome, esperando: !t.entrou, experimental: t.experimental }));
  const daTurma = e.alunos.filter((a) => !fichas.some((f) => f.id === a.id)).map((a) => ({ id: a.id, nome: a.nome, ...de(a.id), turmaIds: [a.turmaId], para: `/professor/alunos/${a.id}`, turma: e.turmas.find((t) => t.id === a.turmaId)?.nome, peloLink: true }));
  return [...fichas.filter((f) => !f.experimental), ...daTurma].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
}
export const publicadasDa = (e, turmaId) => e.publicacoes.filter((p) => p.turmaId === turmaId && p.status === 'publicada');
export const entregaDe = (e, pubId, alunoId) => e.entregas.find((x) => x.pubId === pubId && x.alunoId === alunoId);
export const correcaoDe = (e, entregaId) => { const c = e.correcoes[entregaId]; return c?.devolvidaEm ? c : null; };
export const paraCorrigir = (e) => e.entregas.filter((x) => !correcaoDe(e, x.id)).sort((a, b) => b.enviadaEm - a.enviadaEm);
// Uma atividade pode ser para a turma toda ou só para um aluno dela (pub.para).
export const ehPara = (pub, alunoId) => !pub.para || pub.para === alunoId;
export const alunosDaPub = (e, pub) => alunosDa(e, pub.turmaId).filter((a) => ehPara(pub, a.id));
export const faltamEntregar = (e, pub) => alunosDaPub(e, pub).filter((a) => !entregaDe(e, pub.id, a.id));
export const ultimaAtividade = (e, turmaId) => publicadasDa(e, turmaId).filter((p) => p.tipo === 'atividade' && !p.para).sort((a, b) => b.criadaEm - a.criadaEm)[0];
export const aindaVai = (aula, agora = Date.now()) => aula.inicio + aula.minutos * 60_000 > agora;
// A aula cancelada por folga ou imprevisto continua na agenda, mas não é mais a próxima.
export const vaiTer = (aula, agora = Date.now()) => aindaVai(aula, agora) && !aula.semAula;
// turmaId: um código, uma lista deles, ou nada para todas.
export const proximasAulas = (e, agora, turmaId) =>
  e.aulas.filter((a) => vaiTer(a, agora) && (!turmaId || [turmaId].flat().includes(a.turmaId))).sort((a, b) => a.inicio - b.inicio);

// Turma excluída fica guardada no banco, para poder voltar. As telas não veem nada dela, só o nome em turmasExcluidas.
export function semExcluidas(e) {
  const turmas = e.turmas.filter((t) => !t.excluidaEm);
  const vale = new Set(turmas.map((t) => t.id));
  const daTurma = (x) => vale.has(x.turmaId);
  const publicacoes = e.publicacoes.filter(daTurma);
  const pubs = new Set(publicacoes.map((p) => p.id));
  return {
    ...e, turmas, publicacoes, alunos: e.alunos.filter(daTurma), aulas: e.aulas.filter(daTurma), entregas: e.entregas.filter((x) => pubs.has(x.pubId)),
    turmasExcluidas: e.turmas.filter((t) => t.excluidaEm).sort((a, b) => b.excluidaEm - a.excluidaEm),
  };
}

export function porTema(publicacoes) {
  const grupos = new Map();
  for (const p of [...publicacoes].sort((a, b) => b.criadaEm - a.criadaEm)) {
    const tema = p.tema || 'Geral';
    if (!grupos.has(tema)) grupos.set(tema, []);
    grupos.get(tema).push(p);
  }
  return [...grupos];
}

export function media(e, alunoId) {
  const notas = e.entregas.filter((x) => x.alunoId === alunoId).map((x) => correcaoDe(e, x.id)?.nota).filter((n) => typeof n === 'number');
  return notas.length ? notas.reduce((a, b) => a + b, 0) / notas.length : null;
}

export function situacao(e, pub, alunoId, agora) {
  const entrega = entregaDe(e, pub.id, alunoId);
  if (!entrega) return pub.prazo && pub.prazo < agora ? 'atrasada' : 'pendente';
  return correcaoDe(e, entrega.id) ? 'corrigida' : 'entregue';
}
