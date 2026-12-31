import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useDados } from './lib/contexto.jsx';
import { useEtapa, useVoltar } from './lib/voltar.jsx';
import { emailDoLogin, FINAL_USUARIO } from './lib/admin.js';
import { arrumarEmail, arrumarLogin, arrumarNome, conferirEmail, conferirSenhaNova, ERRO_EMAIL, preciso, sugerirEmail, sugerirLogin } from './lib/campos.js';
import { vaiTer } from './lib/consultas.js';
import { linkMeet } from './lib/links.js';
import { BotaoChamada, Campo, Carregando, useEnvio } from './ui/Pecas.jsx';
import { SalvarAgenda } from './ui/SalvarAgenda.jsx';
import { FaixaConvite } from './ui/FaixaConvite.jsx';

export const Moldura = ({ espaco = 'TaskFull', inicio, faixa, children }) => (
  <div className="porta"><div className="faixa">{inicio ? <Link className="logo" to="/">{espaco}</Link> : <span className="logo">{espaco}</span>}{faixa}</div><div className="dentro">{children}</div></div>
);

export const ehEmail = (t) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t);
const conferirLogin = (t, digitando) => (digitando || !t.trim() || ehEmail(emailDoLogin(arrumarLogin(t))) ? '' : t.includes('@') ? ERRO_EMAIL : 'Confira o e-mail ou o usuário.');
const conferir = (f, novo) => {
  const x = {};
  if (novo && !f.nome.trim()) x.nome = 'Escreva seu nome.';
  if (!f.email.trim()) x.email = novo ? 'Escreva seu e-mail.' : 'Escreva seu e-mail ou usuário.';
  else if (novo) { const erro = conferirEmail(f.email); if (erro) x.email = erro; }
  else if (conferirLogin(f.email)) x.email = conferirLogin(f.email);
  if (novo ? f.senha.length < 8 : !f.senha) x.senha = novo ? 'Use pelo menos 8 letras ou números.' : 'Escreva sua senha.';
  return x;
};

// Quem cria a conta pelo convite já entra na turma, sem um segundo botão.
let entrando = null; // { codigo, nome }
export const pegarEntrando = (codigo) => {
  if (entrando?.codigo !== codigo) return null;
  const { nome } = entrando;
  entrando = null;
  return nome;
};

export function FormConta({ novo, botao, codigo }) {
  const { conta, avisar } = useDados();
  const [f, setF] = useState({ nome: '', email: '', senha: '' });
  const [erros, setErros] = useState({});
  const [enviando, enviar] = useEnvio();
  const muda = (k) => (ev) => { setF({ ...f, [k]: ev.target.value }); setErros({}); };
  const mandar = (ev) => {
    ev.preventDefault();
    const x = conferir(f, novo);
    setErros(x);
    if (Object.keys(x).length) return;
    enviar(async () => {
      const email = novo ? arrumarEmail(f.email) : arrumarLogin(f.email);
      const nome = arrumarNome(f.nome);
      entrando = novo && codigo ? { codigo, nome } : null;
      const erro = novo ? await conta.criar(nome, email, f.senha, !codigo) : await conta.entrar(emailDoLogin(email), f.senha);
      if (erro) entrando = null;
      if (erro) setErros({ geral: erro });
    });
  };
  const esqueci = () => {
    const email = arrumarLogin(f.email);
    if (emailDoLogin(email).endsWith(FINAL_USUARIO)) return setErros({ email: 'Quem entra com usuário pede uma senha nova para o professor.' });
    if (!ehEmail(email)) return setErros({ email: 'Escreva seu e-mail aqui e toque de novo em “Esqueci a senha”.' });
    enviar(async () => {
      const erro = await conta.recuperar(email);
      if (erro) setErros({ geral: erro });
      else avisar('Se este e-mail tiver conta, chega uma mensagem para trocar a senha. Olhe também no spam.');
    });
  };
  return (
    <form className="form" noValidate onSubmit={mandar}>
      {novo && <Campo rotulo="Seu nome" autoComplete="name" maxLength={40} arrumar={arrumarNome} validar={preciso('Escreva seu nome.')} value={f.nome} erro={erros.nome} onChange={muda('nome')} />}
      <Campo rotulo={novo ? 'E-mail' : 'E-mail ou usuário'} type={novo ? 'email' : 'text'} inputMode="email" autoCapitalize="none" autoCorrect="off" spellCheck={false} autoComplete={novo ? 'email' : 'username'} maxLength={120} arrumar={novo ? arrumarEmail : arrumarLogin} validar={novo ? conferirEmail : conferirLogin} sugerir={novo ? sugerirEmail : sugerirLogin} value={f.email} erro={erros.email} onChange={muda('email')} />
      {/* Sem value: com ele, o React escreve a senha digitada no HTML da página, e o F12 mostra. */}
      <Campo rotulo={novo ? 'Crie uma senha' : 'Senha'} type="password" autoComplete={novo ? 'new-password' : 'current-password'} validar={novo ? conferirSenhaNova : undefined} erro={erros.senha} dica={novo ? 'Pelo menos 8 letras ou números.' : undefined} onChange={muda('senha')} />
      {erros.geral && <p className="erro" role="alert">{erros.geral}</p>}
      <button className="btn forte cheio" disabled={enviando}>{enviando ? (novo ? 'Criando sua conta…' : 'Conferindo seus dados…') : botao}</button>
      {!novo && <button type="button" className="link" style={{ justifySelf: 'center' }} disabled={enviando} onClick={esqueci}>Esqueci a senha</button>}
    </form>
  );
}

