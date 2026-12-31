import { useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useDados } from './lib/contexto.jsx';
import { useTrilha } from './lib/voltar.jsx';
import { Convite, Entrar } from './Entrada.jsx';
import { ConviteReal, Porta, SemTurma } from './EntradaReal.jsx';
import { Privacidade } from './Privacidade.jsx';
import { PaginaInicial } from './PaginaInicial.jsx';
import { Casca } from './ui/Casca.jsx';
import { Carregando, NaoAchei } from './ui/Pecas.jsx';
import { NaoSalvo } from './ui/Envios.jsx';
import { Inicio } from './professor/Inicio.jsx';
import { Turma, Turmas } from './professor/Turmas.jsx';
import { Aluno, Alunos } from './professor/Alunos.jsx';
import { Publicar } from './professor/Publicar.jsx';
import { Corrigir, FilaCorrigir } from './professor/Corrigir.jsx';
import { Agenda } from './professor/Agenda.jsx';
import { Horarios } from './professor/Horarios.jsx';
import { Materiais, VerMaterial } from './professor/Materiais.jsx';
import { FrasesDaLousa } from './lousa/FrasesDaLousa.jsx';
import { EditarPredefinida } from './professor/CriarAtividade.jsx';
import { EnviarPredefinida, Predefinidas } from './professor/Predefinidas.jsx';
import { Acompanhar } from './professor/Acompanhar.jsx';
import { Experimentais } from './professor/Experimentais.jsx';
import { Financeiro } from './professor/Financeiro.jsx';
import { VoltaDoGoogle } from './professor/Google.jsx';
import { Ajustes } from './professor/Ajustes.jsx';
import { PainelAdmin, ProfessorAdmin, ProfessoresAdmin } from './admin/Admin.jsx';
import { ContasAdmin } from './admin/Contas.jsx';
import { Lousa } from './lousa/Lousa.jsx';
import { AcessoAluno } from './AcessoAluno.jsx';
import { EscolherHorario } from './EscolherHorario.jsx';
import { ConviteProfessor } from './ConviteProfessor.jsx';
import { AgendaAluno, ContaAluno, InicioAluno, LousaAluno, MateriaisAluno, MaterialAluno, NotasAluno } from './aluno/Aluno.jsx';
import { AtividadeAluno } from './aluno/Atividade.jsx';

export const CORES = { azul: '#1d4ed8', verde: '#0b6b50', vinho: '#9b1c4a', roxo: '#6233b8', petroleo: '#0b5f7a' };

