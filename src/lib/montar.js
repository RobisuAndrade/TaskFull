// Transforma o que vem do banco no formato que as telas usam. Sem Firebase, para dar para testar.
import { PARTES_ADMIN } from './admin.js';
import { semExcluidas } from './consultas.js';

export const AJUSTES_PADRAO = { nome: 'Professor', comoChamam: 'Professor', email: '', espaco: 'TaskFull', idioma: 'es-ES', cor: 'azul' };
export const VAZIO = { ajustes: AJUSTES_PADRAO, alunoAtual: null, turmas: [], turmasExcluidas: [], alunos: [], publicacoes: [], entregas: [], correcoes: {}, aulas: [], rascunhos: {}, lembretes: [] };

const lista = (o) => Object.entries(o ?? {});

// Quais pedaços do banco esta pessoa precisa ouvir. A lista cresce conforme as respostas chegam.
export function caminhos(raw, uid) {
  const c = [`admins/${uid}`, `liberados/${uid}`, `usuarios/${uid}`];
  if (raw[`admins/${uid}`] === true) return [c[0], ...PARTES_ADMIN];
  if (raw[`liberados/${uid}`] === true) {
    c.push(`perfis/${uid}`, `professorTurmas/${uid}`, `rascunhosPub/${uid}`);
    c.push(`fotos/${uid}`);
    for (const [t] of lista(raw[`professorTurmas/${uid}`])) {
      c.push(`turmas/${t}`);
      if (raw[`turmas/${t}`]?.excluidaEm) continue;
      for (const no of ['alunos', 'publicacoes', 'vistos', 'entregas', 'correcoes', 'correcoesAbertas', 'aulas', 'lembretes', 'convitesAula']) c.push(`${no}/${t}`);
      for (const [a] of lista(raw[`alunos/${t}`])) if (!c.includes(`fotos/${a}`)) c.push(`fotos/${a}`);
    }
  } else if (raw[`liberados/${uid}`] !== undefined && raw[`usuarios/${uid}`]) {
    const { turmaId: t, professorId } = raw[`usuarios/${uid}`];
    c.push(`perfis/${professorId}`, `turmas/${t}`, `publicacoes/${t}`, `aulas/${t}`, `fotos/${uid}`, `fotos/${professorId}`);
    for (const no of ['alunos', 'vistos', 'entregas', 'correcoes', 'lembretes']) c.push(`${no}/${t}/${uid}`);
  } else if (c.every((x) => raw[x] !== undefined)) c.push(`pedidos/${uid}`);
  return c;
}

// O aluno de uma turma excluída fica sem turma, e assim pode entrar em outra.
export const turmaEncerrada = (raw, uid) => Boolean(raw[`turmas/${raw[`usuarios/${uid}`]?.turmaId}`]?.excluidaEm);
export const papelDe = (raw, uid) => (raw[`admins/${uid}`] === true ? 'admin' : raw[`liberados/${uid}`] === true ? 'professor' : raw[`usuarios/${uid}`] && !turmaEncerrada(raw, uid) ? 'aluno' : 'semTurma');

const arrumarCorrecao = (c) => ({
  marcas: Object.values(c.marcas ?? {}).map((m) => ({ novo: '', ...m })), notasAudio: [], comentarioAudio: null,
  comentario: c.comentario ?? '', nota: c.nota ?? null, devolvidaEm: c.devolvidaEm ?? null, vista: c.vista ?? false,
});
export const arrumarPub = (id, turmaId, p, status, vistoPor = []) => ({
  id, turmaId, status, vistoPor, texto: '', tema: '', link: '', prazo: null, ...p, anexos: Object.values(p.anexos ?? {}), respostas: Object.values(p.respostas ?? {}),
});

export function montarEstado(raw, uid, email = '') {
  const papel = papelDe(raw, uid);
  if (papel === 'semTurma' || papel === 'admin') return VAZIO;
  const prof = papel === 'professor';
  const turmasIds = prof ? lista(raw[`professorTurmas/${uid}`]).map(([t]) => t) : [raw[`usuarios/${uid}`].turmaId];
  // O professor ouve a turma inteira; o aluno, só a parte dele.
  const porAluno = (no, t) => (prof ? lista(raw[`${no}/${t}`]) : raw[`${no}/${t}/${uid}`] ? [[uid, raw[`${no}/${t}/${uid}`]]] : []);
  const e = structuredClone(VAZIO);
  const donoId = prof ? uid : raw[`usuarios/${uid}`].professorId;
  e.ajustes = { ...AJUSTES_PADRAO, ...raw[`perfis/${donoId}`], foto: raw[`fotos/${donoId}`] ?? null, email: prof ? email : '' };
  e.alunoAtual = prof ? null : uid;

  for (const t of turmasIds) {
    const turma = raw[`turmas/${t}`];
    if (!turma) continue;
    e.turmas.push({ id: t, ...turma });
    const vistos = porAluno('vistos', t);
    for (const [id, a] of porAluno('alunos', t)) e.alunos.push({ id, turmaId: t, nome: a.nome, email: a.email, foto: raw[`fotos/${id}`] ?? null });
    for (const [id, p] of lista(raw[`publicacoes/${t}`])) e.publicacoes.push(arrumarPub(id, t, p, 'publicada', vistos.filter(([, v]) => v[id]).map(([a]) => a)));
    for (const [id, a] of lista(raw[`aulas/${t}`])) e.aulas.push({ id, turmaId: t, assunto: '', meet: '', ...a });
    for (const [alunoId, ps] of porAluno('lembretes', t)) for (const [pubId, em] of lista(ps)) e.lembretes.push({ pubId, alunoId, em });
    const existe = new Set(e.publicacoes.map((p) => p.id));
    const abertas = Object.fromEntries(prof ? porAluno('correcoesAbertas', t) : []);
    const devolvidas = Object.fromEntries(porAluno('correcoes', t));
    for (const [alunoId, ps] of porAluno('entregas', t)) {
      if (!e.alunos.some((a) => a.id === alunoId)) continue;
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
  e.turmas.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  return semExcluidas(e);
}
