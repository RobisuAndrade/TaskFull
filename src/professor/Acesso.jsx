import { useEffect, useRef, useState } from 'react';
import { Copy, Mail } from 'lucide-react';
import { useDados } from '../lib/contexto.jsx';
import { useEtapa, useVoltar } from '../lib/voltar.jsx';
import { alunosDa, fichasDe, gruposDe } from '../lib/consultas.js';
import { arrumarEmail, conferirEmail, preciso, sugerirEmail } from '../lib/campos.js';
import { linkEmail, linkWhats, mostrarTelefone } from '../lib/folgas.js';
import { quando } from '../lib/datas.js';
import { Avatar, Campo, Confirmar, Selo, Vazio, useEnvio, useTelefone } from '../ui/Pecas.jsx';
import { CopiarLink, enderecoDoSite } from '../ui/CopiarLink.jsx';
import { IconeWhats } from '../ui/IconeWhats.jsx';
import { contatoDe } from './Contato.jsx';
import { CartaoTurma } from './Inicio.jsx';
import { Link } from 'react-router-dom';

export const LinkDoAluno = ({ ficha, className }) => <CopiarLink caminho={`/acesso/${ficha.codigo}`} rotulo="Copiar link do aluno" copiado={`Link de ${ficha.nome} copiado. Mande só para essa pessoa.`} className={className} />;

export const ultimoAcesso = (a, entrou = true) => (!entrou ? 'Ainda não entrou' : a.ultimoAcesso ? `Último acesso ${quando(a.ultimoAcesso)}` : 'Último acesso ainda sem registro');

function BotaoBloquear({ aluno, nome }) {
  const { acoes, avisar } = useDados();
  const [enviando, enviar] = useEnvio();
  if (aluno.bloqueado) return <button type="button" className="btn" disabled={enviando} aria-label={`Desbloquear ${nome}`} onClick={() => enviar(async () => { if (await acoes.desbloquearAluno(aluno) !== false) avisar(`${nome} pode entrar de novo, com a mesma senha.`); })}>Desbloquear</button>;
  return (
    <Confirmar rotulo="Bloquear" aria-label={`Bloquear ${nome}`} disabled={enviando} sim="Bloquear acesso" pergunta={`Bloquear ${nome}? Na mesma hora, essa pessoa deixa de ver aulas, atividades e materiais. Nada é apagado, e dá para desbloquear.`}
      aoConfirmar={() => enviar(async () => { if (await acoes.bloquearAluno(aluno) !== false) avisar(`${nome} está sem acesso.`); })} />
  );
}

// Uma ação por linha: o que é, para que serve e o botão. Ao abrir, o formulário ou a pergunta ocupa a linha inteira.
const Acao = ({ titulo, children, botao }) => <li><div className="meio"><b>{titulo}</b><p className="suave menor">{children}</p></div>{botao}</li>;

// O Firebase só deixa cada pessoa mudar o próprio login. Por isso o e-mail novo vai em um link novo, e o acesso antigo para.
function TrocarEmail({ ficha, aluno }) {
  const { e, acoes, avisar } = useDados();
  const [aberto, etapa] = useEtapa('email', false);
  const [enviando, enviar] = useEnvio();
  const [email, setEmail] = useState(() => (aluno.email ? '' : contatoDe(e, aluno).email));
  const [erro, setErro] = useState('');
  if (!aberto) return <button type="button" className="btn claro" onClick={() => etapa.abrir()}>{aluno.email ? 'Mudar e-mail' : 'Colocar e-mail'}</button>;
  const salvar = (ev) => {
    ev.preventDefault();
    const novo = arrumarEmail(email);
    if (!novo || conferirEmail(novo)) return setErro(conferirEmail(novo) || 'Escreva o e-mail.');
    if (novo === aluno.email.toLowerCase()) return setErro('Este já é o e-mail de entrada.');
    enviar(async () => {
      if (await acoes.liberarSenha(ficha.id, novo) === false) return;
      etapa.fechar();
      avisar('Pronto. O link novo está no alto desta página: mande para o aluno.');
    });
  };
  return (
    <form className="form" noValidate onSubmit={salvar}>
      <Campo rotulo="E-mail para entrar" type="email" autoFocus maxLength={120} arrumar={arrumarEmail} validar={conferirEmail} sugerir={sugerirEmail} value={email} erro={erro} dica={ficha.entrou ? 'O link muda e a entrada antiga para de funcionar.' : 'O link muda. O antigo para de funcionar.'} onChange={(ev) => { setEmail(ev.target.value); setErro(''); }} />
      <div className="fichas"><button className="btn forte" disabled={enviando}>{enviando ? 'Gerando o link novo…' : 'Salvar e gerar link'}</button><button type="button" className="btn claro" onClick={etapa.fechar}>Cancelar</button></div>
    </form>
  );
}

