// Quais aulas criar quando a aula se repete toda semana. Sem React, para dar para testar.
import { deCampos, somaDias } from './datas.js';
import { pegaAula } from './folgas.js';

export const OPCOES_REPETIR = [['1', 'Só uma vez'], ['4', '4 semanas'], ['6', '6 semanas'], ['8', '8 semanas'], ['ate', 'Até uma data']];
export const SEM_REPETIR = { repetir: '1', ate: '', nasFolgas: false };
const MAXIMO = 53; // um ano

// f: { data, horario, minutos, repetir, ate, nasFolgas }. Devolve os inícios das aulas a criar e os que caem em folga.
// Quem marca uma aula só escolheu aquele dia, então ela vale. Na repetição, os dias de folga são pulados, a não ser que a pessoa peça.
export function planejarAulas(f, folgas = []) {
  const nada = { inicios: [], emFolga: [], erro: null };
  if (!f.data || !f.horario) return nada;
  const primeira = deCampos(f.data, f.horario);
  let todas;
  if (f.repetir === 'ate') {
    if (!f.ate) return { ...nada, erro: 'Escolha a última data.' };
    if (f.ate < f.data) return { ...nada, erro: 'Precisa ser depois da primeira aula.' };
    const fim = deCampos(f.ate, '23:59');
    todas = [];
    for (let t = primeira; t <= fim && todas.length <= MAXIMO; t = somaDias(t, 7)) todas.push(t);
    if (todas.length > MAXIMO) return { ...nada, erro: 'Dá para marcar até um ano de cada vez.' };
  } else todas = Array.from({ length: Number(f.repetir) }, (_, i) => somaDias(primeira, i * 7));
  const emFolga = todas.filter((inicio) => folgas.some((x) => pegaAula(x, { inicio, minutos: Number(f.minutos) })));
  const pular = f.repetir !== '1' && !f.nasFolgas;
  const inicios = pular ? todas.filter((t) => !emFolga.includes(t)) : todas;
  return { inicios, emFolga, erro: inicios.length ? null : 'Todas as aulas caem em dias de folga.' };
}
