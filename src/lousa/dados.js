import { useEffect, useState } from 'react';
import { useDados } from '../lib/contexto.jsx';
import { emOrdem } from '../lib/lousa.js';

// Ouve um pedaço do banco só enquanto a tela está aberta, para o site não baixar todas as lousas de uma vez.
// undefined: ainda carregando.
export function useNo(caminho) {
  const { demo, e, acoes } = useDados();
  const [r, setR] = useState({});
  useEffect(() => (demo ? undefined : acoes.ouvirNo(caminho, (valor, erro = false) => setR({ caminho, valor, erro }))), [demo, acoes, caminho]);
  if (demo) return { valor: caminho.split('/').reduce((o, p) => o?.[p], e) ?? null, erro: false };
  return r.caminho === caminho ? r : { valor: undefined, erro: false };
}
// Para o aluno: só as lousas que o professor deixou ele ver. O banco recusa a lista inteira.
export function useLousasDoAluno(turmas) {
  const { demo, e, acoes } = useDados();
  const [r, setR] = useState({});
  const ids = turmas.map((t) => t.id).join('/');
  useEffect(() => {
    if (demo || !ids) return;
    const parar = ids.split('/').map((t) => acoes.ouvirNo(`lousas/${t}`, (valor, erro = false) => setR((x) => ({ ...x, [t]: { valor, erro } })), 'aluno'));
    return () => parar.forEach((f) => f());
  }, [demo, acoes, ids]);
  const de = (t) => (demo ? { valor: e.lousas?.[t.id] } : r[t.id]);
  return {
    carregando: turmas.some((t) => !de(t)),
    erro: turmas.some((t) => de(t)?.erro),
    lousas: turmas.flatMap((t) => emOrdem(de(t)?.valor).filter((l) => l.aluno === true).map((l) => ({ ...l, turma: t }))).sort((a, b) => b.criadaEm - a.criadaEm),
  };
}

// Escolhas de tela, guardadas neste aparelho.
export function useEscolha(nome, inicial) {
  const chave = `taskfull-lousa-${nome}`;
  const [v, setV] = useState(() => { try { return JSON.parse(localStorage.getItem(chave)) ?? inicial; } catch { return inicial; } });
  return [v, (novo) => { setV(novo); try { localStorage.setItem(chave, JSON.stringify(novo)); } catch { /* vale até fechar a página */ } }];
}
export const useUid = () => useDados().usuario?.uid ?? 'demo';
