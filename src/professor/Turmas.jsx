import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useDados } from '../lib/contexto.jsx';
import { useEtapa, useVoltar } from '../lib/voltar.jsx';
import { alunosDa, correcaoDe, ehPara, entregaDe, media, gruposDe, porTema, publicadasDa } from '../lib/consultas.js';
import { mostrarNota } from '../lib/correcao.js';
import { DIAS_SEMANA, horaCurta, prazo, quando } from '../lib/datas.js';
import { Avatar, Campo, Confirmar, IconePub, NaoAchei, Selo, Topo, Vazio, formatoDe, useEnvio, useTelefone } from '../ui/Pecas.jsx';
import { CopiarLink } from '../ui/CopiarLink.jsx';
import { ListaLousas } from '../lousa/ListaLousas.jsx';
import { CartaoTurma } from './Inicio.jsx';
import { AbasAlunos } from './Alunos.jsx';

function AcoesTurma({ turma, aoExcluir }) {
  const { e, acoes, avisar } = useDados();
  const [enviando, enviar] = useEnvio();
  const [renomeando, etapa] = useEtapa(`renomear-${turma.id}`, false);
  const [nome, setNome] = useState(turma.nome);
  const total = alunosDa(e, turma.id).length;
  const salvar = (ev) => {
    ev.preventDefault();
    const novo = nome.trim();
    if (!novo) return;
    if (novo === turma.nome) return etapa.fechar();
    enviar(async () => {
      if (await acoes.renomearTurma(turma.id, novo) === false) return;
      etapa.fechar();
      avisar('Nome da turma trocado. Os alunos já veem o novo.');
    });
  };
  const excluir = () => enviar(async () => {
    aoExcluir?.();
    if (await acoes.excluirTurma(turma.id) !== false) avisar('Turma excluída. Se precisar dela de volta, use Restaurar, no fim da tela Turmas.');
  });
  if (renomeando) {
    return (
      <form className="form" style={{ gap: 12 }} onSubmit={salvar}>
        <Campo rotulo="Novo nome da turma" required autoFocus maxLength={60} value={nome} onChange={(ev) => setNome(ev.target.value)} />
        <div className="fichas"><button className="btn forte" disabled={enviando}>Salvar</button><button type="button" className="btn claro" onClick={etapa.fechar}>Cancelar</button></div>
      </form>
    );
  }
  const quem = !total ? 'Ela some da sua tela' : `Ela some para você e para ${total === 1 ? '1 aluno' : `${total} alunos`}`;
  return (
    <div className="fichas acoes-turma">
      <button type="button" className="btn claro" aria-label={`Renomear ${turma.nome}`} onClick={() => { setNome(turma.nome); etapa.abrir(); }}>Renomear</button>
      <Confirmar rotulo="Excluir" aria-label={`Excluir ${turma.nome}`} pergunta={`Excluir “${turma.nome}”? ${quem}, e o link de convite para de funcionar. Atividades e notas ficam guardadas, e dá para restaurar.`} sim="Excluir turma" disabled={enviando} aoConfirmar={excluir} />
    </div>
  );
}

