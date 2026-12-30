import { useEffect, useState } from 'react';

// Quem acabou de fazer o cadastro cai no início: a próxima aula pulsa por 15 segundos
// e um recado diz como entrar em outro aparelho, até a pessoa tocar em "Entendi".
const TEMPO = 15_000;
const CHAVE = 'taskfull-como-entrar';
let esperando = false; // cadastro enviado, início ainda não abriu
let fim = 0;
let recadoDe = null; // vale mesmo sem armazenamento

export function marcarChegada(alunoId) {
  esperando = Boolean(alunoId);
  recadoDe = alunoId;
  try { if (alunoId) localStorage.setItem(CHAVE, alunoId); else localStorage.removeItem(CHAVE); } catch { /* vale até fechar a página */ }
}

// Os 15 segundos contam de quando a tela aparece, não de quando o cadastro foi enviado.
export function useDestaque() {
  const [sim, setSim] = useState(() => {
    if (esperando) { esperando = false; fim = Date.now() + TEMPO; }
    return Date.now() < fim;
  });
  useEffect(() => {
    if (!sim) return undefined;
    const id = setTimeout(() => setSim(false), fim - Date.now());
    return () => clearTimeout(id);
  }, [sim]);
  return sim;
}

export function useComoEntrar(alunoId) {
  const [de, setDe] = useState(() => { try { return localStorage.getItem(CHAVE) ?? recadoDe; } catch { return recadoDe; } });
  return [de === alunoId, () => { marcarChegada(null); setDe(null); }];
}
