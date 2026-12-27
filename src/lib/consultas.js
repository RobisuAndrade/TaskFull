// Perguntas que as telas fazem aos dados. Sem React, para dar para testar.
export const alunosDa = (e, turmaId) => e.alunos.filter((a) => a.turmaId === turmaId).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
export const publicadasDa = (e, turmaId) => e.publicacoes.filter((p) => p.turmaId === turmaId && p.status === 'publicada');
export const entregaDe = (e, pubId, alunoId) => e.entregas.find((x) => x.pubId === pubId && x.alunoId === alunoId);
export const correcaoDe = (e, entregaId) => { const c = e.correcoes[entregaId]; return c?.devolvidaEm ? c : null; };
export const paraCorrigir = (e) => e.entregas.filter((x) => !correcaoDe(e, x.id)).sort((a, b) => b.enviadaEm - a.enviadaEm);
export const faltamEntregar = (e, pub) => alunosDa(e, pub.turmaId).filter((a) => !entregaDe(e, pub.id, a.id));
export const ultimaAtividade = (e, turmaId) => publicadasDa(e, turmaId).filter((p) => p.tipo === 'atividade').sort((a, b) => b.criadaEm - a.criadaEm)[0];
export const aindaVai = (aula, agora = Date.now()) => aula.inicio + aula.minutos * 60_000 > agora;
export const proximasAulas = (e, agora, turmaId) =>
  e.aulas.filter((a) => aindaVai(a, agora) && (!turmaId || a.turmaId === turmaId)).sort((a, b) => a.inicio - b.inicio);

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
