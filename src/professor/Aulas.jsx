import { Link } from 'react-router-dom';
import { useDados } from '../lib/contexto.jsx';
import { useEtapa } from '../lib/voltar.jsx';
import { proximasAulas } from '../lib/consultas.js';
import { diaMes, hora, inicioDaSemana } from '../lib/datas.js';
import { Vazio } from '../ui/Pecas.jsx';
import { SeloDia } from '../ui/Dias.jsx';
import { SalvarAgenda, SalvarTodas } from '../ui/SalvarAgenda.jsx';
import { FormAula } from './Agenda.jsx';

// Próximas aulas de uma turma ou de um aluno. O aluno pode ter as dele e as da turma.
export function Aulas({ turmas, marcarEm }) {
  const { e } = useDados();
  const [marcando, etapa] = useEtapa('marcar', false);
  const aulas = proximasAulas(e, Date.now(), turmas.map((t) => t.id));
  const turmaDe = (a) => turmas.find((t) => t.id === a.turmaId);
  return (
    <section className="bloco">
      <div className="linha-titulo"><h2>Próximas aulas</h2>{!marcando && <button type="button" className="btn forte" onClick={() => etapa.abrir()}>Marcar aula</button>}</div>
      {marcando && <div className="cartao" style={{ marginBottom: 14 }}><FormAula turmaFixa={marcarEm} aoFechar={etapa.fechar} aoSalvar={etapa.fechar} /></div>}
      {!marcando && aulas.length > 1 && <div style={{ marginBottom: 14 }}><SalvarTodas turmas={turmas} professor /></div>}
      {aulas.length ? (
        <ul className="lista">
          {aulas.slice(0, 8).map((a) => (
            <li key={a.id}>
              <div className="meio">
                <div className="dias" style={{ marginTop: 0 }}><SeloDia dia={new Date(a.inicio).getDay()} hora={hora(a.inicio)} /><Link to="/professor/agenda" state={{ etapas: { agenda: { semana: inicioDaSemana(a.inicio), escolhida: a.id, modo: 'ver' } } }}>{diaMes(a.inicio)}</Link></div>
                <p className="suave menor">{[`${a.minutos} minutos`, turmas.length > 1 && (turmaDe(a).individual ? 'individual' : `com a turma ${turmaDe(a).nome}`), a.assunto].filter(Boolean).join(' · ')}</p>
              </div>
              <SalvarAgenda aula={a} turma={turmaDe(a)} professor />
            </li>
          ))}
        </ul>
      ) : !marcando && <Vazio titulo="Nenhuma aula marcada" />}
      {aulas.length > 8 && <Link className="link" to="/professor/agenda">Ver todas na agenda ({aulas.length})</Link>}
    </section>
  );
}
