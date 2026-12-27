import { useEffect, useState } from 'react';
import { useDados } from '../lib/contexto.jsx';

// Ouve um pedaço do banco só enquanto a tela está aberta, para o site não baixar todas as lousas de uma vez.
// undefined: ainda carregando.
export function useNo(caminho) {
  const { demo, e, acoes } = useDados();
  const [r, setR] = useState({});
  useEffect(() => (demo ? undefined : acoes.ouvirNo(caminho, (valor, erro = false) => setR({ caminho, valor, erro }))), [demo, acoes, caminho]);
  if (demo) return { valor: caminho.split('/').reduce((o, p) => o?.[p], e) ?? null, erro: false };
  return r.caminho === caminho ? r : { valor: undefined, erro: false };
}
// Escolhas de tela, guardadas neste aparelho.
export function useEscolha(nome, inicial) {
  const chave = `taskfull-lousa-${nome}`;
  const [v, setV] = useState(() => { try { return JSON.parse(localStorage.getItem(chave)) ?? inicial; } catch { return inicial; } });
  return [v, (novo) => { setV(novo); try { localStorage.setItem(chave, JSON.stringify(novo)); } catch { /* vale até fechar a página */ } }];
}
export const useUid = () => useDados().usuario?.uid ?? 'demo';
