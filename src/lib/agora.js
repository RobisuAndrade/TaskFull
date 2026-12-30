// A hora de agora, sempre em dia, para as telas que ficam abertas.
import { useEffect, useState } from 'react';

export function useAgora() {
  const [agora, setAgora] = useState(Date.now);
  useEffect(() => {
    const olhar = () => setAgora(Date.now());
    const id = setInterval(olhar, 20_000);
    document.addEventListener('visibilitychange', olhar); // telefone que estava com a tela apagada
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', olhar); };
  }, []);
  return agora;
}
