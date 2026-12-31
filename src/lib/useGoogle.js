// Conecta a conta Google do professor e mantém a agenda dela igual à do site, enquanto o site estiver aberto.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { criarAgendaGoogle, ErroGoogle, planejar } from './google.js';

const CLIENTE = import.meta.env.VITE_GOOGLE_CLIENT_ID;
const ESCOPOS = 'openid email https://www.googleapis.com/auth/calendar.app.created';
const IDA = 'taskfull-google';
const voltaPara = () => `${window.location.origin}/professor/google`;
const sorte = () => Array.from(crypto.getRandomValues(new Uint8Array(32)), (n) => n.toString(16).padStart(2, '0')).join('');

export const EXPLICAR = {
  reconectar: 'A autorização do Google venceu. Conecte de novo para as aulas continuarem indo para a agenda.',
  permissao: 'Faltou a permissão da agenda. Conecte de novo e deixe marcada a opção de agenda na tela do Google.',
  configurar: 'A conexão com o Google ainda não foi configurada neste site.',
  desligada: 'Falta ativar a Google Calendar API no projeto do Google Cloud.',
  google: 'O Google não respondeu agora. As aulas estão salvas no site e vão para a agenda depois.',
};

const MOTIVOS = { accessNotConfigured: 'desligada', insufficientPermissions: 'permissao' };

