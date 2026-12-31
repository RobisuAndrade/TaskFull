import { useState } from 'react';
import { useDados } from '../lib/contexto.jsx';
import { quando } from '../lib/datas.js';
import { Campo, Selo, Topo, Vazio, useEnvio } from '../ui/Pecas.jsx';
import { CopiarLink } from '../ui/CopiarLink.jsx';
import { Pedidos } from './Admin.jsx';

const SITUACAO = { aberto: ['sol', 'Esperando'], usado: ['verde', 'Usado'], vencido: ['', 'Venceu'] };
const soNestePc = /^(localhost|127\.|\[::1\])/.test(window.location.hostname);

function ItemConvite({ convite }) {
  const { acoes, avisar } = useDados();
  const [enviando, enviar] = useEnvio();
  const [cor, texto] = SITUACAO[convite.situacao];
  const apagar = () => enviar(async () => { if (await acoes.apagarConvite(convite.id)) avisar(convite.situacao === 'aberto' ? 'Link cancelado. Ele não abre mais.' : 'Link tirado da lista.'); });
  const detalhe = { aberto: `Vale até ${quando(convite.expiraEm).replace(/^em /, '')}`, usado: `${convite.professor ?? 'Um professor'} entrou ${quando(convite.usadoEm)}`, vencido: `Venceu ${quando(convite.expiraEm)}` }[convite.situacao];
  return (
    <li>
      <div className="meio"><b>{convite.para || 'Link sem nome'}</b><span className="suave menor">{detalhe}</span></div>
      <Selo cor={cor}>{texto}</Selo>
      <div className="acesso">
        <button type="button" className="btn claro" disabled={enviando} onClick={apagar}>{convite.situacao === 'aberto' ? 'Cancelar' : 'Tirar da lista'}</button>
        {convite.situacao === 'aberto' && <CopiarLink caminho={`/convite/${convite.id}`} rotulo="Copiar link" copiado="Link copiado. Mande só para esse professor." />}
      </div>
    </li>
  );
}

export function ContasAdmin() {
  const { admin, acoes, avisar } = useDados();
  const [para, setPara] = useState('');
  const [enviando, enviar] = useEnvio();
  const gerar = (ev) => {
    ev.preventDefault();
    enviar(async () => {
      if (!await acoes.gerarConvite(para.trim())) return;
      setPara('');
      avisar('Link criado. Copie na lista abaixo.');
    });
  };
  return (
    <>
      <Topo titulo="Contas novas" />
      <Pedidos sempre />
      <section className="bloco">
        <h2>Convidar um professor</h2>
        <form className="cartao form" onSubmit={gerar}>
          <p>Quem abre o link cria a própria conta e já entra como professor, sem esperar liberação. Cada link serve para uma pessoa só e vale 7 dias.</p>
          <Campo rotulo="Para quem é? (opcional)" maxLength={40} dica="Não aparece para a pessoa. Ajuda você a lembrar para quem mandou." value={para} onChange={(ev) => setPara(ev.target.value)} />
          <button className="btn forte" style={{ justifySelf: 'start' }} disabled={enviando}>{enviando ? 'Gerando o link…' : 'Gerar link'}</button>
          {soNestePc && <p className="recado">Você está no localhost: os links daqui só abrem neste computador. Para mandar a um professor, gere pelo site publicado.</p>}
        </form>
      </section>
      <section className="bloco">
        <h2>Links criados</h2>
        {admin.convites.length ? <ul className="lista">{admin.convites.map((c) => <ItemConvite key={c.id} convite={c} />)}</ul> : <Vazio titulo="Nenhum link criado" />}
      </section>
    </>
  );
}
