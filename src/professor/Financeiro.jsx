import { Link } from 'react-router-dom';
import { Info } from 'lucide-react';
import { useDados } from '../lib/contexto.jsx';
import { useGuardado } from '../lib/voltar.jsx';
import { todosAlunos } from '../lib/consultas.js';
import { quando } from '../lib/datas.js';
import { Avatar, Ficha, Topo, Vazio, useTelefone } from '../ui/Pecas.jsx';
import { AbasAlunos } from './Alunos.jsx';

const FILTROS = [['todos', 'Todos'], ['pendente', 'Pendentes'], ['emDia', 'Em dia'], ['semMarcar', 'Sem marcar']];

// Tudo à mão: não há cobrança nem pagamento pelo site.
export function Financeiro() {
  const { e, acoes } = useDados();
  const telefone = useTelefone();
  const [filtro, setFiltro] = useGuardado('filtro', 'todos');
  const alunos = todosAlunos(e).map((a) => ({ ...a, situacao: 'semMarcar', ...e.financeiro[a.id] }));
  const conta = (f) => (f === 'todos' ? alunos.length : alunos.filter((a) => a.situacao === f).length);
  const lista = alunos.filter((a) => filtro === 'todos' || a.situacao === filtro);
  return (
    <>
      <Topo titulo="Financeiro" />
      {telefone && <AbasAlunos aba="financeiro" />}
      <div className="recado"><Info size={20} aria-hidden="true" /><p><b>Sistema de pagamento ainda não desenvolvido.</b> Por enquanto é tudo manual: marque quem está em dia e quem está pendente. Só você vê esta tela.</p></div>
      {alunos.length ? (
        <>
          <div className="fichas filtro-pagamento numeros" role="group" aria-label="Mostrar">
            {FILTROS.map(([f, r]) => <Ficha key={f} tipo="radio" name="filtro" checked={filtro === f} onChange={() => setFiltro(f)}>{r} ({conta(f)})</Ficha>)}
          </div>
          {lista.length ? (
            <ul className="lista">
              {lista.map((a) => (
                <li key={a.id}>
                  <Avatar nome={a.nome} foto={a.foto} />
                  <div className="meio"><b>{a.nome}</b><span className="suave menor">{a.turma ?? 'Sem turma'}{a.em ? ` · marcado ${quando(a.em)}` : ' · sem marcar'}</span></div>
                  <div className="alternar pagamento" role="group" aria-label={`Situação de ${a.nome}`}>
                    {[['emDia', 'Em dia'], ['pendente', 'Pendente']].map(([s, r]) => (
                      <label key={s} className={`ficha ${s === 'pendente' ? 'nao' : ''}`}><input type="radio" name={`pagamento-${a.id}`} checked={a.situacao === s} onChange={() => acoes.marcarPagamento(a.id, s)} />{r}</label>
                    ))}
                  </div>
                </li>
              ))}
            </ul>
          ) : <Vazio titulo="Ninguém nesta lista" />}
        </>
      ) : <div style={{ marginTop: 20 }}><Vazio titulo="Nenhum aluno ainda"><Link className="btn" to="/professor/alunos">Cadastrar aluno</Link></Vazio></div>}
    </>
  );
}