function Excluidas() {
  const { e, acoes, avisar } = useDados();
  const [enviando, enviar] = useEnvio();
  const excluidas = e.turmasExcluidas.filter((t) => !t.individual);
  if (!excluidas.length) return null;
  const restaurar = (t) => enviar(async () => { if (await acoes.restaurarTurma(t.id) !== false) avisar(`${t.nome} voltou, com tudo o que tinha. O link de convite é o mesmo.`); });
  return (
    <section className="bloco" style={{ marginTop: 32 }}>
      <h2>Turmas excluídas</h2>
      <ul className="lista">
        {excluidas.map((t) => (
          <li key={t.id}>
            <div className="meio"><b>{t.nome}</b><span className="suave menor">Excluída {quando(t.excluidaEm)}</span></div>
            <button type="button" className="btn" disabled={enviando} aria-label={`Restaurar ${t.nome}`} onClick={() => restaurar(t)}>Restaurar</button>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Turmas() {
  const { e, acoes, avisar } = useDados();
  const navegar = useNavigate();
  const [enviando, enviar] = useEnvio();
  const [aberta, etapa] = useEtapa('nova', false);
  const [f, setF] = useState({ nome: '', dia: '1', horario: '19:00' });
  const muda = (k) => (ev) => setF({ ...f, [k]: ev.target.value });
  const criar = (ev) => {
    ev.preventDefault();
    if (!f.nome.trim()) return;
    enviar(async () => {
      const id = await acoes.criarTurma({ nome: f.nome.trim(), dia: Number(f.dia), horario: f.horario });
      if (!id) return;
      avisar('Turma criada. Agora copie o link e mande para os alunos.');
      navegar(`/professor/turmas/${id}/alunos`, { replace: true });
    });
  };
  return (
    <>
      <Topo titulo="Turmas">{!aberta && <button type="button" className="btn forte" onClick={() => etapa.abrir()}>Nova turma</button>}</Topo>
      <AbasAlunos aba="turmas" />
      {aberta && (
        <form className="cartao form" style={{ marginBottom: 28 }} onSubmit={criar}>
          <Campo rotulo="Nome da turma" required autoFocus maxLength={60} placeholder="Ex.: Espanhol A1, manhã" value={f.nome} onChange={muda('nome')} />
          <div className="duplo">
            <Campo rotulo="Dia da aula" filho="select" value={f.dia} onChange={muda('dia')}>{DIAS_SEMANA.map((d, i) => <option key={d} value={i}>{d}</option>)}</Campo>
            <Campo rotulo="Horário" type="time" required value={f.horario} onChange={muda('horario')} />
          </div>
          <div className="fichas"><button className="btn forte" disabled={enviando}>Criar turma</button><button type="button" className="btn" onClick={etapa.fechar}>Cancelar</button></div>
        </form>
      )}
      {gruposDe(e).length ? <div className="grade">{gruposDe(e).map((t) => <div className="cartao-acoes" key={t.id}><CartaoTurma turma={t} /><AcoesTurma turma={t} /></div>)}</div> : <Vazio titulo="Nenhuma turma ainda">Crie a primeira para poder publicar atividades.</Vazio>}
      <Excluidas />
    </>
  );
}

export function Conteudo({ turma }) {
  const { e } = useDados();
  const pubs = e.publicacoes.filter((p) => p.turmaId === turma.id);
  const alunos = alunosDa(e, turma.id);
  if (!pubs.length) return <Vazio titulo={turma.individual ? 'Nada publicado só para este aluno' : 'Esta turma ainda não tem conteúdo'}><Link className="btn" to={`/professor/publicar?turma=${turma.id}`}>Publicar o primeiro</Link></Vazio>;
  const selo = (p) => {
    if (p.status === 'rascunho') return <Selo>Rascunho</Selo>;
    if (p.tipo === 'material') return <Selo>Visto por {alunos.filter((a) => p.vistoPor.includes(a.id)).length} de {alunos.length}</Selo>;
    const destino = alunos.filter((a) => ehPara(p, a.id));
    const entregas = destino.map((a) => entregaDe(e, p.id, a.id)).filter(Boolean);
    if (destino.length && entregas.length === destino.length && entregas.every((x) => correcaoDe(e, x.id))) return <Selo cor="verde">Corrigida</Selo>;
    return <Selo cor="sol">{entregas.length} de {destino.length} entregues</Selo>;
  };
  return porTema(pubs).map(([tema, itens]) => (
    <section className="bloco" key={tema}>
      <h2>{tema}</h2>
      <ul className="lista">
        {itens.map((p) => (
          <li key={p.id}>
            <IconePub pub={p} />
            <div className="meio"><Link to={`/professor/publicar/${p.id}`}>{p.titulo || 'Sem título'}</Link><p className="suave menor">{p.tipo === 'atividade' ? `Atividade${p.para ? ` para ${alunos.find((a) => a.id === p.para)?.nome ?? 'um aluno'}` : ''}${p.prazo ? ` · entrega até ${prazo(p.prazo)}` : ''}` : formatoDe(p)}</p></div>
            {selo(p)}
          </li>
        ))}
      </ul>
    </section>
  ));
}

function Alunos({ turma }) {
  const { e } = useDados();
  const alunos = alunosDa(e, turma.id);
  const atividades = publicadasDa(e, turma.id).filter((p) => p.tipo === 'atividade');
  if (!alunos.length) return <Vazio titulo="Ninguém entrou ainda">Copie o link da turma, aqui em cima, ou cadastre cada um em Alunos.</Vazio>;
  return (
    <ul className="lista">
      {alunos.map((a) => {
        const dele = atividades.filter((p) => ehPara(p, a.id));
        const feitas = dele.filter((p) => entregaDe(e, p.id, a.id)).length;
        return <li key={a.id}><Avatar nome={a.nome} foto={a.foto} /><div className="meio">{e.turmas.some((t) => t.id === a.id) ? <Link to={`/professor/alunos/${a.id}`}>{a.nome}</Link> : <b>{a.nome}</b>}<p className="suave menor">{a.email || a.usuario || 'Ainda não entrou'}</p></div><Selo cor={feitas === dele.length ? 'verde' : 'sol'}>{feitas} de {dele.length} atividades</Selo></li>;
      })}
    </ul>
  );
}

function Notas({ turma }) {
  const { e } = useDados();
  const telefone = useTelefone();
  const alunos = alunosDa(e, turma.id);
  const atividades = publicadasDa(e, turma.id).filter((p) => p.tipo === 'atividade').sort((a, b) => a.criadaEm - b.criadaEm);
  if (!alunos.length || !atividades.length) return <Vazio titulo="Ainda não há notas">Elas aparecem aqui depois da primeira correção.</Vazio>;
  const situacaoDe = (a, p) => {
    const x = entregaDe(e, p.id, a.id);
    const c = x && correcaoDe(e, x.id);
    return { x, texto: !ehPara(p, a.id) ? '' : !x ? 'Falta' : !c ? 'Corrigir' : c.nota === null ? 'Sem nota' : mostrarNota(c.nota) };
  };
  // No telefone, um cartão por aluno no lugar da tabela larga.
  if (telefone) {
    return (
      <div className="form" style={{ gap: 12 }}>
        {alunos.map((a) => {
          const m = media(e, a.id);
          return (
            <section className="cartao notas-aluno numeros" key={a.id}>
              <div className="linha-titulo"><h3>{a.nome}</h3><span className="suave">{m === null ? 'Sem média' : <>Média <b>{mostrarNota(Math.round(m * 10) / 10)}</b></>}</span></div>
              <ul>
                {atividades.filter((p) => ehPara(p, a.id)).map((p) => {
                  const { x, texto } = situacaoDe(a, p);
                  return <li key={p.id}>{x ? <Link to={`/professor/corrigir/${x.id}`}><span>{p.titulo}</span><b>{texto}</b></Link> : <div className="suave"><span>{p.titulo}</span><span>{texto}</span></div>}</li>;
                })}
              </ul>
            </section>
          );
        })}
      </div>
    );
  }
  return (
    <div className="rolar" tabIndex={0} role="region" aria-label="Notas da turma">
      <table className="numeros">
        <thead><tr><th scope="col">Aluno</th>{atividades.map((p) => <th scope="col" key={p.id}>{p.titulo}</th>)}<th scope="col">Média</th></tr></thead>
        <tbody>
          {alunos.map((a) => {
            const m = media(e, a.id);
            return (
              <tr key={a.id}>
                <th scope="row">{a.nome}</th>
                {atividades.map((p) => {
                  const { x, texto } = situacaoDe(a, p);
                  return <td key={p.id}>{x ? <Link to={`/professor/corrigir/${x.id}`} aria-label={`${a.nome}, ${p.titulo}: ${texto}`}>{texto}</Link> : <span className="suave">{texto}</span>}</td>;
                })}
                <td><b>{m === null ? '' : mostrarNota(Math.round(m * 10) / 10)}</b></td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function Turma() {
  const { e } = useDados();
  const { concluir } = useVoltar();
  const { id, aba = 'conteudo' } = useParams();
  const turma = gruposDe(e).find((t) => t.id === id);
  if (!turma) return <NaoAchei para="/professor" />;
  const total = alunosDa(e, id).length;
  const Aba = { alunos: Alunos, notas: Notas, lousa: ListaLousas }[aba] ?? Conteudo;
  return (
    <>
      <Topo titulo={turma.nome} sub={`${DIAS_SEMANA[turma.dia]}, ${horaCurta(turma.horario)} · ${total} ${total === 1 ? 'aluno' : 'alunos'}`} voltar="/professor/turmas">
        <CopiarLink caminho={`/entrar/${turma.codigo}`} rotulo="Copiar link da turma" copiado="Link copiado. É só colar no WhatsApp da turma." />
        <Link className="btn forte" to={`/professor/publicar?turma=${id}`}>Publicar</Link>
      </Topo>
      <nav className="abas" aria-label="Partes da turma">
        {[['conteudo', 'Conteúdo'], ['alunos', 'Alunos'], ['notas', 'Notas'], ['lousa', 'Lousa']].map(([k, r]) => (
          <Link key={k} to={`/professor/turmas/${id}${k === 'conteudo' ? '' : `/${k}`}`} className={aba === k ? 'sim' : ''} aria-current={aba === k ? 'page' : undefined}>{r}</Link>
        ))}
      </nav>
      <Aba turma={turma} />
      <section className="bloco" style={{ marginTop: 40 }} aria-label="Renomear ou excluir a turma"><AcoesTurma key={id} turma={turma} aoExcluir={() => concluir('/professor/turmas', { longe: true })} /></section>
    </>
  );
}
