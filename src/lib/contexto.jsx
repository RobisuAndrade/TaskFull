import { createContext, useCallback, useContext, useRef, useState } from 'react';

// demo: dados de exemplo no navegador. real: Firebase.
export const Contexto = createContext(null);
export const useDados = () => useContext(Contexto);

export function useAviso() {
  const [aviso, setAviso] = useState(null);
  const relogio = useRef();
  const avisar = useCallback((texto) => {
    clearTimeout(relogio.current);
    setAviso({ texto, id: Date.now() });
    // Aviso comprido fica mais tempo. No fim, some devagar antes de sair da tela.
    relogio.current = setTimeout(() => {
      setAviso((a) => a && { ...a, saindo: true });
      relogio.current = setTimeout(() => setAviso(null), 200);
    }, Math.max(4500, texto.length * 75));
  }, []);
  return { aviso, avisar };
}

const LETRAS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // sem I, L, O, 0 e 1, que confundem
export const novoCodigo = () => {
  const c = Array.from(crypto.getRandomValues(new Uint8Array(6)), (n) => LETRAS[n % LETRAS.length]).join('');
  return `${c.slice(0, 3)}-${c.slice(3)}`;
};