export function App() {
  const { e, aviso, demo, fase, perfilNovo } = useDados();
  const { pathname } = useLocation();
  useEffect(() => { document.documentElement.style.setProperty('--marca', CORES[e.ajustes.cor] ?? CORES.azul); }, [e.ajustes.cor]);
  useTrilha(fase !== 'carregando');
  const convite = pathname.startsWith('/entrar/') || pathname.startsWith('/convite/') || pathname.startsWith('/acesso/') || pathname.startsWith('/horarios/');
  if (/^\/privacidade\/?$/.test(pathname)) return <Privacidade />; // aberta para todos, com ou sem conta
  if (fase === 'carregando') return <Carregando />;
  // No modo real, cada um só abre o seu lado.
  if (!demo && !convite) {
    const casa = fase === 'admin' ? '/admin' : fase === 'professor' ? '/professor' : fase === 'aluno' ? '/aluno' : '/';
    // Sem conta aberta: a página inicial, o login e o cadastro. Quem saiu ou guardou um endereço de dentro cai no login.
    if (fase === 'fora') {
      if (!['/', '/entrar', '/criar-conta'].includes(pathname)) return <Navigate to={/^\/(professor|aluno|admin)(\/|$)/.test(pathname) ? '/entrar' : '/'} replace />;
    } else if (casa === '/' ? pathname !== '/' : !`${pathname}/`.startsWith(`${casa}/`)) return <Navigate to={casa} replace />;
  }
  // A primeira parada do professor novo é o perfil, para conferir o nome e dar nome à página.
  if (fase === 'professor' && perfilNovo && pathname !== '/professor/ajustes') return <Navigate to="/professor/ajustes" replace />;
  return (
    <>
      <Routes>
        <Route path="/" element={demo || fase === 'fora' ? <PaginaInicial /> : <SemTurma />} />
        <Route path="/entrar" element={demo ? <Entrar /> : <Porta />} />
        <Route path="/criar-conta" element={demo ? <Navigate to="/entrar" replace /> : <Porta novo />} />
        <Route path="/entrar/:codigo/:aulaId?" element={demo ? <Convite /> : <ConviteReal />} />
        <Route path="/acesso/:codigo" element={<AcessoAluno />} />
        <Route path="/horarios/:codigo" element={<EscolherHorario />} />
        {!demo && <Route path="/convite/:codigo" element={<ConviteProfessor />} />}
        <Route path="/professor" element={<Casca papel="professor" />}>
          <Route index element={<Inicio />} />
          <Route path="alunos" element={<Alunos />} />
          <Route path="alunos/:id/:aba?" element={<Aluno />} />
          <Route path="experimentais" element={<Experimentais />} />
          <Route path="turmas" element={<Turmas />} />
          <Route path="turmas/:id/:aba?" element={<Turma />} />
          <Route path="publicar/:id?" element={<Publicar />} />
          <Route path="corrigir" element={<FilaCorrigir />} />
          <Route path="corrigir/:id" element={<Corrigir />} />
          <Route path="agenda" element={<Agenda />} />
          <Route path="agenda/horarios" element={<Horarios />} />
          <Route path="materiais" element={<Materiais />} />
          <Route path="materiais/ver/:id" element={<VerMaterial />} />
          <Route path="materiais/frases" element={<FrasesDaLousa />} />
          <Route path="materiais/predefinidas" element={<Predefinidas />} />
          <Route path="materiais/predefinidas/:id" element={<EditarPredefinida />} />
          <Route path="materiais/predefinidas/:id/enviar" element={<EnviarPredefinida />} />
          <Route path="acompanhar/:id" element={<Acompanhar />} />
          <Route path="financeiro" element={<Financeiro />} />
          <Route path="ajustes" element={<Ajustes />} />
          {!demo && <Route path="google" element={<VoltaDoGoogle />} />}
          <Route path="*" element={<NaoAchei para="/professor" />} />
        </Route>
        <Route path="/professor/lousa/:turmaId/:lousaId?" element={<Lousa />} />
        {fase === 'admin' && (
          <Route path="/admin" element={<Casca papel="admin" />}>
            <Route index element={<PainelAdmin />} />
            <Route path="contas" element={<ContasAdmin />} />
            <Route path="professores" element={<ProfessoresAdmin />} />
            <Route path="professores/:id" element={<ProfessorAdmin />} />
            <Route path="*" element={<NaoAchei para="/admin" />} />
          </Route>
        )}
        <Route path="/aluno" element={<Casca papel="aluno" />}>
          <Route index element={<InicioAluno />} />
          <Route path="materiais" element={<MateriaisAluno />} />
          <Route path="materiais/:id" element={<MaterialAluno />} />
          <Route path="materiais/lousa/:turmaId/:lousaId" element={<LousaAluno />} />
          <Route path="agenda" element={<AgendaAluno />} />
          <Route path="notas" element={<NotasAluno />} />
          <Route path="conta" element={<ContaAluno />} />
          <Route path="atividade/:id" element={<AtividadeAluno />} />
          <Route path="*" element={<NaoAchei para="/aluno" />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <div role="status" className="avisos"><NaoSalvo />{aviso && <div className={`aviso ${aviso.saindo ? 'saindo' : ''}`} key={aviso.id}>{aviso.texto}</div>}</div>
    </>
  );
}
