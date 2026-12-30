// Modo demonstração: dados de exemplo guardados só neste navegador (localStorage).
import { useEffect, useMemo, useRef, useState } from 'react';
import { criarExemplo, VERSAO } from './exemplo.js';
import { copiaDoAluno } from './lacunas.js';
import { alunosDaPub, semExcluidas } from './consultas.js';
import { tipoArquivo } from './arquivos.js';
import { baixar, emBase64 } from './imagem.js';
import { Contexto, novoCodigo, useAviso } from './contexto.jsx';
import { aulasDoConvite } from './montar.js';
import { acertosDeVagas, chaveVaga, inicioDaChave } from './horarios.js';

const CHAVE = 'taskfull-demo';

// Os arquivos da demonstração não cabem no armazenamento do navegador: valem até recarregar a página.
const arquivos = new Map();

const novoId = () => crypto.randomUUID?.() ?? Math.random().toString(36).slice(2) + Date.now().toString(36);

function ler() {
  try {
    const salvo = JSON.parse(localStorage.getItem(CHAVE));
    if (salvo?.versao === VERSAO) return salvo;
  } catch { /* sem dados salvos ou navegador sem armazenamento */ }
  return criarExemplo();
}

export function ProvedorDemo({ children }) {
  const [estado, setEstado] = useState(ler);
  const { aviso, avisar } = useAviso();
  const pular = useRef(false);

  useEffect(() => {
    if (pular.current) { pular.current = false; return; }
    try { localStorage.setItem(CHAVE, JSON.stringify(estado)); }
    catch { /* cheio ou bloqueado: continua valendo até fechar a página */ }
  }, [estado]);

  // Professor em uma aba e aluno em outra: as duas se atualizam sozinhas.
  useEffect(() => {
    const ouvir = (e) => { if (e.key === CHAVE && e.newValue) { pular.current = true; setEstado(JSON.parse(e.newValue)); } };
    window.addEventListener('storage', ouvir);
    return () => window.removeEventListener('storage', ouvir);
  }, []);

  const acoes = useMemo(() => {
    const mudar = (fn) => setEstado((antes) => { const e = structuredClone(antes); fn(e); return e; });
    return {
      gravarNo: (mudancas) => mudar((e) => {
        for (const [caminho, valor] of Object.entries(mudancas)) {
          const partes = caminho.split('/');
          const fim = partes.pop();
          const no = partes.reduce((o, p) => (o[p] ??= {}), e);
          if (valor === null) delete no[fim]; else no[fim] = valor;
        }
      }),
      recomecar: () => setEstado(criarExemplo()),
      salvarAjustes: ({ foto: _, ...dados }) => mudar((e) => { Object.assign(e.ajustes, dados); }),
      entrarComoAluno: (id) => mudar((e) => { e.alunoAtual = id; }),
      // Na demonstração, quem está na tela é o professor ou o aluno, conforme o endereço.
      salvarFoto: (foto) => mudar((e) => { for (const x of /\/aluno(\/|$)/.test(window.location.href) ? e.alunos.filter((a) => a.id === e.alunoAtual) : [e.ajustes]) x.foto = foto; }),
      enviarArquivo: async (arquivo) => { const id = novoId(); arquivos.set(id, await emBase64(arquivo)); return id; },
      lerAnexo: async ({ id }) => arquivos.get(id) ?? (avisar('Na demonstração, este arquivo é só um exemplo.'), null),
      async baixarAnexo({ id, nome }) { const dados = await this.lerAnexo({ id }); if (dados) baixar(dados, nome, tipoArquivo(nome)); },
      criarTurma: (dados) => { const id = novoId(); mudar((e) => { e.turmas.push({ id, codigo: novoCodigo(), ...dados }); }); return id; },
      renomearTurma: (id, nome) => mudar((e) => { e.turmas.find((t) => t.id === id).nome = nome; }),
      excluirTurma: (id) => mudar((e) => { e.turmas.find((t) => t.id === id).excluidaEm = Date.now(); }),
      restaurarTurma: (id) => mudar((e) => { delete e.turmas.find((t) => t.id === id).excluidaEm; }),
      cadastrarAluno: ({ nome, grupo, experimental, email }) => {
        const id = novoId();
        mudar((e) => {
          e.turmas.push({ id, nome, codigo: id, individual: true, grupo, experimental, entrou: false, emailNovo: email });
          for (const turmaId of [id, grupo].filter(Boolean)) e.alunos.push({ id, turmaId, nome, email: '', usuario: '' });
        });
        return id;
      },
      marcarExperimental: (id, sim) => mudar((e) => { e.turmas.find((t) => t.id === id).experimental = sim; }),
      renomearAluno: (id, nome) => mudar((e) => { for (const x of [...e.turmas.filter((t) => t.id === id), ...e.alunos.filter((a) => a.id === id)]) x.nome = nome; }),
      mudarGrupo: (id, grupo) => mudar((e) => {
        const a = e.alunos.find((x) => x.id === id && x.turmaId === id);
        e.turmas.find((t) => t.id === id).grupo = grupo;
        e.alunos = e.alunos.filter((x) => x.id !== id || x.turmaId === id);
        if (grupo) e.alunos.push({ ...a, turmaId: grupo });
      }),
      bloquearAluno: ({ id }) => mudar((e) => { for (const a of e.alunos) if (a.id === id) a.bloqueado = true; }),
      desbloquearAluno: ({ id }) => mudar((e) => { for (const a of e.alunos) if (a.id === id) a.bloqueado = false; }),
      liberarSenha: (id, email) => mudar((e) => {
        if (email) e.contatos[id] = { telefone: '', ...e.contatos[id], email };
        Object.assign(e.turmas.find((t) => t.id === id), { entrou: false, codigo: novoId(), emailNovo: email });
        for (const a of e.alunos) if (a.id === id) Object.assign(a, { email: '', usuario: '' });
      }),
      criarAcesso: (id, dados) => mudar((e) => {
        Object.assign(e.turmas.find((t) => t.id === id), { entrou: true, nome: dados.nome });
        for (const a of e.alunos) if (a.id === id) Object.assign(a, dados, { ultimoAcesso: Date.now() });
        e.alunoAtual = id;
      }),
      excluirAluno: (id) => mudar((e) => { e.turmas.find((t) => t.id === id).excluidaEm = Date.now(); e.alunos = e.alunos.filter((a) => a.id !== id || a.turmaId === id); }),
      restaurarAluno: (id) => mudar((e) => {
        const t = e.turmas.find((x) => x.id === id);
        delete t.excluidaEm;
        if (t.grupo) e.alunos.push({ ...e.alunos.find((a) => a.id === id), turmaId: t.grupo });
      }),
      entrarNaTurma: (turmaId, nome, email) => {
        const id = novoId();
        mudar((e) => { e.alunos.push({ id, nome, email, turmaId }); e.alunoAtual = id; });
      },
      salvarPublicacao: (dados) => {
        const id = dados.id ?? novoId();
        mudar((e) => {
          if (dados.status === 'guardado') {
            e.publicacoes = e.publicacoes.filter((p) => p.id !== id);
            e.guardados = [...e.guardados.filter((p) => p.id !== id), { criadaEm: Date.now(), ...e.guardados.find((p) => p.id === id), ...dados, id }];
            return;
          }
          const antiga = e.publicacoes.find((p) => p.id === id);
          if (antiga) {
            const estreia = antiga.status === 'rascunho' && dados.status === 'publicada';
            Object.assign(antiga, dados, estreia ? { criadaEm: Date.now() } : {});
          } else e.publicacoes.push({ vistoPor: [], criadaEm: Date.now(), ...dados, id });
        });
        return id;
      },
      excluirPublicacao: (id) => mudar((e) => {
        for (const x of e.entregas) if (x.pubId === id) delete e.correcoes[x.id];
        e.entregas = e.entregas.filter((x) => x.pubId !== id);
        e.publicacoes = e.publicacoes.filter((p) => p.id !== id);
        e.guardados = e.guardados.filter((p) => p.id !== id);
        e.lembretes = e.lembretes.filter((l) => l.pubId !== id);
      }),
      marcarVisto: (pubId, alunoId) => mudar((e) => {
        const p = e.publicacoes.find((x) => x.id === pubId);
        if (p && !p.vistoPor.includes(alunoId)) p.vistoPor.push(alunoId);
      }),
      lembrar: (pubId) => mudar((e) => {
        const p = e.publicacoes.find((x) => x.id === pubId);
        e.lembretes = e.lembretes.filter((l) => l.pubId !== pubId);
        for (const a of alunosDaPub(e, p)) {
          if (!e.entregas.some((x) => x.pubId === pubId && x.alunoId === a.id)) e.lembretes.push({ pubId, alunoId: a.id, em: Date.now() });
        }
      }),
      guardarRascunho: (chave, dados) => mudar((e) => { e.rascunhos[chave] = dados; }),
      entregar: (pubId, alunoId, dados) => mudar((e) => {
        const id = `${pubId}_${alunoId}`;
        e.entregas = e.entregas.filter((x) => x.id !== id);
        e.entregas.push({ id, pubId, alunoId, ...dados, enviadaEm: Date.now() });
        delete e.andamento[id];
        // Nas predefinidas, os comentários feitos ao vivo continuam.
        if (!dados.respostas) delete e.correcoes[id]; // o texto mudou, então marcas começadas não valem mais
        delete e.rascunhos[id];
        e.lembretes = e.lembretes.filter((l) => !(l.pubId === pubId && l.alunoId === alunoId));
      }),
      salvarCorrecao: (entregaId, dados) => mudar((e) => { e.correcoes[entregaId] = { ...e.correcoes[entregaId], ...dados }; }),
      marcarPagamento: (alunoId, situacao) => mudar((e) => { e.financeiro[alunoId] = { ...e.financeiro[alunoId], situacao, em: Date.now() }; }),
      observarPagamento: (alunoId, obs) => mudar((e) => { e.financeiro[alunoId] = { ...e.financeiro[alunoId], obs }; }),
      salvarModelo: (dados) => {
        const id = dados.id ?? novoId();
        mudar((e) => { e.modelos = [...e.modelos.filter((m) => m.id !== id), { ...dados, id, mudadoEm: Date.now() }]; });
        return id;
      },
      excluirModelo: (id) => mudar((e) => { e.modelos = e.modelos.filter((m) => m.id !== id); }),
      enviarModelo: (modelo, destinos, prazo) => {
        const { id: modeloId, titulo, texto } = modelo;
        const { partes, gabarito } = copiaDoAluno(modelo);
        const novas = destinos.map(({ turmaId, alunoId }) => ({ id: novoId(), turmaId, ...(alunoId ? { para: alunoId } : {}), tipo: 'atividade', titulo, texto, prazo, modeloId, partes, tema: '', link: '', anexos: [], respostas: [], vistoPor: [], status: 'publicada', criadaEm: Date.now() }));
        mudar((e) => { for (const p of novas) { e.publicacoes.push(p); e.gabaritos[p.id] = gabarito; } });
        return novas.map((p) => p.id);
      },
      guardarAndamento: (pubId, alunoId, respostas) => mudar((e) => { e.andamento[`${pubId}_${alunoId}`] = { respostas, em: Date.now() }; }),
      salvarCorrecaoItens: (pubId, alunoId, dados) => mudar((e) => { e.correcoes[`${pubId}_${alunoId}`] = { marcas: [], notasAudio: [], comentarioAudio: null, ...dados }; }),
      marcarCorrecaoVista: (entregaId) => mudar((e) => { if (e.correcoes[entregaId]) e.correcoes[entregaId].vista = true; }),
      salvarAulas: (aulas) => mudar((e) => { for (const a of aulas) e.aulas.push({ id: novoId(), ...a }); }),
      mudarAula: (id, dados) => mudar((e) => { Object.assign(e.aulas.find((a) => a.id === id), dados); }),
      convidarParaAula: () => true,
      criarHorarios: ({ para, nome, minutos, recado, inicios }) => {
        const codigo = novoId();
        mudar((e) => { e.horarios.unshift({ codigo, minutos, recado, criadoEm: Date.now(), ...(para ? { para, nome } : {}), vagas: Object.fromEntries(inicios.map((inicio) => [chaveVaga(inicio), { inicio }])), pedidos: {} }); });
        return codigo;
      },
      mudarHorarios: (codigo, { recado, por, tirar }) => mudar((e) => {
        const h = e.horarios.find((x) => x.codigo === codigo);
        h.recado = recado;
        for (const t of tirar) delete h.vagas[chaveVaga(t)];
        for (const inicio of por) h.vagas[chaveVaga(inicio)] = { inicio };
      }),
      encerrarHorarios: (codigo) => mudar((e) => { e.horarios = e.horarios.filter((h) => h.codigo !== codigo); }),
      responderPedido: ({ codigo, vaga, id }, sim) => mudar((e) => {
        const h = e.horarios.find((x) => x.codigo === codigo);
        delete h.pedidos[vaga];
        if (sim) h.vagas[vaga] = { inicio: inicioDaChave(vaga), tomada: id, confirmada: true }; else delete h.vagas[vaga]?.tomada;
      }),
      pedirHorario: (codigo, vaga, dados) => {
        const id = novoId();
        mudar((e) => { const h = e.horarios.find((x) => x.codigo === codigo); h.vagas[vaga].tomada = id; h.pedidos[vaga] = { ...dados, id, em: Date.now() }; });
        return { id };
      },
      salvarFolga: (folga, ids) => {
        const id = folga.id ?? novoId();
        const { tipo, recado } = folga;
        mudar((e) => {
          e.folgas = [...e.folgas.filter((f) => f.id !== id), { ...folga, id }];
          for (const a of e.aulas) if (ids.includes(a.id)) a.semAula = { tipo, recado, marca: id }; else if (a.semAula?.marca === id) delete a.semAula;
        });
        return id;
      },
      excluirFolga: (id) => mudar((e) => { e.folgas = e.folgas.filter((f) => f.id !== id); for (const a of e.aulas) if (a.semAula?.marca === id) delete a.semAula; }),
      voltarAula: (id) => mudar((e) => { delete e.aulas.find((a) => a.id === id).semAula; }),
      marcarAvisado: (folgaId, quem) => mudar((e) => { e.folgas.find((f) => f.id === folgaId).avisados[quem] = Date.now(); }),
      salvarContato: (alunoId, dados) => mudar((e) => { e.contatos[alunoId] = dados; const t = e.turmas.find((x) => x.id === alunoId); if (t && !t.entrou) t.emailNovo = dados.email; }),
      excluirAula: (id) => mudar((e) => { e.aulas = e.aulas.filter((a) => a.id !== id); }),
    };
  }, [avisar]);

  const valor = useMemo(() => {
    const e = { ...semExcluidas(estado), lousaMostra: estado.lousaMostra?.demo ?? {} };
    e.horarios = structuredClone(e.horarios);
    for (const { codigo, vaga, ocupada } of acertosDeVagas(e)) e.horarios.find((h) => h.codigo === codigo).vagas[vaga].ocupada = ocupada;
    const conta = {
      ouvirHorarios: (codigo, fn) => { const h = e.horarios.find((x) => x.codigo === codigo); const { comoChamam, espaco, cor } = e.ajustes; fn(h ? { comoChamam, espaco, cor, ...h } : null); return () => {}; },
      pedirHorario: async (codigo, vaga, dados) => acoes.pedirHorario(codigo, vaga, dados),
      lerConviteAluno: async (codigo) => {
        const t = e.turmas.find((x) => x.individual && x.codigo === codigo);
        return t ? { ...e.ajustes, alunoId: t.id, nome: t.nome, email: t.emailNovo, experimental: t.experimental, aulas: aulasDoConvite(e.aulas.filter((a) => a.turmaId === t.id)), ...(t.entrou ? { usado: e.alunos.find((a) => a.id === t.id).usuario } : {}) } : null;
      },
      criarAluno: async ({ nome, sobrenome, email }, _, c) => {
        acoes.criarAcesso(c.alunoId, { nome: `${nome} ${sobrenome}`, email, usuario: '' });
        return null;
      },
    };
    return { demo: true, fase: 'demo', e, acoes, conta, aviso, avisar };
  }, [estado, acoes, aviso, avisar]);
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}
