import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Info, Pencil, Plus } from 'lucide-react';
import { useDados } from '../lib/contexto.jsx';
import { useGuardado } from '../lib/voltar.jsx';
import { todosAlunos } from '../lib/consultas.js';
import { quando } from '../lib/datas.js';
import { Avatar, Campo, Ficha, Topo, Vazio, useEnvio, useTelefone } from '../ui/Pecas.jsx';
import { AbasAlunos } from './Alunos.jsx';

const FILTROS = [['todos', 'Todos'], ['pendente', 'Pendentes'], ['emDia', 'Em dia'], ['semMarcar', 'Sem marcar']];

function Observacao({ aluno }) {
  const { acoes, avisar } = useDados();
  const [enviando, enviar] = useEnvio();
  const [texto, setTexto] = useState(null); // null: não está escrevendo
  if (texto === null) {
    return (
      <div className={`observacao ${aluno.obs ? '' : 'vazia'}`}>
        {aluno.obs && <p>{aluno.obs}</p>}
        <button type="button" className="link menor" aria-label={`${aluno.obs ? 'Editar' : 'Adicionar'} observação de ${aluno.nome}`} onClick={() => setTexto(aluno.obs ?? '')}>
          {aluno.obs ? <><Pencil size={16} aria-hidden="true" />Editar</> : <><Plus size={16} aria-hidden="true" />Observação</>}
        </button>
      </div>
    );
  }
  const salvar = (ev) => {
    ev.preventDefault();
    enviar(async () => { if (await acoes.observarPagamento(aluno.id, texto.trim()) !== false) { setTexto(null); avisar(texto.trim() ? 'Observação salva.' : 'Observação apagada.'); } });
  };
  return (
    <form className="observacao form" onSubmit={salvar}>
      <Campo rotulo={`Observação sobre ${aluno.nome}`} filho="textarea" rows={2} autoFocus maxLength={500} dica={aluno.obs ? 'Só você vê. Para apagar, deixe vazio e salve.' : 'Só você vê.'} value={texto} onChange={(ev) => setTexto(ev.target.value)} />
      <div className="fichas"><button className="btn forte" disabled={enviando}>Salvar</button><button type="button" className="btn claro" onClick={() => setTexto(null)}>Cancelar</button></div>
    </form>
  );
}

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
            <ul className="lista lista-pagamento">
              {lista.map((a) => (
                <li key={a.id} className={a.situacao}>
                  <Avatar nome={a.nome} foto={a.foto} />
                  <div className="meio"><b>{a.nome}</b><span className="suave menor">{a.turma ?? 'Sem turma'}{a.em ? ` · marcado ${quando(a.em)}` : ' · sem marcar'}</span></div>
                  {!a.obs && <Observacao aluno={a} />}
                  <div className="alternar pagamento" role="group" aria-label={`Situação de ${a.nome}`}>
                    {[['emDia', 'Em dia'], ['pendente', 'Pendente']].map(([s, r]) => (
                      <label key={s} className={`ficha ${s === 'pendente' ? 'nao' : ''}`}><input type="radio" name={`pagamento-${a.id}`} checked={a.situacao === s} onChange={() => acoes.marcarPagamento(a.id, s)} />{r}</label>
                    ))}
                  </div>
                  {a.obs && <Observacao aluno={a} />}
                </li>
              ))}
            </ul>
          ) : <Vazio titulo="Ninguém nesta lista" />}
        </>
      ) : <div style={{ marginTop: 20 }}><Vazio titulo="Nenhum aluno ainda"><Link className="btn" to="/professor/alunos">Cadastrar aluno</Link></Vazio></div>}
    </>
  );
}
