import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { useDados } from './lib/contexto.jsx';
import { marcarChegada } from './lib/chegada.js';
import { aindaVai } from './lib/consultas.js';
import { emailDoLogin } from './lib/admin.js';
import { arrumarEmail, arrumarNome, conferirEmail, conferirSenhaNova, preciso, sugerirEmail } from './lib/campos.js';
import { diaLongo, hora } from './lib/datas.js';
import { Campo, Carregando, useEnvio } from './ui/Pecas.jsx';
import { useCorDoConvite } from './ui/FaixaConvite.jsx';
import { AcessoPausado, FormConta, Moldura } from './EntradaReal.jsx';

function Horarios({ aulas, com }) {
  if (!aulas.length) return null;
  return (
    <section>
      <h2>{aulas.length === 1 ? 'Seu horário' : 'Seus horários'} com {com}</h2>
      <ul className="lista" style={{ marginTop: 8 }}>
        {aulas.slice(0, 3).map((a) => <li key={a.id}><div className="meio"><b>{diaLongo(a.inicio)}</b><span className="suave menor">{hora(a.inicio)}, {a.minutos} minutos</span></div></li>)}
      </ul>
      {aulas.length > 3 && <p className="suave menor" style={{ marginTop: 6 }}>E mais {aulas.length - 3} {aulas.length === 4 ? 'aula marcada' : 'aulas marcadas'}.</p>}
    </section>
  );
}

function Cadastro({ codigo, convite, aulas }) {
  const { conta, demo } = useDados();
  const navegar = useNavigate();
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
    const d = { nome: arrumarNome(f.nome), sobrenome: arrumarNome(f.sobrenome), email: arrumarEmail(f.email), senha: f.senha };
    const x = {};
    if (!d.nome) x.nome = 'Escreva seu nome.';
    if (!d.sobrenome) x.sobrenome = 'Escreva seu sobrenome.';
    if (!demo && d.senha.length < 8) x.senha = 'Use pelo menos 8 letras ou números.';
    if (!d.email) x.email = 'Escreva seu e-mail.';
    else if (conferirEmail(d.email)) x.email = conferirEmail(d.email);
    setErros(x);
    if (Object.keys(x).length) return;
    enviar(async () => {
      marcarChegada(convite.alunoId); // antes de criar: o início abre assim que a conta existe
      const erro = await conta.criarAluno(d, codigo, convite);
      if (erro) { marcarChegada(null); setErros(erro.startsWith('Esse e-mail já tem conta') ? { email: 'Esse e-mail já tem conta. Se é seu, toque em “Já tenho conta”, aqui embaixo.' } : { geral: erro }); }
      else if (demo) navegar('/aluno', { replace: true });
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
      <Campo rotulo="Nome" autoComplete="given-name" maxLength={25} arrumar={arrumarNome} validar={preciso('Escreva seu nome.')} value={f.nome} erro={erros.nome} onChange={muda('nome')} />
      <Campo rotulo="Sobrenome" autoComplete="family-name" maxLength={34} arrumar={arrumarNome} validar={preciso('Escreva seu sobrenome.')} value={f.sobrenome} erro={erros.sobrenome} onChange={muda('sobrenome')} />
      <Campo rotulo="Seu e-mail" type="email" autoComplete="email" maxLength={120} arrumar={arrumarEmail} validar={conferirEmail} sugerir={sugerirEmail} value={f.email} erro={erros.email} dica={`${convite.email ? 'Se este não for o seu, troque. ' : ''}É com ele que você entra e troca a senha, se esquecer.`} onChange={muda('email')} />
      {/* Sem value: a senha digitada não pode ir para o HTML da página. */}
      <Campo rotulo="Crie uma senha" type="password" autoComplete="new-password" validar={demo ? undefined : conferirSenhaNova} erro={erros.senha} dica={demo ? 'Demonstração: a senha não é guardada. Não use uma de verdade.' : 'Pelo menos 8 letras ou números.'} onChange={muda('senha')} />
      {erros.geral && <p className="erro" role="alert">{erros.geral}</p>}
      <button className="btn forte cheio" disabled={enviando}>{enviando ? 'Criando sua conta…' : 'Entrar'}</button>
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
      <button className="btn forte cheio" disabled={enviando}>{enviando ? 'Conferindo sua senha…' : 'Entrar'}</button>
      <p className="suave menor">Esqueceu a senha? Peça para {convite.comoChamam} liberar uma nova.</p>
    </form>
  );
}

const PASSOS = [{ nome: 'Abrindo o seu link', pronto: true }, { nome: 'Buscando os seus horários', pronto: false }];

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
  if (convite === undefined) return <Carregando passos={PASSOS} />;
  if (!convite || convite.fechado) return <Moldura faixa={<h1>Este link não vale mais</h1>}><p>Peça um link novo para quem dá a aula.</p><Link className="link" to="/entrar">Já tenho conta</Link></Moldura>;

  const usado = typeof convite.usado === 'string';
  const primeiro = convite.nome.split(' ')[0];
  const aulas = Object.entries(convite.aulas ?? {}).map(([id, a]) => ({ id, ...a })).filter((a) => aindaVai(a)).sort((a, b) => a.inicio - b.inicio);
  const tela = (titulo, corpo) => <Moldura espaco={convite.espaco} faixa={<><h1>{titulo}</h1><p style={{ marginTop: 10 }}>Boas-vindas ao espaço do aluno. {convite.experimental ? 'Sua aula experimental é' : 'Suas aulas são'} com {convite.comoChamam}.</p></>}>{corpo}</Moldura>;

  if (fase === 'aluno') {
    if (e.alunoAtual !== convite.alunoId) {
      return tela(`Oi, ${primeiro}`, <><p>Este aparelho está com a conta de outro aluno. Saia dela para usar este link.</p><button type="button" className="btn cheio" style={{ marginTop: 16 }} onClick={conta.sair}>Sair e continuar</button></>);
    }
    if (!e.alunos.length && !falha) return <Carregando />;
    return <Navigate to="/aluno" replace />;
  }
  if (fase === 'professor' || fase === 'admin') {
    return tela(`Link de ${primeiro}`, <><p>Você está na conta de {fase === 'admin' ? 'administrador' : 'professor'}. Para testar como aluno, abra este link em uma janela anônima.</p><Link className="btn cheio" style={{ marginTop: 16 }} to={`/${fase}`}>Ir para o início</Link></>);
  }
  if (fase === 'semTurma') {
    return tela(`Oi, ${primeiro}`, (
      <div className="form">
        <Horarios aulas={aulas} com={convite.comoChamam} />
        {usado ? <p>Este link já é de outra conta. Saia e entre com a senha dela.</p> : (
          <button type="button" className="btn forte cheio" disabled={enviando} onClick={() => enviar(async () => { marcarChegada(convite.alunoId); const x = await conta.ligarAluno(codigo, convite, usuario.displayName || convite.nome); if (x) { marcarChegada(null); setErro(x); } })}>{enviando ? 'Ligando a sua conta…' : 'Entrar com esta conta'}</button>
        )}
        {erro && <p className="erro" role="alert">{erro}</p>}
        <p className="suave menor">Você está usando {usuario.displayName || usuario.email}. <button type="button" className="link" onClick={conta.sair}>Sair</button></p>
      </div>
    ));
  }
  if (!usado) return tela(`Oi, ${primeiro}!`, <Cadastro codigo={codigo} convite={convite} aulas={aulas} />);
  return tela(`Oi, ${primeiro}!`, convite.usado || demo ? <SoSenha convite={convite} /> : <FormConta botao="Entrar" />);
}
