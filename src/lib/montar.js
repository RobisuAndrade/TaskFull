// Transforma o que vem do banco no formato que as telas usam. Sem Firebase, para dar para testar.
import { semExcluidas, vaiTer } from './consultas.js';
import { PARTES_ADMIN } from './admin.js';

export const AJUSTES_PADRAO = { nome: 'Professor', comoChamam: 'Professor', email: '', espaco: 'TaskFull', idioma: 'es-ES', cor: 'azul' };
// O professor ainda não deu nome à página: os alunos veem o nome do site.
export const semNomeProprio = (ajustes) => ajustes.espaco === AJUSTES_PADRAO.espaco;
export const sugerirEspaco = (nome) => {
  const s = `Espaço de ${nome.trim().split(/\s+/)[0]}`;
  return s.length <= 24 ? s : '';
};
export const VAZIO = { ajustes: AJUSTES_PADRAO, alunoAtual: null, turmas: [], turmasExcluidas: [], alunos: [], publicacoes: [], entregas: [], correcoes: {}, aulas: [], rascunhos: {}, lembretes: [], modelos: [], gabaritos: {}, andamento: {}, financeiro: {}, guardados: [], lousaMostra: {}, folgas: [], contatos: {}, horarios: [], google: { cofre: '', email: '', agendaId: '', aulas: {} } };

const lista = (o) => Object.entries(o ?? {});

// Quem o professor cadastrou tem um código próprio (alunoId), que continua o mesmo quando a senha é refeita.
// Quem entrou pelo link da turma usa o código da conta.
export const alunoIdDe = (raw, uid) => raw[`usuarios/${uid}`]?.alunoId ?? uid;
const temAcesso = (raw, uid) => { const id = alunoIdDe(raw, uid); return id === uid || raw[`acessos/${id}`] === uid; };
// A conta é de aluno, mas o professor liberou uma senha nova e ela deixou de valer.
export const acessoTrocado = (raw, uid) => Boolean(raw[`usuarios/${uid}`]) && !temAcesso(raw, uid);
// O professor bloqueou: o banco recusa tudo a esta conta até ele desbloquear.
const ondeBloqueio = (raw, uid) => `bloqueados/${raw[`usuarios/${uid}`]?.turmaId}/${alunoIdDe(raw, uid)}`;
export const estaBloqueado = (raw, uid) => Boolean(raw[`usuarios/${uid}`] && raw[ondeBloqueio(raw, uid)]);
// O aluno pode estar no espaço individual dele e, ao mesmo tempo, em uma turma.
const turmasDoAluno = (raw, uid) => {
  const t = raw[`usuarios/${uid}`].turmaId;
  const x = raw[`turmas/${t}`];
  return x?.grupo && !x.excluidaEm ? [t, x.grupo] : [t];
};

// Os próximos horários vão copiados no link do aluno, para ele ver antes de ter conta.
export const aulasDoConvite = (aulas, agora = Date.now()) => {
  const proximas = aulas.filter((a) => vaiTer(a, agora)).sort((a, b) => a.inicio - b.inicio).slice(0, 10);
  return proximas.length ? Object.fromEntries(proximas.map((a) => [a.id, { inicio: a.inicio, minutos: a.minutos }])) : null;
};

// Quais pedaços do banco esta pessoa precisa ouvir. A lista cresce conforme as respostas chegam.
export function caminhos(raw, uid) {
  const c = [`admins/${uid}`, `liberados/${uid}`, `usuarios/${uid}`];
  if (raw[`admins/${uid}`] === true) return [c[0], ...PARTES_ADMIN];
  if (raw[`liberados/${uid}`] === true) {
    c.push(`perfis/${uid}`, `professorTurmas/${uid}`, `rascunhosPub/${uid}`, `modelos/${uid}`, `financeiro/${uid}`, `fotos/${uid}`, `materiais/${uid}`, `lousaMostra/${uid}`, `diasFora/${uid}`, `contatos/${uid}`, `professorHorarios/${uid}`, `google/${uid}`);
    for (const [h] of lista(raw[`professorHorarios/${uid}`])) c.push(`horarios/${h}`, `pedidosHorario/${h}`);
    for (const [t] of lista(raw[`professorTurmas/${uid}`])) {
      c.push(`turmas/${t}`, `bloqueados/${t}`);
      if (raw[`turmas/${t}`]?.excluidaEm) continue;
      if (raw[`turmas/${t}`]?.individual) c.push(`acessos/${t}`);
      for (const no of ['alunos', 'publicacoes', 'vistos', 'entregas', 'correcoes', 'correcoesAbertas', 'aulas', 'lembretes', 'convitesAula', 'publicacoesAluno', 'gabaritos', 'andamento', 'ultimosAcessos']) c.push(`${no}/${t}`);
      for (const [a] of lista(raw[`alunos/${t}`])) if (!c.includes(`fotos/${a}`)) c.push(`fotos/${a}`);
    }
  } else if (raw[`liberados/${uid}`] !== undefined && raw[`usuarios/${uid}`]) {
    const id = alunoIdDe(raw, uid);
    c.push(ondeBloqueio(raw, uid));
    if (estaBloqueado(raw, uid)) return c;
    if (id !== uid) c.push(`acessos/${id}`);
    if (!temAcesso(raw, uid)) return c;
    const { professorId } = raw[`usuarios/${uid}`];
    c.push(`perfis/${professorId}`, `fotos/${id}`, `fotos/${professorId}`);
    for (const t of turmasDoAluno(raw, uid)) {
      c.push(`turmas/${t}`, `publicacoes/${t}`, `aulas/${t}`);
      for (const no of ['alunos', 'vistos', 'entregas', 'correcoes', 'lembretes', 'publicacoesAluno', 'andamento']) c.push(`${no}/${t}/${id}`);
    }
  } else if (c.every((x) => raw[x] !== undefined)) c.push(`pedidos/${uid}`);
  return c;
}

