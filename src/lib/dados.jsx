// Único lugar que lê e grava os dados. Hoje: neste navegador (localStorage).
// Quando o banco entrar, só este arquivo muda; as telas continuam iguais.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { criarExemplo, VERSAO } from './exemplo.js';
import { alunosDa } from './consultas.js';

const CHAVE = 'taskfull-demo';
const Contexto = createContext(null);
export const useDados = () => useContext(Contexto);

const novoId = () => crypto.randomUUID?.() ?? Math.random().toString(36).slice(2) + Date.now().toString(36);
const LETRAS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // sem I, L, O, 0 e 1, que confundem
export const novoCodigo = () => {
  const c = Array.from(crypto.getRandomValues(new Uint8Array(6)), (n) => LETRAS[n % LETRAS.length]).join('');
  return `${c.slice(0, 3)}-${c.slice(3)}`;
};

function ler() {
  try {
    const salvo = JSON.parse(localStorage.getItem(CHAVE));
    if (salvo?.versao === VERSAO) return salvo;
  } catch { /* sem dados salvos ou navegador sem armazenamento */ }
  return criarExemplo();
}

export function ProvedorDados({ children }) {
  const [estado, setEstado] = useState(ler);
  const [aviso, setAviso] = useState(null);
  const relogio = useRef();
  const pular = useRef(false);

  const avisar = useCallback((texto) => {
    clearTimeout(relogio.current);
    setAviso({ texto, id: Date.now() });
    relogio.current = setTimeout(() => setAviso(null), 4500);
  }, []);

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
      recomecar: () => setEstado(criarExemplo()),
      salvarAjustes: (dados) => mudar((e) => { Object.assign(e.ajustes, dados); }),
      entrarComoAluno: (id) => mudar((e) => { e.alunoAtual = id; }),
      criarTurma: (dados) => { const id = novoId(); mudar((e) => { e.turmas.push({ id, codigo: novoCodigo(), ...dados }); }); return id; },
      entrarNaTurma: (turmaId, nome, email) => {
        const id = novoId();
        mudar((e) => { e.alunos.push({ id, nome, email, turmaId }); e.alunoAtual = id; });
      },
      salvarPublicacao: (dados) => {
        const id = dados.id ?? novoId();
        mudar((e) => {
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
        e.lembretes = e.lembretes.filter((l) => l.pubId !== id);
      }),
      marcarVisto: (pubId, alunoId) => mudar((e) => {
        const p = e.publicacoes.find((x) => x.id === pubId);
        if (p && !p.vistoPor.includes(alunoId)) p.vistoPor.push(alunoId);
      }),
      lembrar: (pubId) => mudar((e) => {
        const p = e.publicacoes.find((x) => x.id === pubId);
        e.lembretes = e.lembretes.filter((l) => l.pubId !== pubId);
        for (const a of alunosDa(e, p.turmaId)) {
          if (!e.entregas.some((x) => x.pubId === pubId && x.alunoId === a.id)) e.lembretes.push({ pubId, alunoId: a.id, em: Date.now() });
        }
      }),
      guardarRascunho: (chave, dados) => mudar((e) => { e.rascunhos[chave] = dados; }),
      entregar: (pubId, alunoId, dados) => mudar((e) => {
        const id = `${pubId}_${alunoId}`;
        e.entregas = e.entregas.filter((x) => x.id !== id);
        e.entregas.push({ id, pubId, alunoId, ...dados, enviadaEm: Date.now() });
        delete e.correcoes[id]; // o texto mudou, então marcas começadas não valem mais
        delete e.rascunhos[id];
        e.lembretes = e.lembretes.filter((l) => !(l.pubId === pubId && l.alunoId === alunoId));
      }),
      salvarCorrecao: (entregaId, dados) => mudar((e) => { e.correcoes[entregaId] = { ...e.correcoes[entregaId], ...dados }; }),
      marcarCorrecaoVista: (entregaId) => mudar((e) => { if (e.correcoes[entregaId]) e.correcoes[entregaId].vista = true; }),
      salvarAulas: (aulas) => mudar((e) => { for (const a of aulas) e.aulas.push({ id: novoId(), ...a }); }),
      mudarAula: (id, dados) => mudar((e) => { Object.assign(e.aulas.find((a) => a.id === id), dados); }),
      excluirAula: (id) => mudar((e) => { e.aulas = e.aulas.filter((a) => a.id !== id); }),
    };
  }, []);

  const valor = useMemo(() => ({ e: estado, acoes, aviso, avisar }), [estado, acoes, aviso, avisar]);
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}
