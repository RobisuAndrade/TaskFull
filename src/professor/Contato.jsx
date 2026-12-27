import { useState } from 'react';
import { useDados } from '../lib/contexto.jsx';
import { emailValido, lerTelefone, mostrarTelefone } from '../lib/folgas.js';
import { Campo, useEnvio } from '../ui/Pecas.jsx';

export const contatoDe = (e, aluno) => { const c = e.contatos[aluno.id]; return { telefone: c?.telefone ?? '', email: c?.email || aluno.email || '' }; };
export const ERRO_TELEFONE = 'Escreva com o DDD, como (11) 91234-5678. De outro país, comece com +.';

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
    const email = f.email.trim();
    const x = {};
    if (f.telefone.trim() && !telefone) x.telefone = ERRO_TELEFONE;
    if (email && !emailValido(email)) x.email = 'Confira o e-mail. Ele precisa ter @ e o final, como .com';
    setErros(x);
    if (Object.keys(x).length) return;
    enviar(async () => { if (await acoes.salvarContato(aluno.id, { telefone: telefone ?? '', email }) !== false) { avisar('Contato salvo.'); aoFechar(); } });
  };
  return (
    <form className="form" style={{ gap: 12, flexBasis: '100%' }} noValidate onSubmit={salvar}>
      <Campo rotulo="WhatsApp (opcional)" type="tel" autoFocus maxLength={24} value={f.telefone} erro={erros.telefone} dica="Com o DDD. Só você vê." onChange={muda('telefone')} />
      <Campo rotulo="E-mail (opcional)" type="email" maxLength={120} value={f.email} erro={erros.email} onChange={muda('email')} />
      <div className="fichas"><button className="btn forte" disabled={enviando}>Salvar contato</button><button type="button" className="btn claro" onClick={aoFechar}>Cancelar</button></div>
    </form>
  );
}

export function CartaoContato({ aluno }) {
  const { e } = useDados();
  const [aberto, setAberto] = useState(false);
  const { telefone, email } = contatoDe(e, aluno);
  return (
    <section className="cartao">
      <h2 style={{ marginBottom: 6 }}>Contato</h2>
      {aberto ? <FormContato aluno={aluno} aoFechar={() => setAberto(false)} /> : (
        <>
          {telefone && <p>WhatsApp: {mostrarTelefone(telefone)}</p>}
          {email && <p style={{ overflowWrap: 'anywhere' }}>{email}</p>}
          {!telefone && !email && <p>Guarde o WhatsApp ou o e-mail para avisar quando não tiver aula.</p>}
          <button type="button" className="btn claro" style={{ marginTop: 12 }} onClick={() => setAberto(true)}>{telefone || email ? 'Mudar contato' : 'Adicionar contato'}</button>
        </>
      )}
    </section>
  );
}
