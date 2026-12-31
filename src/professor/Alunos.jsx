import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useDados } from '../lib/contexto.jsx';
import { useEtapa, useGuardado, useVoltar } from '../lib/voltar.jsx';
import { diasDeAula, fichasDe, gruposDe, todosAlunos } from '../lib/consultas.js';
import { combina } from '../lib/busca.js';
import { DIAS_SEMANA, horaCurta, paraCampoData, quando, somaDias } from '../lib/datas.js';
import { Avatar, Campo, Ficha, Guias, NaoAchei, Selo, Topo, Vazio, useEnvio, useTelefone } from '../ui/Pecas.jsx';
import { SeloDia } from '../ui/Dias.jsx';
import { ListaLousas } from '../lousa/ListaLousas.jsx';
import { CartaoContato } from './Contato.jsx';
import { arrumarEmail, arrumarNome, arrumarTelefone, conferirEmail, conferirTelefone, preciso, sugerirEmail } from '../lib/campos.js';
import { lerTelefone } from '../lib/folgas.js';
import { AcessoDoAluno, LinkDoAluno, TurmaDoAluno } from './Acesso.jsx';
import { DecidirExperimental } from './Experimentais.jsx';
import { Aulas } from './Aulas.jsx';
import { planejarAulas, SEM_REPETIR } from '../lib/repetir.js';
import { Repetir } from './Repetir.jsx';
import { Estudo } from './Estudo.jsx';

export function AbasAlunos({ aba }) {
  const telefone = useTelefone();
  return (
    <nav className="abas de-alunos" aria-label="Alunos e turmas">
      {[['alunos', 'Alunos'], ['turmas', 'Turmas'], ['experimentais', 'Experimentais'], ...(telefone ? [['financeiro', 'Financeiro']] : [])].map(([k, r]) => <Link key={k} to={`/professor/${k}`} className={aba === k ? 'sim' : ''} aria-current={aba === k ? 'page' : undefined}>{r}</Link>)}
    </nav>
  );
}

function NovoAluno({ aoFechar }) {
  const { e, acoes, avisar } = useDados();
  const navegar = useNavigate();
  const [enviando, enviar] = useEnvio();
  const [erros, setErros] = useState({});
  const [f, setF] = useState({ nome: '', grupo: '', telefone: '', email: '', marcar: true, data: paraCampoData(somaDias(Date.now(), 1)), horario: '19:00', minutos: '60', ...SEM_REPETIR });
  const plano = planejarAulas(f, e.folgas);
  const poe = (d) => { setF((x) => ({ ...x, ...d })); setErros({}); };
  const muda = (k) => (ev) => poe({ [k]: ev.target.value });
  const salvar = (ev) => {
    ev.preventDefault();
    const x = {};
    if (!f.nome.trim()) x.nome = 'Escreva o nome do aluno.';
    const email = arrumarEmail(f.email);
    if (conferirTelefone(f.telefone)) x.telefone = conferirTelefone(f.telefone);
    if (conferirEmail(email)) x.email = conferirEmail(email);
    if (f.marcar && !f.data) x.data = 'Escolha o dia.';
    if (f.marcar && !f.horario) x.horario = 'Escolha o horário.';
    if (f.marcar && plano.erro) x.repetir = plano.erro;
    setErros(x);
    if (Object.keys(x).length) return;
    enviar(async () => {
      const id = await acoes.cadastrarAluno({ nome: arrumarNome(f.nome), grupo: f.grupo || null, email });
      if (!id) return;
      if (f.telefone.trim() || email) await acoes.salvarContato(id, { telefone: lerTelefone(f.telefone) ?? '', email });
      const marcou = !f.marcar || await acoes.salvarAulas(plano.inicios.map((inicio) => ({ turmaId: id, inicio, minutos: Number(f.minutos), assunto: '', meet: '' })), { confirmar: true });
      avisar(marcou === false ? 'Aluno cadastrado, mas a aula não foi marcada. Marque de novo aqui.' : 'Aluno cadastrado. Agora copie o link e mande para ele.');
      navegar(`/professor/alunos/${id}/acesso`, { replace: true });
    });
  };
  return (
    <form className="cartao form" style={{ marginBottom: 28 }} noValidate onSubmit={salvar}>
      <div className="duplo">
        <Campo rotulo="Nome do aluno" autoFocus maxLength={60} arrumar={arrumarNome} validar={preciso('Escreva o nome do aluno.')} value={f.nome} erro={erros.nome} dica="O aluno confere nome e sobrenome quando abrir o link." onChange={muda('nome')} />
        <Campo rotulo="Turma (opcional)" filho="select" dica="Dá para escolher depois." value={f.grupo} onChange={muda('grupo')}><option value="">Sem turma por enquanto</option>{gruposDe(e).map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}</Campo>
        <Campo rotulo="WhatsApp (opcional)" type="tel" maxLength={60} arrumar={arrumarTelefone} validar={conferirTelefone} dica="Com o DDD, para avisar quando não tiver aula. Só você vê." value={f.telefone} erro={erros.telefone} onChange={muda('telefone')} />
        <Campo rotulo="E-mail (opcional)" type="email" maxLength={120} arrumar={arrumarEmail} validar={conferirEmail} sugerir={sugerirEmail} dica="Já aparece no cadastro do aluno. Se ele informar outro, vale o dele." value={f.email} erro={erros.email} onChange={muda('email')} />
      </div>
      <label className="marcar"><input type="checkbox" checked={f.marcar} onChange={(ev) => poe({ marcar: ev.target.checked })} />Já marcar a aula só com este aluno</label>
      {f.marcar && (
        <>
          <div className="duplo">
            <Campo rotulo="Dia" type="date" value={f.data} erro={erros.data} onChange={muda('data')} />
            <Campo rotulo="Horário" type="time" value={f.horario} erro={erros.horario} onChange={muda('horario')} />
            <Campo rotulo="Duração" filho="select" value={f.minutos} onChange={muda('minutos')}>{[30, 45, 60, 90, 120].map((m) => <option key={m} value={m}>{m} minutos</option>)}</Campo>
          </div>
          <Repetir f={f} poe={poe} plano={plano} erro={erros.repetir} />
        </>
      )}
      <div className="fichas"><button className="btn forte" disabled={enviando}>{enviando ? 'Cadastrando o aluno…' : 'Cadastrar e gerar link'}</button><button type="button" className="btn" onClick={aoFechar}>Cancelar</button></div>
    </form>
  );
}