export function Porta({ novo = false }) {
  const { concluir } = useVoltar();
  return (
    <Moldura inicio faixa={<h1>Aulas, atividades e correções no mesmo lugar</h1>}>
      <h2 style={{ marginBottom: 18 }}>{novo ? 'Criar conta de professor' : 'Entrar'}</h2>
      <FormConta key={String(novo)} novo={novo} botao={novo ? 'Criar conta' : 'Entrar'} />
      <p style={{ marginTop: 18, textAlign: 'center' }}>
        {novo ? <button type="button" className="link" onClick={() => concluir('/entrar')}>Já tenho conta</button> : <Link className="link" to="/criar-conta">Sou professor e quero criar conta</Link>}
      </p>
      <p className="suave menor" style={{ textAlign: 'center' }}>É aluno? Crie a conta pelo link que o professor mandou.</p>
      <p className="menor" style={{ textAlign: 'center' }}><Link className="link" to="/privacidade">Política de Privacidade</Link></p>
    </Moldura>
  );
}

// Conta criada, mas sem turma (aluno) e sem liberação (professor).
export function AcessoPausado() {
  const { conta } = useDados();
  return (
    <Moldura faixa={<h1>Seu acesso está pausado</h1>}>
      <p>Fale com o seu professor para voltar a entrar. Suas atividades e notas continuam guardadas.</p>
      <button type="button" className="btn" style={{ marginTop: 20 }} onClick={conta.sair}>Sair</button>
    </Moldura>
  );
}

export function SemTurma() {
  const { usuario, conta, pediu, encerrada, trocado, bloqueado } = useDados();
  const [erro, setErro] = useState('');
  const [enviando, enviar] = useEnvio();
  const pedir = () => enviar(async () => setErro((await conta.pedirLiberacao(usuario.displayName || usuario.email.split('@')[0])) ?? ''));
  if (bloqueado) return <AcessoPausado />;
  if (trocado) {
    return (
      <Moldura faixa={<h1>Seu acesso mudou</h1>}>
        <p>O professor liberou uma senha nova para você. Abra o link novo que ele mandou. Suas atividades e notas continuam lá.</p>
        <button type="button" className="btn" style={{ marginTop: 20 }} onClick={conta.sair}>Sair</button>
      </Moldura>
    );
  }
  if (encerrada) {
    return (
      <Moldura faixa={<h1>Suas aulas aqui foram encerradas</h1>}>
        <p>Para continuar, abra o link que o professor mandar. Se foi engano, fale com ele: tudo pode voltar com as suas respostas e notas.</p>
        <button type="button" className="btn" style={{ marginTop: 20 }} onClick={conta.sair}>Sair</button>
      </Moldura>
    );
  }
  return (
    <Moldura faixa={<h1>Sua conta está pronta</h1>}>
      <div className="form">
        <div><h2>Se você é aluno</h2><p>Abra o link que o professor mandou.</p></div>
        <div>
          <h2>Se você é professor</h2>
          {pediu ? <p>Seu pedido já chegou para quem cuida do site. Quando liberarem, esta página muda sozinha.</p> : (
            <>
              <p style={{ marginBottom: 10 }}>Falta liberar a sua conta.</p>
              <button type="button" className="btn forte cheio" disabled={enviando} onClick={pedir}>{enviando ? 'Mandando o pedido…' : 'Pedir liberação'}</button>
              {erro && <p className="erro" role="alert" style={{ marginTop: 8 }}>{erro}</p>}
            </>
          )}
        </div>
        <button type="button" className="btn" onClick={conta.sair}>Sair</button>
      </div>
    </Moldura>
  );
}

const PASSOS_CONVITE = [{ nome: 'Abrindo o convite', pronto: true }, { nome: 'Buscando a turma e o horário', pronto: false }];

