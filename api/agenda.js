// Função da Vercel: devolve a aula como arquivo de agenda (.ics). Não lê nem grava nada.
import { responderAgenda } from '../src/lib/agenda.js';

export const GET = (pedido) => responderAgenda(pedido.url);