function Excluidos() {
  const { e, acoes, avisar } = useDados();
  const [enviando, enviar] = useEnvio();
  const lista = e.turmasExcluidas.filter((t) => t.individual && !t.experimental);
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
  const [busca, setBusca] = useGuardado('busca', '');
  const [dia, setDia] = useGuardado('dia', null);
  const todos = todosAlunos(e).map((a) => ({ ...a, dias: diasDeAula(e, a.turmaIds), telefone: e.contatos[a.id]?.telefone ?? '' }));
  const noDia = (d) => todos.filter((a) => a.dias.some((x) => x.dia === d)).length;
  const comAula = [1, 2, 3, 4, 5, 6, 0].filter((d) => d === dia || noDia(d));
  const achados = todos.filter((a) => (dia === null || a.dias.some((x) => x.dia === dia)) && combina(busca, a.nome, a.turma, a.email, a.usuario, a.telefone, ...a.dias.map((x) => DIAS_SEMANA[x.dia])));
  return (
    <>
      <Topo titulo="Alunos">{!novo && <button type="button" className="btn forte" onClick={() => etapa.abrir()}>Novo aluno</button>}</Topo>
      <AbasAlunos aba="alunos" />
      {novo && <NovoAluno aoFechar={etapa.fechar} />}
      {todos.length > 0 && (
        <div className="form procurar">
          <Campo rotulo="Procurar aluno" type="search" placeholder="Nome, turma, e-mail ou telefone" value={busca} onChange={(ev) => setBusca(ev.target.value)} />
          {comAula.length > 0 && (
            <div className="fichas" role="group" aria-label="Mostrar quem tem aula em">
              <Ficha tipo="radio" name="dia" checked={dia === null} onChange={() => setDia(null)}>Todos os dias</Ficha>
              {comAula.map((d) => <label key={d} className="ficha do-dia" data-dia={d}><input type="radio" name="dia" checked={dia === d} onChange={() => setDia(d)} />{DIAS_SEMANA[d]}<span className="numeros" aria-label={`${noDia(d)} com aula`}>{noDia(d)}</span></label>)}
            </div>
          )}
        </div>
      )}
      {achados.length ? (
        <ul className="lista">
          {achados.map((a) => (
            <li key={a.id}>
              <Avatar nome={a.nome} foto={a.foto} />
              <div className="meio">
                <Link to={a.para}>{a.nome}</Link><p className="suave menor">{a.turma ?? 'Sem turma'}</p>
              </div>
              {a.bloqueado ? <Selo cor="vermelho">Bloqueado</Selo> : a.esperando && <Selo cor="sol">Ainda não entrou</Selo>}
              <div className="dias dos-alunos">{a.dias.slice(0, 3).map((x) => <SeloDia key={`${x.dia}${x.horario}`} dia={x.dia} hora={horaCurta(x.horario)} />)}{a.dias.length > 3 && <span className="suave menor">e mais {a.dias.length - 3}</span>}{!a.dias.length && <span className="suave menor">Sem aula marcada</span>}</div>
            </li>
          ))}
        </ul>
      ) : todos.length ? <Vazio titulo="Ninguém com essa busca"><button type="button" className="btn" onClick={() => { setBusca(''); setDia(null); }}>Mostrar todos</button></Vazio>
        : !novo && <Vazio titulo="Nenhum aluno ainda">Cadastre o primeiro e mande o link para ele criar a senha.</Vazio>}
      <Excluidos />
    </>
  );
}

