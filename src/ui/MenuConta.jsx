import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ChevronsUpDown, LogOut, Settings, UserRoundPen } from 'lucide-react';
import { useDados } from '../lib/contexto.jsx';
import { FINAL_USUARIO } from '../lib/admin.js';
import { Avatar } from './Pecas.jsx';

// A foto e o nome abrem este menu: para cima no computador, para baixo no telefone.
export function MenuConta({ papel, nome, letra = nome, foto, login = '' }) {
  const { conta, demo } = useDados();
  const navegar = useNavigate();
  const { key } = useLocation();
  const [aberto, setAberto] = useState(false);
  const tudo = useRef();
  const botao = useRef();

  useEffect(() => setAberto(false), [key]);
  useEffect(() => {
    if (!aberto) return;
    const fora = (ev) => { if (!tudo.current.contains(ev.target)) setAberto(false); };
    const tecla = (ev) => { if (ev.key === 'Escape') { setAberto(false); botao.current.focus(); } };
    document.addEventListener('pointerdown', fora);
    document.addEventListener('focusin', fora);
    document.addEventListener('keydown', tecla);
    return () => {
      document.removeEventListener('pointerdown', fora);
      document.removeEventListener('focusin', fora);
      document.removeEventListener('keydown', tecla);
    };
  }, [aberto]);

  // Trocar de conta já para na tela de entrar; sair volta para a página inicial.
  const sairPara = async (para) => {
    if (!demo && !await conta.sair()) return;
    navegar(para, { replace: !demo });
  };
  return (
    <div className="menu-conta" ref={tudo}>
      <button type="button" className="quem" ref={botao} aria-expanded={aberto} aria-label={`${nome}, abrir o menu da conta`} onClick={() => setAberto(!aberto)}>
        <Avatar nome={letra} foto={foto} cor="var(--sol)" /><span className="quem-nome">{nome}</span><ChevronsUpDown className="quem-seta" size={16} aria-hidden="true" />
      </button>
      {aberto && (
        <div className="menu-conta-lista">
          <p><b>{nome}</b>{login && <span className="suave menor">{login.replace(FINAL_USUARIO, '')}</span>}</p>
          {papel !== 'admin' && <Link to={papel === 'professor' ? '/professor/ajustes' : '/aluno/conta'} onClick={() => setAberto(false)}><Settings size={18} aria-hidden="true" />Configurações</Link>}
          <button type="button" onClick={() => sairPara('/entrar')}><UserRoundPen size={18} aria-hidden="true" />Trocar de conta</button>
          <button type="button" className="sair" onClick={() => sairPara('/')}><LogOut size={18} aria-hidden="true" />Sair</button>
        </div>
      )}
    </div>
  );
}
