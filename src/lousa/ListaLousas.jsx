import { Link } from 'react-router-dom';
import { Presentation } from 'lucide-react';
import { useDados } from '../lib/contexto.jsx';
import { anotacoes, emOrdem, lousaDeHoje } from '../lib/lousa.js';
import { diaLongo } from '../lib/datas.js';
import { Confirmar, Vazio } from '../ui/Pecas.jsx';
import { LinhasEsqueleto } from '../ui/Esqueleto.jsx';
import { useNo } from './dados.js';

export const SemRegras = () => <Vazio titulo="A lousa ainda não abre neste banco">Publique as regras novas no Firebase e recarregue a página.</Vazio>;

const rotuloVer = (turma) => (turma.individual ? 'O aluno vê' : 'Os alunos veem');
// Desligado, o banco não entrega a lousa ao aluno.
export const AlunoVe = ({ turma, ligado, aoMudar, nome = 'esta lousa' }) => (
  <label className="interruptor">
    <input type="checkbox" role="switch" aria-label={`${rotuloVer(turma)}: ${nome}`} checked={ligado} onChange={() => aoMudar(!ligado)} />
    <span>{rotuloVer(turma)}</span>
  </label>
);

export function ListaLousas({ turma }) {
  const { acoes, avisar } = useDados();
  const { valor, erro } = useNo(`lousas/${turma.id}`);
  if (erro) return <SemRegras />;
  if (valor === undefined) return <div role="status"><span className="so-leitor">Carregando as lousas</span><LinhasEsqueleto n={3} /></div>;
  const lista = emOrdem(valor);
  const hoje = lousaDeHoje(valor);
  const excluir = async (id) => {
    if (await acoes.gravarNo({ [`lousas/${turma.id}/${id}`]: null, [`lousasDesenhos/${turma.id}/${id}`]: null }, true) !== false) avisar('Lousa excluída.');
  };
  return (
    <>
      <div className="fichas" style={{ marginBottom: 20 }}>
        <Link className="btn forte" to={`/professor/lousa/${turma.id}`}><Presentation size={18} aria-hidden="true" />{hoje ? 'Continuar a lousa de hoje' : 'Abrir a lousa de hoje'}</Link>
        {hoje && <Link className="btn" to={`/professor/lousa/${turma.id}/nova`}>Outra lousa em branco</Link>}
      </div>
      {lista.length > 0 && <p className="suave" style={{ marginBottom: 14 }}>{turma.individual ? 'O aluno encontra' : 'Os alunos encontram'} em Materiais as lousas que estão ligadas, só para ler.</p>}
      {lista.length ? (
        <ul className="lista">
          {lista.map((l) => (
            <li key={l.id}>
              <div className="meio">
                <Link to={`/professor/lousa/${turma.id}/${l.id}`}>{l.titulo || `Aula de ${diaLongo(l.criadaEm).toLowerCase()}`}</Link>
                {l.titulo && <p className="suave menor">{diaLongo(l.criadaEm)}</p>}
                <p className="suave menor lousa-resumo">{anotacoes(l) || 'Só desenhos ou imagens'}</p>
              </div>
              <AlunoVe turma={turma} ligado={l.aluno === true} nome={`lousa de ${diaLongo(l.criadaEm)}`} aoMudar={(v) => acoes.gravarNo({ [`lousas/${turma.id}/${l.id}/aluno`]: v }, true)} />
              <Confirmar className="btn claro" rotulo="Excluir" aria-label={`Excluir a lousa de ${diaLongo(l.criadaEm)}`} pergunta="Excluir esta lousa? As anotações dela somem e não dá para desfazer." sim="Excluir lousa" aoConfirmar={() => excluir(l.id)} />
            </li>
          ))}
        </ul>
      ) : <Vazio titulo="Nenhuma lousa ainda">Tudo o que você escrever na aula fica guardado aqui, por data.</Vazio>}
    </>
  );
}
