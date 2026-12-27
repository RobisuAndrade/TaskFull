import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useDados } from '../lib/contexto.jsx';
import { useEtapa, useVoltar } from '../lib/voltar.jsx';
import { fichasDe, gruposDe, proximasAulas, todosAlunos } from '../lib/consultas.js';
import { deCampos, diaLongo, hora, paraCampoData, quando, somaDias } from '../lib/datas.js';
import { Avatar, Campo, Confirmar, NaoAchei, Selo, Topo, Vazio, useEnvio, useTelefone } from '../ui/Pecas.jsx';
import { CopiarLink } from '../ui/CopiarLink.jsx';
import { SalvarAgenda } from '../ui/SalvarAgenda.jsx';
import { ListaLousas } from '../lousa/ListaLousas.jsx';
import { FormAula } from './Agenda.jsx';
import { CartaoContato, ERRO_TELEFONE } from './Contato.jsx';
import { lerTelefone } from '../lib/folgas.js';
import { Conteudo } from './Turmas.jsx';

export function AbasAlunos({ aba }) {
  const telefone = useTelefone();
  return (
    <nav className="abas" aria-label="Alunos e turmas">
      {[['alunos', 'Alunos'], ['turmas', 'Turmas'], ...(telefone ? [['financeiro', 'Financeiro']] : [])].map(([k, r]) => <Link key={k} to={`/professor/${k}`} className={aba === k ? 'sim' : ''} aria-current={aba === k ? 'page' : undefined}>{r}</Link>)}
    </nav>
  );
}

const LinkDoAluno = ({ ficha, className }) => <CopiarLink caminho={`/acesso/${ficha.codigo}`} rotulo="Copiar link do aluno" copiado={`Link de ${ficha.nome} copiado. Mande só para essa pessoa.`} className={className} />;
const grupoDe = (e, ficha) => gruposDe(e).find((t) => t.id === ficha.grupo);

function NovoAluno({ aoFechar }) {
  const { e, acoes, avisar } = useDados();
  const navegar = useNavigate();
  const [enviando, enviar] = useEnvio();
  const [erros, setErros] = useState({});
  const [f, setF] = useState({ nome: '', grupo: '', telefone: '', marcar: true, data: paraCampoData(somaDias(Date.now(), 1)), horario: '19:00', minutos: '60', repetir: false });
  const poe = (d) => { setF((x) => ({ ...x, ...d })); setErros({}); };
  const muda = (k) => (ev) => poe({ [k]: ev.target.value });
  const salvar = (ev) => {
    ev.preventDefault();
    const x = {};
    if (!f.nome.trim()) x.nome = 'Escreva o nome do aluno.';
    if (f.telefone.trim() && !lerTelefone(f.telefone)) x.telefone = ERRO_TELEFONE;
    if (f.marcar && !f.data) x.data = 'Escolha o dia.';
    if (f.marcar && !f.horario) x.horario = 'Escolha o horário.';
    setErros(x);
    if (Object.keys(x).length) return;
    enviar(async () => {
      const id = await acoes.cadastrarAluno({ nome: f.nome.trim(), grupo: f.grupo || null });
      if (!id) return;
      if (f.telefone.trim()) await acoes.salvarContato(id, { telefone: lerTelefone(f.telefone), email: '' });
      const inicio = f.marcar && deCampos(f.data, f.horario);
      const marcou = !f.marcar || await acoes.salvarAulas(Array.from({ length: f.repetir ? 8 : 1 }, (_, i) => ({ turmaId: id, inicio: somaDias(inicio, i * 7), minutos: Number(f.minutos), assunto: '', meet: '' })));
      avisar(marcou === false ? 'Aluno cadastrado, mas a aula não foi marcada. Marque de novo aqui.' : 'Aluno cadastrado. Agora copie o link e mande para ele.');
      navegar(`/professor/alunos/${id}`, { replace: true });
    });
  };
  return (
    <form className="cartao form" style={{ marginBottom: 28 }} noValidate onSubmit={salvar}>
      <div className="duplo">
        <Campo rotulo="Nome do aluno" autoFocus maxLength={60} value={f.nome} erro={erros.nome} dica="O aluno confere nome e sobrenome quando abrir o link." onChange={muda('nome')} />
        <Campo rotulo="Turma (opcional)" filho="select" dica="Dá para escolher depois." value={f.grupo} onChange={muda('grupo')}><option value="">Sem turma por enquanto</option>{gruposDe(e).map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}</Campo>
        <Campo rotulo="WhatsApp (opcional)" type="tel" maxLength={24} dica="Com o DDD, para avisar quando não tiver aula. Só você vê." value={f.telefone} erro={erros.telefone} onChange={muda('telefone')} />
      </div>
      <label className="marcar"><input type="checkbox" checked={f.marcar} onChange={(ev) => poe({ marcar: ev.target.checked })} />Já marcar a aula só com este aluno</label>
      {f.marcar && (
        <>
          <div className="duplo">
            <Campo rotulo="Dia" type="date" value={f.data} erro={erros.data} onChange={muda('data')} />
            <Campo rotulo="Horário" type="time" value={f.horario} erro={erros.horario} onChange={muda('horario')} />
            <Campo rotulo="Duração" filho="select" value={f.minutos} onChange={muda('minutos')}>{[30, 45, 60, 90, 120].map((m) => <option key={m} value={m}>{m} minutos</option>)}</Campo>
          </div>
          <label className="marcar"><input type="checkbox" checked={f.repetir} onChange={(ev) => poe({ repetir: ev.target.checked })} />Repetir toda semana, por 8 semanas</label>
        </>
      )}
      <div className="fichas"><button className="btn forte" disabled={enviando}>Cadastrar e gerar link</button><button type="button" className="btn" onClick={aoFechar}>Cancelar</button></div>
    </form>
  );
}

