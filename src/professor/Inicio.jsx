import { Link } from 'react-router-dom';
import { ChevronRight, Link2, Users } from 'lucide-react';
import { useDados } from '../lib/contexto.jsx';
import { alunosDa, entregaDe, faltamEntregar, gruposDe, paraCorrigir, proximasAulas, todosAlunos, ultimaAtividade } from '../lib/consultas.js';
import { semNomeProprio } from '../lib/montar.js';
import { pedidosDe } from '../lib/horarios.js';
import { experimentais } from '../lib/experimental.js';
import { diaEHora, horaCurta, quando } from '../lib/datas.js';
import { Avatar, CartaoAula, Selo, Topo, Vazio, useTelefone } from '../ui/Pecas.jsx';
import { SeloDia } from '../ui/Dias.jsx';

export function ItemFila({ entrega, destaque }) {
  const { e } = useDados();
  const telefone = useTelefone();
  const aluno = e.alunos.find((a) => a.id === entrega.alunoId);
  const pub = e.publicacoes.find((p) => p.id === entrega.pubId);
  const tipos = [entrega.texto && 'Texto', entrega.audio && 'áudio', entrega.arquivo && 'arquivo'].filter(Boolean);
  const rotulo = tipos.length > 1 ? `${tipos.slice(0, -1).join(', ')} e ${tipos.at(-1)}` : `Só ${tipos[0]?.toLowerCase()}`;
  const selo = entrega.respostas ? 'Predefinida' : rotulo.replace(/^./, (c) => c.toUpperCase());
  // No telefone a linha inteira é o botão.
  if (telefone) {
    return (
      <li className="linha-toque">
        <Link to={`/professor/corrigir/${entrega.id}`} aria-label={`Corrigir ${aluno.nome}`}>
          <Avatar nome={aluno.nome} foto={aluno.foto} />
          <span className="meio"><b>{aluno.nome}</b><span className="suave menor">{pub.titulo}<br />{selo} · {quando(entrega.enviadaEm)}</span></span>
          <ChevronRight size={20} aria-hidden="true" />
        </Link>
      </li>
    );
  }
  return (
    <li>
      <Avatar nome={aluno.nome} foto={aluno.foto} />
      <div className="meio"><b>{aluno.nome}</b><span className="suave menor">{pub.titulo} · entregou {quando(entrega.enviadaEm)}</span></div>
      <Selo>{selo}</Selo>
      <Link className={`btn ${destaque ? 'forte' : ''}`} to={`/professor/corrigir/${entrega.id}`} aria-label={`Corrigir ${aluno.nome}`}>Corrigir</Link>
    </li>
  );
}

export function CartaoTurma({ turma }) {
  const { e } = useDados();
  const total = alunosDa(e, turma.id).length;
  const ultima = ultimaAtividade(e, turma.id);
  const feitas = ultima ? alunosDa(e, turma.id).filter((a) => entregaDe(e, ultima.id, a.id)).length : 0;
  return (
    <Link className="cartao" to={`/professor/turmas/${turma.id}`}>
      <h3>{turma.nome}</h3>
      <p className="dias"><SeloDia dia={turma.dia} hora={horaCurta(turma.horario)} /><span className="suave menor">{total} {total === 1 ? 'aluno' : 'alunos'}</span></p>
      {ultima && total > 0 && <div className="barra"><i style={{ width: `${(feitas / total) * 100}%` }} /></div>}
      <p className="suave menor" style={ultima && total ? undefined : { marginTop: 10 }}>
        {!total ? 'Mande o link para os alunos entrarem' : !ultima ? 'Nenhuma atividade publicada' : feitas === total ? 'Todos entregaram a última atividade' : `${feitas} de ${total} entregaram a última atividade`}
      </p>
    </Link>
  );
}

// Os dois já abrem o formulário na outra tela, sem precisar achar o botão lá.
const CRIAR_TURMA = { to: '/professor/turmas', state: { etapas: { nova: true } } };
const NOVO_ALUNO = { to: '/professor/alunos', state: { etapas: { novo: true } } };

function PorOndeComecar() {
  return (
    <section className="bloco">
      <h2>Por onde começar</h2>
      <div className="grade primeiros-passos">
        <Link className="cartao" {...CRIAR_TURMA}><span className="icone"><Users size={20} aria-hidden="true" /></span><h3>Criar turma</h3><p className="suave menor">Para dar aula a um grupo. Um link só serve para todos entrarem.</p></Link>
        <Link className="cartao" {...NOVO_ALUNO}><span className="icone"><Link2 size={20} aria-hidden="true" /></span><h3>Criar link para novo aluno</h3><p className="suave menor">Para aula individual. O link é só dele, e a turma pode vir depois.</p></Link>
      </div>
    </section>
  );
}

