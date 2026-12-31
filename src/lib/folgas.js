// Dias em que o professor não vai dar aula, e a mensagem pronta para avisar os alunos. Sem React, para dar para testar.
import { aindaVai, alunosDa } from './consultas.js';
import { deCampos, diaMes, hora, nomeDia, paraCampoData } from './datas.js';

export const TIPOS_FOLGA = {
  folga: { nome: 'Folga', eu: 'vou estar de folga', professor: 'vai estar de folga' },
  ocupado: { nome: 'Ocupado', eu: 'já tenho um compromisso', professor: 'já tem um compromisso' },
  imprevisto: { nome: 'Imprevisto', eu: 'tive um imprevisto', professor: 'teve um imprevisto' },
};

// Os dias ficam guardados como 2027-01-05, então comparar o texto já compara a data.
export const noPeriodo = (t, { de, ate }) => { const d = paraCampoData(t); return d >= de && d <= ate; };
export const folgasDoDia = (folgas, dia) => folgas.filter((f) => noPeriodo(dia, f));
const comDia = (d) => new Date(`${d}T12:00`).getTime();
// Sem horaDe, a folga vale o dia inteiro. Com horas, vale só naquele horário, em cada um dos dias.
export const horasFolga = ({ horaDe, horaAte }) => (horaDe ? `das ${horaDe} às ${horaAte}` : '');
export const periodoFolga = ({ de, ate, ...f }) => [de === ate ? `${nomeDia(comDia(de))}, ${diaMes(comDia(de))}` : `${diaMes(comDia(de))} a ${diaMes(comDia(ate))}`, horasFolga(f)].filter(Boolean).join(', ');
export function pegaAula(folga, aula) {
  if (!noPeriodo(aula.inicio, folga)) return false;
  if (!folga.horaDe) return true;
  const dia = paraCampoData(aula.inicio);
  return aula.inicio < deCampos(dia, folga.horaAte) && aula.inicio + aula.minutos * 60_000 > deCampos(dia, folga.horaDe);
}

// Aulas que esta folga pode cancelar. As que outra folga já cancelou ficam de fora.
export const aulasNoPeriodo = (e, periodo, folgaId, agora = Date.now()) => (periodo.de && periodo.ate
  ? e.aulas.filter((a) => aindaVai(a, agora) && pegaAula(periodo, a) && (!a.semAula || a.semAula.marca === folgaId)).sort((a, b) => a.inicio - b.inicio)
  : []);

const canceladasPor = (e, folgaId, agora) => e.aulas.filter((a) => a.semAula?.marca === folgaId && aindaVai(a, agora)).sort((a, b) => a.inicio - b.inicio);

// Uma linha por aluno, mesmo que ele perca mais de uma aula.
export function quemAvisar(e, folgaId, agora = Date.now()) {
  const pessoas = new Map();
  for (const aula of canceladasPor(e, folgaId, agora)) {
    for (const a of alunosDa(e, aula.turmaId)) {
      if (!pessoas.has(a.id)) pessoas.set(a.id, { ...a, aulas: [] });
      pessoas.get(a.id).aulas.push(aula);
    }
  }
  return [...pessoas.values()].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
}

export function turmasAvisar(e, folgaId, agora = Date.now()) {
  const aulas = canceladasPor(e, folgaId, agora);
  return e.turmas.filter((t) => !t.individual).map((t) => ({ ...t, aulas: aulas.filter((a) => a.turmaId === t.id) })).filter((t) => t.aulas.length);
}

export const quandoAula = (a) => `${nomeDia(a.inicio).toLowerCase()}, ${diaMes(a.inicio)}, às ${hora(a.inicio)}`;

// Sem nome, a mensagem serve para o grupo da turma.
export function mensagemFolga({ nome, professor, tipo, recado, aulas }) {
  const porque = TIPOS_FOLGA[tipo].eu;
  return [
    `Oi, ${nome ? nome.trim().split(' ')[0] : 'pessoal'}! Aqui é ${professor}.`,
    aulas.length === 1 ? `A aula de ${quandoAula(aulas[0])}, não vai acontecer, porque ${porque}.`
      : `Estas aulas não vão acontecer, porque ${porque}:\n${aulas.map((a) => `- ${quandoAula(a)}`).join('\n')}`,
    recado,
  ].filter(Boolean).join('\n\n');
}

// de e para: quando a aula começava e começa. ate: quando termina, se a duração mudou.
export function mensagemMudanca({ nome, professor, de, para, ate }) {
  const novo = [de !== para && `mudou para ${quandoAula({ inicio: para })}`, ate && `${de === para ? 'agora ' : ''}vai até as ${hora(ate)}`].filter(Boolean).join(' e ');
  return `Oi, ${nome ? nome.trim().split(' ')[0] : 'pessoal'}! Aqui é ${professor}.\n\nA aula de ${quandoAula({ inicio: de })}, ${novo}.`;
}

// Devolve só os números, com o código do país. Sem o +, entende que é do Brasil.
// Aceita com ou sem parênteses, traço, espaço, ponto, 0 na frente, código da operadora, 00 no lugar do + e link do WhatsApp.
const DDD = /^[1-9]{2}\d{8,9}$/;
export function lerTelefone(texto) {
  const t = String(texto ?? '').normalize('NFKC').trim();
  let n = t.replace(/\D/g, '');
  let fora = /^\D*\+/.test(t);
  if (!fora && /^00[1-9]/.test(n)) { fora = true; n = n.slice(2); }
  if (/^55/.test(n) && (fora || n.length > 11)) { const br = n.slice(2).replace(/^0/, ''); return DDD.test(br) ? `55${br}` : null; }
  if (fora) return n.length >= 8 && n.length <= 15 ? n : null;
  const local = n.replace(/^0/, '');
  if (DDD.test(local)) return `55${local}`;
  return /^0\d\d[1-9]{2}\d{8,9}$/.test(n) ? `55${n.slice(3)}` : null; // 0 15 11 91234-5678: 15 é a operadora
}
export const mostrarTelefone = (n) => {
  const br = /^55(\d\d)(\d{4,5})(\d{4})$/.exec(n);
  return br ? `(${br[1]}) ${br[2]}-${br[3]}` : `+${n}`;
};
// O e-mail que o aluno informou vale mais do que o que o professor escreveu.
export const contatoDe = (e, aluno) => { const c = e.contatos[aluno.id]; return { telefone: c?.telefone ?? '', email: aluno.email || c?.email || '' }; };
export const emailValido = (t) => /^[^\s@?&]+@[^\s@?&]+\.[^\s@?&]+$/.test(t);

// Sem telefone, o próprio WhatsApp pergunta para quem mandar.
export const linkWhats = (telefone, texto) => `https://wa.me/${telefone ?? ''}?text=${encodeURIComponent(texto)}`;
// No telefone abre o aplicativo de e-mail; no computador, o Gmail, porque muitos não têm programa de e-mail.
export const linkEmail = (email, assunto, texto, telefone) => (telefone
  ? `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(assunto)}&body=${encodeURIComponent(texto.replaceAll('\n', '\r\n'))}`
  : `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(email)}&su=${encodeURIComponent(assunto)}&body=${encodeURIComponent(texto)}`);
