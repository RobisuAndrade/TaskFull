import { useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useDados } from './lib/dados.jsx';
import { Convite, Entrar } from './Entrada.jsx';
import { Casca } from './ui/Casca.jsx';
import { NaoAchei } from './ui/Pecas.jsx';
import { Inicio } from './professor/Inicio.jsx';
import { Turma, Turmas } from './professor/Turmas.jsx';
import { Publicar } from './professor/Publicar.jsx';
import { Corrigir, FilaCorrigir } from './professor/Corrigir.jsx';
import { Agenda } from './professor/Agenda.jsx';
import { Materiais } from './professor/Materiais.jsx';
import { Ajustes } from './professor/Ajustes.jsx';
import { AgendaAluno, InicioAluno, MateriaisAluno, MaterialAluno, NotasAluno } from './aluno/Aluno.jsx';
import { AtividadeAluno } from './aluno/Atividade.jsx';

export const CORES = { azul: '#1d4ed8', verde: '#0b6b50', vinho: '#9b1c4a', roxo: '#6233b8', petroleo: '#0b5f7a' };

export function App() {
  const { e, aviso } = useDados();
  const { pathname } = useLocation();
  useEffect(() => { document.documentElement.style.setProperty('--marca', CORES[e.ajustes.cor] ?? CORES.azul); }, [e.ajustes.cor]);
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return (
    <>
      <Routes>
        <Route path="/" element={<Entrar />} />
        <Route path="/entrar/:codigo" element={<Convite />} />
        <Route path="/professor" element={<Casca papel="professor" />}>
          <Route index element={<Inicio />} />
          <Route path="turmas" element={<Turmas />} />
          <Route path="turmas/:id/:aba?" element={<Turma />} />
          <Route path="publicar/:id?" element={<Publicar />} />
          <Route path="corrigir" element={<FilaCorrigir />} />
          <Route path="corrigir/:id" element={<Corrigir />} />
          <Route path="agenda" element={<Agenda />} />
          <Route path="materiais" element={<Materiais />} />
          <Route path="ajustes" element={<Ajustes />} />
          <Route path="*" element={<NaoAchei para="/professor" />} />
        </Route>
        <Route path="/aluno" element={<Casca papel="aluno" />}>
          <Route index element={<InicioAluno />} />
          <Route path="materiais" element={<MateriaisAluno />} />
          <Route path="materiais/:id" element={<MaterialAluno />} />
          <Route path="agenda" element={<AgendaAluno />} />
          <Route path="notas" element={<NotasAluno />} />
          <Route path="atividade/:id" element={<AtividadeAluno />} />
          <Route path="*" element={<NaoAchei para="/aluno" />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <div role="status">{aviso && <div className="aviso" key={aviso.id}>{aviso.texto}</div>}</div>
    </>
  );
}
