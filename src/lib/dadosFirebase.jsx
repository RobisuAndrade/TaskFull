// Modo real: login e banco no Firebase. Quem pode ler e gravar o quê está em database.rules.json.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { initializeApp } from 'firebase/app';
import {
  browserLocalPersistence, connectAuthEmulator, createUserWithEmailAndPassword, initializeAuth, onAuthStateChanged,
  sendEmailVerification, sendPasswordResetEmail, signInWithEmailAndPassword, signOut, updateProfile,
} from 'firebase/auth';
import { connectDatabaseEmulator, equalTo, get, getDatabase, onValue, orderByChild, push, query, ref, serverTimestamp, update } from 'firebase/database';
import { DIA } from './datas.js';
import { config, usarEmulador } from './config.js';
import { Contexto, novoCodigo, useAviso } from './contexto.jsx';
import { alunosDaPub } from './consultas.js';
import { copiaDoAluno } from './lacunas.js';
import { FINAL_USUARIO, montarAdmin } from './admin.js';
import { semUso, tipoArquivo } from './arquivos.js';
import { acertosDeVagas, chaveVaga, inicioDaChave } from './horarios.js';
import { useGoogle } from './useGoogle.js';
import { criarEnvios } from './envios.js';
import { guardarCasa, passosDaCarga } from './carga.js';
import { baixar, emBase64 } from './imagem.js';
import { limparNomes, semTags } from './links.js';
import { acessoTrocado, AJUSTES_PADRAO, alunoIdDe, aulasDoConvite, caminhos, estaBloqueado, montarEstado, papelDe, turmaEncerrada, VAZIO } from './montar.js';

const app = initializeApp(config);
const auth = initializeAuth(app, { persistence: browserLocalPersistence });
auth.languageCode = 'pt-BR';
const db = getDatabase(app);
if (usarEmulador) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  connectDatabaseEmulator(db, '127.0.0.1', 9000);
}

const ERROS = {
  'auth/invalid-credential': 'E-mail, usuário ou senha errados.',
  'auth/wrong-password': 'E-mail ou senha errados.',
  'auth/user-not-found': 'E-mail ou senha errados.',
  'auth/invalid-email': 'Confira o e-mail. Ele precisa ter @ e o final, como .com',
  'auth/email-already-in-use': 'Esse e-mail já tem conta. Use Entrar.',
  'auth/weak-password': 'A senha precisa ter pelo menos 8 letras ou números.',
  'auth/password-does-not-meet-requirements': 'A senha é fraca. Misture letras e números, com pelo menos 8.',
  'auth/too-many-requests': 'Foram muitas tentativas. Espere alguns minutos e tente de novo.',
  'auth/network-request-failed': 'Sem conexão. Confira a internet e tente de novo.',
  'auth/user-disabled': 'Esta conta foi desativada.',
  'auth/operation-not-allowed': 'O login por e-mail ainda não foi ligado no Firebase.',
};
export const explicarErro = (x) => ERROS[x?.code] ?? 'Não deu certo agora. Tente de novo em instantes.';

// Toda gravação passa por aqui.
const salvar = (mudancas) => update(ref(db), limparNomes(mudancas));
const recusou = (x) => /permission/i.test(`${x.code} ${x.message}`);
const REGRAS_ANTIGAS = 'O banco recusou. Publique as regras novas no Firebase e tente de novo.';
const CASAS = { professor: '/professor', aluno: '/aluno', admin: '/admin' };
const NAO_SALVOU = 'Não consegui salvar. Confira a internet e tente de novo.';
const aulaDoConvite = ({ inicio, minutos, assunto = '' }) => ({ inicio, minutos, assunto });
const novoId = () => push(ref(db)).key;
const codigoLongo = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (n) => n.toString(16).padStart(2, '0')).join('');
const usuarioDe = (u) => (u.email.endsWith(FINAL_USUARIO) ? u.email.slice(0, -FINAL_USUARIO.length) : '');
const corrigirPub = ({ tipo, titulo, texto, tema, link, respostas, prazo, criadaEm, anexos = [] }) => ({ tipo, titulo, texto, tema, link, respostas, prazo, criadaEm, anexos: anexos.map(({ id, nome, tamanho }) => ({ id, nome, tamanho })) });

function lerRascunhos(uid) {
  try { return JSON.parse(localStorage.getItem(`taskfull-rascunhos-${uid}`)) ?? {}; } catch { return {}; }
}

