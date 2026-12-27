// Em Atividades predefinidas: as frases que já vêm na lousa, com o botão para aparecer ou não.
import { Link } from 'react-router-dom';
import { useEtapa } from '../lib/voltar.jsx';
import { useDados } from '../lib/contexto.jsx';
import { aparece, chaveGuia, guiasProntas } from '../lib/guias.js';
import { Confirmar } from '../ui/Pecas.jsx';
import { FormGuia } from './Apoio.jsx';
import { useNo, useUid } from './dados.js';

// Um interruptor pode valer por uma frase ou por todas de um grupo.
export function NaLousa({ chaves, nome, rotulo = 'Aparece na lousa' }) {
  const { e, acoes } = useDados();
  const uid = useUid();
  const ligado = chaves.every((c) => aparece(e.lousaMostra, c));
  return (
    <label className="interruptor">
      <input type="checkbox" role="switch" aria-label={`${rotulo}: ${nome}`} checked={ligado} onChange={() => acoes.gravarNo(Object.fromEntries(chaves.map((c) => [`lousaMostra/${uid}/${c}`, !ligado])))} />
      <span>{rotulo}</span>
    </label>
  );
}

const Frase = ({ titulo, texto, chave, children }) => (
  <li>
    <div className="meio"><b>{titulo}</b><p className="suave menor texto-longo">{texto}</p></div>
    <NaLousa chaves={[chave]} nome={titulo} />
    <div className="fichas"><Link className="btn claro" aria-label={`Criar atividade com ${titulo}`} to="/professor/materiais/predefinidas/nova" state={{ frase: { titulo, texto } }}>Criar atividade</Link>{children}</div>
  </li>
);

export function FrasesDaLousa() {
  const { e, acoes, avisar } = useDados();
  const uid = useUid();
  const { valor } = useNo(`guias/${uid}`);
  const [form, etapa] = useEtapa('frase', null); // 'nova' ou o id da frase que está sendo editada
  const minhas = Object.entries(valor ?? {}).map(([id, g]) => ({ id, ...g }));
  const excluir = async (g) => { if (await acoes.gravarNo({ [`guias/${uid}/${g.id}`]: null, [`lousaMostra/${uid}/${chaveGuia(g.id)}`]: null }) !== false) avisar('Frase excluída.'); };
  const grupo = (id, nome, chaves, itens) => {
    const n = chaves.filter((c) => aparece(e.lousaMostra, c)).length;
    return (
      <details className="cartao grupo-frases" key={id}>
        <summary><b>{nome}</b> <span className="suave menor">{n} de {chaves.length} na lousa</span></summary>
        {chaves.length > 1 && <NaLousa chaves={chaves} nome={nome} rotulo="Mostrar todas na lousa" />}
        <ul className="lista">{itens}</ul>
      </details>
    );
  };
  return (
    <section className="bloco" style={{ marginTop: 36 }}>
      <div className="linha-titulo"><h2>Frases da lousa</h2>{form !== 'nova' && <button type="button" className="btn" onClick={() => etapa.abrir('nova')}>Nova frase</button>}</div>
      <p className="suave" style={{ marginBottom: 14 }}>São as guias que ficam ao lado da lousa. Desligue as que você não usa.</p>
      <div className="form" style={{ gap: 10 }}>
        {form === 'nova' && <div className="cartao"><FormGuia aoFim={etapa.fechar} aoCancelar={etapa.fechar} /></div>}
        {minhas.length > 0 && grupo('minhas', 'Criadas por você', minhas.map((g) => chaveGuia(g.id)), minhas.map((g) => (form === g.id
          ? <li key={g.id}><div className="meio"><FormGuia guia={g} aoFim={etapa.fechar} /></div></li>
          : (
            <Frase key={g.id} titulo={g.nome} texto={g.texto} chave={chaveGuia(g.id)}>
              <button type="button" className="btn claro" aria-label={`Editar ${g.nome}`} onClick={() => etapa.abrir(g.id)}>Editar</button>
              <Confirmar rotulo="Excluir" aria-label={`Excluir ${g.nome}`} pergunta={`Excluir “${g.nome}”? Não dá para desfazer.`} sim="Excluir frase" aoConfirmar={() => excluir(g)} />
            </Frase>
          ))))}
        {guiasProntas(e.ajustes.idioma).map((g) => grupo(g.id, g.nome, g.partes.map((p) => p.chave), g.partes.map((p) => <Frase key={p.chave} {...p} />)))}
      </div>
    </section>
  );
}
