// Aula experimental: a pessoa já tem o espaço dela (link, lousa, aula), mas ainda não conta como aluno.
// Quem não fecha vai para os arquivados, que é o mesmo esconder de "Excluir aluno": nada se perde.
import { fichasDe, vaiTer } from './consultas.js';
import { quandoAula } from './folgas.js';

const primeiro = (nome) => nome.trim().split(' ')[0];

// fase: 'decidir' (a aula já foi), 'marcada' ou 'semAula'. Primeiro quem espera a resposta, depois por ordem de aula.
export function experimentais(e, agora = Date.now()) {
  const ordem = { decidir: 0, marcada: 1, semAula: 2 };
  return fichasDe(e).filter((t) => t.experimental).map((ficha) => {
    const aulas = e.aulas.filter((a) => a.turmaId === ficha.id && !a.semAula).sort((a, b) => a.inicio - b.inicio);
    const proxima = aulas.find((a) => vaiTer(a, agora));
    const aula = proxima ?? aulas.at(-1) ?? null;
    return { ficha, aula, fase: proxima ? 'marcada' : aula ? 'decidir' : 'semAula' };
  }).sort((a, b) => ordem[a.fase] - ordem[b.fase] || (a.aula?.inicio ?? 0) - (b.aula?.inicio ?? 0) || a.ficha.nome.localeCompare(b.ficha.nome, 'pt-BR'));
}
export const arquivados = (e) => e.turmasExcluidas.filter((t) => t.experimental);

export const mensagemExperimental = ({ nome, professor, aula, meet, link }) => [
  `Oi, ${primeiro(nome)}! Aqui é ${professor}.`,
  aula ? `Sua aula experimental é ${quandoAula(aula)}.` : 'Vamos marcar a sua aula experimental?',
  aula && meet && `Entre na chamada por aqui:\n${meet}`,
  `Este é o seu link no site das aulas:\n${link}`,
].filter(Boolean).join('\n\n');
