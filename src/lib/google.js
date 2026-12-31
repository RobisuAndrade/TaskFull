// Leva as aulas para o Google Agenda do professor. Sem React nem Firebase, para dar para testar.
// As aulas vão para uma agenda separada, "TaskFull", a única que o site consegue ver ou mudar.
import { aindaVai } from './consultas.js';
import { eventoDaAula } from './agenda.js';
import { linkMeet } from './links.js';

const API = 'https://www.googleapis.com/calendar/v3/calendars';
export const NOME_AGENDA = 'TaskFull';

// O mesmo código sempre para a mesma aula: repetir um envio nunca cria duas. O Google só aceita de 0 a 9 e de a até v.
export const idDoEvento = (aulaId) => `tf${Array.from(new TextEncoder().encode(aulaId), (n) => n.toString(16).padStart(2, '0')).join('')}`;

// Resumo curto do que foi enviado, para saber se a aula mudou desde então.
function resumo(t) {
  let a = 0x811c9dc5; let b = 5381;
  for (const c of t) { const n = c.codePointAt(0); a = Math.imul(a ^ n, 0x01000193); b = Math.imul(b, 33) + n; }
  return `${(a >>> 0).toString(36)}${(b >>> 0).toString(36)}`;
}

// O que falta fazer na agenda do Google. feito: { idDaAula: { s: resumo, fim, meet: link que o Google criou } }
export function planejar(e, feito = {}, agora = Date.now()) {
  const enviar = [];
  const valem = new Set();
  for (const aula of e.aulas) {
    const turma = e.turmas.find((t) => t.id === aula.turmaId);
    if (!turma || aula.semAula || !aindaVai(aula, agora)) continue;
    valem.add(aula.id);
    const antes = feito[aula.id];
    const escrito = linkMeet(aula.meet); // colado pelo professor, ou criado pelo Google antes
    const proprio = escrito && escrito !== antes?.meet ? escrito : '';
    const ev = eventoDaAula({ aula: { ...aula, meet: proprio }, turma, alunos: e.alunos.filter((a) => a.turmaId === aula.turmaId), professor: true });
    const s = resumo(JSON.stringify([ev.titulo, ev.inicio, ev.minutos, ev.detalhes, proprio]));
    // Link criado pelo Google e apagado do site: volta para a aula.
    if (antes?.s !== s || (antes.meet && !escrito)) enviar.push({ aula, ev, s, fim: ev.inicio + ev.minutos * 60_000, meet: proprio ? '' : antes?.meet ?? '' });
  }
  enviar.sort((a, b) => a.aula.inicio - b.aula.inicio);
  const sobra = Object.entries(feito).filter(([id]) => !valem.has(id));
  return {
    enviar,
    apagar: sobra.filter(([, f]) => f.fim > agora).map(([id]) => id),
    esquecer: sobra.filter(([, f]) => f.fim <= agora).map(([id]) => id), // já passou: fica no Google como histórico
  };
}

export class ErroGoogle extends Error {
  constructor(status, motivo) { super(`Google ${status} ${motivo}`); this.status = status; this.motivo = motivo; }
}
const espera = (ms) => new Promise((r) => { setTimeout(r, ms); });

// pedirAcesso(novo): devolve a autorização da hora. novo: a anterior foi recusada.
export function criarAgendaGoogle({ pedirAcesso, buscar = (...x) => fetch(...x), dormir = espera }) {
  async function falar(metodo, caminho, corpo) {
    for (let vez = 0; ; vez += 1) {
      const r = await buscar(`${API}${caminho}`, { method: metodo, headers: { Authorization: `Bearer ${await pedirAcesso(vez > 0)}`, 'Content-Type': 'application/json' }, ...(corpo ? { body: JSON.stringify(corpo) } : {}) });
      if (r.status === 204) return null;
      const dados = await r.json().catch(() => ({}));
      if (r.ok) return dados;
      const motivo = dados.error?.errors?.[0]?.reason ?? '';
      const deNovo = r.status === 401 ? vez < 1 : (r.status === 429 || r.status >= 500 || /rateLimitExceeded/i.test(motivo)) && vez < 4;
      if (!deNovo) throw new ErroGoogle(r.status, motivo);
      if (r.status !== 401) await dormir(1000 * 2 ** vez);
    }
  }
  const sumiu = (x) => x instanceof ErroGoogle && (x.status === 404 || x.status === 410);
  const pedirMeet = () => ({ createRequest: { requestId: crypto.randomUUID(), conferenceSolutionKey: { type: 'hangoutsMeet' } } });

  return {
    // Devolve o código da agenda "TaskFull"; cria outra se a professora tiver apagado.
    async abrir(id, fuso) {
      if (id) try { await falar('GET', `/${encodeURIComponent(id)}`); return id; } catch (x) { if (!sumiu(x)) throw x; }
      return (await falar('POST', '', { summary: NOME_AGENDA, description: 'Aulas marcadas no TaskFull. O site cuida desta agenda: mude as aulas por lá.', timeZone: fuso })).id;
    },
    // Cria ou muda o evento. Devolve o link do Meet criado pelo Google, ou '' se a aula já tinha um link do professor.
    async enviar(agenda, { aula, ev, meet }) {
      const eventos = `/${encodeURIComponent(agenda)}/events`;
      const id = idDoEvento(aula.id);
      const um = `${eventos}/${id}`;
      const corpo = {
        summary: ev.titulo, status: 'confirmed', location: ev.meet,
        description: [ev.detalhes, ev.meet && `Chamada: ${ev.meet}`].filter(Boolean).join('\n'),
        start: { dateTime: new Date(ev.inicio).toISOString() }, end: { dateTime: new Date(ev.inicio + ev.minutos * 60_000).toISOString() },
      };
      const mudar = async (tem) => falar('PATCH', `${um}?conferenceDataVersion=1`, { ...corpo, ...(ev.meet ? { conferenceData: null } : tem ? {} : { conferenceData: pedirMeet() }) });
      const criar = async () => {
        try {
          return await falar('POST', `${eventos}?conferenceDataVersion=1`, { ...corpo, id, reminders: { useDefault: false, overrides: [{ method: 'popup', minutes: 10 }] }, ...(ev.meet ? {} : { conferenceData: pedirMeet() }) });
        } catch (x) {
          // Já existe: outra aba criou, ou a aula tinha sido cancelada e voltou.
          if (x.status !== 409) throw x;
          return mudar((await falar('GET', um)).hangoutLink);
        }
      };
      let r;
      if (meet) { try { r = await mudar(true); } catch (x) { if (!sumiu(x)) throw x; r = await criar(); } } else r = await criar();
      if (ev.meet) return '';
      // O Google às vezes demora um instante para criar a chamada.
      for (let i = 0; !r.hangoutLink && i < 4; i += 1) {
        if (r.conferenceData?.createRequest?.status?.statusCode === 'failure') return '';
        await dormir(1000);
        r = await falar('GET', um);
      }
      return linkMeet(r.hangoutLink) ?? '';
    },
    async apagar(agenda, aulaId) {
      try { await falar('DELETE', `/${encodeURIComponent(agenda)}/events/${idDoEvento(aulaId)}`); } catch (x) { if (!sumiu(x)) throw x; }
    },
  };
}
