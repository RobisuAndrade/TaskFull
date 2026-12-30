// Contas da grade de horários e de mudar uma aula de lugar. Sem React, para dar para testar.
import { aindaVai } from './consultas.js';
import { mesmoDia } from './datas.js';
import { pegaAula } from './folgas.js';

const MINUTO = 60_000;
export const minutosDoDia = (t) => { const d = new Date(t); return d.getHours() * 60 + d.getMinutes(); };
export const noMinuto = (dia, minutos) => new Date(dia).setHours(0, minutos, 0, 0);
export const minutosDe = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };

export const fimDa = (aula) => aula.inicio + aula.minutos * MINUTO;
export const tempo = (min) => (min < 60 ? `${min} minutos` : `${Math.floor(min / 60)}h${min % 60 ? String(min % 60).padStart(2, '0') : ''}`);

// Das 7 às 23, e mais se houver algo marcado fora disso.
export function limitesDaGrade(aulas, folgas = []) {
  const trechos = [...aulas.map((a) => [minutosDoDia(a.inicio), minutosDoDia(a.inicio) + a.minutos]), ...folgas.filter((f) => f.horaDe).map((f) => [minutosDe(f.horaDe), minutosDe(f.horaAte)])];
  return [Math.min(7, ...trechos.map(([de]) => Math.floor(de / 60))), Math.min(24, Math.max(23, ...trechos.map(([, ate]) => Math.ceil(ate / 60))))];
}

// Em que ponto do quadro está a hora de agora, de 0 (alto) a 1. Antes ou depois das horas mostradas, fica na ponta.
export const pontoDeAgora = (agora, [h0, h1]) => Math.max(0, Math.min(1, (minutosDoDia(agora) - h0 * 60) / ((h1 - h0) * 60)));

// Para o aluno: só as horas em volta das aulas da semana, com pelo menos oito à vista.
export function limitesEnxutos(aulas) {
  if (!aulas.length) return [9, 17];
  let h0 = Math.max(0, Math.min(...aulas.map((a) => Math.floor(minutosDoDia(a.inicio) / 60))) - 1);
  let h1 = Math.min(24, Math.max(...aulas.map((a) => Math.ceil((minutosDoDia(a.inicio) + a.minutos) / 60))) + 1);
  while (h1 - h0 < 8) { if (h0 > 0) h0 -= 1; if (h1 - h0 < 8 && h1 < 24) h1 += 1; }
  return [h0, h1];
}

// Aulas no mesmo horário dividem a largura da coluna, para nenhuma ficar escondida. Devolve { id: [faixa, quantas] }.
export function dividirFaixas(aulas) {
  const r = {};
  let grupo = [];
  let fimDoGrupo = 0;
  const fechar = () => { const n = Math.max(0, ...grupo.map((g) => g.faixa + 1)); for (const g of grupo) r[g.id] = [g.faixa, n]; grupo = []; };
  for (const a of [...aulas].sort((x, y) => x.inicio - y.inicio)) {
    const fim = a.inicio + a.minutos * MINUTO;
    if (a.inicio >= fimDoGrupo) { fechar(); fimDoGrupo = 0; }
    let faixa = 0;
    while (grupo.some((g) => g.faixa === faixa && g.fim > a.inicio)) faixa += 1;
    grupo.push({ id: a.id, faixa, fim });
    fimDoGrupo = Math.max(fimDoGrupo, fim);
  }
  fechar();
  return r;
}

// Onde a aula cai na coluna de um dia. fracao: posição do dedo ou do mouse, de 0 (alto) a 1.
// pego: em que minuto da aula a pessoa segurou.
export function soltarNaColuna({ aula, dia, fracao, h0, h1, passo, pego }) {
  const min = h0 * 60 + fracao * (h1 - h0) * 60;
  const original = minutosDoDia(aula.inicio);
  // Quem só troca de dia não precisa acertar o minuto: perto do horário de antes, fica nele.
  const m = Math.abs(min - pego - original) <= passo / 2 ? original : Math.round((min - pego) / passo) * passo;
  return noMinuto(dia, Math.max(h0 * 60, Math.min(m, h1 * 60 - 30)));
}
// Duração nova ao puxar a borda de baixo. fracao: onde a borda ficou. Não passa do fim do quadro.
export function esticar({ aula, fracao, h0, h1, passo }) {
  const de = minutosDoDia(aula.inicio);
  const min = h0 * 60 + fracao * (h1 - h0) * 60 - de;
  if (Math.abs(min - aula.minutos) <= passo / 2) return aula.minutos;
  // Encaixa a hora em que termina, para dar 20:30 mesmo se a aula começar às 19:10.
  const fim = Math.round((de + min) / passo) * passo;
  return Math.max(15, Math.min(fim, h1 * 60) - de, Math.ceil((de + 15) / passo) * passo - de);
}
export const mesmaHora = (aula, dia) => noMinuto(dia, minutosDoDia(aula.inicio));

// O que gravar ao mudar o horário. O aluno vê de quando a aula mudou; se ela voltar para lá, o aviso some.
// Mudar uma aula cancelada é remarcar: ela volta a valer.
export function remarcar(aula, inicio) {
  const { id: _, ...a } = aula;
  if (inicio === aula.inicio) return a;
  const de = aula.remarcadaDe ?? aula.inicio;
  return { ...a, inicio, remarcadaDe: de === inicio ? null : de, semAula: null };
}
// O que gravar quando mudam dia, hora ou duração, por onde for.
export const mudarPara = (aula, { inicio, minutos }) => ({ ...remarcar(aula, inicio), minutos });
export const desfazerMudanca = ({ id: _, ...antes }) => ({ remarcadaDe: null, semAula: null, ...antes });

// O que mais há no horário da aula: outras aulas que valem e folgas.
export function noMesmoHorario(e, aula) {
  const fim = aula.inicio + aula.minutos * MINUTO;
  return {
    aulas: e.aulas.filter((a) => a.id !== aula.id && !a.semAula && a.inicio < fim && a.inicio + a.minutos * MINUTO > aula.inicio),
    folgas: e.folgas.filter((f) => pegaAula(f, aula)),
  };
}
export const podeMudar = (aula, agora = Date.now()) => aindaVai(aula, agora);
export const doDia = (aulas, dia) => aulas.filter((a) => mesmoDia(a.inicio, dia)).sort((a, b) => a.inicio - b.inicio);
