// O que esta pessoa já salvou na agenda dela por este navegador. O site não tem como ler a agenda de ninguém.
import { useMemo, useSyncExternalStore } from 'react';
import { DIA } from './datas.js';
import { useDados } from './contexto.jsx';

const VAZIO = {};
const memoria = new Map(); // chave: { bruto, valor }
const ouvintes = new Set();

function ler(chave) {
  let bruto = memoria.get(chave)?.bruto ?? null;
  try { bruto = localStorage.getItem(chave); } catch { /* sem armazenamento: vale até fechar a página */ }
  if (memoria.get(chave)?.bruto !== bruto) {
    let valor = VAZIO;
    try { valor = JSON.parse(bruto) ?? VAZIO; } catch { /* dado estragado: começa de novo */ }
    memoria.set(chave, { bruto, valor });
  }
  return memoria.get(chave)?.valor ?? VAZIO;
}

function gravar(chave, valor) {
  const recentes = Object.fromEntries(Object.entries(valor).filter(([, s]) => s.inicio > Date.now() - 30 * DIA));
  const bruto = JSON.stringify(recentes);
  try { localStorage.setItem(chave, bruto); } catch { /* idem */ }
  memoria.set(chave, { bruto, valor: recentes });
  for (const fn of ouvintes) fn();
}

const ouvir = (fn) => {
  ouvintes.add(fn);
  window.addEventListener('storage', fn);
  return () => { ouvintes.delete(fn); window.removeEventListener('storage', fn); };
};

export function useSalvas(professor) {
  const { usuario } = useDados();
  const chave = `taskfull-agenda-${usuario?.uid ?? (professor ? 'demo-professor' : 'demo-aluno')}`;
  const salvas = useSyncExternalStore(ouvir, () => ler(chave));
  return useMemo(() => ({
    salvas,
    marcar: (aulas) => gravar(chave, { ...ler(chave), ...Object.fromEntries(aulas.map((a) => [a.id, { inicio: a.inicio, minutos: a.minutos, turmaId: a.turmaId }])) }),
    esquecer: (ids) => gravar(chave, Object.fromEntries(Object.entries(ler(chave)).filter(([id]) => !ids.includes(id)))),
  }), [salvas, chave]);
}
