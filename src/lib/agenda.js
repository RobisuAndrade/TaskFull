// Monta o evento da agenda. Sem React nem navegador: também roda no servidor (api/agenda.js).
import { DIA } from './datas.js';
import { linkMeet } from './links.js';

const MAXIMO = 60; // aulas seguidas em um evento só

// Quantas aulas iguais vêm em seguida, uma por semana, contando com esta.
// Compara o tempo exato: se o horário de verão mudar no meio, a sequência para ali em vez de salvar a hora errada.
export function seguidas(aulas, aula) {
  const igual = (a, inicio) => a.inicio === inicio && a.turmaId === aula.turmaId && a.alunoId === aula.alunoId && a.minutos === aula.minutos && a.meet === aula.meet;
  let n = 1;
  while (n < MAXIMO && aulas.some((a) => igual(a, aula.inicio + n * 7 * DIA))) n += 1;
  return n;
}

// O professor vê com quem é a aula; o aluno vê quem dá a aula.
export function eventoDaAula({ aula, turma, alunos = [], comoChamam, professor, vezes = 1 }) {
  const aluno = aula.alunoId && alunos.find((a) => a.id === aula.alunoId);
  const nomes = alunos.map((a) => a.nome);
  const comQuem = professor ? aluno?.nome : comoChamam;
  const so = Boolean(aula.alunoId || !turma);
  return {
    id: aula.id,
    titulo: so && comQuem ? `Aula com ${comQuem}` : `Aula: ${turma?.nome ?? 'TaskFull'}`,
    inicio: aula.inicio,
    minutos: aula.minutos,
    vezes,
    detalhes: [
      vezes === 1 && aula.assunto, // na sequência, o assunto muda de uma aula para outra
      !so && !professor && comoChamam && `Com ${comoChamam}`,
      !so && professor && nomes.length > 0 && nomes.length <= 12 && `${nomes.length === 1 ? 'Aluno' : 'Alunos'}: ${nomes.join(', ')}`,
    ].filter(Boolean).join('\n'),
    meet: linkMeet(aula.meet) ?? '',
  };
}

const utc = (t) => new Date(t).toISOString().replace(/[-:]|\.\d{3}/g, '');
const regra = (vezes) => `FREQ=WEEKLY;COUNT=${vezes}`;
const descricao = ({ detalhes, meet }) => [detalhes, meet && `Chamada: ${meet}`].filter(Boolean).join('\n');

// Abre o Google Agenda com a aula já preenchida. Funciona sem conectar conta nenhuma.
export function linkGoogleAgenda(ev) {
  const p = new URLSearchParams({ action: 'TEMPLATE', text: ev.titulo, dates: `${utc(ev.inicio)}/${utc(ev.inicio + ev.minutos * 60_000)}`, details: descricao(ev) });
  if (ev.meet) p.set('location', ev.meet);
  if (ev.vezes > 1) p.set('recur', `RRULE:${regra(ev.vezes)}`);
  return `https://calendar.google.com/calendar/render?${p.toString().replaceAll('+', '%20')}`; // o aplicativo do telefone pode mostrar o "+" no nome
}

export const linkArquivo = (ev) => `/api/agenda?${new URLSearchParams(ev)}`;

const escapar = (t) => t.replace(/\\/g, '\\\\').replace(/[;,]/g, '\\$&').replace(/\n/g, '\\n');
// O formato pede linhas de até 75 bytes; a continuação começa com espaço.
function dobrar(linha) {
  const partes = [''];
  let bytes = 0;
  for (const c of linha) {
    const n = new TextEncoder().encode(c).length;
    if (bytes + n > 74) { partes.push(''); bytes = 0; }
    partes[partes.length - 1] += c;
    bytes += n;
  }
  return partes.join('\r\n ');
}

// O arquivo .ics, que iPhone, Samsung, Outlook e outras agendas entendem.
export function arquivoAgenda(ev, agora = Date.now()) {
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//TaskFull//Agenda//PT', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${ev.id}@taskfull`,
    `DTSTAMP:${utc(agora)}`,
    `DTSTART:${utc(ev.inicio)}`,
    `DTEND:${utc(ev.inicio + ev.minutos * 60_000)}`,
    ev.vezes > 1 && `RRULE:${regra(ev.vezes)}`,
    `SUMMARY:${escapar(ev.titulo)}`,
    descricao(ev) && `DESCRIPTION:${escapar(descricao(ev))}`,
    ev.meet && `LOCATION:${escapar(ev.meet)}`,
    ev.meet && `URL:${ev.meet}`,
    'END:VEVENT', 'END:VCALENDAR',
  ].filter(Boolean).map((l) => `${dobrar(l)}\r\n`).join('');
}

// O endereço pode ser escrito por qualquer pessoa, então tudo é conferido antes de virar arquivo.
export function lerEvento(p) {
  const texto = (k, max) => (p.get(k) ?? '').replace(/[^\P{Cc}\n]/gu, '').trim().slice(0, max);
  const numero = (k, min, max) => { const n = Number(p.get(k)); return Number.isInteger(n) && n >= min && n <= max ? n : null; };
  const ev = {
    id: texto('id', 60), titulo: texto('titulo', 120).replace(/\n/g, ' '), detalhes: texto('detalhes', 1000), meet: linkMeet(p.get('meet')) ?? '',
    inicio: numero('inicio', Date.UTC(2020, 0, 1), Date.UTC(2100, 0, 1)), minutos: numero('minutos', 5, 600), vezes: numero('vezes', 1, MAXIMO),
  };
  return /^[\w-]+$/.test(ev.id) && /^Aula(:| com) /.test(ev.titulo) && ev.inicio && ev.minutos && ev.vezes ? ev : null;
}

// Vem do servidor, e não de um arquivo montado na página, porque assim o iPhone abre direto a tela de salvar.
export function responderAgenda(endereco) {
  const ev = lerEvento(new URL(endereco, 'http://local').searchParams);
  if (!ev) return new Response('Link da agenda incompleto.', { status: 400, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  return new Response(arquivoAgenda(ev), { headers: { 'Content-Type': 'text/calendar; charset=utf-8', 'Content-Disposition': 'inline; filename="aula.ics"', 'Cache-Control': 'private, no-store' } });
}
