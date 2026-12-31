import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useDados } from './lib/contexto.jsx';
import { vaiTer, fichasDe, gruposDe } from './lib/consultas.js';
import { arrumarEmail, arrumarLogin, arrumarNome, conferirEmail, preciso, sugerirEmail } from './lib/campos.js';
import { Campo } from './ui/Pecas.jsx';
import { FaixaConvite } from './ui/FaixaConvite.jsx';

const AvisoSenha = () => <p className="suave menor">Demonstração: a senha não é guardada nem conferida. Não use uma senha sua de verdade.</p>;

export function Entrar() {
  const { e, acoes } = useDados();
  const navegar = useNavigate();
  const [email, setEmail] = useState('');
  const [erro, setErro] = useState('');
  const elisa = e.alunos.find((a) => a.id === e.alunoAtual) ?? e.alunos[0];
  const entrar = (ev) => {
    ev.preventDefault();
    const m = arrumarLogin(email);
    if (m === e.ajustes.email.toLowerCase()) return navegar('/professor');
    const aluno = e.alunos.find((a) => a.email?.toLowerCase() === m || (a.usuario && a.usuario === m));
    if (!aluno) return setErro('Não achei essa conta. Confira se está certo ou use os botões de demonstração abaixo.');
    acoes.entrarComoAluno(aluno.id);
    navegar('/aluno');
  };
  return (
    <div className="porta">
      <div className="faixa">
        <Link className="logo" to="/">{e.ajustes.espaco}</Link>
        <h1>Aulas, atividades e correções no mesmo lugar</h1>
      </div>
      <div className="dentro">
        <form className="form" onSubmit={entrar}>
          <Campo rotulo="E-mail ou usuário" required autoCapitalize="none" autoComplete="username" arrumar={arrumarLogin} value={email} erro={erro} onChange={(ev) => { setEmail(ev.target.value); setErro(''); }} />
          <Campo rotulo="Senha" type="password" autoComplete="off" />
          <AvisoSenha />
          <button className="btn forte cheio">Entrar</button>
        </form>
        <div className="bloco" style={{ marginTop: 32 }}>
          <h2>Só quer conhecer?</h2>
          <div className="form" style={{ gap: 10 }}>
            <Link className="btn cheio" to="/professor">Entrar como {e.ajustes.nome} (professor)</Link>
            {elisa && <button type="button" className="btn cheio" onClick={() => { acoes.entrarComoAluno(elisa.id); navegar('/aluno'); }}>Entrar como {elisa.nome} (aluno)</button>}
            {gruposDe(e)[0] && <Link className="btn claro cheio" to={`/entrar/${gruposDe(e)[0].codigo}`}>Abrir um convite de turma</Link>}
            {fichasDe(e)[0] && <Link className="btn claro cheio" to={`/acesso/${fichasDe(e)[0].codigo}`}>Abrir o link de um aluno</Link>}
          </div>
        </div>
      </div>
    </div>
  );
}

export function Convite() {
  const { e, acoes, avisar } = useDados();
  const { codigo, aulaId } = useParams();
  const navegar = useNavigate();
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [erros, setErros] = useState({});
  const turma = gruposDe(e).find((t) => t.codigo.toLowerCase() === codigo.toLowerCase());
  const aula = e.aulas.find((a) => a.id === aulaId && a.turmaId === turma?.id && vaiTer(a));

  if (!turma) {
    return (
      <div className="porta">
        <div className="faixa"><span className="logo">{e.ajustes.espaco}</span><h1>Este convite não vale mais</h1></div>
        <div className="dentro"><p>Peça um link novo para quem dá a aula.</p><Link className="link" to="/entrar">Já tenho conta</Link></div>
      </div>
    );
  }
  const entrar = (ev) => {
    ev.preventDefault();
    const x = {};
    const m = arrumarEmail(email);
    if (!nome.trim()) x.nome = 'Escreva seu nome.';
    if (!m || conferirEmail(m)) x.email = conferirEmail(m) || 'Escreva seu e-mail.';
    else if (m === e.ajustes.email.toLowerCase() || e.alunos.some((a) => a.email?.toLowerCase() === m)) x.email = 'Esse e-mail já tem conta. Toque em Entrar, logo abaixo.';
    setErros(x);
    if (Object.keys(x).length) return;
    acoes.entrarNaTurma(turma.id, arrumarNome(nome), m);
    avisar(`Pronto, você está na turma ${turma.nome}.`);
    navegar('/aluno');
  };
  return (
    <div className="porta">
      <div className="faixa">
        <span className="logo">{e.ajustes.espaco}</span>
        <FaixaConvite convite={{ ...turma, comoChamam: e.ajustes.comoChamam, cor: e.ajustes.cor }} aula={aula} />
      </div>
      <div className="dentro">
        <form className="form" noValidate onSubmit={entrar}>
          <Campo rotulo="Seu nome" autoComplete="name" maxLength={60} arrumar={arrumarNome} validar={preciso('Escreva seu nome.')} value={nome} erro={erros.nome} onChange={(ev) => { setNome(ev.target.value); setErros({}); }} />
          <Campo rotulo="E-mail" type="email" autoComplete="email" maxLength={120} arrumar={arrumarEmail} validar={conferirEmail} sugerir={sugerirEmail} value={email} erro={erros.email} onChange={(ev) => { setEmail(ev.target.value); setErros({}); }} />
          <Campo rotulo="Crie uma senha" type="password" autoComplete="off" />
          <AvisoSenha />
          <button className="btn forte cheio">Entrar na turma</button>
        </form>
        <p style={{ marginTop: 14, textAlign: 'center' }}>Já tem conta? <Link className="link" to="/entrar">Entrar</Link></p>
      </div>
    </div>
  );
}
