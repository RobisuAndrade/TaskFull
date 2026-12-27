import { useState } from 'react';
import { Mail, MessageCircle } from 'lucide-react';
import { useDados } from '../lib/contexto.jsx';
import { useEtapa, useVoltar } from '../lib/voltar.jsx';
import { alunosDa, fichasDe, gruposDe } from '../lib/consultas.js';
import { emailValido, linkEmail, linkWhats } from '../lib/folgas.js';
import { quando } from '../lib/datas.js';
import { Avatar, Campo, Confirmar, Selo, Vazio, useEnvio, useTelefone } from '../ui/Pecas.jsx';
import { CopiarLink, enderecoDoSite } from '../ui/CopiarLink.jsx';
import { contatoDe } from './Contato.jsx';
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

// O Firebase só deixa cada pessoa mudar o próprio login. Por isso o e-mail novo vai em um link novo, e o acesso antigo para.
function TrocarEmail({ ficha, aluno }) {
  const { acoes, avisar } = useDados();
  const [aberto, etapa] = useEtapa('email', false);
  const [enviando, enviar] = useEnvio();
  const [email, setEmail] = useState('');
  const [erro, setErro] = useState('');
  if (!aberto) return <button type="button" className="btn claro" onClick={() => etapa.abrir()}>{aluno.email ? 'Mudar o e-mail de entrada' : 'Pôr um e-mail para entrar'}</button>;
  const salvar = (ev) => {
    ev.preventDefault();
    const novo = email.trim().toLowerCase();
    if (!emailValido(novo) || novo.endsWith('@taskfull.local')) return setErro('Confira o e-mail. Ele precisa ter @ e o final, como .com');
    if (novo === aluno.email.toLowerCase()) return setErro('Este já é o e-mail de entrada.');
    enviar(async () => {
      if (await acoes.liberarSenha(ficha.id, novo) === false) return;
      etapa.fechar();
      avisar(`Pronto. Agora mande o link novo para ${ficha.nome.split(' ')[0]}.`);
    });
  };
  return (
    <form className="form" style={{ gap: 12 }} noValidate onSubmit={salvar}>
      <Campo rotulo="E-mail novo" type="email" autoFocus maxLength={120} value={email} erro={erro} onChange={(ev) => { setEmail(ev.target.value); setErro(''); }} />
      <p className="suave menor">Por segurança, só o próprio aluno pode trocar o login. O site cria um link novo com este e-mail, e {ficha.nome.split(' ')[0]} abre e escolhe a senha. A entrada antiga para de funcionar. Atividades e notas continuam.</p>
      <div className="fichas"><button className="btn forte" disabled={enviando}>Mudar e gerar link</button><button type="button" className="btn claro" onClick={etapa.fechar}>Cancelar</button></div>
    </form>
  );
}

function MandarLink({ ficha, aluno }) {
  const { e } = useDados();
  const noTelefone = useTelefone();
  const { telefone, email } = contatoDe(e, aluno);
  const texto = `Oi, ${ficha.nome.split(' ')[0]}! Aqui é ${e.ajustes.comoChamam}. Este é o seu link para entrar no site das aulas e criar a sua senha:\n${enderecoDoSite}/acesso/${ficha.codigo}`;
  return (
    <div className="fichas">
      <LinkDoAluno key={ficha.codigo} ficha={ficha} className="btn forte" />
      {telefone && <a className="btn" href={linkWhats(telefone, texto)} target="_blank" rel="noopener noreferrer"><MessageCircle size={18} aria-hidden="true" />Mandar no WhatsApp</a>}
      {email && <a className="btn" href={linkEmail(email, 'Seu link de acesso', texto, noTelefone)} target="_blank" rel="noopener noreferrer"><Mail size={18} aria-hidden="true" />Mandar por e-mail</a>}
    </div>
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
      {!ficha.experimental && <Confirmar rotulo="Excluir aluno" pergunta={`Excluir ${ficha.nome}? A pessoa deixa de entrar e as aulas saem da agenda. Atividades e notas ficam guardadas, e dá para restaurar.`} sim="Excluir aluno" disabled={enviando}
        aoConfirmar={() => enviar(async () => { concluir('/professor/alunos', { longe: true }); if (await acoes.excluirAluno(ficha.id) !== false) avisar('Aluno excluído. Para trazer de volta, use Restaurar, no fim da tela Alunos.'); })} />}
    </div>
  );
}