export function ConviteReal() {
  const { e, fase, falha, usuario, conta, avisar, bloqueado } = useDados();
  const { codigo: digitado, aulaId } = useParams();
  const codigo = digitado.toUpperCase();
  const navegar = useNavigate();
  const [convite, setConvite] = useState(undefined);
  const [aulaLida, setAulaLida] = useState(null);
  const [erroLer, setErroLer] = useState(false);
  const [jaTem, etapa] = useEtapa('entrar', false);
  const [nome, setNome] = useState('');
  const [erro, setErro] = useState('');
  const [enviando, enviar] = useEnvio();

  useEffect(() => {
    let vale = true;
    const certo = /^[A-Z2-9]{3}-[A-Z2-9]{3}$/.test(codigo);
    const ler = async () => {
      const c = certo ? await conta.lerConvite(codigo) : null;
      const a = c && aulaId ? await conta.lerAulaConvite(c.turmaId, aulaId) : null;
      if (!vale) return;
      setAulaLida(a);
      setConvite(c);
    };
    ler().catch(() => vale && setErroLer(true));
    return () => { vale = false; };
  }, [codigo, aulaId, conta]);

  const aula = aulaLida && vaiTer(aulaLida) ? aulaLida : null;
  const juntar = async (n) => {
    const x = await conta.entrarNaTurma(codigo, convite, n);
    if (x) return x;
    avisar(`Pronto, você está na turma ${convite.nome}.`);
    // Com aula no convite, a pessoa continua aqui e já vê o botão da chamada.
    if (!aula) navegar('/aluno', { replace: true });
    return null;
  };
  useEffect(() => {
    if (fase !== 'semTurma' || !convite) return;
    const n = pegarEntrando(codigo);
    if (!n) return;
    setNome(n);
    enviar(async () => setErro((await juntar(n)) ?? ''));
  }, [fase, convite, codigo]);

  if (erroLer) return <Moldura faixa={<h1>Não consegui abrir o convite</h1>}><p>Confira a internet e recarregue a página.</p></Moldura>;
  if (convite === undefined) return <Carregando passos={PASSOS_CONVITE} />;
  if (!convite) return <Moldura faixa={<h1>Este convite não vale mais</h1>}><p>Peça um link novo para quem dá a aula.</p><Link className="link" to="/entrar">Já tenho conta</Link></Moldura>;

  const faixa = <FaixaConvite convite={convite} aula={aula} />;

  if (fase === 'aluno' && !e.turmas.length && !falha) return <Carregando />;
  const turma = fase === 'aluno' && e.turmas.find((t) => t.id === convite.turmaId);
  if (turma) {
    const minha = e.aulas.find((a) => a.id === aulaId && vaiTer(a)); // esta tem o link do Meet
    return (
      <Moldura espaco={convite.espaco} faixa={faixa}>
        <div className="form" style={{ gap: 10 }}>
          <h2>Você está na turma</h2>
          {minha && !linkMeet(minha.meet) && <p>O link da chamada aparece aqui quando {convite.comoChamam} colocar.</p>}
          {minha && linkMeet(minha.meet) && <BotaoChamada aula={minha} texto="Entrar na chamada" />}
          {minha && <SalvarAgenda aula={minha} turma={turma} className="btn cheio" />}
          <Link className="btn claro cheio" to="/aluno">Ver minhas atividades</Link>
        </div>
      </Moldura>
    );
  }
  if (fase === 'professor' || fase === 'aluno' || fase === 'admin') {
    return (
      <Moldura espaco={convite.espaco} faixa={faixa}>
        <p>{fase !== 'aluno' ? `Você está na conta de ${fase === 'admin' ? 'administrador' : 'professor'}. Para testar como aluno, abra este link em uma janela anônima.` : 'Esta conta já está em outra turma.'}</p>
        <Link className="btn cheio" style={{ marginTop: 16 }} to={`/${fase}`}>Ir para o início</Link>
      </Moldura>
    );
  }
  if (bloqueado) return <AcessoPausado />;
  if (fase === 'semTurma') {
    return (
      <Moldura espaco={convite.espaco} faixa={faixa}>
        <form className="form" noValidate onSubmit={(ev) => { ev.preventDefault(); const n = (nome || usuario.displayName || '').trim(); if (!n) return setErro('Escreva seu nome.'); enviar(async () => setErro((await juntar(n)) ?? '')); }}>
          <Campo rotulo="Seu nome" autoComplete="name" maxLength={40} value={nome} placeholder={usuario.displayName ?? ''} erro={erro} onChange={(ev) => { setNome(ev.target.value); setErro(''); }} />
          <button className="btn forte cheio" disabled={enviando}>{enviando ? 'Entrando na turma…' : 'Entrar na turma'}</button>
          <p className="suave menor">Você está usando {usuario.email}. <button type="button" className="link" onClick={conta.sair}>Trocar de conta</button></p>
        </form>
      </Moldura>
    );
  }
  return (
    <Moldura espaco={convite.espaco} faixa={faixa}>
      {jaTem ? <FormConta key="entrar" botao="Entrar" /> : <FormConta key="criar" novo codigo={codigo} botao="Entrar na turma" />}
      <p style={{ marginTop: 14, textAlign: 'center' }}><button type="button" className="link" onClick={() => (jaTem ? etapa.fechar() : etapa.abrir())}>{jaTem ? 'Ainda não tenho conta' : 'Já tenho conta'}</button></p>
    </Moldura>
  );
}
