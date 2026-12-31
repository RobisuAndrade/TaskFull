import { useEffect, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { useEtapa } from './lib/voltar.jsx';
import { useDados } from './lib/contexto.jsx';
import { FormConta, Moldura, pegarEntrando } from './EntradaReal.jsx';
import { Campo, Carregando, useEnvio } from './ui/Pecas.jsx';

const PASSOS = [{ nome: 'Abrindo o convite', pronto: true }, { nome: 'Conferindo se ele ainda vale', pronto: false }];

// Link que o administrador manda: quem cria a conta por aqui já entra como professor.
export function ConviteProfessor() {
  const { fase, usuario, conta, avisar } = useDados();
  const { codigo } = useParams();
  const [vale, setVale] = useState(undefined);
  const [erroLer, setErroLer] = useState(false);
  const [jaTem, etapa] = useEtapa('entrar', false);
  const [nome, setNome] = useState('');
  const [erro, setErro] = useState('');
  const [enviando, enviar] = useEnvio();

  useEffect(() => {
    let aqui = true;
    conta.conviteProfessorVale(codigo).then((v) => aqui && setVale(v), () => aqui && setErroLer(true));
    return () => { aqui = false; };
  }, [codigo, conta]);

  const usar = (n) => enviar(async () => {
    const x = await conta.usarConviteProfessor(codigo, n);
    if (x) setErro(x);
    else avisar('Pronto, sua conta de professor está liberada.');
  });
  // Quem acabou de criar a conta por aqui entra direto, sem um segundo botão.
  useEffect(() => {
    if (fase !== 'semTurma' || !vale) return;
    const n = pegarEntrando(codigo);
    if (!n) return;
    setNome(n);
    usar(n);
  }, [fase, vale, codigo]);

  if (fase === 'professor') return <Navigate to="/professor" replace />;
  if (erroLer) return <Moldura faixa={<h1>Não consegui abrir o convite</h1>}><p>Confira a internet e recarregue a página.</p></Moldura>;
  if (vale === undefined) return <Carregando passos={PASSOS} />;
  if (!vale) return <Moldura faixa={<h1>Este convite não vale mais</h1>}><p>Ele já foi usado, venceu ou foi cancelado. Peça um link novo para quem cuida do site.</p><Link className="link" to="/entrar">Já tenho conta</Link></Moldura>;

  const faixa = <><h1>Crie sua conta de professor</h1><p style={{ marginTop: 12 }}>Você foi convidado para dar aulas aqui.</p></>;
  if (fase === 'admin' || fase === 'aluno') {
    return (
      <Moldura faixa={faixa}>
        <p>{fase === 'admin' ? 'Você está na conta de administrador. Para testar o convite, abra este link em uma janela anônima.' : 'Você está em uma conta de aluno. Saia e crie outra, com outro e-mail, para ser professor.'}</p>
        {fase === 'admin' ? <Link className="btn cheio" style={{ marginTop: 16 }} to="/admin">Ir para o painel</Link> : <button type="button" className="btn cheio" style={{ marginTop: 16 }} onClick={conta.sair}>Sair desta conta</button>}
      </Moldura>
    );
  }
  if (fase === 'semTurma') {
    const mandar = (ev) => {
      ev.preventDefault();
      const n = (nome || usuario.displayName || '').trim();
      if (n) usar(n); else setErro('Escreva seu nome.');
    };
    return (
      <Moldura faixa={faixa}>
        <form className="form" noValidate onSubmit={mandar}>
          <Campo rotulo="Seu nome" autoComplete="name" maxLength={40} value={nome} placeholder={usuario.displayName ?? ''} erro={erro} onChange={(ev) => { setNome(ev.target.value); setErro(''); }} />
          <button className="btn forte cheio" disabled={enviando}>{enviando ? 'Liberando a sua conta…' : 'Entrar como professor'}</button>
          <p className="suave menor">Você está usando {usuario.email}. <button type="button" className="link" onClick={conta.sair}>Trocar de conta</button></p>
        </form>
      </Moldura>
    );
  }
  return (
    <Moldura faixa={faixa}>
      {jaTem ? <FormConta key="entrar" botao="Entrar" /> : <FormConta key="criar" novo codigo={codigo} botao="Criar conta e entrar" />}
      <p style={{ marginTop: 14, textAlign: 'center' }}><button type="button" className="link" onClick={() => (jaTem ? etapa.fechar() : etapa.abrir())}>{jaTem ? 'Ainda não tenho conta' : 'Já tenho conta'}</button></p>
    </Moldura>
  );
}