// O link já existe desde o cadastro. Abrir esta tela só mostra o atual.
function LinkEEnvio({ ficha, aluno }) {
  const { e, avisar } = useDados();
  const noTelefone = useTelefone();
  const campo = useRef();
  const { telefone, email } = contatoDe(e, aluno);
  const link = `${enderecoDoSite}/acesso/${ficha.codigo}`;
  const texto = `Oi, ${ficha.nome.split(' ')[0]}! Aqui é ${e.ajustes.comoChamam}. Este é o seu link para entrar no site das aulas${ficha.entrou ? '' : ' e criar a sua senha'}:\n${link}`;
  const copiar = async () => {
    try { await navigator.clipboard.writeText(link); avisar('Link copiado. Mande só para essa pessoa.'); }
    catch { campo.current?.querySelector('input').select(); avisar('Não consegui copiar sozinho. O link está selecionado: copie por aí.'); }
  };
  return (
    <>
      <div className="link-e-copiar" ref={campo}>
        <Campo rotulo="Link do aluno" readOnly value={link} onFocus={(ev) => ev.target.select()} />
        <button type="button" className="btn forte" onClick={copiar}><Copy size={18} aria-hidden="true" />Copiar</button>
      </div>
      <p className="suave menor" style={{ marginTop: 6 }}>{ficha.entrou ? 'Serve para entrar de novo, também em outro aparelho.' : 'O aluno abre, confere o nome, informa o e-mail e cria a senha.'} É só desta pessoa.</p>
      <div className="envios">
        <div>
          <a className="btn whats cheio" href={linkWhats(telefone, texto)} target="_blank" rel="noopener noreferrer"><IconeWhats />Enviar por WhatsApp</a>
          <p className="suave menor">{telefone ? `Abre a conversa com ${mostrarTelefone(telefone)}, com a mensagem pronta.` : 'Abre a mensagem pronta e você escolhe o contato.'}</p>
        </div>
        <div>
          <a className="btn cheio" href={linkEmail(email, 'Seu link de acesso', texto, noTelefone)} target="_blank" rel="noopener noreferrer"><Mail size={20} aria-hidden="true" />Enviar por e-mail</a>
          <p className="suave menor">{email ? <>Abre o e-mail pronto para {email}.</> : 'Abre o e-mail pronto e você escreve o endereço.'}</p>
        </div>
      </div>
    </>
  );
}

function TrocarNome({ ficha }) {
  const { acoes, avisar } = useDados();
  const [enviando, enviar] = useEnvio();
  const [aberto, etapa] = useEtapa('renomear', false);
  const [nome, setNome] = useState(ficha.nome);
  if (!aberto) return <button type="button" className="btn claro" onClick={() => { setNome(ficha.nome); etapa.abrir(); }}>Trocar nome</button>;
  return (
    <form className="form" onSubmit={(ev) => { ev.preventDefault(); if (nome.trim()) enviar(async () => { if (await acoes.renomearAluno(ficha.id, nome.trim()) !== false) { etapa.fechar(); avisar('Nome trocado.'); } }); }}>
      <Campo rotulo="Nome do aluno" required autoFocus maxLength={60} validar={preciso('Escreva o nome do aluno.')} value={nome} onChange={(ev) => setNome(ev.target.value)} />
      <div className="fichas"><button className="btn forte" disabled={enviando}>Salvar</button><button type="button" className="btn claro" onClick={etapa.fechar}>Cancelar</button></div>
    </form>
  );
}

