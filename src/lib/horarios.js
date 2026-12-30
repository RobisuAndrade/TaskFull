// Horários livres que a professora oferece por um link. Sem React, para dar para testar.
import { paraCampoData, deCampos } from './datas.js';
import { quandoAula } from './folgas.js';
import { noMesmoHorario } from './grade.js';

const MINUTO = 60_000;
export const MAXIMO_HORARIOS = 120;
export const chaveVaga = (inicio) => `v${inicio}`;
export const inicioDaChave = (k) => Number(k.slice(1));
const primeiro = (nome) => nome.trim().split(' ')[0];

// tomada: alguém pediu (guarda o número do pedido, sem dizer de quem é). ocupada: ali já há aula, folga ou outro pedido.
export const vagasDe = (h) => Object.entries(h?.vagas ?? {}).map(([id, v]) => ({ id, ...v })).sort((a, b) => a.inicio - b.inicio);
export const vagasLivres = (h, agora = Date.now()) => vagasDe(h).filter((v) => !v.tomada && !v.ocupada && v.inicio > agora);

export const batem = (a, minA, b, minB) => a < b + minB * MINUTO && b < a + minA * MINUTO;
const temAulaOuFolga = (e, inicio, minutos) => { const { aulas, folgas } = noMesmoHorario(e, { id: null, inicio, minutos }); return aulas.length + folgas.length > 0; };

// Pedidos que esperam a resposta da professora, do horário mais próximo para o mais longe.
export const pedidosDe = (e) => e.horarios.flatMap((h) => Object.entries(h.pedidos ?? {}).map(([vaga, p]) => ({ ...p, vaga, codigo: h.codigo, inicio: inicioDaChave(vaga), minutos: h.minutos, para: h.para ?? null })))
  .sort((a, b) => a.inicio - b.inicio || a.em - b.em);

const temAlgo = (e, inicio, minutos) => temAulaOuFolga(e, inicio, minutos) || pedidosDe(e).some((p) => batem(p.inicio, p.minutos, inicio, minutos));

// O que mudou nas aulas e folgas depois que o link foi enviado: quais vagas fecham ({ ocupada: true }) ou voltam.
export function acertosDeVagas(e, agora = Date.now()) {
  const pedidos = pedidosDe(e);
  return e.horarios.flatMap((h) => vagasDe(h).filter((v) => v.inicio > agora).flatMap((v) => {
    const ocupada = temAulaOuFolga(e, v.inicio, h.minutos) || pedidos.some((p) => (p.codigo !== h.codigo || p.vaga !== v.id) && batem(p.inicio, p.minutos, v.inicio, h.minutos));
    return ocupada === Boolean(v.ocupada) ? [] : [{ codigo: h.codigo, vaga: v.id, ocupada }];
  }));
}

// As horas que dá para oferecer em um dia: dentro do período, no futuro, sem aula, folga nem pedido.
// As já escolhidas aparecem sempre, e o que bate com elas some.
export function opcoesDoDia(e, { dia, de, ate, minutos, escolhidos }, agora = Date.now()) {
  const data = paraCampoData(dia);
  const meus = escolhidos.filter((t) => paraCampoData(t) === data);
  const opcoes = [...meus];
  if (de && ate && de < ate) {
    const fim = deCampos(data, ate);
    for (let t = deCampos(data, de); t + minutos * MINUTO <= fim; t += minutos * MINUTO) {
      if (t > agora && !meus.some((m) => batem(m, minutos, t, minutos)) && !temAlgo(e, t, minutos)) opcoes.push(t);
    }
  }
  return opcoes.sort((a, b) => a - b);
}

// Ao trocar a duração, um horário pode passar por cima do seguinte ou de uma aula: esse sai.
export function semChoque(e, escolhidos, minutos) {
  const ficam = [];
  for (const t of [...escolhidos].sort((a, b) => a - b)) if (!temAlgo(e, t, minutos) && !ficam.some((x) => batem(x, minutos, t, minutos))) ficam.push(t);
  return ficam;
}
// Por que um horário digitado não serve, ou null.
export function recusaHorario(e, inicio, minutos, escolhidos, agora = Date.now()) {
  if (inicio <= agora) return 'Esse horário já passou.';
  if (escolhidos.includes(inicio)) return 'Esse horário já está escolhido.';
  if (escolhidos.some((t) => batem(t, minutos, inicio, minutos))) return 'Bate com outro horário que você escolheu.';
  if (temAlgo(e, inicio, minutos)) return 'Você já tem aula, folga ou um pedido nesse horário.';
  return null;
}

// Quem fez o pedido, se der para saber: o link era de um aluno, ou o WhatsApp ou o nome é de alguém que já está no site.
const igual = (a) => a.trim().toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/\s+/g, ' ');
export function quemPediu(e, pedido) {
  const fichas = e.turmas.filter((t) => t.individual);
  if (pedido.para) return fichas.find((t) => t.id === pedido.para)?.id ?? null;
  const unico = (l) => (l.length === 1 ? l[0].id : null);
  return (pedido.telefone && unico(fichas.filter((t) => e.contatos[t.id]?.telefone === pedido.telefone))) || unico(fichas.filter((t) => igual(t.nome) === igual(pedido.nome)));
}

export const mensagemHorarios = ({ nome, professor, link }) => `Oi${nome ? `, ${primeiro(nome)}` : ''}! Aqui é ${professor}.\n\nEstes são os meus horários livres. Escolha o melhor para você:\n${link}`;
export const mensagemConfirmada = ({ nome, professor, aula, quantas = 1, meet, link }) => [
  `Oi, ${primeiro(nome)}! Aqui é ${professor}.`,
  `Sua aula está confirmada para ${quandoAula(aula)}.${quantas > 1 ? ` São ${quantas} aulas, uma por semana, sempre no mesmo horário.` : ''}`,
  meet && `Entre na chamada por aqui:\n${meet}`,
  link && `Este é o seu link no site das aulas:\n${link}`,
].filter(Boolean).join('\n\n');
export const mensagemRecusada = ({ nome, professor, inicio, link }) => `Oi, ${primeiro(nome)}! Aqui é ${professor}.\n\nNão vou conseguir dar aula ${quandoAula({ inicio })}. Você pode escolher outro horário aqui:\n${link}`;