// O aluno de uma turma excluída fica sem turma, e assim pode entrar em outra.
export const turmaEncerrada = (raw, uid) => Boolean(raw[`turmas/${raw[`usuarios/${uid}`]?.turmaId}`]?.excluidaEm);
export const papelDe = (raw, uid) => (raw[`admins/${uid}`] === true ? 'admin' : raw[`liberados/${uid}`] === true ? 'professor' : raw[`usuarios/${uid}`] && temAcesso(raw, uid) && !estaBloqueado(raw, uid) && !turmaEncerrada(raw, uid) ? 'aluno' : 'semTurma');

const arrumarLacunas = (x) => Object.values(x ?? {}).map((l) => ({ resposta: '', porque: '', ...l, opcoes: Object.values(l.opcoes ?? {}) }));
const arrumarCorrecao = (c) => ({
  marcas: Object.values(c.marcas ?? {}).map((m) => ({ novo: '', ...m })), notasAudio: [], comentarioAudio: null,
  itens: c.itens ?? {}, comentario: c.comentario ?? '', nota: c.nota ?? null, devolvidaEm: c.devolvidaEm ?? null, vista: c.vista ?? false,
});
export const arrumarPub = (id, turmaId, p, status, vistoPor = []) => ({
  id, turmaId, status, vistoPor, texto: '', tema: '', link: '', prazo: null, ...p, anexos: Object.values(p.anexos ?? {}), respostas: Object.values(p.respostas ?? {}),
  ...(p.partes ? { partes: Object.values(p.partes).map((x) => (x.opcoes ? { ...x, opcoes: Object.values(x.opcoes) } : x)) } : {}),
});