export default function ProvedorFirebase({ children }) {
  const { aviso, avisar } = useAviso();
  const [naFila, setNaFila] = useState({ salvando: 0, falhas: [] });
  // Um só por página: guarda o que ainda não teve resposta do banco.
  const [envios] = useState(() => criarEnvios({
    mandar: salvar,
    recusouLogo: (x, seRecusar) => { console.error(x); avisar(seRecusar && recusou(x) ? seRecusar : NAO_SALVOU); },
    aoMudar: setNaFila,
  }));
  const [usuario, setUsuario] = useState(undefined); // undefined: ainda conferindo
  const [raw, setRaw] = useState({});
  const [abriu, setAbriu] = useState(null); // uid cujos dados já chegaram uma vez
  const [falha, setFalha] = useState(false);
  const [conectado, setConectado] = useState(true);
  const [enviando, setEnviando] = useState([]);
  const [ligando, setLigando] = useState(false); // conta nova de aluno sendo ligada ao cadastro
  const [rascunhos, setRascunhos] = useState({});
  const [perfilNovo, setPerfilNovo] = useState(false); // professor que ainda não passou pela página de perfil
  const ouvindo = useRef(new Map());
  const uid = usuario?.uid;

  useEffect(() => onAuthStateChanged(auth, (u) => {
    for (const parar of ouvindo.current.values()) parar();
    ouvindo.current.clear();
    envios.limpar();
    setRaw({});
    setAbriu(null);
    setFalha(false);
    setPerfilNovo(false);
    setRascunhos(u ? lerRascunhos(u.uid) : {});
    setUsuario(u);
  }), [envios]);

  // Fechar a página agora perderia o que ainda não foi salvo.
  useEffect(() => {
    const segurar = (ev) => { if (envios.temPendencia()) ev.preventDefault(); };
    window.addEventListener('beforeunload', segurar);
    return () => window.removeEventListener('beforeunload', segurar);
  }, [envios]);

  // Só avisa que caiu depois de ter conectado, e com uma folga para não piscar.
  useEffect(() => {
    let id;
    const parar = onValue(ref(db, '.info/connected'), (s) => { clearTimeout(id); if (s.val()) setConectado(true); else id = setTimeout(() => setConectado(false), 5000); });
    return () => { clearTimeout(id); parar(); };
  }, []);

  // Ouve só os pedaços de que esta pessoa precisa e larga os que deixou de precisar.
  const querer = uid ? caminhos(raw, uid) : [];
  const chaveQuerer = querer.join('|');
  useEffect(() => {
    if (!uid) return;
    const quero = new Set(querer);
    for (const c of quero) {
      if (ouvindo.current.has(c)) continue;
      ouvindo.current.set(c, () => {});
      ouvindo.current.set(c, onValue(ref(db, c), (s) => setRaw((r) => ({ ...r, [c]: s.val() })), () => {
        if (!ouvindo.current.has(c)) return;
        setRaw((r) => ({ ...r, [c]: null }));
        // Estes só faltam quando as regras novas ainda não foram publicadas; o resto do site segue igual.
        if (!/^(admins\/|pedidos\/|convitesProfessor$|convitesAula\/|acessos\/|modelos\/|financeiro\/|publicacoesAluno\/|gabaritos\/|andamento\/|fotos\/|materiais\/|lousaMostra\/|diasFora\/|contatos\/|bloqueados\/|ultimosAcessos\/|professorHorarios\/|horarios\/|pedidosHorario\/|google\/)/.test(c)) setTimeout(() => ouvindo.current.has(c) && setFalha(true), 1500); // quem saiu de uma turma larga estes dados logo em seguida
      }));
    }
    for (const [c, parar] of ouvindo.current) if (!quero.has(c)) { parar(); ouvindo.current.delete(c); }
  }, [uid, chaveQuerer]);

  // As fotos entram depois, sem segurar a abertura da página.
  const completo = uid && querer.every((c) => raw[c] !== undefined || c.startsWith('fotos/'));
  useEffect(() => { if (completo) setAbriu(uid); }, [completo, uid]);

  const papel = uid ? papelDe(raw, uid) : null;
  useEffect(() => setFalha(false), [papel]);
  const admin = useMemo(() => (papel === 'admin' ? montarAdmin(raw) : null), [papel, raw]);
  const e = useMemo(() => {
    if (!uid) return VAZIO;
    const x = montarEstado(raw, uid, usuario.email);
    return { ...x, entregas: x.entregas.filter((y) => !enviando.includes(y.id)), rascunhos };
  }, [raw, uid, usuario, enviando, rascunhos]);
  const atual = useRef();
  atual.current = { e, raw, uid, usuario };

  // Primeira vez do professor: cria o perfil com o nome que ele deu no cadastro.
  useEffect(() => {
    if (abriu !== uid || papel !== 'professor' || raw[`perfis/${uid}`] !== null) return;
    const nome = (usuario.displayName || AJUSTES_PADRAO.nome).slice(0, 40);
    const { email: _, ...padrao } = AJUSTES_PADRAO;
    salvar({ [`perfis/${uid}`]: { ...padrao, nome, comoChamam: nome } }).catch(() => {});
    setPerfilNovo(true);
  }, [abriu, uid, papel, raw, usuario]);

  // Marcou aula ou folga em cima de um horário que está em um link enviado: ele some do link. Desmarcou: ele volta.
  const acertoRecusado = useRef(null);
  useEffect(() => {
    if (!completo || papel !== 'professor' || acertoRecusado.current === uid) return;
    const m = Object.fromEntries(acertosDeVagas(e).map((x) => [`horarios/${x.codigo}/vagas/${x.vaga}/ocupada`, x.ocupada || null]));
    // Se o banco recusar, não tenta de novo sem parar.
    if (Object.keys(m).length) salvar(m).catch((x) => { console.error(x); acertoRecusado.current = uid; });
  }, [completo, papel, uid, e]);

  // Só trabalha com tudo carregado e sem falha: dado faltando pareceria aula desmarcada.
  const google = useGoogle({ uid, e, ligado: Boolean(completo && conectado && !falha && papel === 'professor'), lerLogin: () => auth.currentUser.getIdToken(), gravar: salvar });

  // Anota quando o aluno entrou, para o professor. No máximo uma vez a cada 10 minutos.
  useEffect(() => {
    if (abriu !== uid || papel !== 'aluno') return;
    let ultima = 0;
    const anotar = () => {
      if (document.visibilityState !== 'visible' || Date.now() - ultima < 600_000) return;
      ultima = Date.now();
      const { raw: r } = atual.current;
      salvar({ [`ultimosAcessos/${r[`usuarios/${uid}`].turmaId}/${alunoIdDe(r, uid)}`]: serverTimestamp() }).catch(() => { /* não atrapalha o aluno */ });
    };
    anotar();
    document.addEventListener('visibilitychange', anotar);
    return () => document.removeEventListener('visibilitychange', anotar);
  }, [abriu, uid, papel]);

  // Grava tudo de uma vez. Devolve false (e avisa) se o banco recusar.
  const gravar = useCallback(async (mudancas, seRecusar) => {
    try { await salvar(mudancas); return true; }
    catch (x) { console.error(x); avisar(seRecusar && recusou(x) ? seRecusar : NAO_SALVOU); return false; }
  }, [avisar]);
  // Responde em até um décimo de segundo e termina de salvar depois. Se o banco recusar, a tela volta sozinha e NaoSalvo avisa.
  // Usar `gravar` quando a pessoa vai agir confiando no resultado: links, entregas, acesso e senha.
  const gravarJa = useCallback((mudancas, seRecusar, depois) => envios.guardar(mudancas, { seRecusar, depois }), [envios]);

  const saindo = useRef(false);

  const acoes = useMemo(() => {
    // Apaga do banco os arquivos que saíram de uma publicação e não estão em nenhuma outra, nem nas turmas excluídas.
    const limparArquivos = async (ids, pubId) => {
      if (!ids.length) return;
      const { e: ee, uid: eu } = atual.current;
      try {
        const guardadas = await Promise.all(ee.turmasExcluidas.map(async (t) => Object.values((await get(ref(db, `publicacoes/${t.id}`))).val() ?? {})));
        const livres = semUso(ids, [...[...ee.publicacoes, ...ee.guardados].filter((p) => p.id !== pubId), ...guardadas.flat()]);
        if (livres.length) await salvar(Object.fromEntries(livres.map((id) => [`arquivos/${eu}/${id}`, null])));
      } catch (x) { console.error(x); /* sobra um arquivo sem uso no banco; a tela não muda */ }
    };
    const pubDe = (id) => [...atual.current.e.publicacoes, ...atual.current.e.guardados].find((p) => p.id === id);
    const entregaPor = (id) => atual.current.e.entregas.find((x) => x.id === id);
    const convite = (t, a) => ({ turmaId: t.id, professorId: atual.current.uid, nome: t.nome, dia: t.dia, horario: t.horario, comoChamam: a.comoChamam, espaco: a.espaco, cor: a.cor });
    const conviteAluno = (t, aulas, a) => ({ alunoId: t.id, professorId: atual.current.uid, nome: t.nome, comoChamam: a.comoChamam, espaco: a.espaco, cor: a.cor, aulas: aulasDoConvite(aulas), ...(t.experimental ? { experimental: true } : {}) });
    const turmaDe = (id) => atual.current.e.turmas.find((t) => t.id === id);
    const excluidaDe = (id) => atual.current.e.turmasExcluidas.find((t) => t.id === id);
    const aulasDe = (id) => atual.current.e.aulas.filter((a) => a.turmaId === id);
    // Se a aula é de um aluno só, o link dele mostra os horários novos.
    const horariosNoLink = (turmaId, aulas) => { const t = turmaDe(turmaId); return t?.individual ? { [`convitesAluno/${t.codigo}/aulas`]: aulasDoConvite(aulas) } : {}; };
    const temConvite = (a) => Boolean(atual.current.raw[`convitesAula/${a.turmaId}`]?.[a.id]);
    // novo(aula) devolve o cancelamento, null para a aula voltar, ou undefined para não mexer nela.
    const trocarSemAula = (novo) => {
      const m = {};
      const turmas = new Set();
      const aulas = atual.current.e.aulas.map((a) => {
        const semAula = novo(a);
        if (semAula === undefined) return a;
        m[`aulas/${a.turmaId}/${a.id}/semAula`] = semAula;
        if (semAula && temConvite(a)) m[`convitesAula/${a.turmaId}/${a.id}`] = null;
        turmas.add(a.turmaId);
        return { ...a, semAula };
      });
      for (const t of turmas) Object.assign(m, horariosNoLink(t, aulas.filter((a) => a.turmaId === t)));
      return m;
    };
    const salvarRascunhos = (fn) => setRascunhos((antes) => {
      const r = fn({ ...antes });
      try { localStorage.setItem(`taskfull-rascunhos-${atual.current.uid}`, JSON.stringify(r)); } catch { /* vale até fechar a página */ }
      return r;
    });
    return {
      // Usado pela lousa: ouve só enquanto a tela dela está aberta. marcados: traz só os itens que têm esse campo ligado.
      ouvirNo: (caminho, fn, marcados) => onValue(marcados ? query(ref(db, caminho), orderByChild(marcados), equalTo(true)) : ref(db, caminho), (s) => fn(s.val()), (x) => { console.error(x); fn(null, true); }),
      // ja: a tela responde antes do banco. A lousa não usa, porque tem o próprio "Salvando".
      gravarNo: (mudancas, ja) => (ja ? gravarJa : gravar)(mudancas, REGRAS_ANTIGAS),
      liberar: (id) => gravar({ [`liberados/${id}`]: true }),
      bloquear: (id) => gravar({ [`liberados/${id}`]: null }),
      recusar: (id) => gravar({ [`pedidos/${id}`]: null }),
      gerarConvite: async (para) => {
        const codigo = codigoLongo();
        try {
          await salvar({ [`convitesProfessor/${codigo}`]: { ...(para ? { para } : {}), criadoEm: serverTimestamp(), expiraEm: Date.now() + 7 * DIA } });
          return true;
        } catch (x) {
          console.error(x);
          avisar(recusou(x) ? REGRAS_ANTIGAS : 'Não consegui criar o link. Confira a internet e tente de novo.');
          return false;
        }
      },
      apagarConvite: (codigo) => gravar({ [`convitesProfessor/${codigo}`]: null }),
      salvarAjustes: ({ nome, comoChamam, espaco, idioma, cor }) => {
        const m = { [`perfis/${atual.current.uid}`]: { nome, comoChamam, espaco, idioma, cor } };
        for (const t of atual.current.e.turmas) {
          if (t.individual) for (const [k, v] of Object.entries({ comoChamam, espaco, cor })) m[`convitesAluno/${t.codigo}/${k}`] = v;
          else m[`convites/${t.codigo}`] = convite(t, { comoChamam, espaco, cor });
        }
        for (const h of atual.current.e.horarios) for (const [k, v] of Object.entries({ comoChamam, espaco, cor })) m[`horarios/${h.codigo}/${k}`] = v;
        return gravarJa(m);
      },
      salvarFoto: (foto) => gravarJa({ [`fotos/${alunoIdDe(atual.current.raw, atual.current.uid)}`]: foto }, REGRAS_ANTIGAS),
      enviarArquivo: async (arquivo) => {
        const id = novoId();
        let dados;
        try { dados = await emBase64(arquivo); } catch { avisar(`Não consegui ler “${arquivo.name}”. Escolha o arquivo de novo.`); return false; }
        return await gravar({ [`arquivos/${atual.current.uid}/${id}`]: dados }, REGRAS_ANTIGAS) && id;
      },
      // O conteúdo do arquivo, para mostrar no site ou pôr na lousa. Quem é aluno lê o que é do seu professor.
      lerAnexo: async ({ id }) => {
        const { raw: r, uid: eu } = atual.current;
        const dono = r[`usuarios/${eu}`]?.professorId && r[`liberados/${eu}`] !== true ? r[`usuarios/${eu}`].professorId : eu;
        try {
          const dados = (await get(ref(db, `arquivos/${dono}/${id}`))).val();
          if (!dados) avisar('Este arquivo não existe mais.');
          return dados;
        } catch (x) { console.error(x); avisar('Não consegui abrir o arquivo. Confira a internet e tente de novo.'); return null; }
      },
      async baixarAnexo({ id, nome }) { const dados = await this.lerAnexo({ id }); if (dados) baixar(dados, nome, tipoArquivo(nome)); },
      criarTurma: async ({ nome, dia, horario }) => {
        const { uid: eu, e: ee } = atual.current;
        const t = { id: novoId(), nome, dia, horario, codigo: novoCodigo() };
        const ok = await gravar({
          [`turmas/${t.id}`]: { professorId: eu, nome, dia, horario, codigo: t.codigo },
          [`professorTurmas/${eu}/${t.id}`]: true,
          [`convites/${t.codigo}`]: convite(t, ee.ajustes),
        });
        return ok && t.id;
      },
      renomearTurma: (id, nome) => {
        const { e: ee } = atual.current;
        const t = ee.turmas.find((x) => x.id === id);
        return gravarJa({ [`turmas/${id}/nome`]: nome, [`convites/${t.codigo}`]: convite({ ...t, nome }, ee.ajustes) });
      },
      // Só esconde: o que é da turma continua no banco. Os convites saem, para ninguém entrar.
      excluirTurma: (id) => {
        const { e: ee, raw: r } = atual.current;
        const m = { [`turmas/${id}/excluidaEm`]: serverTimestamp(), [`convites/${ee.turmas.find((x) => x.id === id).codigo}`]: null };
        for (const a of Object.keys(r[`convitesAula/${id}`] ?? {})) m[`convitesAula/${id}/${a}`] = null;
        return gravarJa(m, REGRAS_ANTIGAS);
      },
      restaurarTurma: (id) => {
        const { e: ee } = atual.current;
        const t = ee.turmasExcluidas.find((x) => x.id === id);
        return gravarJa({ [`turmas/${id}/excluidaEm`]: null, [`convites/${t.codigo}`]: convite(t, ee.ajustes) });
      },
      // O aluno passa a existir antes de criar a senha: já dá para pôr em turma, marcar aula e mandar atividade.
      // experimental: ainda não é aluno, só vai fazer uma aula para conhecer.
      cadastrarAluno: async ({ nome, grupo, experimental, email }) => {
        const { uid: eu, e: ee } = atual.current;
        const t = { id: novoId(), nome, codigo: codigoLongo(), ...(experimental ? { experimental: true } : {}) };
        const ok = await gravar({
          [`turmas/${t.id}`]: { professorId: eu, nome, codigo: t.codigo, individual: true, ...(grupo ? { grupo } : {}), ...(experimental ? { experimental: true } : {}) },
          [`professorTurmas/${eu}/${t.id}`]: true,
          [`alunos/${t.id}/${t.id}`]: { nome },
          ...(grupo ? { [`alunos/${grupo}/${t.id}`]: { ficha: true } } : {}),
          [`convitesAluno/${t.codigo}`]: { ...conviteAluno(t, [], ee.ajustes), ...(email ? { email } : {}) },
        }, REGRAS_ANTIGAS);
        return ok && t.id;
      },
      // false: fechou, e vira aluno com o mesmo link, senha, aulas e lousa. true: desfaz.
      marcarExperimental: (id, sim) => gravarJa({ [`turmas/${id}/experimental`]: sim || null, [`convitesAluno/${turmaDe(id).codigo}/experimental`]: sim || null }, REGRAS_ANTIGAS),
      renomearAluno: (id, nome) => gravarJa({ [`turmas/${id}/nome`]: nome, [`alunos/${id}/${id}/nome`]: nome, [`convitesAluno/${turmaDe(id).codigo}/nome`]: nome }),
      mudarGrupo: (id, grupo) => {
        const antes = turmaDe(id).grupo;
        return gravarJa({ [`turmas/${id}/grupo`]: grupo || null, ...(antes ? { [`alunos/${antes}/${id}`]: null } : {}), ...(grupo ? { [`alunos/${grupo}/${id}`]: { ficha: true } } : {}) });
      },
      // A conta antiga deixa de valer e o link muda. Tudo o que o aluno fez fica no cadastro, não na conta.
      // Com e-mail, o link novo já vem com ele: é assim que o professor troca o login, porque o Firebase só deixa cada um mudar o próprio.
      liberarSenha: (id, email) => {
        const t = turmaDe(id);
        const codigo = codigoLongo();
        return gravar({
          [`acessos/${id}`]: null, [`turmas/${id}/codigo`]: codigo, [`alunos/${id}/${id}`]: { nome: t.nome },
          [`convitesAluno/${t.codigo}`]: null, [`convitesAluno/${codigo}`]: { ...conviteAluno(t, aulasDe(id), atual.current.e.ajustes), ...(email ? { email } : {}) },
          ...(email ? { [`contatos/${atual.current.uid}/${id}`]: { telefone: atual.current.e.contatos[id]?.telefone ?? '', email } } : {}),
        }, REGRAS_ANTIGAS);
      },
      // Bloquear guarda qual era a conta e tira o acesso dela; desbloquear devolve. As regras do banco cumprem os dois.
      bloquearAluno: ({ id, turmaId }) => {
        const t = turmaDe(id);
        return gravar(t ? { [`bloqueados/${id}/${id}`]: atual.current.raw[`acessos/${id}`] ?? true, [`acessos/${id}`]: null, [`convitesAluno/${t.codigo}/fechado`]: true } : { [`bloqueados/${turmaId}/${id}`]: true }, REGRAS_ANTIGAS);
      },
      desbloquearAluno: ({ id, turmaId }) => {
        const t = turmaDe(id);
        const era = atual.current.raw[`bloqueados/${id}`]?.[id];
        return gravar(t ? { [`bloqueados/${id}/${id}`]: null, ...(typeof era === 'string' ? { [`acessos/${id}`]: era } : {}), [`convitesAluno/${t.codigo}/fechado`]: null } : { [`bloqueados/${turmaId}/${id}`]: null }, REGRAS_ANTIGAS);
      },
      excluirAluno: (id) => {
        const t = turmaDe(id);
        return gravarJa({ [`turmas/${id}/excluidaEm`]: serverTimestamp(), [`convitesAluno/${t.codigo}/fechado`]: true, ...(t.grupo ? { [`alunos/${t.grupo}/${id}`]: null } : {}) });
      },
      restaurarAluno: (id) => {
        const t = excluidaDe(id);
        const { comoChamam, espaco, cor } = atual.current.e.ajustes;
        const c = `convitesAluno/${t.codigo}`;
        return gravarJa({ [`turmas/${id}/excluidaEm`]: null, [`${c}/fechado`]: atual.current.raw[`bloqueados/${id}`]?.[id] ? true : null, [`${c}/comoChamam`]: comoChamam, [`${c}/espaco`]: espaco, [`${c}/cor`]: cor, ...(t.grupo ? { [`alunos/${t.grupo}/${id}`]: { ficha: true } } : {}) });
      },
      salvarPublicacao: async (dados) => {
        const id = dados.id ?? novoId();
        const antiga = dados.id && pubDe(id);
        const publicar = dados.status === 'publicada';
        const pub = corrigirPub({ ...dados, criadaEm: antiga && (antiga.status === dados.status) ? antiga.criadaEm : Date.now() });
        const rasc = `rascunhosPub/${atual.current.uid}/${id}`;
        const ficaram = new Set(pub.anexos.map((a) => a.id));
        // Os arquivos que saíram só são apagados depois que o banco confirmar.
        const limpar = () => { if (antiga) limparArquivos(antiga.anexos.map((a) => a.id).filter((a) => !ficaram.has(a)), id); };
        const ok = await gravarJa(dados.status === 'guardado' ? { [`materiais/${atual.current.uid}/${id}`]: pub, [rasc]: null } : publicar ? { [`publicacoes/${dados.turmaId}/${id}`]: pub, [rasc]: null } : { [rasc]: { ...pub, turmaId: dados.turmaId } }, pub.anexos.length || dados.status === 'guardado' ? REGRAS_ANTIGAS : undefined, limpar);
        return ok && id;
      },
      excluirPublicacao: async (id) => {
        const p = pubDe(id);
        const apagar = (m) => gravarJa(m, undefined, () => limparArquivos(p.anexos.map((a) => a.id), id));
        if (p.status === 'guardado') return apagar({ [`materiais/${atual.current.uid}/${id}`]: null });
        if (p.status === 'rascunho') return apagar({ [`rascunhosPub/${atual.current.uid}/${id}`]: null });
        const m = { [p.para ? `publicacoesAluno/${p.turmaId}/${p.para}/${id}` : `publicacoes/${p.turmaId}/${id}`]: null, ...(p.partes ? { [`gabaritos/${p.turmaId}/${id}`]: null } : {}) };
        for (const a of alunosDaPub(atual.current.e, p)) for (const no of ['entregas', 'correcoes', 'correcoesAbertas', 'vistos', 'lembretes', ...(p.partes ? ['andamento'] : [])]) m[`${no}/${p.turmaId}/${a.id}/${id}`] = null;
        return apagar(m);
      },
      marcarVisto: (pubId, alunoId) => gravar({ [`vistos/${pubDe(pubId).turmaId}/${alunoId}/${pubId}`]: true }),
      lembrar: (pubId) => {
        const p = pubDe(pubId);
        const m = {};
        for (const a of alunosDaPub(atual.current.e, p)) if (!entregaPor(`${pubId}_${a.id}`)) m[`lembretes/${p.turmaId}/${a.id}/${pubId}`] = Date.now();
        return gravarJa(m);
      },
      guardarRascunho: (chave, dados) => salvarRascunhos((r) => ({ ...r, [chave]: dados })),
      entregar: async (pubId, alunoId, { texto, respostas }) => {
        const t = pubDe(pubId).turmaId;
        const id = `${pubId}_${alunoId}`;
        // Só mostra "Entregue!" depois que o banco confirmar.
        setEnviando((x) => [...x, id]);
        const ok = await gravar({ [`entregas/${t}/${alunoId}/${pubId}`]: { ...(respostas ? { respostas } : { texto }), enviadaEm: serverTimestamp() }, [`lembretes/${t}/${alunoId}/${pubId}`]: null, ...(respostas ? { [`andamento/${t}/${alunoId}/${pubId}`]: null } : {}) });
        if (ok) salvarRascunhos((r) => { delete r[id]; return r; });
        setEnviando((x) => x.filter((y) => y !== id));
        return ok;
      },
      salvarCorrecao: (entregaId, { marcas, comentario, nota, devolvidaEm, vista }) => {
        const x = entregaPor(entregaId);
        if (!x) return false;
        const fim = `${x.turmaId}/${x.alunoId}/${x.pubId}`;
        const c = { marcas, comentario, nota, entregaEm: x.enviadaEm };
        return gravarJa(devolvidaEm
          ? { [`correcoes/${fim}`]: { ...c, devolvidaEm, vista: Boolean(vista) }, [`correcoesAbertas/${fim}`]: null }
          : { [`correcoesAbertas/${fim}`]: c });
      },
      marcarPagamento: (alunoId, situacao) => gravarJa({ [`financeiro/${atual.current.uid}/${alunoId}/situacao`]: situacao, [`financeiro/${atual.current.uid}/${alunoId}/em`]: serverTimestamp() }, REGRAS_ANTIGAS),
      observarPagamento: (alunoId, obs) => gravarJa({ [`financeiro/${atual.current.uid}/${alunoId}/obs`]: obs || null }, REGRAS_ANTIGAS),
      salvarModelo: async ({ id = novoId(), titulo, texto, conteudo, lacunas, questoes }) =>
        await gravarJa({ [`modelos/${atual.current.uid}/${id}`]: { titulo, texto, conteudo, lacunas, questoes, mudadoEm: Date.now() } }, REGRAS_ANTIGAS) && id,
      excluirModelo: (id) => gravarJa({ [`modelos/${atual.current.uid}/${id}`]: null }),
      // Cada destino ganha uma cópia sem as respostas; o gabarito fica onde só a professora lê.
      enviarModelo: async (modelo, destinos, prazo) => {
        const { id: modeloId, titulo, texto } = modelo;
        const { partes, gabarito } = copiaDoAluno(modelo);
        const m = {};
        const ids = destinos.map(({ turmaId, alunoId }) => {
          const id = novoId();
          m[alunoId ? `publicacoesAluno/${turmaId}/${alunoId}/${id}` : `publicacoes/${turmaId}/${id}`] = { tipo: 'atividade', titulo, texto, prazo, criadaEm: Date.now(), modeloId, partes };
          m[`gabaritos/${turmaId}/${id}`] = gabarito;
          return id;
        });
        return await gravarJa(m, REGRAS_ANTIGAS) && ids;
      },
      // Grava a cada pausa na digitação; se falhar, a resposta continua na tela e a entrega avisa.
      guardarAndamento: (pubId, alunoId, respostas) => salvar({ [`andamento/${pubDe(pubId).turmaId}/${alunoId}/${pubId}`]: { respostas, em: serverTimestamp() } }).catch((x) => console.error(x)),
      salvarCorrecaoItens: (pubId, alunoId, { itens, comentario, nota, devolvidaEm, vista }) => {
        const fim = `${pubDe(pubId).turmaId}/${alunoId}/${pubId}`;
        const c = { itens, comentario, nota, entregaEm: entregaPor(`${pubId}_${alunoId}`)?.enviadaEm ?? 0 };
        return gravarJa(devolvidaEm
          ? { [`correcoes/${fim}`]: { ...c, devolvidaEm, vista: Boolean(vista) }, [`correcoesAbertas/${fim}`]: null }
          : { [`correcoesAbertas/${fim}`]: c }, REGRAS_ANTIGAS);
      },
      marcarCorrecaoVista: (entregaId) => { const x = entregaPor(entregaId); return gravar({ [`correcoes/${x.turmaId}/${x.alunoId}/${x.pubId}/vista`]: true }); },
      // confirmar: espera o banco, para quem ainda vai fazer outra coisa que depende da aula marcada.
      salvarAulas: (aulas, { confirmar } = {}) => {
        const novas = aulas.map((a) => ({ ...a, id: novoId() }));
        const m = {};
        for (const { turmaId, id, ...a } of novas) m[`aulas/${turmaId}/${id}`] = a;
        for (const t of new Set(novas.map((a) => a.turmaId))) Object.assign(m, horariosNoLink(t, [...aulasDe(t), ...novas.filter((a) => a.turmaId === t)]));
        return (confirmar ? gravar : gravarJa)(m);
      },
      mudarAula: (id, { turmaId, ...a }) => {
        const antes = atual.current.e.aulas.find((x) => x.id === id);
        const mudou = antes.turmaId !== turmaId;
        return gravarJa({
          ...(mudou ? { [`aulas/${antes.turmaId}/${id}`]: null } : {}), [`aulas/${turmaId}/${id}`]: a,
          // O convite já mandado acompanha a mudança. Se a aula foi para outra turma, ele volta a mostrar só a turma.
          ...(temConvite(antes) ? { [`convitesAula/${antes.turmaId}/${id}`]: mudou ? null : aulaDoConvite(a) } : {}),
          ...(mudou ? horariosNoLink(antes.turmaId, aulasDe(antes.turmaId).filter((x) => x.id !== id)) : {}),
          ...horariosNoLink(turmaId, [...aulasDe(turmaId).filter((x) => x.id !== id), { ...a, id }]),
        }, a.remarcadaDe ? REGRAS_ANTIGAS : undefined);
      },
      excluirAula: (id) => {
        const a = atual.current.e.aulas.find((x) => x.id === id);
        return gravarJa({ [`aulas/${a.turmaId}/${id}`]: null, ...(temConvite(a) ? { [`convitesAula/${a.turmaId}/${id}`]: null } : {}), ...horariosNoLink(a.turmaId, aulasDe(a.turmaId).filter((x) => x.id !== id)) });
      },
      // Marca os dias e cancela as aulas escolhidas. A aula cancelada continua no banco, para o aluno ver o aviso.
      salvarFolga: async ({ id = novoId(), tipo, de, ate, horaDe, horaAte, recado, avisados }, ids) => {
        const semAula = { tipo, recado, marca: id };
        const m = trocarSemAula((a) => (ids.includes(a.id) ? semAula : a.semAula?.marca === id ? null : undefined));
        return await gravarJa({ [`diasFora/${atual.current.uid}/${id}`]: { tipo, de, ate, ...(horaDe ? { horaDe, horaAte } : {}), recado, avisados }, ...m }, REGRAS_ANTIGAS) && id;
      },
      excluirFolga: (id) => gravarJa({ [`diasFora/${atual.current.uid}/${id}`]: null, ...trocarSemAula((a) => (a.semAula?.marca === id ? null : undefined)) }),
      voltarAula: (id) => gravarJa(trocarSemAula((a) => (a.id === id ? null : undefined))),
      marcarAvisado: (folgaId, quem) => gravar({ [`diasFora/${atual.current.uid}/${folgaId}/avisados/${quem}`]: Date.now() }),
      salvarContato: (alunoId, { telefone, email }) => {
        const t = turmaDe(alunoId);
        return gravarJa({
          [`contatos/${atual.current.uid}/${alunoId}`]: telefone || email ? { telefone, email } : null,
          ...(t?.individual && !t.entrou ? { [`convitesAluno/${t.codigo}/email`]: email || null } : {}), // vem sugerido no cadastro do aluno
        }, REGRAS_ANTIGAS);
      },
      // Horários livres em um link. Quem abre só vê o que está em `horarios`; quem pediu cada um fica em `pedidosHorario`, que só o professor lê.
      criarHorarios: async ({ para, nome, minutos, recado, inicios }) => {
        const { uid: eu, e: { ajustes: { comoChamam, espaco, cor } } } = atual.current;
        const codigo = codigoLongo();
        return await gravar({
          [`horarios/${codigo}`]: { professorId: eu, comoChamam, espaco, cor, minutos, recado, criadoEm: Date.now(), ...(para ? { para, nome } : {}), vagas: Object.fromEntries(inicios.map((inicio) => [chaveVaga(inicio), { inicio }])) },
          [`professorHorarios/${eu}/${codigo}`]: true,
        }, REGRAS_ANTIGAS) && codigo;
      },
      mudarHorarios: (codigo, { recado, por, tirar }) => gravarJa({
        [`horarios/${codigo}/recado`]: recado,
        ...Object.fromEntries(tirar.map((t) => [`horarios/${codigo}/vagas/${chaveVaga(t)}`, null])),
        ...Object.fromEntries(por.map((inicio) => [`horarios/${codigo}/vagas/${chaveVaga(inicio)}`, { inicio }])),
      }, REGRAS_ANTIGAS),
      encerrarHorarios: (codigo) => gravar({ [`horarios/${codigo}`]: null, [`pedidosHorario/${codigo}`]: null, [`professorHorarios/${atual.current.uid}/${codigo}`]: null }),
      responderPedido: ({ codigo, vaga, id }, sim) => {
        const onde = `horarios/${codigo}/vagas/${vaga}`;
        const existe = atual.current.e.horarios.find((h) => h.codigo === codigo)?.vagas[vaga];
        return gravar({ [`pedidosHorario/${codigo}/${vaga}`]: null, ...(sim ? { [onde]: { inicio: inicioDaChave(vaga), tomada: id, confirmada: true } } : existe ? { [`${onde}/tomada`]: null } : {}) });
      },
      // Deixa a aula visível para quem abrir o link, mesmo sem conta. O link do Meet fica de fora.
      convidarParaAula: async (id) => {
        const a = atual.current.e.aulas.find((x) => x.id === id);
        if (temConvite(a)) return true;
        const copia = aulaDoConvite(a);
        try {
          await salvar({ [`convitesAula/${a.turmaId}/${id}`]: copia });
          setRaw((r) => ({ ...r, [`convitesAula/${a.turmaId}`]: { ...r[`convitesAula/${a.turmaId}`], [id]: copia } }));
          return true;
        } catch (x) {
          console.error(x);
          avisar(recusou(x) ? REGRAS_ANTIGAS : 'Não consegui criar o convite. Confira a internet e tente de novo.');
          return false;
        }
      },
    };
  }, [gravar, gravarJa, avisar]);

  // Estas devolvem o texto do erro, ou null se deu certo. As telas mostram embaixo do campo.
  const conta = useMemo(() => {
    const pedir = (u, nome) => salvar({ [`pedidos/${u.uid}`]: { nome: nome.slice(0, 40), email: u.email, em: serverTimestamp() } });
    const ligar = (codigo, c, nome) => {
      const u = auth.currentUser;
      const usuario = usuarioDe(u);
      return salvar({
        [`acessos/${c.alunoId}`]: u.uid,
        [`usuarios/${u.uid}`]: { alunoId: c.alunoId, turmaId: c.alunoId, professorId: c.professorId, codigo },
        [`alunos/${c.alunoId}/${c.alunoId}`]: { nome, ...(usuario ? { usuario } : { email: u.email }) },
        [`convitesAluno/${codigo}/usado`]: usuario,
        ...(c.email ? { [`convitesAluno/${codigo}/email`]: null } : {}), // já serviu: o link não fica mostrando o e-mail
      });
    };
    // O cadastro pede e-mail. Quem entrou antes disso, sem e-mail, continua com o usuário que recebeu.
    // `logins` só diz se um usuário já existe, um por vez. Ninguém consegue pedir a lista. O banco não aceita ponto no nome.
    const noLogins = (usuario) => `logins/${usuario.replace('.', ',')}`;
    const reservar = (u) => { if (usuarioDe(u).includes('.')) salvar({ [noLogins(usuarioDe(u))]: true }).catch((x) => console.error(x)); };
    const tentar = async (fn) => { try { await fn(); return null; } catch (x) { console.error(x); return explicarErro(x); } };
    return {
      entrar: (email, senha) => tentar(async () => reservar((await signInWithEmailAndPassword(auth, email, senha)).user)),
      criar: (nome, email, senha, professor) => tentar(async () => {
        const { user } = await createUserWithEmailAndPassword(auth, email, senha);
        await updateProfile(user, { displayName: semTags(nome) });
        // Se o pedido falhar, a tela seguinte tem um botão para pedir de novo.
        if (professor) await pedir(user, nome).catch((x) => console.error(x));
      }),
      lerConviteAluno: async (codigo) => (/^[a-f0-9]{32}$/.test(codigo) ? (await get(ref(db, `convitesAluno/${codigo}`))).val() : null),
      criarAluno: (f, codigo, c) => tentar(async () => {
        const nome = `${f.nome} ${f.sobrenome}`.slice(0, 60);
        const { user } = await createUserWithEmailAndPassword(auth, f.email, f.senha);
        setLigando(true);
        try {
          await updateProfile(user, { displayName: semTags(nome) });
          await ligar(codigo, c, nome);
          // O e-mail pronto e gratuito do Firebase. Sem ele a conta funciona igual, então uma falha aqui não atrapalha.
          sendEmailVerification(user).then(() => avisar(`Mandamos um e-mail para ${f.email} sobre a sua conta nova. Olhe também no spam.`), (x) => console.error(x));
        } finally { setLigando(false); }
      }),
      ligarAluno: (codigo, c, nome) => tentar(async () => {
        await ligar(codigo, c, nome);
        // Se esta conta já tinha perdido o acesso, o banco parou de avisar sobre ele: volta a ouvir.
        const onde = `acessos/${c.alunoId}`;
        ouvindo.current.get(onde)?.();
        ouvindo.current.delete(onde);
        setRaw((r) => ({ ...r, [onde]: auth.currentUser.uid }));
      }),
      pedirLiberacao: (nome) => tentar(() => pedir(auth.currentUser, nome)),
      recuperar: async (email) => {
        const erro = await tentar(() => sendPasswordResetEmail(auth, email));
        return erro;
      },
      ouvirHorarios: (codigo, fn) => {
        if (!/^[a-f0-9]{32}$/.test(codigo)) { fn(null); return () => {}; }
        return onValue(ref(db, `horarios/${codigo}`), (s) => fn(s.val()), (x) => { console.error(x); fn(null, true); });
      },
      // Pega a vaga e deixa o pedido na mesma gravação. Se outra pessoa chegou antes, o banco recusa.
      pedirHorario: async (codigo, vaga, dados) => {
        const id = codigoLongo();
        try {
          await salvar({ [`horarios/${codigo}/vagas/${vaga}/tomada`]: id, [`pedidosHorario/${codigo}/${vaga}`]: { ...dados, id, em: serverTimestamp() } });
          return { id };
        } catch (x) { console.error(x); return { erro: recusou(x) ? 'Esse horário acabou de sair da lista. Escolha outro.' : explicarErro(x) }; }
      },
      // Sair com algo no caminho faria o banco recusar. Espera um pouco; quem insistir sai assim mesmo.
      sair: async () => {
        if (!saindo.current && !await envios.terminar(4000)) {
          saindo.current = true;
          setTimeout(() => { saindo.current = false; }, 15_000);
          avisar('Ainda estou salvando a última mudança. Espere a internet voltar, ou toque em Sair de novo para sair sem salvar.');
          return false;
        }
        await signOut(auth);
        return true;
      },
      perfilVisto: () => setPerfilNovo(false),
      lerConvite: async (codigo) => (await get(ref(db, `convites/${codigo}`))).val(),
      // Sem a aula (desmarcada, ou regras ainda não publicadas), o convite mostra só a turma.
      lerAulaConvite: async (turmaId, id) => {
        if (!/^[\w-]{1,64}$/.test(id ?? '')) return null;
        return get(ref(db, `convitesAula/${turmaId}/${id}`)).then((s) => s.val(), () => null);
      },
      conviteProfessorVale: async (codigo) => {
        if (!/^[a-f0-9]{32}$/.test(codigo)) return false;
        // Só estes dois campos são públicos: "para" é uma anotação do administrador.
        const [expiraEm, usadoPor] = await Promise.all(['expiraEm', 'usadoPor'].map(async (k) => (await get(ref(db, `convitesProfessor/${codigo}/${k}`))).val()));
        return Boolean(!usadoPor && expiraEm > Date.now());
      },
      // Gasta o convite e libera a conta na mesma gravação: ou acontece tudo, ou nada.
      usarConviteProfessor: async (codigo, nome) => {
        const u = auth.currentUser;
        try {
          if (u.displayName !== semTags(nome)) await updateProfile(u, { displayName: semTags(nome) });
          await salvar({
            [`convitesProfessor/${codigo}/usadoPor`]: u.uid,
            [`convitesProfessor/${codigo}/usadoEm`]: serverTimestamp(),
            [`pedidos/${u.uid}`]: { nome: nome.slice(0, 40), email: u.email, em: serverTimestamp(), convite: codigo },
            [`liberados/${u.uid}`]: true,
          });
          return null;
        } catch (x) {
          console.error(x);
          const texto = recusou(x) ? 'Este convite não serve para esta conta ou não vale mais. Fale com quem cuida do site.' : explicarErro(x);
          avisar(texto);
          return texto;
        }
      },
      entrarNaTurma: (codigo, convite, nome) => tentar(() => {
        const u = auth.currentUser;
        return salvar({
          [`alunos/${convite.turmaId}/${u.uid}`]: { nome, email: u.email, codigo },
          [`usuarios/${u.uid}`]: { turmaId: convite.turmaId, professorId: convite.professorId },
        });
      }),
    };
  }, [avisar, envios]);

  const fase = ligando || usuario === undefined || (uid && abriu !== uid) ? 'carregando' : !uid ? 'fora' : papel;
  const pediu = Boolean(uid && raw[`pedidos/${uid}`]);
  const encerrada = Boolean(uid) && turmaEncerrada(raw, uid);
  const bloqueado = Boolean(uid) && estaBloqueado(raw, uid);
  const trocado = Boolean(uid) && acessoTrocado(raw, uid);
  const carga = fase === 'carregando' ? passosDaCarga(raw, querer) : null;
  useEffect(() => { if (fase !== 'carregando') guardarCasa(CASAS[fase]); }, [fase]);
  // As telas avisam por aqui: "salvo" só aparece quando estiver salvo mesmo.
  const avisarSalvo = useCallback((texto) => envios.avisar(texto, avisar), [envios, avisar]);
  const fila = useMemo(() => ({ salvando: naFila.salvando, falhas: naFila.falhas.map((f) => ({ motivo: f.seRecusar && recusou(f.erro) ? f.seRecusar : '' })), repetir: envios.repetir, descartar: envios.descartar }), [naFila, envios]);
  const valor = useMemo(() => ({ demo: false, fase, perfilNovo, usuario, e, admin, pediu, encerrada, trocado, bloqueado, acoes, conta, aviso, avisar: avisarSalvo, envios: fila, conectado, falha, google }), [fase, perfilNovo, usuario, e, admin, pediu, encerrada, trocado, bloqueado, acoes, conta, aviso, avisarSalvo, fila, conectado, falha, google]);
  return <Contexto.Provider value={carga ? { ...valor, carga, casa: CASAS[papel] } : valor}>{children}</Contexto.Provider>;
}
