// Função da Vercel: conecta e renova a conta Google do professor. A chave secreta só existe aqui.
import { responderGoogle } from '../src/lib/cofre.js';

export const POST = async (pedido) => responderGoogle({ metodo: 'POST', autorizacao: pedido.headers.get('authorization'), corpo: await pedido.text(), env: process.env });