// ficha: só de quem foi cadastrado. Quem entrou pelo link da turma tem conta própria, com e-mail.
export function AcessoDoAluno({ aluno, ficha }) {
  const { acoes, avisar, conta, demo } = useDados();
  const { concluir } = useVoltar();
  const [enviando, enviar] = useEnvio();
  const entrou = ficha ? ficha.entrou : true;
  const nome = ficha?.nome ?? aluno.nome;
  const livre = !aluno.bloqueado;
  // Quando sai um link novo, leva a professora até ele.
  const entrar = useRef();
  const codigo = useRef(ficha?.codigo);
  useEffect(() => {
    if (codigo.current === ficha?.codigo) return;
    codigo.current = ficha?.codigo;
    entrar.current?.scrollIntoView({ block: 'center' });
  }, [ficha?.codigo]);
  return (
    <div className="estreito acesso-partes">
      <section className="cartao situacao" aria-label="Situação">
        <div><p className="suave menor">Último acesso</p><p className="valor">{!entrou ? 'Ainda não entrou' : aluno.ultimoAcesso ? quando(aluno.ultimoAcesso).replace(/^./, (c) => c.toUpperCase()) : 'Ainda sem registro'}</p></div>
        {aluno.bloqueado ? <Selo cor="vermelho">Bloqueado</Selo> : entrou ? <Selo cor="verde">Acesso liberado</Selo> : <Selo cor="sol">Falta abrir o link</Selo>}
      </section>

      <section ref={entrar}>
        <h2>Como {nome.split(' ')[0]} entra no site</h2>
        {livre && ficha && <LinkEEnvio ficha={ficha} aluno={aluno} />}
        {!livre && <p className="suave">O acesso está bloqueado. Desbloqueie, logo abaixo, para voltar a usar o link, a senha e o e-mail.</p>}
        <dl className="dados formas">
          {aluno.usuario && <div><dt>Usuário</dt><dd>{aluno.usuario}</dd></div>}
          <div><dt>E-mail</dt><dd>{aluno.email || <span className="suave">{entrou ? 'Não usa e-mail para entrar' : 'O aluno informa ao abrir o link'}</span>}</dd></div>
          <div><dt>Senha</dt><dd><span className="suave">{entrou ? 'Só o aluno sabe' : 'O aluno cria ao abrir o link'}</span></dd></div>
        </dl>
      </section>

      <section>
        <h2>Ações do perfil</h2>
        <ul className="lista acoes-perfil">
          {livre && entrou && aluno.email && !demo && <Acao titulo="Trocar a senha por e-mail" botao={<button type="button" className="btn claro" disabled={enviando} onClick={() => enviar(async () => { avisar(await conta.recuperar(aluno.email) ?? `E-mail enviado para ${aluno.email}. Peça para olhar também no spam.`); })}>Enviar e-mail</button>}>O aluno recebe uma mensagem para escolher outra senha.</Acao>}
          {livre && entrou && ficha && <Acao titulo="Esqueceu a senha" botao={(
            <Confirmar key={ficha.codigo} rotulo="Liberar senha nova" className="btn claro" pergunta={`Liberar uma senha nova para ${nome}? A senha e o link atuais param de funcionar.`} sim="Liberar" disabled={enviando}
              aoConfirmar={() => enviar(async () => { if (await acoes.liberarSenha(ficha.id) !== false) avisar('Pronto. O link novo está no alto desta página: mande para o aluno.'); })} />
          )}>{aluno.email ? 'Para quem também perdeu o e-mail. ' : ''}Sai um link novo para criar outra senha. Atividades e notas continuam.</Acao>}
          {livre && ficha && <Acao titulo="E-mail para entrar" botao={<TrocarEmail key={ficha.codigo} ficha={ficha} aluno={aluno} />}>{aluno.email ? 'Troca o e-mail do login.' : 'O aluno passa a entrar pelo e-mail e pode recuperar a senha sozinho.'} Sai um link novo para ele criar a senha.</Acao>}
          {ficha && <Acao titulo="Nome" botao={<TrocarNome key={ficha.id} ficha={ficha} />}>Corrige o nome que você e o aluno veem.</Acao>}
          <Acao titulo={livre ? 'Bloquear acesso' : 'Desbloquear acesso'} botao={<BotaoBloquear key={`bloquear-${aluno.bloqueado}`} aluno={aluno} nome={nome} />}>{livre ? 'O aluno para de entrar na mesma hora. Nada é apagado.' : 'O aluno volta a entrar, com a mesma senha.'}</Acao>
          {ficha && !ficha.experimental && <Acao titulo="Excluir aluno" botao={(
            <Confirmar rotulo="Excluir" aria-label={`Excluir ${nome}`} pergunta={`Excluir ${nome}? A pessoa deixa de entrar e as aulas saem da agenda. Atividades e notas ficam guardadas, e dá para restaurar.`} sim="Excluir aluno" disabled={enviando}
              aoConfirmar={() => enviar(async () => { concluir('/professor/alunos', { longe: true }); if (await acoes.excluirAluno(ficha.id) !== false) avisar('Aluno excluído. Para trazer de volta, use Restaurar, no fim da tela Alunos.'); })} />
          )}>Sai da sua lista e da agenda. Dá para restaurar depois.</Acao>}
        </ul>
        {!ficha && <p className="suave menor" style={{ marginTop: 14 }}>Esta pessoa entrou pelo link da turma, com a própria conta. O nome e o e-mail de entrada só ela pode mudar. Para ter esse controle, cadastre em “Novo aluno” e mande o link próprio.</p>}
      </section>
    </div>
  );
}

