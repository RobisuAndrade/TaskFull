import { useEffect, useRef } from 'react';
import { Link, useParams } from 'react-router-dom';
import { BellRing } from 'lucide-react';
import { LinhasEsqueleto } from '../ui/Esqueleto.jsx';
import { useDados } from '../lib/contexto.jsx';
import { correcaoDe, entregaDe, media, porTema, proximasAulas, publicadasDa, situacao, turmasDoAluno, vaiTer } from '../lib/consultas.js';
import { useComoEntrar, useDestaque } from '../lib/chegada.js';
import { mostrarNota } from '../lib/correcao.js';
import { diaLongo, hora, prazo, quando } from '../lib/datas.js';
import { BotaoChamada, CartaoAula, CartaoMaterial, ConteudoPub, IconePub, NaoAchei, Selo, Topo, Vazio, useTelefone } from '../ui/Pecas.jsx';
import { BoasVindas } from '../ui/BoasVindas.jsx';
import { AvisoMudou, AvisoSemAula, motivoSemAula } from './AvisoSemAula.jsx';
import { TrocarFoto } from '../ui/Foto.jsx';
import { SalvarAgenda, SalvarTodas } from '../ui/SalvarAgenda.jsx';
import { diasDaSemana, NavegarSemana, useAgenda } from '../professor/Agenda.jsx';
import { Grade } from '../professor/Grade.jsx';
import { doDia, fimDa, tempo } from '../lib/grade.js';
import { LousaDoAluno, LousasDasAulas } from '../lousa/LousaDoAluno.jsx';
import { useLousasDoAluno } from '../lousa/dados.js';

export function useAluno() {
  const { e } = useDados();
  const aluno = e.alunos.find((a) => a.id === e.alunoAtual);
  // Quem foi cadastrado pelo professor tem o espaço individual e pode ter também uma turma.
  const turmas = turmasDoAluno(e, aluno.id).map((t) => (t.individual ? { ...t, nome: t.experimental ? 'Aula experimental' : 'Aula individual' } : t));
  const grupo = turmas.find((t) => !t.individual);
  return {
    aluno, turmas, grupo,
    lugar: grupo?.nome ?? `Aulas com ${e.ajustes.comoChamam}`,
    pubs: turmas.flatMap((t) => publicadasDa(e, t.id)),
    aulas: e.aulas.filter((a) => turmas.some((t) => t.id === a.turmaId)),
  };
}

function ItemCorrigida({ pub }) {
  const { e } = useDados();
  const { aluno } = useAluno();
  const c = correcaoDe(e, entregaDe(e, pub.id, aluno.id).id);
  return (
    <li>
      <IconePub pub={pub} />
      <div className="meio"><Link to={`/aluno/atividade/${pub.id}`}>{pub.titulo}</Link><p className="suave menor">{c.nota === null ? 'Sem nota' : `Nota ${mostrarNota(c.nota)}`}</p></div>
      {!c.vista && <Selo cor="verde">Nova</Selo>}
    </li>
  );
}

// Fica até a pessoa tocar em "Entendi". Depois, a mesma informação continua na conta dela.
function ComoEntrar({ aluno }) {
  const [mostra, fechar] = useComoEntrar(aluno.id);
  if (!mostra) return null;
  return (
    <section className="recado como-entrar bloco" aria-label="Como entrar em outro aparelho">
      <p>Cadastro pronto. Você entra com:<b>{aluno.email || aluno.usuario}</b>Em outro aparelho, abra o mesmo link ou o site e digite {aluno.email ? 'o e-mail' : 'o usuário'} e a senha.</p>
      <button type="button" className="btn" onClick={fechar}>Entendi</button>
    </section>
  );
}

