import { Link, useParams } from 'react-router-dom';
import { Copy, Pencil, Send } from 'lucide-react';
import { useDados } from '../lib/contexto.jsx';
import { useGuardado } from '../lib/voltar.jsx';
import { porTema } from '../lib/consultas.js';
import { combina } from '../lib/busca.js';
import { AbasMateriais } from './Predefinidas.jsx';
import { Campo, CartaoMaterial, ConteudoPub, NaoAchei, OpcoesTurma, Topo, Vazio } from '../ui/Pecas.jsx';

const paraQuem = (e, p) => (p.turmaId ? e.turmas.find((t) => t.id === p.turmaId)?.nome : 'Só para você');

function Mandar({ pub }) {
  const { e } = useDados();
  if (!pub.turmaId && !e.turmas.length) return null;
  const Icone = pub.turmaId ? Copy : Send;
  return <Link className="btn" to={`/professor/publicar?copiar=${pub.id}`} aria-label={pub.turmaId ? `Usar ${pub.titulo} de novo` : `Enviar ${pub.titulo} para um aluno ou turma`}><Icone size={18} aria-hidden="true" />{pub.turmaId ? 'Usar de novo' : 'Enviar'}</Link>;
}

// O material aberto para leitura. Só muda alguma coisa quem tocar em Editar.
export function VerMaterial() {
  const { e } = useDados();
  const { id } = useParams();
  const pub = [...e.guardados, ...e.publicacoes].find((p) => p.id === id && p.tipo === 'material');
  if (!pub) return <NaoAchei para="/professor/materiais" />;
  return (
    <div className="leitura">
      <Topo titulo={pub.titulo || 'Sem título'} sub={[pub.tema, paraQuem(e, pub), pub.status === 'rascunho' && 'rascunho'].filter(Boolean).join(' · ')} voltar="/professor/materiais">
        <Mandar pub={pub} />
        <Link className="btn forte" to={`/professor/publicar/${pub.id}`}><Pencil size={18} aria-hidden="true" />Editar</Link>
      </Topo>
      <ConteudoPub key={pub.id} pub={pub} folha />
    </div>
  );
}

export function Materiais() {
  const { e } = useDados();
  const [busca, setBusca] = useGuardado('busca', '');
  const [turma, setTurma] = useGuardado('turma', '');
  const todos = [...e.guardados, ...e.publicacoes.filter((p) => p.tipo === 'material')];
  const achados = todos.filter((p) => (!turma || (turma === 'eu' ? !p.turmaId : p.turmaId === turma)) && combina(busca, p.titulo, p.tema, p.texto, ...p.anexos.map((a) => a.nome)));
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
          <ul className="cartoes-material">
            {itens.map((p) => (
              <CartaoMaterial key={p.id} pub={p} para={`/professor/materiais/ver/${p.id}`} detalhe={`${paraQuem(e, p)}${p.status === 'rascunho' ? ' · rascunho' : ''}`}>
                <Mandar pub={p} />
              </CartaoMaterial>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
