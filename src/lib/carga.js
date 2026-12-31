// O que mostrar enquanto a conta abre. Sem React, para dar para testar.
const GRUPOS = [
  ['Conferindo a sua conta', ['admins', 'liberados', 'usuarios', 'pedidos', 'perfis', 'acessos', 'bloqueados']],
  ['Buscando turmas e alunos', ['professorTurmas', 'turmas', 'alunos', 'contatos', 'ultimosAcessos', 'financeiro', 'convitesProfessor']],
  ['Montando a agenda', ['aulas', 'convitesAula', 'diasFora', 'professorHorarios', 'horarios', 'pedidosHorario', 'google']],
];
const RESTO = 'Trazendo atividades e correções';

// caminhos: o que esta pessoa precisa ouvir, até onde já se sabe. Um passo só fica pronto se os de antes dele estão.
export function passosDaCarga(raw, caminhos) {
  const nomes = [...GRUPOS.map(([nome]) => nome), RESTO];
  const falta = new Map(nomes.map((n) => [n, 0]));
  const tem = new Map(nomes.map((n) => [n, 0]));
  for (const c of caminhos) {
    const no = c.split('/')[0];
    if (no === 'fotos') continue;
    const nome = GRUPOS.find(([, nos]) => nos.includes(no))?.[0] ?? RESTO;
    tem.set(nome, tem.get(nome) + 1);
    if (raw[c] === undefined) falta.set(nome, falta.get(nome) + 1);
  }
  let segue = true;
  return nomes.map((nome) => { segue = segue && tem.get(nome) > 0 && falta.get(nome) === 0; return { nome, pronto: segue }; });
}

// Lembra, neste aparelho, só qual lado do site abriu por último: professor, aluno ou admin.
const CHAVE = 'taskfull-casa';
export const ultimaCasa = () => { try { const c = localStorage.getItem(CHAVE); return ['/professor', '/aluno', '/admin'].includes(c) ? c : null; } catch { return null; } };
export const guardarCasa = (casa) => { try { if (casa) localStorage.setItem(CHAVE, casa); else localStorage.removeItem(CHAVE); } catch { /* só muda o desenho da espera */ } };