export function InicioAluno() {
  const { e } = useDados();
  const destaque = useDestaque();
  const { aluno, turmas, lugar, pubs, aulas } = useAluno();
  const agora = Date.now();
  const atividades = pubs.filter((p) => p.tipo === 'atividade').map((p) => ({ p, s: situacao(e, p, aluno.id, agora) }));
  const fazer = atividades.filter((x) => x.s === 'pendente' || x.s === 'atrasada').sort((a, b) => a.p.prazo - b.p.prazo);
  const esperando = atividades.filter((x) => x.s === 'entregue');
  const corrigidas = atividades.filter((x) => x.s === 'corrigida').sort((a, b) => b.p.criadaEm - a.p.criadaEm);
  const lembrar = fazer.filter((x) => e.lembretes.some((l) => l.pubId === x.p.id && l.alunoId === aluno.id));
  const [aula, ...outras] = proximasAulas(e, agora, turmas.map((t) => t.id));
  const turmaDe = (a) => turmas.find((t) => t.id === a.turmaId);
  return (
    <div className="estreito">
      <Topo titulo={`Oi, ${aluno.nome.split(' ')[0]}`} sub={lugar} />
      <BoasVindas ajustes={e.ajustes} />
      <AvisoSemAula aulas={aulas} />
      <AvisoMudou aulas={aulas} />
      {lembrar.length > 0 && <p className="recado" style={{ marginBottom: 20 }}><BellRing size={20} aria-hidden="true" /><span>{e.ajustes.comoChamam} lembrou você de entregar “{lembrar[0].p.titulo}”.</span></p>}
      {aula && <section className="bloco" aria-label="Próxima aula"><CartaoAula aula={aula} turma={turmaDe(aula)} texto="Entrar na chamada" destaque={destaque} /></section>}
      <ComoEntrar aluno={aluno} />
      {outras.length > 0 && (
        <section className="bloco">
          <div className="linha-titulo"><h2>Depois</h2><Link className="link" to="/aluno/agenda">Ver agenda</Link></div>
          <ul className="lista">{outras.slice(0, 3).map((a) => <li key={a.id}><div className="meio"><b>{diaLongo(a.inicio)}</b><span className="suave menor">{hora(a.inicio)} · {turmaDe(a).nome}{a.assunto && `: ${a.assunto}`}</span></div></li>)}</ul>
          <div style={{ marginTop: 14 }}><SalvarTodas turmas={turmas} /></div>
        </section>
      )}
      <section className="bloco">
        <h2>Para fazer</h2>
        {!fazer.length && <Vazio titulo="Nada pendente">Você está em dia com as atividades.</Vazio>}
        <div className="form" style={{ gap: 12 }}>
          {fazer.map(({ p, s }) => (
            <div className="cartao" key={p.id}>
              <Selo cor={s === 'atrasada' ? 'vermelho' : 'sol'}>{s === 'atrasada' ? 'Atrasada' : 'Pendente'}</Selo>
              <h3 style={{ marginTop: 10 }}>{p.titulo}</h3>
              {p.prazo && <p className="suave menor">{s === 'atrasada' ? 'Era para' : 'Entrega até'} {prazo(p.prazo)}</p>}
              <Link className="btn forte cheio" style={{ marginTop: 14 }} to={`/aluno/atividade/${p.id}`} aria-label={`Responder ${p.titulo}`}>{e.rascunhos[`${p.id}_${aluno.id}`] || e.andamento[`${p.id}_${aluno.id}`] ? 'Continuar resposta' : 'Responder'}</Link>
            </div>
          ))}
        </div>
      </section>
      {esperando.length > 0 && (
        <section className="bloco">
          <h2>Esperando correção</h2>
          <ul className="lista">{esperando.map(({ p }) => <li key={p.id}><IconePub pub={p} /><div className="meio"><Link to={`/aluno/atividade/${p.id}`}>{p.titulo}</Link><p className="suave menor">Entregue {quando(entregaDe(e, p.id, aluno.id).enviadaEm)}</p></div><Selo>Entregue</Selo></li>)}</ul>
        </section>
      )}
      {corrigidas.length > 0 && <section className="bloco"><h2>Corrigidas</h2><ul className="lista">{corrigidas.slice(0, 5).map(({ p }) => <ItemCorrigida key={p.id} pub={p} />)}</ul></section>}
    </div>
  );
}

export function ContaAluno() {
  const { e } = useDados();
  const { aluno, grupo } = useAluno();
  return (
    <div className="estreito">
      <Topo titulo={aluno.nome} sub={aluno.usuario ? `Usuário: ${aluno.usuario}` : aluno.email} voltar="/aluno" />
      <TrocarFoto nome={aluno.nome} foto={aluno.foto} quemVe={`Só você e ${e.ajustes.comoChamam} veem a sua foto.`} />
      {grupo && <p style={{ marginTop: 24 }}>Você está na turma {grupo.nome}.</p>}
      {!aluno.usuario && aluno.email && <p style={{ marginTop: 24 }}>Para entrar em outro aparelho, use o e-mail acima, com a sua senha. Se esquecer, toque em “Esqueci a senha”.</p>}
      {aluno.usuario && <p style={{ marginTop: 24 }}>Para entrar em outro aparelho, use o seu link ou o usuário acima, com a sua senha. Se esquecer a senha, peça uma nova para {e.ajustes.comoChamam}.</p>}
    </div>
  );
}

export function MateriaisAluno() {
  const { aluno, turmas, pubs } = useAluno();
  const { lousas, carregando } = useLousasDoAluno(turmas);
  const materiais = pubs.filter((p) => p.tipo === 'material');
  return (
    <div>
      <Topo titulo="Materiais" />
      <LousasDasAulas turmas={turmas} lousas={lousas} />
      {carregando && !lousas.length && <div role="status" style={{ marginBottom: 24 }}><span className="so-leitor">Buscando as lousas das aulas</span><LinhasEsqueleto n={2} /></div>}
      {!materiais.length && !lousas.length && !carregando && <Vazio titulo="Nenhum material ainda">Quando houver algo para estudar, ou a lousa de uma aula, aparece aqui.</Vazio>}
      {porTema(materiais).map(([tema, itens]) => (
        <section className="bloco" key={tema}>
          <h2>{tema}</h2>
          <ul className="cartoes-material">{itens.map((p) => <CartaoMaterial key={p.id} pub={p} para={`/aluno/materiais/${p.id}`} detalhe={p.vistoPor.includes(aluno.id) && 'visto'} />)}</ul>
        </section>
      ))}
    </div>
  );
}

