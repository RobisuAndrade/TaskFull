import { useState } from 'react';
import { Link2 } from 'lucide-react';
import { useDados } from '../lib/contexto.jsx';
import { Campo } from './Pecas.jsx';

export const enderecoDoSite = import.meta.env.MODE === 'previa' ? 'https://endereco-do-site' : window.location.origin;

export function CopiarLink({ caminho, rotulo, copiado, className = 'btn' }) {
  const { avisar } = useDados();
  const [manual, setManual] = useState(false);
  const link = `${enderecoDoSite}${caminho}`;
  const copiar = async () => {
    try { await navigator.clipboard.writeText(link); avisar(copiado); }
    catch { setManual(true); }
  };
  return (
    <>
      <button type="button" className={className} onClick={copiar}><Link2 size={18} aria-hidden="true" />{rotulo}</button>
      {manual && <div style={{ flexBasis: '100%' }}><Campo rotulo="Copie este link" readOnly value={link} onFocus={(ev) => ev.target.select()} /></div>}
    </>
  );
}