export function montarEstado(raw, uid, email = '') {
  const papel = papelDe(raw, uid);
  if (papel === 'semTurma' || papel === 'admin') return VAZIO;
  const prof = papel === 'professor';
  const eu = prof ? uid : alunoIdDe(raw, uid);
  const turmasIds = prof ? lista(raw[`professorTurmas/${uid}`]).map(([t]) => t) : turmasDoAluno(raw, uid);
  // O nome de quem foi cadastrado fica em um lugar só: no espaço individual dele.
  const ficha = (id) => (prof ? raw[`alunos/${id}`]?.[id] : raw[`alunos/${id}/${id}`]);
  // O professor ouve a turma inteira; o aluno, só a parte dele.
  const porAluno = (no, t) => (prof ? lista(raw[`${no}/${t}`]) : raw[`${no}/${t}/${eu}`] ? [[eu, raw[`${no}/${t}/${eu}`]]] : []);
  const e = structuredClone(VAZIO);
  const donoId = prof ? uid : raw[`usuarios/${uid}`].professorId;
  e.ajustes = { ...AJUSTES_PADRAO, ...raw[`perfis/${donoId}`], foto: raw[`fotos/${donoId}`] ?? null, email: prof ? email : '' };
  e.alunoAtual = prof ? null : eu;

  for (const t of turmasIds) {
    const turma = raw[`turmas/${t}`];
    if (!turma) continue;
    e.turmas.push({ id: t, ...turma, ...(turma.individual ? { nome: ficha(t)?.nome ?? turma.nome, entrou: prof && (Boolean(raw[`acessos/${t}`]) || typeof raw[`bloqueados/${t}`]?.[t] === 'string') } : {}) });
    const vistos = porAluno('vistos', t);
    for (const [id, a] of porAluno('alunos', t)) {
      const f = a.ficha ? ficha(id) : a;
      const casa = a.ficha ? id : t;
      e.alunos.push({ id, turmaId: t, nome: f?.nome ?? 'Aluno', email: f?.email ?? '', usuario: f?.usuario ?? '', foto: raw[`fotos/${id}`] ?? null,
        ...(prof ? { bloqueado: Boolean(raw[`bloqueados/${casa}`]?.[id]), ultimoAcesso: raw[`ultimosAcessos/${casa}`]?.[id] ?? null } : {}) });
    }
    for (const [id, p] of lista(raw[`publicacoes/${t}`])) e.publicacoes.push(arrumarPub(id, t, p, 'publicada', vistos.filter(([, v]) => v[id]).map(([a]) => a)));
    for (const [alunoId, ps] of porAluno('publicacoesAluno', t)) for (const [id, p] of lista(ps)) e.publicacoes.push({ ...arrumarPub(id, t, p, 'publicada'), para: alunoId });
    for (const [alunoId, ps] of porAluno('andamento', t)) for (const [id, x] of lista(ps)) e.andamento[`${id}_${alunoId}`] = { respostas: {}, ...x };
    if (prof) Object.assign(e.gabaritos, raw[`gabaritos/${t}`]);
    for (const [id, a] of lista(raw[`aulas/${t}`])) e.aulas.push({ id, turmaId: t, assunto: '', meet: '', ...a });
    for (const [alunoId, ps] of porAluno('lembretes', t)) for (const [pubId, em] of lista(ps)) e.lembretes.push({ pubId, alunoId, em });
    const existe = new Set(e.publicacoes.map((p) => p.id));
    const abertas = Object.fromEntries(prof ? porAluno('correcoesAbertas', t) : []);
    // Nas atividades predefinidas a professora comenta ao vivo, antes de o aluno entregar.
    const exercicios = new Set(e.publicacoes.filter((p) => p.partes).map((p) => p.id));
    for (const [alunoId, ps] of lista(abertas)) for (const [pubId, c] of lista(ps)) if (exercicios.has(pubId)) e.correcoes[`${pubId}_${alunoId}`] = arrumarCorrecao(c);
    const devolvidas = Object.fromEntries(porAluno('correcoes', t));
    for (const [alunoId, ps] of porAluno('entregas', t)) {
      if (!e.alunos.some((a) => a.id === alunoId && a.turmaId === t)) continue;
      for (const [pubId, x] of lista(ps)) {
        if (!existe.has(pubId)) continue;
        const id = `${pubId}_${alunoId}`;
        e.entregas.push({ id, pubId, alunoId, turmaId: t, audio: null, arquivo: '', ...x });
        // Correção começada em cima de um texto que o aluno trocou depois não vale mais.
        const c = devolvidas[alunoId]?.[pubId] ?? [abertas[alunoId]?.[pubId]].find((a) => a?.entregaEm === x.enviadaEm);
        if (c) e.correcoes[id] = arrumarCorrecao(c);
      }
    }
  }
  for (const [id, { turmaId, ...p }] of lista(raw[`rascunhosPub/${uid}`])) if (prof) e.publicacoes.push(arrumarPub(id, turmaId, p, 'rascunho'));
  if (prof) e.financeiro = raw[`financeiro/${uid}`] ?? {};
  if (prof) e.modelos = lista(raw[`modelos/${uid}`]).map(([id, m]) => ({ id, texto: '', ...m, lacunas: arrumarLacunas(m.lacunas), ...(m.questoes ? { questoes: Object.values(m.questoes).map((q) => ({ modo: 'escolher', resposta: '', porque: '', ...q, opcoes: Object.values(q.opcoes ?? {}), lacunas: arrumarLacunas(q.lacunas) })) } : {}) }));
  if (prof) {
    e.folgas = lista(raw[`diasFora/${uid}`]).map(([id, f]) => ({ id, recado: '', avisados: {}, ...f })).sort((a, b) => a.de.localeCompare(b.de));
    Object.assign(e.google, raw[`google/${uid}`]);
    e.contatos = raw[`contatos/${uid}`] ?? {};
    e.horarios = lista(raw[`professorHorarios/${uid}`]).filter(([c]) => raw[`horarios/${c}`]).map(([codigo]) => ({ recado: '', vagas: {}, ...raw[`horarios/${codigo}`], codigo, pedidos: raw[`pedidosHorario/${codigo}`] ?? {} })).sort((a, b) => b.criadoEm - a.criadoEm);
  }
  // Materiais que a professora guarda para ela, sem turma nem aluno.
  if (prof) e.guardados = lista(raw[`materiais/${uid}`]).map(([id, p]) => arrumarPub(id, null, p, 'guardado'));
  if (prof) e.lousaMostra = raw[`lousaMostra/${uid}`] ?? {};
  e.turmas.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  return semExcluidas(e);
}
