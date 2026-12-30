import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarClock, ChevronRight } from 'lucide-react';
import { useDados } from '../lib/contexto.jsx';
import { proximasAulas, turmasDoAluno } from '../lib/consultas.js';
import { useDestaque } from '../lib/chegada.js';
import { diaEHora, inicioDaSemana } from '../lib/datas.js';

function useAgora() {
  const [agora, setAgora] = useState(Date.now);
  useEffect(() => {
    const olhar = () => setAgora(Date.now());
    const id = setInterval(olhar, 20_000);
    document.addEventListener('visibilitychange', olhar); // telefone que estava com a tela apagada
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', olhar); };
  }, []);
  return agora;
}

// Fica em todas as telas. Tocar abre a aula na agenda.
export function ProximaAula({ papel }) {
  const { e } = useDados();
  const agora = useAgora();
  const destaque = useDestaque() && papel === 'aluno';
  const aula = proximasAulas(e, agora, papel === 'aluno' ? turmasDoAluno(e, e.alunoAtual).map((t) => t.id) : undefined)[0];
  const turma = aula && e.turmas.find((t) => t.id === aula.turmaId);
  const comQuem = turma && `${papel === 'aluno' && turma.individual ? e.ajustes.comoChamam : turma.nome}${turma.experimental ? ' (experimental)' : ''}`;
  const etapas = aula && { agenda: { semana: inicioDaSemana(aula.inicio), escolhida: aula.id, modo: 'ver' } };
  return (
    <Link className={`proxima ${aula && aula.inicio <= agora ? 'agora' : ''} ${aula && destaque ? 'destaque' : ''}`} to={`/${papel}/agenda`} state={etapas ? { etapas } : null}>
      <CalendarClock size={18} aria-hidden="true" />
      <span className="proxima-texto">
        <span className="proxima-rotulo">{aula && aula.inicio <= agora ? 'Aula agora' : 'Próxima aula'}</span>
        {aula ? <><b className="numeros">{diaEHora(aula.inicio, agora)}</b><span className="proxima-quem">{comQuem}</span></> : <b>nenhuma marcada</b>}
      </span>
      <ChevronRight size={18} aria-hidden="true" />
    </Link>
  );
}