const GUIAS = [['estudo', 'Atividades e estudo', 'Estudo'], ['lousa', 'Lousa'], ['turmas', 'Turmas'], ['aulas', 'Próximas aulas', 'Aulas'], ['contatos', 'Contatos'], ['acesso', 'Acesso']];

export function Aluno() {
  const { e, avisar } = useDados();
  const { concluir } = useVoltar();
  const { id, aba = 'estudo' } = useParams();
  const ficha = fichasDe(e).find((t) => t.id === id);
  const aluno = e.alunos.find((a) => a.id === id && (!ficha || a.turmaId === id));
  if (!aluno) return <NaoAchei para="/professor/alunos" />;
  const grupo = gruposDe(e).find((t) => t.id === (ficha ? ficha.grupo : aluno.turmaId));
  const turmas = [ficha, grupo].filter(Boolean);
  const nome = ficha?.nome ?? aluno.nome;
  const dias = diasDeAula(e, turmas.map((t) => t.id));
  // Sem cadastro próprio não há aula nem lousa individual: as dele são as da turma.
  const guias = GUIAS.filter(([k]) => (ficha || k !== 'lousa') && (!ficha?.experimental || k !== 'turmas'));
  const atual = guias.some(([k]) => k === aba) ? aba : 'estudo';
  return (
    <>
      <Topo titulo={nome} sub={ficha?.experimental ? 'Aula experimental' : grupo?.nome ?? 'Sem turma'} voltar={ficha?.experimental ? '/professor/experimentais' : '/professor/alunos'}>
        {ficha && !ficha.entrou && !aluno.bloqueado && atual !== 'acesso' && <LinkDoAluno key={ficha.codigo} ficha={ficha} />}
      </Topo>
      {(dias.length > 0 || aluno.bloqueado) && <div className="dias da-pagina">{aluno.bloqueado && <Selo cor="vermelho">Bloqueado</Selo>}{dias.map((x) => <SeloDia key={`${x.dia}${x.horario}`} dia={x.dia} hora={horaCurta(x.horario)} />)}</div>}
      {ficha?.experimental && (
        <div className="recado sem-nome">
          <p><b>{nome} vai continuar?</b> Se for ser aluno, o link, a senha, as aulas e a lousa ficam iguais.</p>
          <DecidirExperimental ficha={ficha} aoDecidir={(vai) => { avisar(vai ? `${nome} agora está em Alunos. Já dá para marcar as próximas aulas.` : `${nome} foi para os arquivados.`); if (!vai) concluir('/professor/experimentais', { longe: true }); }} />
        </div>
      )}
      <Guias rotulo="Partes do aluno" base={`/professor/alunos/${id}`} aba={atual} guias={guias} />
      {atual === 'aulas' && <Aulas turmas={turmas} marcarEm={(ficha ?? grupo).id} />}
      {atual === 'estudo' && <Estudo destino={ficha} aluno={aluno} grupo={grupo} />}
      {atual === 'contatos' && <div className="estreito form">{aluno.foto && <img className="avatar foto-aluno" src={aluno.foto} alt={`Foto de ${nome}`} />}<CartaoContato key={id} aluno={aluno} ficha={ficha} /></div>}
      {atual === 'acesso' && <AcessoDoAluno key={id} aluno={aluno} ficha={ficha} />}
      {atual === 'turmas' && <TurmaDoAluno aluno={aluno} ficha={ficha} grupo={grupo} />}
      {atual === 'lousa' && <ListaLousas turma={ficha} />}
    </>
  );
}
