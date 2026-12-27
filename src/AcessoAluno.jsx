import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { useDados } from './lib/contexto.jsx';
import { aindaVai, proximasAulas } from './lib/consultas.js';
import { emailDoLogin, FINAL_USUARIO } from './lib/admin.js';
import { diaLongo, hora } from './lib/datas.js';
import { Campo, Carregando, useEnvio } from './ui/Pecas.jsx';
import { SalvarAgenda, SalvarTodas } from './ui/SalvarAgenda.jsx';
import { useCorDoConvite } from './ui/FaixaConvite.jsx';
import { AcessoPausado, ehEmail, FormConta, Moldura } from './EntradaReal.jsx';
import { useAluno } from './aluno/Aluno.jsx';

// Quem acabou de criar a senha vê os horários e como voltar; quem só abriu o link de novo vai direto para o início.
let recemCriado = null;

function Horarios({ aulas, com, children }) {
  if (!aulas.length) return null;
  return (
    <section>
      <h2>{aulas.length === 1 ? 'Seu horário' : 'Seus horários'} com {com}</h2>
      <ul className="lista" style={{ marginTop: 8 }}>
        {aulas.slice(0, 3).map((a) => <li key={a.id}><div className="meio"><b>{diaLongo(a.inicio)}</b><span className="suave menor">{hora(a.inicio)}, {a.minutos} minutos</span></div>{children?.(a)}</li>)}
      </ul>
      {aulas.length > 3 && <p className="suave menor" style={{ marginTop: 6 }}>E mais {aulas.length - 3} {aulas.length === 4 ? 'aula marcada' : 'aulas marcadas'}.</p>}
    </section>
  );
}

// Mostra, enquanto a pessoa digita, com o que ela vai entrar. O usuário já vem sem repetir o de outra pessoa.
function SeuUsuario({ nome, sobrenome, email }) {
  const { conta } = useDados();
  const completo = Boolean(nome && sobrenome);
  const [achado, setAchado] = useState({});
  useEffect(() => {
    if (!completo) return;
    let vale = true;
    const id = setTimeout(() => conta.usuarioLivre(nome, sobrenome).then((usuario) => vale && setAchado({ de: `${nome} ${sobrenome}`, usuario })), 400);
    return () => { vale = false; clearTimeout(id); };
  }, [nome, sobrenome, completo, conta]);
  const pronto = completo && achado.de === `${nome} ${sobrenome}`;
  const repetido = pronto && /\d$/.test(achado.usuario);
  return (
    <div className="recado seu-usuario" role="status">
      {ehEmail(email) ? <p>Você vai entrar com o seu e-mail:<b>{email}</b>Sem o e-mail, o site cria um usuário para você.</p>
        : !completo ? <p>Escreva nome e sobrenome para ver o seu usuário.</p>
          : !pronto ? <p>Vendo qual será o seu usuário<b>&nbsp;</b></p>
            : <p>Este é o seu usuário. Entre por ele:<b>{achado.usuario}</b>{repetido && 'Já existe outra pessoa com este nome, por isso o número.'}</p>}
    </div>
  );
}

