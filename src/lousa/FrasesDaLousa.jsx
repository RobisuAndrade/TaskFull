// Em Materiais: as frases de apoio que ficam ao lado da lousa. Dá para editar cada uma e escolher se aparece.
import { Link } from 'react-router-dom';
import { Pencil } from 'lucide-react';
import { useEtapa } from '../lib/voltar.jsx';
import { useDados } from '../lib/contexto.jsx';
import { aparece, chaveGuia, guiasCriadas, guiasProntas } from '../lib/guias.js';
import { AbasMateriais } from '../professor/Predefinidas.jsx';
import { Confirmar, Topo } from '../ui/Pecas.jsx';
import { LinhasEsqueleto } from '../ui/Esqueleto.jsx';
import { FormGuia } from './Apoio.jsx';
import { useNo, useUid } from './dados.js';

// Um interruptor pode valer por uma frase ou por todas de um grupo.
export function NaLousa({ chaves, nome, rotulo = 'Aparece na lousa' }) {
  const { e, acoes } = useDados();
  const uid = useUid();
  const ligado = chaves.every((c) => aparece(e.lousaMostra, c));
  return (
    <label className="interruptor">
      <input type="checkbox" role="switch" aria-label={`${rotulo}: ${nome}`} checked={ligado} onChange={() => acoes.gravarNo(Object.fromEntries(chaves.map((c) => [`lousaMostra/${uid}/${c}`, !ligado])), true)} />
      <span>{rotulo}</span>
    </label>
  );
}

function Frase({ id, titulo, texto, chave, editada, form, etapa, children }) {
  if (form === id) return <li><div className="meio"><FormGuia guia={{ id, nome: titulo, texto }} aoFim={etapa.fechar} /></div></li>;
  return (
    <li>
      <div className="meio"><b>{titulo}</b>{editada && <span className="suave menor">Editada por você</span>}<p className="suave menor texto-longo">{texto}</p></div>
      <NaLousa chaves={[chave]} nome={titulo} />
      <div className="fichas">
        <button type="button" className="btn" aria-label={`Editar ${titulo}`} onClick={() => etapa.abrir(id)}><Pencil size={16} aria-hidden="true" />Editar</button>
        <Link className="btn claro" aria-label={`Criar atividade com ${titulo}`} to="/professor/materiais/predefinidas/nova" state={{ frase: { titulo, texto } }}>Criar atividade</Link>
        {children}
      </div>
    </li>
  );
}

export function FrasesDaLousa() {
  const { e, acoes, avisar } = useDados();
  const uid = useUid();
  const { valor, erro } = useNo(`guias/${uid}`);
  const [form, etapa] = useEtapa('frase', null); // 'nova' ou o id da frase que está sendo editada
  const minhas = guiasCriadas(valor);
  const excluir = async (g) => { if (await acoes.gravarNo({ [`guias/${uid}/${g.id}`]: null, [`lousaMostra/${uid}/${chaveGuia(g.id)}`]: null }, true) !== false) avisar('Frase excluída.'); };
  const original = async (p) => { if (await acoes.gravarNo({ [`guias/${uid}/${p.chave}`]: null }, true) !== false) avisar('A frase original voltou.'); };
  const grupo = (id, nome, chaves, itens) => {
    const n = chaves.filter((c) => aparece(e.lousaMostra, c)).length;
    return (
      <details className="cartao grupo-frases" key={id} open={id === 'minhas' || undefined}>
        <summary><b>{nome}</b> <span className="suave menor">{n} de {chaves.length} na lousa</span></summary>
        {chaves.length > 1 && <NaLousa chaves={chaves} nome={nome} rotulo="Mostrar todas na lousa" />}
        <ul className="lista">{itens}</ul>
      </details>
    );
  };
  return (
    <>
      <Topo titulo="Materiais">{form !== 'nova' && <button type="button" className="btn forte" onClick={() => etapa.abrir('nova')}>Nova frase</button>}</Topo>
      <AbasMateriais aba="frases" />
      <p className="suave" style={{ marginBottom: 14 }}>São as frases que ficam ao lado da lousa durante a aula. Edite do seu jeito e desligue as que você não usa.</p>
      {erro ? <p className="erro" role="alert">Não consegui abrir as suas frases. Recarregue a página.</p> : valor === undefined ? <div role="status"><span className="so-leitor">Buscando as suas frases</span><LinhasEsqueleto n={4} /></div> : (
        <div className="form" style={{ gap: 10 }}>
          {form === 'nova' && <div className="cartao"><FormGuia aoFim={etapa.fechar} aoCancelar={etapa.fechar} /></div>}
          {minhas.length > 0 && grupo('minhas', 'Criadas por você', minhas.map((g) => chaveGuia(g.id)), minhas.map((g) => (
            <Frase key={g.id} id={g.id} titulo={g.nome} texto={g.texto} chave={chaveGuia(g.id)} form={form} etapa={etapa}>
              <Confirmar rotulo="Excluir" aria-label={`Excluir ${g.nome}`} pergunta={`Excluir “${g.nome}”? Não dá para desfazer.`} sim="Excluir frase" aoConfirmar={() => excluir(g)} />
            </Frase>
          )))}
          {guiasProntas(e.ajustes.idioma, valor).map((g) => grupo(g.id, g.nome, g.partes.map((p) => p.chave), g.partes.map((p) => (
            <Frase key={p.chave} id={p.chave} {...p} form={form} etapa={etapa}>
              {p.editada && <Confirmar className="btn claro" rotulo="Voltar ao original" aria-label={`Voltar ao original: ${p.titulo}`} pergunta="Trocar o seu texto pelo original? Não dá para desfazer." sim="Voltar ao original" aoConfirmar={() => original(p)} />}
            </Frase>
          ))))}
        </div>
      )}
    </>
  );
}
