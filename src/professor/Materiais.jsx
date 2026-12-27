import { Link } from 'react-router-dom';
import { Copy, Send } from 'lucide-react';
import { useDados } from '../lib/contexto.jsx';
import { useGuardado } from '../lib/voltar.jsx';
import { porTema } from '../lib/consultas.js';
import { AbasMateriais } from './Predefinidas.jsx';
import { Campo, IconePub, OpcoesTurma, Topo, Vazio, formatoDe, useTelefone } from '../ui/Pecas.jsx';

const limpo = (t) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export function Materiais() {
  const { e } = useDados();
  const telefone = useTelefone();
  const [busca, setBusca] = useGuardado('busca', '');
  const [turma, setTurma] = useGuardado('turma', '');
  const todos = [...e.guardados, ...e.publicacoes.filter((p) => p.tipo === 'material')];
  const achados = todos.filter((p) => (!turma || (turma === 'eu' ? !p.turmaId : p.turmaId === turma)) && limpo(`${p.titulo} ${p.tema} ${p.texto} ${p.anexos.map((a) => a.nome).join(' ')}`).includes(limpo(busca.trim())));
  return (
    <>
      <Topo titulo="Materiais"><Link className="btn forte" to="/professor/publicar?tipo=material">Novo material</Link></Topo>
      <AbasMateriais aba="materiais" />
      <div className="duplo filtros" style={{ marginBottom: 26 }}>
        <Campo rotulo="Procurar" type="search" value={busca} onChange={(ev) => setBusca(ev.target.value)} />
        <Campo rotulo="Para quem" filho="select" value={turma} onChange={(ev) => setTurma(ev.target.value)}><option value="">Todos</option><option value="eu">Só para mim</option><OpcoesTurma turmas={e.turmas} /></Campo>
      </div>
      {!achados.length && <Vazio titulo={todos.length ? 'Nada com esse nome' : 'Nenhum material ainda'}>{todos.length ? 'Tente outra palavra ou escolha Todos em “Para quem”.' : 'Guarde aqui documentos, textos e links, só para você ou para os seus alunos.'}</Vazio>}
      {porTema(achados).map(([tema, itens]) => (
        <section className="bloco" key={tema}>
          <h2>{tema}</h2>
          <ul className="lista">
            {itens.map((p) => (
              <li key={p.id}>
                <IconePub pub={p} />
                <div className="meio"><Link to={`/professor/publicar/${p.id}`}>{p.titulo}</Link><p className="suave menor">{formatoDe(p)} · {p.turmaId ? e.turmas.find((t) => t.id === p.turmaId)?.nome : 'Só para você'}{p.status === 'rascunho' && ' · rascunho'}</p></div>
                {(p.turmaId || e.turmas.length > 0) && <Link className={`btn ${telefone ? 'quadrado' : ''}`} to={`/professor/publicar?copiar=${p.id}`} aria-label={p.turmaId ? `Usar ${p.titulo} de novo` : `Enviar ${p.titulo} para um aluno ou turma`}>{!telefone ? (p.turmaId ? 'Usar de novo' : 'Enviar') : p.turmaId ? <Copy size={18} aria-hidden="true" /> : <Send size={18} aria-hidden="true" />}</Link>}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
