// Voltar sempre leva à última etapa, e não ao início. Vale para o botão do navegador, o do telefone e os do site.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useNavigationType } from 'react-router-dom';
import { anotar, NOVA, passosAte, passosAteAnterior } from './trilha.js';

const CHAVE = 'taskfull-trilha';
const LIMITE = 200;
const ler = () => { try { return JSON.parse(sessionStorage.getItem(CHAVE)) ?? {}; } catch { return {}; } };
let { trilha = NOVA, rolagens = {} } = ler();
let local = null; // endereço atual, sempre em dia, mesmo depois de uma gravação demorada
const campos = new Map();

const guardar = () => { try { sessionStorage.setItem(CHAVE, JSON.stringify({ trilha, rolagens })); } catch { /* sem armazenamento: vale até recarregar */ } };

// Uma vez só, no App. pronto: as telas já estão desenhadas (antes disso não há o que rolar).
export function useTrilha(pronto) {
  const agora = useLocation();
  const tipo = useNavigationType();
  const vista = useRef(null);
  useLayoutEffect(() => {
    const antes = local;
    local = agora;
    trilha = anotar(trilha, tipo, { key: agora.key, caminho: agora.pathname });
    if (trilha.lista.length > LIMITE) trilha = { lista: trilha.lista.slice(-LIMITE), pos: Math.max(0, trilha.pos - (trilha.lista.length - LIMITE)) };
    const valem = new Set(trilha.lista.map((x) => x.key));
    rolagens = Object.fromEntries(Object.entries(rolagens).filter(([k]) => valem.has(k)));
    if (pronto && vista.current !== agora.key) {
      vista.current = agora.key;
      if (tipo === 'POP') window.scrollTo(0, rolagens[agora.key] ?? 0);
      else if (antes?.pathname !== agora.pathname) window.scrollTo(0, 0);
      rolagens[agora.key] = window.scrollY;
    }
    guardar();
  }, [agora, tipo, pronto]);
  useEffect(() => {
    window.history.scrollRestoration = 'manual';
    const rolou = () => { if (vista.current === local?.key) rolagens[local.key] = window.scrollY; };
    window.addEventListener('scroll', rolou, { passive: true });
    window.addEventListener('pagehide', guardar);
    return () => { window.removeEventListener('scroll', rolou); window.removeEventListener('pagehide', guardar); };
  }, []);
}

// voltar(para): a tela anterior. Quem abriu o endereço direto não tem anterior, e vai para `para`.
// concluir(para): sai de uma tela que acabou (salvou, excluiu) sem deixá-la no caminho de volta.
export function useVoltar() {
  const navegar = useNavigate();
  const ir = useCallback((passos, para) => (passos ? navegar(passos) : navegar(para, { replace: true })), [navegar]);
  return {
    voltar: useCallback((para, pular) => ir(passosAteAnterior(trilha, para, pular), para), [ir]),
    concluir: useCallback((para, { longe = false } = {}) => ir(passosAte(trilha, para, longe), para), [ir]),
  };
}

// Uma parte da tela que abre e fecha (formulário, janela, aula escolhida) e conta como etapa:
// voltar fecha a parte em vez de sair da tela. Fica junto do endereço, então recarregar também mantém.
// abrir(valor) cria a etapa; trocar(valor) muda a atual; fechar() volta para antes dela.
export function useEtapa(nome, inicial = null) {
  const navegar = useNavigate();
  const { state } = useLocation();
  const mudar = useCallback((valor, replace) => {
    const { [nome]: _, ...outras } = local.state?.etapas ?? {};
    const etapas = valor === undefined ? outras : { ...outras, [nome]: valor };
    navegar(local.pathname + local.search, { replace, state: { ...local.state, etapas, aberta: replace ? local.state?.aberta : nome } });
  }, [navegar, nome]);
  const abrir = useCallback((valor = true) => mudar(valor, false), [mudar]);
  const trocar = useCallback((valor) => mudar(valor, true), [mudar]);
  const fechar = useCallback(() => {
    if (local.state?.etapas?.[nome] === undefined) return;
    const anterior = trilha.lista[trilha.pos - 1];
    if (local.state.aberta === nome && anterior?.caminho === local.pathname) navegar(-1); else mudar(undefined, true);
  }, [mudar, navegar, nome]);
  return [state?.etapas?.[nome] ?? inicial, { abrir, trocar, fechar }];
}

// Janela <dialog> que o voltar fecha. Ponha `aoFechar` em onClose, para valer também com a tecla Esc.
export function useJanela(nome) {
  const caixa = useRef();
  const [aberta, { abrir, trocar, fechar }] = useEtapa(nome, false);
  useEffect(() => {
    if (aberta && !caixa.current?.open) caixa.current?.showModal();
    if (!aberta) caixa.current?.close();
  }, [aberta]);
  return { caixa, aberta, abrir: () => abrir(true), fechar, fecharSemVoltar: () => trocar(undefined) };
}

// Como useState, mas quem volta para a tela encontra o que tinha deixado (uma busca, um filtro).
export function useGuardado(nome, inicial) {
  const [chave] = useState(`${useLocation().key}/${nome}`);
  const [valor, setValor] = useState(() => (campos.has(chave) ? campos.get(chave) : inicial));
  return [valor, (v) => { campos.set(chave, v); setValor(v); }];
}
