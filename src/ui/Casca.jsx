import { NavLink, Link, Navigate, Outlet, useNavigate } from 'react-router-dom';
import { BookOpen, CalendarDays, ChartNoAxesColumn, House, Pencil, Users } from 'lucide-react';
import { useDados } from '../lib/dados.jsx';
import { paraCorrigir } from '../lib/consultas.js';
import { Avatar } from './Pecas.jsx';

const MENU = {
  professor: [['', 'Início', House], ['turmas', 'Turmas', Users], ['corrigir', 'Corrigir', Pencil], ['agenda', 'Agenda', CalendarDays], ['materiais', 'Materiais', BookOpen]],
  aluno: [['', 'Início', House], ['materiais', 'Materiais', BookOpen], ['agenda', 'Agenda', CalendarDays], ['notas', 'Notas', ChartNoAxesColumn]],
};

function FaixaDemo({ papel }) {
  const { acoes, avisar } = useDados();
  const navegar = useNavigate();
  return (
    <div className="demo">
      <span>Demo</span>
      <Link to={papel === 'professor' ? '/aluno' : '/professor'}>{papel === 'professor' ? 'Ver como aluno' : 'Ver como professor'}</Link>
      <button type="button" onClick={() => { acoes.recomecar(); navegar(`/${papel}`); avisar('Os dados de exemplo voltaram ao começo.'); }}>Recomeçar</button>
    </div>
  );
}

export function Casca({ papel }) {
  const { e } = useDados();
  const aluno = e.alunos.find((a) => a.id === e.alunoAtual);
  if (papel === 'aluno' && !aluno) return <Navigate to="/" replace />;
  const fila = papel === 'professor' ? paraCorrigir(e).length : 0;
  const nome = papel === 'professor' ? e.ajustes.comoChamam : aluno.nome;
  return (
    <div className="app com-lateral">
      <FaixaDemo papel={papel} />
      <div className="lateral">
        <Link className="logo" to={`/${papel}`}>{e.ajustes.espaco}</Link>
        <nav aria-label="Menu">
          {MENU[papel].map(([para, rotulo, Icone]) => (
            <NavLink key={para} to={`/${papel}/${para}`} end={!para}>
              <Icone size={20} aria-hidden="true" />{rotulo}
              {para === 'corrigir' && fila > 0 && <span className="contador" aria-label={`${fila} para corrigir`}>{fila}</span>}
            </NavLink>
          ))}
        </nav>
        <Link className="quem" to={papel === 'professor' ? '/professor/ajustes' : '/'} aria-label={papel === 'professor' ? `${nome}, abrir ajustes` : `${nome}, trocar de conta`}>
          <Avatar nome={e.ajustes.nome && papel === 'professor' ? e.ajustes.nome : nome} cor="var(--sol)" /><span>{nome}</span>
        </Link>
      </div>
      <main key={papel}><Outlet /></main>
    </div>
  );
}