// lerLogin(): o login do Firebase, para o servidor saber quem pede. gravar(mudancas): grava no banco, falha com erro.
export function useGoogle({ uid, e, ligado, lerLogin, gravar }) {
  const [erro, setErro] = useState(null);
  const [trabalhando, setTrabalhando] = useState(false);
  const [vez, setVez] = useState(0); // muda para tentar de novo
  const acesso = useRef(null);
  const falhas = useRef(0);
  const atual = useRef();
  atual.current = { uid, e, ligado, gravar, lerLogin };
  const { cofre } = e.google;

  const servidor = useCallback(async (pedido) => {
    let r;
    try { r = await fetch('/api/google', { method: 'POST', headers: { Authorization: `Bearer ${await atual.current.lerLogin()}`, 'Content-Type': 'application/json' }, body: JSON.stringify(pedido) }); } catch { throw new ErroGoogle(0, 'google'); }
    const dados = await r.json().catch(() => ({}));
    if (!r.ok) throw new ErroGoogle(r.status, dados.erro ?? 'google');
    return dados;
  }, []);

  const guardarAcesso = (de, { acesso: valor, segundos }) => { acesso.current = { de, valor, ate: Date.now() + (segundos - 120) * 1000 }; return valor; };
  // Trocou a conta do site ou a do Google: a autorização de antes não serve mais.
  useEffect(() => { if (acesso.current?.de !== cofre) acesso.current = null; setErro(null); falhas.current = 0; }, [uid, cofre]);

  const agenda = useMemo(() => criarAgendaGoogle({
    pedirAcesso: async (novo) => {
      const de = atual.current.e.google.cofre;
      if (!novo && acesso.current?.de === de && acesso.current.ate > Date.now()) return acesso.current.valor;
      return guardarAcesso(de, await servidor({ acao: 'renovar', cofre: de }));
    },
  }), [servidor]);

  const plano = useMemo(() => (ligado && cofre ? planejar(e, e.google.aulas) : null), [ligado, cofre, e]);
  // Só o que falta fazer reinicia a espera; o resto do site pode mudar à vontade.
  const falta = plano && (plano.enviar.length || plano.apagar.length || plano.esquecer.length) ? JSON.stringify([plano.enviar.map((x) => [x.aula.id, x.s, x.meet]), plano.apagar, plano.esquecer]) : '';

  const vivo = useRef(true);
  useEffect(() => { vivo.current = true; return () => { vivo.current = false; }; }, []);
  const rodando = useRef(false);
  const espera = useRef();

  // Devolve true se deu errado.
  const trabalhar = useCallback(async (dono, chave) => {
    const continua = () => vivo.current && atual.current.ligado && atual.current.uid === dono && atual.current.e.google.cofre === chave;
    const meu = `google/${dono}`;
    if (!continua()) return;
    try {
      const { agendaId } = atual.current.e.google;
      const id = await agenda.abrir(agendaId, Intl.DateTimeFormat().resolvedOptions().timeZone);
      if (!continua()) return;
      // Agenda nova: nada do que já foi enviado vale nela.
      if (id !== agendaId) await atual.current.gravar({ [`${meu}/agendaId`]: id, [`${meu}/aulas`]: null });
      const { enviar, apagar, esquecer } = planejar(atual.current.e, id === agendaId ? atual.current.e.google.aulas : {});
      if (esquecer.length) await atual.current.gravar(Object.fromEntries(esquecer.map((a) => [`${meu}/aulas/${a}`, null])));
      for (const a of apagar) {
        if (!continua()) return;
        await agenda.apagar(id, a);
        await atual.current.gravar({ [`${meu}/aulas/${a}`]: null });
      }
      let recusada = null;
      for (const x of enviar) {
        if (!continua()) return;
        let meet;
        // Uma aula que o Google não aceitou não segura as outras.
        try { meet = await agenda.enviar(id, x); } catch (y) { if (y.status !== 400) throw y; recusada = y; continue; }
        // A aula pode ter mudado enquanto o Google respondia: o link só entra se ela ainda está sem nenhum.
        const agora = atual.current.e.aulas.find((a) => a.id === x.aula.id);
        await atual.current.gravar({ [`${meu}/aulas/${x.aula.id}`]: { s: x.s, fim: x.fim, meet }, ...(meet && agora && !agora.meet ? { [`aulas/${agora.turmaId}/${agora.id}/meet`]: meet } : {}) });
      }
      if (recusada) throw recusada;
      falhas.current = 0;
      setErro(null);
    } catch (x) {
      console.error(x);
      if (!continua()) return false;
      const motivo = EXPLICAR[MOTIVOS[x.motivo] ?? x.motivo] ? MOTIVOS[x.motivo] ?? x.motivo : x.status === 401 ? 'reconectar' : 'google';
      setErro(motivo);
      // Sem internet ou o Google fora do ar: tenta de novo, cada vez mais devagar. O resto depende da pessoa.
      if (motivo === 'google' && falhas.current < 6) { falhas.current += 1; clearTimeout(espera.current); espera.current = setTimeout(() => setVez((n) => n + 1), 15_000 * 2 ** falhas.current); }
      return true;
    }
  }, [agenda]);

  useEffect(() => {
    if (!falta || !cofre || rodando.current) return;
    // A espera junta mudanças seguidas e dá tempo de o banco recusar uma. A trava evita duas abas trabalhando juntas.
    const relogio = setTimeout(async () => {
      rodando.current = true;
      setTrabalhando(true);
      const fazer = () => trabalhar(uid, cofre);
      const errou = await (navigator.locks ? navigator.locks.request(`${IDA}-${uid}`, fazer) : fazer());
      rodando.current = false;
      setTrabalhando(false);
      if (!errou) setVez((n) => n + 1); // confere se algo mudou enquanto trabalhava
    }, 2500);
    return () => clearTimeout(relogio);
  }, [falta, cofre, uid, vez, trabalhar]);

  const conectar = useCallback(async () => {
    const ida = { estado: sorte(), verificador: sorte(), uid: atual.current.uid };
    sessionStorage.setItem(IDA, JSON.stringify(ida));
    const resumo = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(ida.verificador)));
    const desafio = btoa(String.fromCharCode(...resumo)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
    window.location.assign(`https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({
      client_id: CLIENTE, redirect_uri: voltaPara(), response_type: 'code', scope: ESCOPOS, access_type: 'offline', prompt: 'consent',
      state: ida.estado, code_challenge: desafio, code_challenge_method: 'S256', ...(atual.current.e.google.email ? { login_hint: atual.current.e.google.email } : {}),
    })}`);
  }, []);

  // A volta da tela do Google. Devolve null se conectou, ou o texto do que houve.
  const concluir = useCallback(async (parametros) => {
    let ida = null;
    try { ida = JSON.parse(sessionStorage.getItem(IDA)); sessionStorage.removeItem(IDA); } catch { /* sem ida guardada */ }
    if (parametros.get('error')) return parametros.get('error') === 'access_denied' ? 'A conta Google não foi conectada.' : EXPLICAR.google;
    if (!ida || ida.estado !== parametros.get('state') || ida.uid !== atual.current.uid || !parametros.get('code')) return 'Esta conexão não vale mais. Toque em “Conectar conta Google” de novo.';
    try {
      const r = await servidor({ acao: 'conectar', code: parametros.get('code'), verificador: ida.verificador, volta: voltaPara() });
      guardarAcesso(r.cofre, r);
      const meu = `google/${ida.uid}`;
      const antes = atual.current.e.google;
      // Outra conta Google: começa uma agenda nova nela.
      await atual.current.gravar({ [`${meu}/cofre`]: r.cofre, [`${meu}/email`]: r.email, ...(antes.email !== r.email ? { [`${meu}/agendaId`]: null, [`${meu}/aulas`]: null } : {}) });
      return null;
    } catch (x) {
      console.error(x);
      if (/permission/i.test(`${x.code} ${x.message}`)) return 'O banco recusou. Publique as regras novas no Firebase e tente de novo.';
      return x.motivo === 'reconectar' ? 'Esta conexão não vale mais. Toque em “Conectar conta Google” de novo.' : EXPLICAR[x.motivo] ?? 'Não deu certo agora. Tente de novo em instantes.';
    }
  }, [servidor]);

  // As aulas já enviadas ficam na agenda dela; o site só para de mexer.
  const desconectar = useCallback(async () => {
    const { uid: eu, e: ee } = atual.current;
    try { await servidor({ acao: 'sair', cofre: ee.google.cofre }); } catch (x) { console.error(x); /* desliga aqui de qualquer jeito */ }
    try { await atual.current.gravar({ [`google/${eu}/cofre`]: null }); return true; } catch (x) { console.error(x); return false; }
  }, [servidor]);
  const tentar = useCallback(() => { falhas.current = 0; setErro(null); setVez((n) => n + 1); }, []);

  const faltam = plano?.enviar.length ?? 0;
  const conectada = Boolean(cofre);
  return useMemo(() => (CLIENTE ? { conectada, faltam, erro, trabalhando, conectar, concluir, desconectar, tentar } : null), [conectada, faltam, erro, trabalhando, conectar, concluir, desconectar, tentar]);
}
