import { useState } from 'react';
import { Link2 } from 'lucide-react';
import { useDados } from '../lib/contexto.jsx';
import { Campo } from './Pecas.jsx';

export const enderecoDoSite = import.meta.env.MODE === 'previa' ? 'https://endereco-do-site' : window.location.origin;

// `antes` prepara o link no banco e devolve false se não deu. A cópia começa junto com o toque
// porque o iPhone não deixa copiar depois de uma espera.
export function CopiarLink({ caminho, rotulo, copiado, antes, className = 'btn' }) {
  const { avisar } = useDados();
  const [manual, setManual] = useState(false);
  const link = `${enderecoDoSite}${caminho}`;
  const copiar = async () => {
    const copiou = Promise.resolve().then(() => navigator.clipboard.writeText(link)).then(() => true, () => false);
    if (antes && await antes() === false) return;
    if (await copiou) avisar(copiado);
    else setManual(true);
  };
  return (
    <>
      <button type="button" className={className} onClick={copiar}><Link2 size={18} aria-hidden="true" />{rotulo}</button>
      {manual && <div style={{ flexBasis: '100%' }}><Campo rotulo="Copie este link" readOnly value={link} onFocus={(ev) => ev.target.select()} /></div>}
    </>
  );
}