export const LousaAluno = () => <LousaDoAluno turmas={useAluno().turmas} />;

export function MaterialAluno() {
  const { acoes } = useDados();
  const { id } = useParams();
  const { aluno, pubs } = useAluno();
  const pub = pubs.find((p) => p.id === id && p.tipo === 'material');
  const novo = pub && !pub.vistoPor.includes(aluno.id);
  useEffect(() => { if (novo) acoes.marcarVisto(id, aluno.id); }, [novo, id, aluno.id, acoes]);
  if (!pub) return <NaoAchei para="/aluno" />;
  return <div className="leitura"><Topo titulo={pub.titulo} sub={pub.tema} voltar="/aluno/materiais" /><ConteudoPub key={pub.id} pub={pub} folha /></div>;
}

export function AgendaAluno() {
  const { e } = useDados();
  const { turmas, lugar, aulas, pubs } = useAluno();
  const telefone = useTelefone();
  const { semana, escolhida, mudarSemana, escolher } = useAgenda();
  const aula = aulas.find((a) => a.id === escolhida);
  const turma = aula && turmas.find((t) => t.id === aula.turmaId);
  const dias = diasDaSemana(semana);
  const painel = useRef();
  useEffect(() => { if (escolhida) painel.current?.scrollIntoView({ block: 'nearest' }); }, [escolhida]);
  return (
    <>
      <Topo titulo="Agenda" sub={lugar}><SalvarTodas turmas={turmas} className="btn" /></Topo>
      <div className="colunas lado agenda">
        <section aria-label="Semana">
          <NavegarSemana inicio={semana} aoMudar={mudarSemana} />
          <Grade enxuto dias={dias} aulas={aulas} entregas={pubs.filter((p) => p.prazo)} turmas={turmas} escolhida={escolhida} aoEscolher={escolher} linkEntrega={(p) => `/aluno/atividade/${p.id}`} />
          {!dias.some((d) => doDia(aulas, d).length) && <p className="suave">Nenhuma aula marcada nesta semana.</p>}
        </section>
        <div className="painel-agenda" ref={painel}>
          {aula ? (
            <section className="cartao" aria-label="Aula escolhida">
              <h2>{turma.individual ? `Aula com ${e.ajustes.comoChamam}` : turma.nome}</h2>
              <p>{diaLongo(aula.inicio)}, {hora(aula.inicio)} às {hora(fimDa(aula))}</p>
              <p className="suave">{tempo(aula.minutos)}{aula.assunto && ` · ${aula.assunto}`}</p>
              {aula.remarcadaDe && vaiTer(aula) && <p className="recado" style={{ marginTop: 12 }}><span>Mudou de horário. Antes era {diaLongo(aula.remarcadaDe).toLowerCase()}, {hora(aula.remarcadaDe)}. Se você salvou na agenda do seu telefone, apague a antiga e salve de novo.</span></p>}
              {aula.semAula && <><p style={{ marginTop: 12 }}><Selo cor="vermelho">Não vai ter aula</Selo></p><p style={{ marginTop: 8 }}>{motivoSemAula(e, aula)}</p>{aula.semAula.recado && <p>“{aula.semAula.recado}”</p>}<p className="suave menor" style={{ marginTop: 8 }}>Se você salvou esta aula na agenda do seu telefone, apague de lá.</p></>}
              {!aula.semAula && <div className="form" style={{ gap: 8, marginTop: 14 }}><BotaoChamada aula={aula} texto="Entrar na chamada" /><SalvarAgenda aula={aula} turma={turma} className="btn cheio" /></div>}
            </section>
          ) : !telefone && <p className="suave">Clique em uma aula para entrar na chamada ou salvar na sua agenda.</p>}
        </div>
      </div>
    </>
  );
}

export function NotasAluno() {
  const { e } = useDados();
  const { aluno, pubs } = useAluno();
  const corrigidas = pubs.filter((p) => p.tipo === 'atividade' && situacao(e, p, aluno.id, Date.now()) === 'corrigida').sort((a, b) => b.criadaEm - a.criadaEm);
  const m = media(e, aluno.id);
  return (
    <div className="estreito">
      <Topo titulo="Notas" sub="Só você vê as suas notas" />
      {corrigidas.length ? (
        <>
          {m !== null && <p style={{ marginBottom: 16 }}>Sua média é <b className="numeros">{mostrarNota(Math.round(m * 10) / 10)}</b>.</p>}
          <ul className="lista">{corrigidas.map((p) => <ItemCorrigida key={p.id} pub={p} />)}</ul>
        </>
      ) : <Vazio titulo="Nenhuma nota ainda">Ela aparece aqui quando a primeira atividade for corrigida.</Vazio>}
    </div>
  );
}