function Cadastro({ codigo, convite, aulas }) {
  const { conta, demo } = useDados();
  const [jaTem, setJaTem] = useState(false);
  const [enviando, enviar] = useEnvio();
  const [erros, setErros] = useState({});
  const [f, setF] = useState(() => {
    const [nome, ...resto] = convite.nome.trim().split(/\s+/);
    return { nome, sobrenome: resto.join(' '), senha: '', email: convite.email ?? '' };
  });
  const muda = (k) => (ev) => { setF({ ...f, [k]: ev.target.value }); setErros({}); };
  const mandar = (ev) => {
    ev.preventDefault();
    const d = { nome: f.nome.trim(), sobrenome: f.sobrenome.trim(), email: f.email.trim().toLowerCase(), senha: f.senha };
    const x = {};
    if (!d.nome) x.nome = 'Escreva seu nome.';
    if (!d.sobrenome) x.sobrenome = 'Escreva seu sobrenome.';
    if (!demo && d.senha.length < 8) x.senha = 'Use pelo menos 8 letras ou números.';
    if (d.email && (!ehEmail(d.email) || d.email.endsWith(FINAL_USUARIO))) x.email = 'Confira o e-mail, ou deixe em branco.';
    setErros(x);
    if (Object.keys(x).length) return;
    enviar(async () => {
      recemCriado = codigo;
      const erro = await conta.criarAluno(d, codigo, convite);
      if (erro) { recemCriado = null; setErros({ geral: erro }); }
    });
  };
  // Quem já tinha conta com e-mail e recebeu um link novo entra por aqui, ou troca a senha em "Esqueci a senha".
  if (jaTem) {
    return (
      <>
        <FormConta botao="Entrar" />
        <p style={{ marginTop: 14, textAlign: 'center' }}><button type="button" className="link" onClick={() => setJaTem(false)}>Ainda não tenho conta</button></p>
      </>
    );
  }
  return (
    <form className="form" noValidate onSubmit={mandar}>
      <Horarios aulas={aulas} com={convite.comoChamam} />
      <SeuUsuario nome={f.nome.trim()} sobrenome={f.sobrenome.trim()} email={f.email.trim().toLowerCase()} />
      <Campo rotulo="Nome" autoComplete="given-name" maxLength={25} value={f.nome} erro={erros.nome} onChange={muda('nome')} />
      <Campo rotulo="Sobrenome" autoComplete="family-name" maxLength={34} value={f.sobrenome} erro={erros.sobrenome} onChange={muda('sobrenome')} />
      {/* Sem value: a senha digitada não pode ir para o HTML da página. */}
      <Campo rotulo="Crie uma senha" type="password" autoComplete="new-password" erro={erros.senha} dica={demo ? 'Demonstração: a senha não é guardada. Não use uma de verdade.' : 'Pelo menos 8 letras ou números.'} onChange={muda('senha')} />
      <Campo rotulo={convite.email ? 'E-mail' : 'E-mail (opcional)'} type="email" autoComplete="email" maxLength={120} value={f.email} erro={erros.email} dica="Com ele, você entra pelo e-mail e troca a senha sozinho, se esquecer." onChange={muda('email')} />
      {erros.geral && <p className="erro" role="alert">{erros.geral}</p>}
      <button className="btn forte cheio" disabled={enviando}>{enviando ? 'Aguarde' : 'Entrar'}</button>
      {!demo && <button type="button" className="link" style={{ justifySelf: 'center' }} onClick={() => setJaTem(true)}>Já tenho conta</button>}
    </form>
  );
}

function SoSenha({ convite }) {
  const { conta, acoes, demo } = useDados();
  const navegar = useNavigate();
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState('');
  const [enviando, enviar] = useEnvio();
  const entrar = (ev) => {
    ev.preventDefault();
    if (demo) { acoes.entrarComoAluno(convite.alunoId); return navegar('/aluno'); }
    if (!senha) return setErro('Escreva sua senha.');
    enviar(async () => { const x = await conta.entrar(emailDoLogin(convite.usado), senha); if (x) setErro(x); });
  };
  return (
    <form className="form" noValidate onSubmit={entrar}>
      <input type="text" name="username" autoComplete="username" value={convite.usado} readOnly hidden />
      <Campo rotulo="Sua senha" type="password" autoComplete="current-password" erro={erro} onChange={(ev) => { setSenha(ev.target.value); setErro(''); }} />
      <button className="btn forte cheio" disabled={enviando}>{enviando ? 'Aguarde' : 'Entrar'}</button>
      <p className="suave menor">Esqueceu a senha? Peça para {convite.comoChamam} liberar uma nova.</p>
    </form>
  );
}

function Pronto({ convite }) {
  const { e } = useDados();
  const { aluno, turmas } = useAluno();
  const aulas = proximasAulas(e, Date.now(), turmas.map((t) => t.id));
  return (
    <div className="form">
      <div className="recado seu-usuario">
        <p>{aluno.usuario ? 'Este é o seu usuário. Entre por ele:' : 'Você entra com o seu e-mail:'}<b>{aluno.usuario || aluno.email}</b>Em outro aparelho, abra este mesmo link ou o site e digite {aluno.usuario ? 'o usuário' : 'o e-mail'} e a senha.</p>
      </div>
      <Horarios aulas={aulas} com={convite.comoChamam}>{(a) => <SalvarAgenda aula={a} turma={turmas.find((t) => t.id === a.turmaId)} />}</Horarios>
      {aulas.length > 1 && <SalvarTodas turmas={turmas} className="btn cheio" />}
      <Link className="btn forte cheio" to="/aluno">Ver minhas aulas e atividades</Link>
    </div>
  );
}

