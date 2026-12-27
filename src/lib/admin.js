// Contas do painel do administrador. Sem Firebase, para dar para testar.
const lista = (o) => Object.entries(o ?? {});

// Quem entra com nome de usuário usa, por dentro, um e-mail que não existe de verdade.
// O final .local não pode ser registrado por ninguém, então nenhum e-mail do site vai parar com estranhos.
export const FINAL_USUARIO = '@taskfull.local';
export const emailDoLogin = (t) => {
  const x = t.trim();
  if (x.includes('@')) return x;
  return /^[a-z0-9._-]{3,30}$/i.test(x) ? `${x.toLowerCase()}${FINAL_USUARIO}` : '';
};

// Usuário de quem não deu e-mail: "María José", "Núñez Díaz" vira maria.nunez. Se já existir, ganha um número no fim.
const letras = (t) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim().split(/\s+/)[0].replace(/[^a-z0-9]/g, '').slice(0, 12);
export const usuarioPara = (nome, sobrenome, vez = 0) => `${letras(nome) || 'aluno'}.${letras(sobrenome) || 'aluno'}${vez ? vez + 1 : ''}`;

// Os códigos criados pelo Firebase guardam, nas 8 primeiras letras, a hora em que nasceram.
const LETRAS = '-0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ_abcdefghijklmnopqrstuvwxyz';
export const quandoDoId = (id) => {
  if (!/^-[\w-]{19}$/.test(id)) return null;
  return [...id.slice(0, 8)].reduce((n, c) => n * 64 + LETRAS.indexOf(c), 0);
};

export const PARTES_ADMIN = ['liberados', 'pedidos', 'perfis', 'turmas', 'alunos', 'publicacoes', 'aulas', 'convitesProfessor'];

// Junta tudo por professor. situacao: 'liberado', 'bloqueado' (já usou o site) ou 'esperando' (nunca foi liberado).
export function montarAdmin(raw, agora = Date.now()) {
  const { liberados, pedidos, perfis, turmas, alunos, publicacoes, aulas, convitesProfessor } = Object.fromEntries(PARTES_ADMIN.map((p) => [p, raw[p] ?? {}]));
  const novidades = [];
  const daTurma = lista(turmas).filter(([, t]) => !t.excluidaEm).map(([id, t]) => {
    const pubs = lista(publicacoes[id]);
    const marcadas = lista(aulas[id]);
    const suas = [
      { id, tipo: t.individual ? 'aluno' : 'turma', titulo: t.nome, em: quandoDoId(id) },
      ...pubs.map(([p, x]) => ({ id: p, tipo: x.tipo, titulo: x.titulo, em: x.criadaEm })),
      ...marcadas.map(([a, x]) => ({ id: a, tipo: 'aula', titulo: x.assunto || 'Sem assunto', em: quandoDoId(a) })),
    ].filter((x) => x.em).map((x) => ({ ...x, turma: t.experimental ? 'Aula experimental' : t.individual ? 'Só para um aluno' : t.nome, professorId: t.professorId }));
    novidades.push(...suas);
    return {
      id, nome: t.nome, dia: t.dia, horario: t.horario, professorId: t.professorId,
      individual: t.individual === true,
      quem: t.experimental ? [] : Object.keys(alunos[id] ?? {}), // aula experimental ainda não é aluno
      alunos: lista(alunos[id]).length,
      atividades: pubs.filter(([, p]) => p.tipo === 'atividade').length,
      materiais: pubs.filter(([, p]) => p.tipo === 'material').length,
      aulas: marcadas.length,
    };
  }).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  novidades.sort((a, b) => b.em - a.em);

  const soma = (ts, k) => ts.reduce((n, t) => n + t[k], 0);
  const contar = (ts) => ({
    turmas: ts.filter((t) => !t.individual).length,
    alunos: new Set(ts.flatMap((t) => t.quem)).size, // quem tem o espaço individual e uma turma conta uma vez
    atividades: soma(ts, 'atividades'), materiais: soma(ts, 'materiais'), aulas: soma(ts, 'aulas'),
  });
  const ids = new Set([liberados, pedidos, perfis].flatMap((o) => Object.keys(o)).concat(daTurma.map((t) => t.professorId)));
  const professores = [...ids].map((id) => {
    const suas = daTurma.filter((t) => t.professorId === id);
    return {
      id,
      nome: perfis[id]?.nome ?? pedidos[id]?.nome ?? 'Professor sem nome',
      email: pedidos[id]?.email ?? '',
      pediuEm: pedidos[id]?.em ?? null,
      situacao: liberados[id] === true ? 'liberado' : perfis[id] || suas.length ? 'bloqueado' : 'esperando',
      turmas: suas.filter((t) => !t.individual),
      total: contar(suas),
      ultima: novidades.find((n) => n.professorId === id)?.em ?? null,
    };
  }).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  const convites = lista(convitesProfessor).map(([id, c]) => ({
    id, para: c.para ?? '', criadoEm: c.criadoEm, expiraEm: c.expiraEm, usadoEm: c.usadoEm ?? null,
    situacao: c.usadoPor ? 'usado' : c.expiraEm > agora ? 'aberto' : 'vencido',
    professor: c.usadoPor ? professores.find((p) => p.id === c.usadoPor)?.nome ?? null : null,
  })).sort((a, b) => b.criadoEm - a.criadoEm);
  return { professores, novidades, convites, total: { professores: professores.filter((p) => p.situacao === 'liberado').length, ...contar(daTurma) } };
}
