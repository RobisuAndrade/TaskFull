import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail } from 'lucide-react';
import { useDados } from '../lib/contexto.jsx';
import { arrumarEmail, arrumarTelefone, conferirEmail, conferirTelefone, sugerirEmail } from '../lib/campos.js';
import { contatoDe, lerTelefone, linkEmail, linkWhats, mostrarTelefone } from '../lib/folgas.js';
import { Campo, useEnvio, useTelefone } from '../ui/Pecas.jsx';
import { IconeWhats } from '../ui/IconeWhats.jsx';

export { contatoDe };

// Telefone e e-mail que só o professor vê, para avisar o aluno fora do site.
export function FormContato({ aluno, aoFechar }) {
  const { e, acoes, avisar } = useDados();
  const [enviando, enviar] = useEnvio();
  const antes = contatoDe(e, aluno);
  const [f, setF] = useState({ telefone: antes.telefone && mostrarTelefone(antes.telefone), email: antes.email });
  const [erros, setErros] = useState({});
  const muda = (k) => (ev) => { setF({ ...f, [k]: ev.target.value }); setErros({}); };
  const salvar = (ev) => {
    ev.preventDefault();
    const telefone = lerTelefone(f.telefone);
    const email = aluno.email ? f.email : arrumarEmail(f.email);
    const x = { telefone: conferirTelefone(f.telefone), email: aluno.email ? '' : conferirEmail(email) };
    setErros(x);
    if (x.telefone || x.email) return;
    enviar(async () => { if (await acoes.salvarContato(aluno.id, { telefone: telefone ?? '', email }) !== false) { avisar('Contato salvo.'); aoFechar?.(); } });
  };
  return (
    <form className="form" style={{ gap: 12, flexBasis: '100%' }} noValidate onSubmit={salvar}>
      <Campo rotulo="WhatsApp" type="tel" placeholder="(11) 91234-5678" autoFocus={Boolean(aoFechar)} maxLength={60} arrumar={arrumarTelefone} validar={conferirTelefone} value={f.telefone} erro={erros.telefone} dica="Com o DDD." onChange={muda('telefone')} />
      {aluno.email ? <p className="menor" style={{ overflowWrap: 'anywhere' }}>E-mail que o aluno informou: <b>{aluno.email}</b></p>
        : <Campo rotulo="E-mail de contato" type="email" placeholder="nome@exemplo.com" maxLength={120} arrumar={arrumarEmail} validar={conferirEmail} sugerir={sugerirEmail} value={f.email} erro={erros.email} onChange={muda('email')} />}
      <div className="fichas"><button className="btn forte" disabled={enviando}>Salvar contato</button>{aoFechar && <button type="button" className="btn claro" onClick={aoFechar}>Cancelar</button>}</div>
    </form>
  );
}

// Na página do aluno os campos ficam sempre abertos, para a professora completar o que ele não colocou.
export function CartaoContato({ aluno, ficha }) {
  const { e } = useDados();
  const noTelefone = useTelefone();
  const { telefone, email } = contatoDe(e, aluno);
  return (
    <>
      {(telefone || email) && (
        <div className="fichas">
          {telefone && <a className="btn whats" href={linkWhats(telefone, '')} target="_blank" rel="noopener noreferrer"><IconeWhats />Abrir WhatsApp</a>}
          {email && <a className="btn" href={linkEmail(email, '', '', noTelefone)} target="_blank" rel="noopener noreferrer"><Mail size={20} aria-hidden="true" />Escrever e-mail</a>}
        </div>
      )}
      <section className="cartao">
        <h2>Contato</h2>
        <p className="suave menor" style={{ margin: '4px 0 14px' }}>Você pode colocar ou corrigir, mesmo que o aluno não tenha preenchido. Só você vê.</p>
        <FormContato aluno={aluno} />
        <p className="suave menor" style={{ marginTop: 14 }}>{aluno.email ? 'Vale o e-mail que o aluno usa para entrar.' : ficha && !ficha.entrou ? 'O e-mail já aparece no cadastro do aluno. Se ele informar outro, vale o dele.' : 'Este e-mail é só para você falar com o aluno.'} {ficha?.entrou && <>Para mudar o e-mail de entrar, use a guia <Link to={`/professor/alunos/${ficha.id}/acesso`}>Acesso</Link>.</>}</p>
      </section>
    </>
  );
}
