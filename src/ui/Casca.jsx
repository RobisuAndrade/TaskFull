import { NavLink, Link, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { BookOpen, CalendarDays, ChartNoAxesColumn, House, LayoutDashboard, Pencil, UserPlus, Users, Wallet } from 'lucide-react';
import { useDados } from '../lib/contexto.jsx';
import { paraCorrigir } from '../lib/consultas.js';
import { pedidosDe } from '../lib/horarios.js';
import { MenuConta } from './MenuConta.jsx';
import { useTelefone } from './Pecas.jsx';
import { ProximaAula } from './ProximaAula.jsx';

const MENU = {
  admin: [['', 'Painel', LayoutDashboard], ['contas', 'Contas novas', UserPlus], ['professores', 'Professores', Users]],
  professor: [['', 'Início', House], ['alunos', 'Turmas e alunos', Users, 'Alunos'], ['corrigir', 'Corrigir', Pencil], ['agenda', 'Agenda', CalendarDays], ['materiais', 'Materiais', BookOpen], ['financeiro', 'Financeiro', Wallet]],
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
  const { e, demo, conectado, falha, admin, usuario } = useDados();
  const telefone = useTelefone();
  const { pathname } = useLocation();
  const aluno = e.alunos.find((a) => a.id === e.alunoAtual);
  if (papel === 'aluno' && !aluno) return <Navigate to="/" replace />;
  const fila = papel === 'professor' ? paraCorrigir(e).length : 0;
  const escolhas = papel === 'professor' ? pedidosDe(e).length : 0;
  const pedidos = admin?.professores.filter((p) => p.situacao === 'esperando').length ?? 0;
  // No telefone, o Financeiro é uma guia dentro de Alunos: seis itens apertam o menu de baixo.
  const itens = MENU[papel].filter(([para]) => !telefone || para !== 'financeiro');
  const emAlunos = /^\/professor\/(turmas|experimentais)/.test(pathname) || (telefone && pathname.startsWith('/professor/financeiro'));
  const nome = papel === 'admin' ? usuario.displayName || 'Administrador' : papel === 'professor' ? e.ajustes.comoChamam : aluno.nome;
  return (
    <div className="app com-lateral">
      {demo && <FaixaDemo papel={papel} />}
      {!demo && !conectado && <p className="demo" role="status">Sem internet. Deixe esta página aberta: o que você fez é enviado quando a conexão voltar.</p>}
      {!demo && conectado && falha && <p className="demo" role="status">Uma parte dos dados não abriu. Recarregue a página.</p>}
      {telefone && papel !== 'admin' && <ProximaAula papel={papel} />}
      <div className="lateral">
        <Link className="logo" to={`/${papel}`}>{e.ajustes.espaco}</Link>
        <nav aria-label="Menu">
          {itens.map(([para, rotulo, Icone, curto]) => (
            <NavLink key={para} to={para ? `/${papel}/${para}` : `/${papel}`} end={!para} className={({ isActive }) => (isActive || (para === 'alunos' && emAlunos) ? 'active' : '')}>
              <Icone size={20} aria-hidden="true" />{(telefone && curto) || rotulo}
              {para === 'corrigir' && fila > 0 && <span className="contador" aria-label={`${fila} para corrigir`}>{fila}</span>}
              {para === 'agenda' && escolhas > 0 && <span className="contador" aria-label={`${escolhas} ${escolhas === 1 ? 'pedido' : 'pedidos'} de horário`}>{escolhas}</span>}
              {para === 'contas' && pedidos > 0 && <span className="contador" aria-label={`${pedidos} esperando liberação`}>{pedidos}</span>}
            </NavLink>
          ))}
        </nav>
        {!telefone && papel !== 'admin' && <ProximaAula papel={papel} />}
        <MenuConta papel={papel} nome={nome} letra={papel === 'professor' ? e.ajustes.nome || nome : nome} foto={papel === 'professor' ? e.ajustes.foto : aluno?.foto} login={demo ? (papel === 'professor' ? e.ajustes.email : aluno.email || aluno.usuario) : usuario.email} />
      </div>
      <main key={papel}><Outlet /></main>
    </div>
  );
}