// Guia "Turmas" do aluno: em qual está, e a troca.
export function TurmaDoAluno({ aluno, ficha, grupo }) {
  const { e, acoes, avisar } = useDados();
  const [enviando, enviar] = useEnvio();
  const mudar = (ev) => {
    const novo = ev.target.value;
    enviar(async () => { if (await acoes.mudarGrupo(ficha.id, novo || null) !== false) avisar(novo ? `${ficha.nome} agora está em ${gruposDe(e).find((t) => t.id === novo).nome}.` : `${ficha.nome} ficou sem turma.`); });
  };
  return (
    <div className="estreito form">
      {grupo ? <CartaoTurma turma={grupo} /> : <Vazio titulo="Sem turma">Este aluno tem só aulas individuais.</Vazio>}
      {!ficha ? <p className="suave">{aluno.nome} entrou pelo link desta turma e fica só nela.</p>
        : gruposDe(e).length ? <Campo rotulo={grupo ? 'Trocar de turma' : 'Colocar em uma turma'} filho="select" disabled={enviando} dica="Na turma, o aluno também vê as aulas e atividades dela. O que é só dele continua." value={grupo?.id ?? ''} onChange={mudar}><option value="">Sem turma</option>{gruposDe(e).map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}</Campo>
          : <Link className="btn" style={{ justifySelf: 'start' }} to="/professor/turmas">Criar uma turma</Link>}
    </div>
  );
}

export function AcessoDaTurma({ turma, children }) {
  const { e } = useDados();
  const alunos = alunosDa(e, turma.id);
  const fichas = fichasDe(e);
  return (
    <>
      <section className="bloco">
        <h2>Alunos</h2>
        {alunos.length ? (
          <ul className="lista">
            {alunos.map((a) => {
              const ficha = fichas.find((t) => t.id === a.id);
              return (
                <li key={a.id}>
                  <Avatar nome={a.nome} foto={a.foto} />
                  <div className="meio"><Link to={`/professor/alunos/${a.id}/acesso`}>{a.nome}</Link><p className="suave menor">{ultimoAcesso(a, !ficha || ficha.entrou)}</p></div>
                  {a.bloqueado && <Selo cor="vermelho">Bloqueado</Selo>}
                  <BotaoBloquear key={`${a.bloqueado}`} aluno={a} nome={a.nome} />
                </li>
              );
            })}
          </ul>
        ) : <Vazio titulo="Ninguém entrou ainda">Copie o link da turma, no alto da página, e mande para os alunos.</Vazio>}
      </section>
      <section className="bloco">
        <h2>Esta turma</h2>
        {children}
      </section>
    </>
  );
}
