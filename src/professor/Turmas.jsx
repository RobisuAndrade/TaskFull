import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Link2 } from 'lucide-react';
import { useDados } from '../lib/contexto.jsx';
import { alunosDa, correcaoDe, entregaDe, media, porTema, publicadasDa } from '../lib/consultas.js';
import { mostrarNota } from '../lib/correcao.js';
import { DIAS_SEMANA, horaCurta, prazo } from '../lib/datas.js';
import { Avatar, Campo, IconePub, NaoAchei, Selo, Topo, Vazio, formatoDe, useEnvio, useTelefone } from '../ui/Pecas.jsx';
import { CartaoTurma } from './Inicio.jsx';

export function Turmas() {
  const { e, acoes, avisar } = useDados();
  const navegar = useNavigate();
  const [enviando, enviar] = useEnvio();
  const [aberta, setAberta] = useState(false);
  const [f, setF] = useState({ nome: '', dia: '1', horario: '19:00' });
  const muda = (k) => (ev) => setF({ ...f, [k]: ev.target.value });
  const criar = (ev) => {
    ev.preventDefault();
    if (!f.nome.trim()) return;
    enviar(async () => {
      const id = await acoes.criarTurma({ nome: f.nome.trim(), dia: Number(f.dia), horario: f.horario });
      if (!id) return;
      avisar('Turma criada. Agora copie o link e mande para os alunos.');
      navegar(`/professor/turmas/${id}/alunos`);
    });
  };
  return (
    <>
      <Topo titulo="Turmas">{!aberta && <button type="button" className="btn forte" onClick={() => setAberta(true)}>Nova turma</button>}</Topo>
      {aberta && (
        <form className="cartao form" style={{ marginBottom: 28 }} onSubmit={criar}>
          <Campo rotulo="Nome da turma" required autoFocus maxLength={60} placeholder="Ex.: Espanhol A1, manhã" value={f.nome} onChange={muda('nome')} />
          <div className="duplo">
            <Campo rotulo="Dia da aula" filho="select" value={f.dia} onChange={muda('dia')}>{DIAS_SEMANA.map((d, i) => <option key={d} value={i}>{d}</option>)}</Campo>
            <Campo rotulo="Horário" type="time" required value={f.horario} onChange={muda('horario')} />
          </div>
          <div className="fichas"><button className="btn forte" disabled={enviando}>Criar turma</button><button type="button" className="btn" onClick={() => setAberta(false)}>Cancelar</button></div>
        </form>
      )}
      {e.turmas.length ? <div className="grade">{e.turmas.map((t) => <CartaoTurma key={t.id} turma={t} />)}</div> : <Vazio titulo="Nenhuma turma ainda">Crie a primeira para poder publicar atividades.</Vazio>}
    </>
  );
}

function CopiarLink({ turma }) {
  const { avisar } = useDados();
  const [manual, setManual] = useState(false);
  const base = import.meta.env.MODE === 'previa' ? 'https://endereco-do-site' : window.location.origin;
  const link = `${base}/entrar/${turma.codigo}`;
  const copiar = async () => {
    try { await navigator.clipboard.writeText(link); avisar('Link copiado. É só colar no WhatsApp da turma.'); }
    catch { setManual(true); }
  };
  return (
    <>
      <button type="button" className="btn" onClick={copiar}><Link2 size={18} aria-hidden="true" />Copiar link do aluno</button>
      {manual && <div style={{ flexBasis: '100%' }}><Campo rotulo="Copie este link" readOnly value={link} onFocus={(ev) => ev.target.select()} /></div>}
    </>
  );
}

function Conteudo({ turma }) {
  const { e } = useDados();
  const pubs = e.publicacoes.filter((p) => p.turmaId === turma.id);
  const alunos = alunosDa(e, turma.id);
  if (!pubs.length) return <Vazio titulo="Esta turma ainda não tem conteúdo"><Link className="btn" to={`/professor/publicar?turma=${turma.id}`}>Publicar o primeiro</Link></Vazio>;
  const selo = (p) => {
    if (p.status === 'rascunho') return <Selo>Rascunho</Selo>;
    if (p.tipo === 'material') return <Selo>Visto por {alunos.filter((a) => p.vistoPor.includes(a.id)).length} de {alunos.length}</Selo>;
    const entregas = alunos.map((a) => entregaDe(e, p.id, a.id)).filter(Boolean);
    if (alunos.length && entregas.length === alunos.length && entregas.every((x) => correcaoDe(e, x.id))) return <Selo cor="verde">Corrigida</Selo>;
    return <Selo cor="sol">{entregas.length} de {alunos.length} entregues</Selo>;
  };
  return porTema(pubs).map(([tema, itens]) => (
    <section className="bloco" key={tema}>
      <h2>{tema}</h2>
      <ul className="lista">
        {itens.map((p) => (
          <li key={p.id}>
            <IconePub pub={p} />
            <div className="meio"><Link to={`/professor/publicar/${p.id}`}>{p.titulo || 'Sem título'}</Link><p className="suave menor">{p.tipo === 'atividade' ? `Atividade${p.prazo ? ` · entrega até ${prazo(p.prazo)}` : ''}` : formatoDe(p)}</p></div>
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
  if (!alunos.length) return <Vazio titulo="Ninguém entrou ainda">Copie o link do aluno, aqui em cima, e mande para a turma. Cada um cria a própria conta.</Vazio>;
  return (
    <ul className="lista">
      {alunos.map((a) => {
        const feitas = atividades.filter((p) => entregaDe(e, p.id, a.id)).length;
        return <li key={a.id}><Avatar nome={a.nome} /><div className="meio"><b>{a.nome}</b><span className="suave menor">{a.email}</span></div><Selo cor={feitas === atividades.length ? 'verde' : 'sol'}>{feitas} de {atividades.length} atividades</Selo></li>;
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
    return { x, texto: !x ? 'Falta' : !c ? 'Corrigir' : c.nota === null ? 'Sem nota' : mostrarNota(c.nota) };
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
                {atividades.map((p) => {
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
  const { id, aba = 'conteudo' } = useParams();
  const turma = e.turmas.find((t) => t.id === id);
  if (!turma) return <NaoAchei para="/professor" />;
  const total = alunosDa(e, id).length;
  const Aba = { alunos: Alunos, notas: Notas }[aba] ?? Conteudo;
  return (
    <>
      <Topo titulo={turma.nome} sub={`${DIAS_SEMANA[turma.dia]}, ${horaCurta(turma.horario)} · ${total} ${total === 1 ? 'aluno' : 'alunos'}`} voltar="/professor/turmas">
        <CopiarLink turma={turma} />
        <Link className="btn forte" to={`/professor/publicar?turma=${id}`}>Publicar</Link>
      </Topo>
      <nav className="abas" aria-label="Partes da turma">
        {[['conteudo', 'Conteúdo'], ['alunos', 'Alunos'], ['notas', 'Notas']].map(([k, r]) => (
          <Link key={k} to={`/professor/turmas/${id}${k === 'conteudo' ? '' : `/${k}`}`} className={aba === k ? 'sim' : ''} aria-current={aba === k ? 'page' : undefined}>{r}</Link>
        ))}
      </nav>
      <Aba turma={turma} />
    </>
  );
}
