// Contas da grade de horários e de mudar uma aula de lugar. Sem React, para dar para testar.
import { aindaVai } from './consultas.js';
import { mesmoDia } from './datas.js';
import { pegaAula } from './folgas.js';

const MINUTO = 60_000;
export const minutosDoDia = (t) => { const d = new Date(t); return d.getHours() * 60 + d.getMinutes(); };
export const noMinuto = (dia, minutos) => new Date(dia).setHours(0, minutos, 0, 0);
export const minutosDe = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };

// Das 7 às 23, e mais se houver algo marcado fora disso.
export function limitesDaGrade(aulas, folgas = []) {
  const trechos = [...aulas.map((a) => [minutosDoDia(a.inicio), minutosDoDia(a.inicio) + a.minutos]), ...folgas.filter((f) => f.horaDe).map((f) => [minutosDe(f.horaDe), minutosDe(f.horaAte)])];
  return [Math.min(7, ...trechos.map(([de]) => Math.floor(de / 60))), Math.min(24, Math.max(23, ...trechos.map(([, ate]) => Math.ceil(ate / 60))))];
}

// Aulas no mesmo horário dividem a altura da linha, para nenhuma ficar escondida. Devolve { id: [faixa, quantas] }.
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

// Onde a aula cai na linha de um dia. fracao: posição do dedo ou do mouse, de 0 a 1.
// pego: em que minuto da aula a pessoa segurou. Sem ele (veio da lista), vale a janelinha em que soltou.
export function soltarNaLinha({ aula, dia, fracao, h0, h1, passo, pego = null }) {
  const min = h0 * 60 + fracao * (h1 - h0) * 60;
  const original = minutosDoDia(aula.inicio);
  let m;
  if (pego === null) m = Math.floor(min / passo) * passo;
  // Quem só troca de dia não precisa acertar o minuto: perto do horário de antes, fica nele.
  else m = Math.abs(min - pego - original) <= passo / 2 ? original : Math.round((min - pego) / passo) * passo;
  return noMinuto(dia, Math.max(h0 * 60, Math.min(m, h1 * 60 - 30)));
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
