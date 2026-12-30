// Datas guardadas como número (milissegundos). Tudo é mostrado no horário de quem está usando.
export const DIA = 86_400_000;
export const DIAS_SEMANA = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const dois = (n) => String(n).padStart(2, '0');

export const inicioDoDia = (t) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
// Soma dias pelo calendário (e não 24h), para o horário não mudar se houver horário de verão.
export const somaDias = (t, n) => { const d = new Date(t); d.setDate(d.getDate() + n); return d.getTime(); };
export const mesmoDia = (a, b) => inicioDoDia(a) === inicioDoDia(b);
export const inicioDaSemana = (t) => { const i = inicioDoDia(t); return somaDias(i, -((new Date(i).getDay() + 6) % 7)); };

export const hora = (t) => { const d = new Date(t); return `${dois(d.getHours())}:${dois(d.getMinutes())}`; };
export const diaMes = (t) => { const d = new Date(t); return `${d.getDate()} de ${MESES[d.getMonth()]}`; };
export const nomeDia = (t) => DIAS_SEMANA[new Date(t).getDay()];
export const diaLongo = (t) => `${nomeDia(t)}, ${diaMes(t)}`;
export const quando = (t, agora = Date.now()) => {
  if (mesmoDia(t, agora)) return `hoje, ${hora(t)}`;
  if (mesmoDia(t, somaDias(agora, -1))) return 'ontem';
  return `em ${diaMes(t)}`;
};
// Curto, para caber em uma linha: "hoje, 19:00", "terça, 19:00", "6 de janeiro, 19:00".
export const diaEHora = (t, agora = Date.now()) => {
  const dia = mesmoDia(t, agora) ? 'hoje' : mesmoDia(t, somaDias(agora, 1)) ? 'amanhã' : t < somaDias(inicioDoDia(agora), 7) ? nomeDia(t).toLowerCase() : diaMes(t);
  return `${dia}, ${hora(t)}`;
};
export const prazo = (t, agora = Date.now()) => {
  if (mesmoDia(t, agora)) return 'hoje';
  if (mesmoDia(t, somaDias(agora, 1))) return 'amanhã';
  return `${nomeDia(t).toLowerCase()}, ${diaMes(t)}`;
};

// Conversa com os campos <input type="date"> e <input type="time">
export const paraCampoData = (t) => { const d = new Date(t); return `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}`; };
export const deCampos = (data, horario) => {
  const [a, m, d] = data.split('-').map(Number);
  const [h, min] = horario.split(':').map(Number);
  return new Date(a, m - 1, d, h, min).getTime();
};
// O que a pessoa digita em um horário (19:30, 1930, 19h30, 7) vira "HH:MM". null: ainda não é um horário.
export const lerHora = (texto) => {
  const [, h, m = '00'] = /^(\d{1,2})(?:\s*[:h.,]\s*(\d{2})?)?$/i.exec(texto.trim()) ?? /^(\d{1,2})(\d{2})$/.exec(texto.trim()) ?? [];
  return h && Number(h) < 24 && Number(m) < 60 ? `${dois(Number(h))}:${m}` : null;
};
export const horaCurta = (hhmm) => { const [h, m] = hhmm.split(':'); return `${Number(h)}h${m === '00' ? '' : m}`; };
export const relogio = (s) => `${Math.floor(s / 60)}:${dois(Math.floor(s % 60))}`;

// Próximo dia da semana, com pelo menos `minimo` dias de distância
export const proximoDiaSemana = (agora, dia, horario, minimo = 0) => {
  let t = somaDias(inicioDoDia(agora), minimo);
  while (new Date(t).getDay() !== dia) t = somaDias(t, 1);
  return deCampos(paraCampoData(t), horario);
};