export function Inicio() {
  const { e, acoes, avisar } = useDados();
  const fila = paraCorrigir(e);
  const aula = proximasAulas(e, Date.now())[0];
  const telefone = useTelefone();
  const vazio = !gruposDe(e).length && !todosAlunos(e).length;
  const decidir = experimentais(e).filter((x) => x.fase === 'decidir').map((x) => x.ficha.nome);
  const pedidos = pedidosDe(e);
  const pendentes = e.turmas.map((t) => ultimaAtividade(e, t.id)).filter(Boolean)
    .map((pub) => ({ pub, faltam: faltamEntregar(e, pub) })).filter((x) => x.faltam.length);
  const proxima = (
    <section className="bloco">
      <h2>Próxima aula</h2>
      {aula ? <CartaoAula aula={aula} turma={e.turmas.find((t) => t.id === aula.turmaId)} texto="Abrir chamada" professor />
        : <Vazio titulo="Nenhuma aula marcada"><Link className="btn" to="/professor/agenda">Marcar aula</Link></Vazio>}
    </section>
  );
  return (
    <>
      <Topo titulo={`Olá, ${e.ajustes.nome}`}><Link className="btn forte" to="/professor/publicar">Publicar</Link></Topo>
      {semNomeProprio(e.ajustes) && <div className="recado sem-nome"><p>Sua página ainda não tem um nome seu. É ele que os alunos veem.</p><Link className="btn claro" to="/professor/ajustes">Dar um nome</Link></div>}
      {pedidos.length > 0 && <div className="recado sem-nome"><p>{pedidos.length === 1 ? <><b>{pedidos[0].nome}</b> escolheu um horário seu: {diaEHora(pedidos[0].inicio)}.</> : <><b>{pedidos.length} pessoas</b> escolheram horários seus e esperam a sua resposta.</>}</p><Link className="btn claro" to="/professor/agenda/horarios">Responder</Link></div>}
      {decidir.length > 0 && <div className="recado sem-nome"><p>{decidir.length === 1 ? <><b>{decidir[0]}</b> fez a aula experimental. Vai ser aluno?</> : <><b>{decidir.length} pessoas</b> fizeram a aula experimental e esperam a sua resposta.</>}</p><Link className="btn claro" to="/professor/experimentais">Decidir</Link></div>}
      <div className="colunas lado">
        <div>
          {vazio && <PorOndeComecar />}
          {telefone && proxima}
          {!vazio && <section className="bloco">
            <div className="linha-titulo"><h2>Para corrigir</h2>{fila.length > 4 && <Link className="link" to="/professor/corrigir">Ver todas ({fila.length})</Link>}</div>
            {fila.length ? <ul className="lista">{fila.slice(0, 4).map((x, i) => <ItemFila key={x.id} entrega={x} destaque={i === 0} />)}</ul>
              : <Vazio titulo="Tudo corrigido">Quando um aluno entregar, a resposta aparece aqui.</Vazio>}
          </section>}
          {!vazio && <section className="bloco">
            <div className="linha-titulo criar"><h2>Suas turmas</h2><div className="fichas"><Link className="btn" {...CRIAR_TURMA}><Users size={18} aria-hidden="true" />Criar turma</Link><Link className="btn" {...NOVO_ALUNO}><Link2 size={18} aria-hidden="true" />Link para novo aluno</Link></div></div>
            {gruposDe(e).length ? <div className="grade">{gruposDe(e).map((t) => <CartaoTurma key={t.id} turma={t} />)}</div> : <Vazio titulo="Nenhuma turma ainda">Seus alunos estão em aula individual. Crie uma turma quando quiser juntar alguns.</Vazio>}
          </section>}
        </div>
        <div>
          {!telefone && proxima}
          {pendentes.map(({ pub, faltam }) => {
            const lembrou = faltam.every((a) => e.lembretes.some((l) => l.pubId === pub.id && l.alunoId === a.id));
            return (
              <section className="bloco" key={pub.id}>
                <h2>Ainda não entregaram</h2>
                <p className="suave menor" style={{ margin: '-6px 0 10px' }}>{pub.titulo}</p>
                <ul className="lista">
                  {faltam.map((a) => <li key={a.id}><Avatar nome={a.nome} foto={a.foto} /><b className="meio">{a.nome}</b></li>)}
                  <li><button type="button" className="btn cheio" disabled={lembrou} onClick={async () => { if (await acoes.lembrar(pub.id) !== false) avisar('Lembrete enviado. Ele aparece no início de cada aluno.'); }}>{lembrou ? 'Lembrete enviado' : 'Enviar lembrete'}</button></li>
                </ul>
              </section>
            );
          })}
        </div>
      </div>
    </>
  );
}