function Excluidos() {
  const { e, acoes, avisar } = useDados();
  const [enviando, enviar] = useEnvio();
  const lista = e.turmasExcluidas.filter((t) => t.individual);
  if (!lista.length) return null;
  return (
    <section className="bloco" style={{ marginTop: 32 }}>
      <h2>Alunos excluídos</h2>
      <ul className="lista">
        {lista.map((t) => (
          <li key={t.id}>
            <div className="meio"><b>{t.nome}</b><span className="suave menor">Excluído {quando(t.excluidaEm)}</span></div>
            <button type="button" className="btn" disabled={enviando} aria-label={`Restaurar ${t.nome}`} onClick={() => enviar(async () => { if (await acoes.restaurarAluno(t.id) !== false) avisar(`${t.nome} voltou, com o mesmo link e a mesma senha.`); })}>Restaurar</button>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Alunos() {
  const { e } = useDados();
  const [novo, etapa] = useEtapa('novo', false);
  const todos = todosAlunos(e);
  return (
    <>
      <Topo titulo="Alunos">{!novo && <button type="button" className="btn forte" onClick={() => etapa.abrir()}>Novo aluno</button>}</Topo>
      <AbasAlunos aba="alunos" />
      {novo && <NovoAluno aoFechar={etapa.fechar} />}
      {todos.length ? (
        <ul className="lista">
          {todos.map((a) => (
            <li key={a.id}><Avatar nome={a.nome} foto={a.foto} /><div className="meio"><Link to={a.para}>{a.nome}</Link><p className="suave menor">{a.turma ?? 'Sem turma'}{a.peloLink && ' · entrou pelo link da turma'}</p></div>{a.esperando && <Selo cor="sol">Ainda não entrou</Selo>}</li>
          ))}
        </ul>
      ) : !novo && <Vazio titulo="Nenhum aluno ainda">Cadastre o primeiro e mande o link para ele criar a senha.</Vazio>}
      <Excluidos />
    </>
  );
}

function AcoesAluno({ ficha }) {
  const { acoes, avisar } = useDados();
  const { concluir } = useVoltar();
  const [enviando, enviar] = useEnvio();
  const [renomeando, etapa] = useEtapa('renomear', false);
  const [nome, setNome] = useState(ficha.nome);
  if (renomeando) {
    return (
      <form className="form" style={{ gap: 12 }} onSubmit={(ev) => { ev.preventDefault(); if (nome.trim()) enviar(async () => { if (await acoes.renomearAluno(ficha.id, nome.trim()) !== false) { etapa.fechar(); avisar('Nome trocado.'); } }); }}>
        <Campo rotulo="Nome do aluno" required autoFocus maxLength={60} value={nome} onChange={(ev) => setNome(ev.target.value)} />
        <div className="fichas"><button className="btn forte" disabled={enviando}>Salvar</button><button type="button" className="btn claro" onClick={etapa.fechar}>Cancelar</button></div>
      </form>
    );
  }
  return (
    <div className="fichas acoes-turma">
      <button type="button" className="btn claro" onClick={() => { setNome(ficha.nome); etapa.abrir(); }}>Trocar nome</button>
      <Confirmar rotulo="Excluir aluno" pergunta={`Excluir ${ficha.nome}? A pessoa deixa de entrar e as aulas saem da agenda. Atividades e notas ficam guardadas, e dá para restaurar.`} sim="Excluir aluno" disabled={enviando}
        aoConfirmar={() => enviar(async () => { concluir('/professor/alunos', { longe: true }); if (await acoes.excluirAluno(ficha.id) !== false) avisar('Aluno excluído. Para trazer de volta, use Restaurar, no fim da tela Alunos.'); })} />
    </div>
  );
}

export function Aluno() {
  const { e, acoes, avisar, conta, demo } = useDados();
  const { id } = useParams();
  const [enviando, enviar] = useEnvio();
  const [marcando, etapa] = useEtapa('marcar', false);
  const ficha = fichasDe(e).find((t) => t.id === id);
  if (!ficha) return <NaoAchei para="/professor/alunos" />;
  const aluno = e.alunos.find((a) => a.id === id);
  const grupo = grupoDe(e, ficha);
  const aulas = proximasAulas(e, Date.now(), id);
  const mudarGrupo = (ev) => {
    const novo = ev.target.value;
    enviar(async () => { if (await acoes.mudarGrupo(id, novo || null) !== false) avisar(novo ? `${ficha.nome} agora está em ${gruposDe(e).find((t) => t.id === novo).nome}.` : `${ficha.nome} ficou sem turma.`); });
  };
  return (
    <>
      <Topo titulo={ficha.nome} sub={grupo?.nome ?? 'Sem turma'} voltar="/professor/alunos">
        <LinkDoAluno key={ficha.codigo} ficha={ficha} />
        <Link className="btn forte" to={`/professor/publicar?turma=${id}`}>Publicar</Link>
      </Topo>
      <div className="colunas lado">
        <div>
          <section className="bloco">
            <div className="linha-titulo"><h2>Próximas aulas</h2>{!marcando && <button type="button" className="btn" onClick={() => etapa.abrir()}>Marcar aula</button>}</div>
            {marcando && <div className="cartao" style={{ marginBottom: 14 }}><FormAula turmaFixa={id} aoFechar={etapa.fechar} aoSalvar={etapa.fechar} /></div>}
            {aulas.length ? <ul className="lista">{aulas.slice(0, 4).map((a) => <li key={a.id}><div className="meio"><b>{diaLongo(a.inicio)}</b><span className="suave menor">{hora(a.inicio)}, {a.minutos} minutos{a.assunto && ` · ${a.assunto}`}</span></div><SalvarAgenda aula={a} turma={ficha} professor /></li>)}</ul>
              : !marcando && <Vazio titulo="Nenhuma aula marcada só com este aluno" />}
            {aulas.length > 4 && <Link className="link" to="/professor/agenda">Ver todas na agenda ({aulas.length})</Link>}
          </section>
          <section className="bloco">
            <h2>Só para {ficha.nome.split(' ')[0]}</h2>
            <Conteudo turma={ficha} />
          </section>
          <section className="bloco">
            <h2>Lousa</h2>
            <ListaLousas turma={ficha} />
          </section>
        </div>
        <div className="form" style={{ alignContent: 'start' }}>
          {aluno?.foto && <img className="avatar foto-aluno" src={aluno.foto} alt={`Foto de ${ficha.nome}`} />}
          <section className="cartao">
            <h2>Acesso</h2>
            {ficha.entrou ? (
              <>
                <p style={{ margin: '6px 0 12px' }}>{aluno.usuario ? <>Entra com o usuário <b>{aluno.usuario}</b>.</> : <>Entra com o e-mail <b style={{ overflowWrap: 'anywhere' }}>{aluno.email}</b>.</>}</p>
                <div className="form" style={{ gap: 8 }}>
                  {aluno.email && !demo && (
                    <button type="button" className="btn" disabled={enviando} onClick={() => enviar(async () => { avisar(await conta.recuperar(aluno.email) ?? `E-mail enviado para ${aluno.email}. Peça para olhar também no spam.`); })}>Enviar e-mail para trocar a senha</button>
                  )}
                  <Confirmar key={ficha.codigo} rotulo={aluno.email ? 'Perdeu o e-mail também' : 'Esqueceu a senha'} className="btn claro" pergunta={`Liberar uma senha nova para ${ficha.nome}? A senha e o link atuais param de funcionar. Atividades e notas continuam.`} sim="Liberar" disabled={enviando}
                    aoConfirmar={() => enviar(async () => { if (await acoes.liberarSenha(id) !== false) avisar('Pronto. Copie o link novo e mande para o aluno criar outra senha.'); })} />
                </div>
              </>
            ) : <p style={{ marginTop: 6 }}>Ainda não entrou. Mande o link para {ficha.nome.split(' ')[0]} criar a senha.</p>}
          </section>
          <CartaoContato key={`contato-${id}`} aluno={aluno} />
          <Campo rotulo="Turma" filho="select" disabled={enviando} dica="Na turma, o aluno também vê as aulas e atividades dela." value={grupo?.id ?? ''} onChange={mudarGrupo}><option value="">Sem turma</option>{gruposDe(e).map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}</Campo>
        </div>
      </div>
      <section className="bloco" style={{ marginTop: 40 }} aria-label="Trocar nome ou excluir"><AcoesAluno key={id} ficha={ficha} /></section>
    </>
  );
}