export function AcessoAluno() {
  const { e, fase, usuario, conta, demo, falha, bloqueado } = useDados();
  const { codigo } = useParams();
  const [convite, setConvite] = useState(undefined);
  const [erroLer, setErroLer] = useState(false);
  const [erro, setErro] = useState('');
  const [enviando, enviar] = useEnvio();
  useCorDoConvite(convite);

  // Lê de novo quando a pessoa entra ou sai da conta: o link pode ter acabado de ser usado.
  useEffect(() => {
    let vale = true;
    conta.lerConviteAluno(codigo).then((c) => vale && setConvite(c), () => vale && setErroLer(true));
    return () => { vale = false; };
  }, [codigo, conta, fase]);

  if (erroLer) return <Moldura faixa={<h1>Não consegui abrir o link</h1>}><p>Confira a internet e recarregue a página.</p></Moldura>;
  if (bloqueado) return <AcessoPausado />;
  if (convite === undefined) return <Carregando />;
  if (!convite || convite.fechado) return <Moldura faixa={<h1>Este link não vale mais</h1>}><p>Peça um link novo para quem dá a aula.</p><Link className="link" to="/entrar">Já tenho conta</Link></Moldura>;

  const usado = typeof convite.usado === 'string';
  const primeiro = convite.nome.split(' ')[0];
  const aulas = Object.entries(convite.aulas ?? {}).map(([id, a]) => ({ id, ...a })).filter((a) => aindaVai(a)).sort((a, b) => a.inicio - b.inicio);
  const tela = (titulo, corpo) => <Moldura espaco={convite.espaco} faixa={<><h1>{titulo}</h1><p style={{ marginTop: 10 }}>Boas-vindas ao espaço do aluno. {convite.experimental ? 'Sua aula experimental é' : 'Suas aulas são'} com {convite.comoChamam}.</p></>}>{corpo}</Moldura>;

  if (demo ? recemCriado === codigo && e.alunoAtual === convite.alunoId : fase === 'aluno') {
    if (e.alunoAtual !== convite.alunoId) {
      return tela(`Oi, ${primeiro}`, <><p>Este aparelho está com a conta de outro aluno. Saia dela para usar este link.</p><button type="button" className="btn cheio" style={{ marginTop: 16 }} onClick={conta.sair}>Sair e continuar</button></>);
    }
    if (recemCriado !== codigo) return <Navigate to="/aluno" replace />;
    if (!e.alunos.length && !falha) return <Carregando />;
    return tela('Tudo pronto!', <Pronto convite={convite} />);
  }
  if (fase === 'professor' || fase === 'admin') {
    return tela(`Link de ${primeiro}`, <><p>Você está na conta de {fase === 'admin' ? 'administrador' : 'professor'}. Para testar como aluno, abra este link em uma janela anônima.</p><Link className="btn cheio" style={{ marginTop: 16 }} to={`/${fase}`}>Ir para o início</Link></>);
  }
  if (fase === 'semTurma') {
    return tela(`Oi, ${primeiro}`, (
      <div className="form">
        <Horarios aulas={aulas} com={convite.comoChamam} />
        {usado ? <p>Este link já é de outra conta. Saia e entre com a senha dela.</p> : (
          <button type="button" className="btn forte cheio" disabled={enviando} onClick={() => enviar(async () => { recemCriado = codigo; const x = await conta.ligarAluno(codigo, convite, usuario.displayName || convite.nome); if (x) { recemCriado = null; setErro(x); } })}>{enviando ? 'Aguarde' : 'Entrar com esta conta'}</button>
        )}
        {erro && <p className="erro" role="alert">{erro}</p>}
        <p className="suave menor">Você está usando {usuario.displayName || usuario.email}. <button type="button" className="link" onClick={conta.sair}>Sair</button></p>
      </div>
    ));
  }
  if (!usado) return tela(`Oi, ${primeiro}!`, <Cadastro codigo={codigo} convite={convite} aulas={aulas} />);
  return tela(`Oi, ${primeiro}!`, convite.usado || demo ? <SoSenha convite={convite} /> : <FormConta botao="Entrar" />);
}
