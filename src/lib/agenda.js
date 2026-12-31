// Monta o evento da agenda. Sem React nem navegador: também roda no servidor (api/agenda.js).
import { DIA } from './datas.js';
import { aindaVai } from './consultas.js';
import { linkMeet } from './links.js';

const MAXIMO = 60; // aulas seguidas em um evento só, no Google

// Esta aula e as iguais que vêm em seguida, uma por semana.
// Compara o tempo exato: se o horário de verão mudar no meio, a sequência para ali em vez de salvar a hora errada.
export function seguidas(aulas, aula) {
  const igual = (a, inicio) => a.inicio === inicio && !a.semAula && a.turmaId === aula.turmaId && a.minutos === aula.minutos && a.meet === aula.meet;
  const lista = [aula];
  for (let a; lista.length < MAXIMO && (a = aulas.find((x) => igual(x, aula.inicio + lista.length * 7 * DIA)));) lista.push(a);
  return lista;
}

// Junta as aulas em sequências. O link do Google só leva um evento, ou um que se repete toda semana.
export function emSequencias(aulas) {
  let resto = [...aulas].sort((a, b) => a.inicio - b.inicio);
  const grupos = [];
  while (resto.length) {
    const grupo = seguidas(resto, resto[0]);
    grupos.push(grupo);
    resto = resto.filter((a) => !grupo.includes(a));
  }
  return grupos;
}

// Compara as aulas com o que a pessoa já salvou daqui (salvas: { id: { inicio, minutos, turmaId } }).
// apagar: o que ficou na agenda dela e não vale mais, porque a aula mudou, foi cancelada ou desmarcada.
export function conciliar(aulas, salvas, turmaIds, agora = Date.now()) {
  const vem = aulas.filter((a) => turmaIds.includes(a.turmaId) && aindaVai(a, agora)).sort((a, b) => a.inicio - b.inicio);
  const valem = vem.filter((a) => !a.semAula);
  const jaSalva = (a) => salvas[a.id]?.inicio === a.inicio && salvas[a.id].minutos === a.minutos;
  const apagar = Object.entries(salvas).filter(([, s]) => turmaIds.includes(s.turmaId) && aindaVai(s, agora)).map(([id, s]) => {
    const a = aulas.find((x) => x.id === id);
    const motivo = !a ? 'desmarcada' : a.semAula ? 'cancelada' : !jaSalva(a) ? 'mudou' : null;
    return { id, ...s, motivo };
  }).filter((x) => x.motivo).sort((a, b) => a.inicio - b.inicio);
  return { novas: valem.filter((a) => !jaSalva(a)), salvas: valem.filter(jaSalva), canceladas: vem.filter((a) => a.semAula), apagar };
}

// O professor vê com quem é a aula; o aluno vê quem dá a aula.
export function eventoDaAula({ aula, turma, alunos = [], comoChamam, professor, vezes = 1 }) {
  const nomes = alunos.map((a) => a.nome);
  const so = Boolean(turma.individual); // espaço de um aluno só: para o professor, o nome dele é o do aluno
  const comQuem = professor ? turma.nome : comoChamam;
  return {
    id: aula.id,
    titulo: so ? `Aula com ${comQuem}${turma.experimental ? ' (experimental)' : ''}` : `Aula: ${turma.nome}`,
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

// Muitas aulas cabem em um endereço só: nome, detalhes e chamada vão uma vez por grupo, e cada aula vira "id.minuto.duração.grupo".
export function linkArquivo(eventos) {
  const p = new URLSearchParams();
  const grupos = [];
  const aulas = eventos.map((ev) => {
    const chave = JSON.stringify([ev.titulo, ev.detalhes, ev.meet]);
    if (!grupos.includes(chave)) { grupos.push(chave); p.append('t', ev.titulo); p.append('d', ev.detalhes); p.append('m', ev.meet); }
    return [ev.id, (ev.inicio / 60_000).toString(36), ev.minutos, grupos.indexOf(chave)].join('.');
  });
  p.set('a', aulas.join('*'));
  return `/api/agenda?${p}`;
}
const MAIOR_ENDERECO = 8000; // servidores recusam endereços muito compridos
export function quantasCabem(eventos) {
  let n = eventos.length;
  while (n > 1 && linkArquivo(eventos.slice(0, n)).length > MAIOR_ENDERECO) n -= Math.max(1, Math.floor(n / 10));
  return n;
}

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

// O arquivo .ics, que iPhone, Samsung, Outlook e outras agendas entendem. Cada aula tem sempre o mesmo UID,
// que é como o Google (na importação) e o iPhone sabem que ela já está lá.
export function arquivoAgenda(eventos, agora = Date.now()) {
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//TaskFull//Agenda//PT', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    ...eventos.flatMap((ev) => [
      'BEGIN:VEVENT',
      `UID:${ev.id}@taskfull`,
      `DTSTAMP:${utc(agora)}`,
      `DTSTART:${utc(ev.inicio)}`,
      `DTEND:${utc(ev.inicio + ev.minutos * 60_000)}`,
      `SUMMARY:${escapar(ev.titulo)}`,
      descricao(ev) && `DESCRIPTION:${escapar(descricao(ev))}`,
      ev.meet && `LOCATION:${escapar(ev.meet)}`,
      ev.meet && `URL:${ev.meet}`,
      'END:VEVENT',
    ]),
    'END:VCALENDAR',
  ].filter(Boolean).map((l) => `${dobrar(l)}\r\n`).join('');
}

// O endereço pode ser escrito por qualquer pessoa, então tudo é conferido antes de virar arquivo.
export function lerEventos(p) {
  const texto = (v, max) => (v ?? '').replace(/[^\P{Cc}\n]/gu, '').trim().slice(0, max);
  const numero = (v, min, max) => (Number.isInteger(v) && v >= min && v <= max ? v : null);
  const [titulos, detalhes, chamadas] = ['t', 'd', 'm'].map((k) => p.getAll(k));
  const eventos = (p.get('a') ?? '').split('*').map((linha) => {
    const [id, minuto, minutos, grupo] = linha.split('.');
    if (!/^\d{1,3}$/.test(grupo ?? '')) return null;
    const ev = {
      id, titulo: texto(titulos[grupo], 120).replace(/\n/g, ' '), detalhes: texto(detalhes[grupo], 1000), meet: linkMeet(chamadas[grupo]) ?? '',
      inicio: numero(parseInt(minuto, 36) * 60_000, Date.UTC(2020, 0, 1), Date.UTC(2100, 0, 1)), minutos: numero(Number(minutos), 5, 600),
    };
    return /^[\w-]{1,60}$/.test(id) && /^Aula(:| com) /.test(ev.titulo) && ev.inicio && ev.minutos ? ev : null;
  });
  return eventos.length <= 500 && eventos.every(Boolean) ? eventos : null;
}

// Vem do servidor, e não de um arquivo montado na página, porque assim o iPhone abre direto a tela de salvar.
export function responderAgenda(endereco) {
  const eventos = lerEventos(new URL(endereco, 'http://local').searchParams);
  if (!eventos) return new Response('Link da agenda incompleto.', { status: 400, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  return new Response(arquivoAgenda(eventos), { headers: { 'Content-Type': 'text/calendar; charset=utf-8', 'Content-Disposition': 'inline; filename="aulas-taskfull.ics"', 'Cache-Control': 'private, no-store' } });
}