function Senha({ ficha, aluno }) {
  const { acoes, avisar, conta, demo } = useDados();
  const [enviando, enviar] = useEnvio();
  return (
    <>
      {aluno.email && !demo && <button type="button" className="btn" disabled={enviando} onClick={() => enviar(async () => { avisar(await conta.recuperar(aluno.email) ?? `E-mail enviado para ${aluno.email}. Peça para olhar também no spam.`); })}>Enviar e-mail para trocar a senha</button>}
      {ficha && (
        <Confirmar key={ficha.codigo} rotulo={aluno.email ? 'Perdeu o e-mail também' : 'Esqueceu a senha'} className="btn claro" pergunta={`Liberar uma senha nova para ${ficha.nome}? A senha e o link atuais param de funcionar. Atividades e notas continuam.`} sim="Liberar" disabled={enviando}
          aoConfirmar={() => enviar(async () => { if (await acoes.liberarSenha(ficha.id) !== false) avisar('Pronto. Mande o link novo para o aluno criar outra senha.'); })} />
      )}
    </>
  );
}

// ficha: só de quem foi cadastrado. Quem entrou pelo link da turma tem conta própria, com e-mail.
export function AcessoDoAluno({ aluno, ficha, grupo }) {
  const { e, acoes, avisar } = useDados();
  const [enviando, enviar] = useEnvio();
  const entrou = ficha ? ficha.entrou : true;
  const mudarGrupo = (ev) => {
    const novo = ev.target.value;
    enviar(async () => { if (await acoes.mudarGrupo(ficha.id, novo || null) !== false) avisar(novo ? `${ficha.nome} agora está em ${gruposDe(e).find((t) => t.id === novo).nome}.` : `${ficha.nome} ficou sem turma.`); });
  };
  return (
    <div className="estreito">
      <section className="bloco">
        <div className="linha-titulo"><h2>Entrada no site</h2>{aluno.bloqueado ? <Selo cor="vermelho">Bloqueado</Selo> : entrou ? <Selo cor="verde">Liberado</Selo> : <Selo cor="sol">Ainda não entrou</Selo>}</div>
        <dl className="dados">
          {entrou && <div><dt>Último acesso</dt><dd>{aluno.ultimoAcesso ? quando(aluno.ultimoAcesso) : 'ainda sem registro'}</dd></div>}
          {entrou && (aluno.usuario || aluno.email) && <div><dt>Entra com</dt><dd>{aluno.usuario || aluno.email}</dd></div>}
          {!entrou && <div><dt>Falta</dt><dd>abrir o link e criar a senha</dd></div>}
        </dl>
        <div className="form acesso-acoes">
          {!aluno.bloqueado && ficha && !entrou && <MandarLink ficha={ficha} aluno={aluno} />}
          {!aluno.bloqueado && entrou && <Senha ficha={ficha} aluno={aluno} />}
          {!aluno.bloqueado && ficha && <TrocarEmail key={ficha.codigo} ficha={ficha} aluno={aluno} />}
          <BotaoBloquear key={`bloquear-${aluno.bloqueado}`} aluno={aluno} nome={ficha?.nome ?? aluno.nome} />
          {aluno.bloqueado && <p className="suave menor">Para trocar a senha ou o e-mail, desbloqueie primeiro.</p>}
        </div>
      </section>
      {ficha ? (
        <section className="bloco">
          <h2>Cadastro</h2>
          <div className="form">
            {!ficha.experimental && <Campo rotulo="Turma" filho="select" disabled={enviando} dica="Na turma, o aluno também vê as aulas e atividades dela." value={grupo?.id ?? ''} onChange={mudarGrupo}><option value="">Sem turma</option>{gruposDe(e).map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}</Campo>}
            <AcoesAluno key={ficha.id} ficha={ficha} />
          </div>
        </section>
      ) : <p className="suave" style={{ marginTop: 28 }}>Esta pessoa entrou pelo link da turma, com a própria conta. O nome e o e-mail de entrada só ela pode mudar. Para ter esse controle, cadastre em “Novo aluno” e mande o link próprio.</p>}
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
