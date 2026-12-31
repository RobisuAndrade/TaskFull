// O aluno vê a lousa que o professor usou com ele, separada pelo dia da aula. Só para ler.
import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Minus, Plus } from 'lucide-react';
import { useDados } from '../lib/contexto.jsx';
import { anotacoes, CORES_LOUSA, fundo, LARGURA, TAMANHOS } from '../lib/lousa.js';
import { diaLongo } from '../lib/datas.js';
import { NaoAchei, Topo } from '../ui/Pecas.jsx';
import { Traco } from './Quadro.jsx';
import { useLousasDoAluno, useNo } from './dados.js';
import './lousa.css';

export function LousasDasAulas({ turmas, lousas }) {
  if (!lousas.length) return null;
  return (
    <section className="bloco">
      <h2>Lousas das aulas</h2>
      <ul className="cartoes-material">
        {lousas.map((l) => {
          const texto = anotacoes(l);
          return (
            <li className="cartao-material" key={`${l.turma.id}/${l.id}`}>
              <div className="capa" data-tipo="Texto" aria-hidden="true"><span className="capa-folha escrita">{texto.slice(0, 260)}</span></div>
              <div className="cartao-material-texto">
                <h3><Link to={`/aluno/materiais/lousa/${l.turma.id}/${l.id}`}>{diaLongo(l.criadaEm)}</Link></h3>
                {l.titulo && <p className="descricao">{l.titulo}</p>}
                <p className="suave menor">{turmas.length > 1 ? `Lousa · ${l.turma.nome}` : 'Lousa'}</p>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Folha({ textos, desenhos, idioma }) {
  const caixa = useRef();
  const [cabe, setCabe] = useState(null);
  const [zoom, setZoom] = useState(null); // null: cabe na tela
  useEffect(() => {
    // No telefone a letra ficaria miúda: a lousa abre maior que a tela e dá para arrastar.
    const o = new ResizeObserver(([x]) => setCabe(Math.min(1.2, Math.max(0.5, x.contentRect.width / LARGURA))));
    o.observe(caixa.current);
    return () => o.disconnect();
  }, []);
  const z = zoom ?? cabe ?? 1;
  const mudar = (n) => setZoom(Math.min(2.4, Math.max(0.2, Math.round((z + n) * 10) / 10)));
  const altura = Math.max(400, fundo(textos, desenhos) + 80);
  const lista = Object.entries(textos ?? {}).sort(([, a], [, b]) => a.y - b.y || a.x - b.x);
  const desenhados = Object.entries(desenhos ?? {});
  return (
    <>
      <div className="lousa-grupo lousa-zoom-lida" role="group" aria-label="Tamanho da lousa">
        <button type="button" aria-label="Diminuir" title="Diminuir" onClick={() => mudar(-0.2)}><Minus size={20} /></button>
        <button type="button" className="numeros" aria-label="Voltar ao tamanho da tela" title="Voltar ao tamanho da tela" onClick={() => setZoom(null)}>{Math.round(z * 100)}%</button>
        <button type="button" aria-label="Aumentar" title="Aumentar" onClick={() => mudar(0.2)}><Plus size={20} /></button>
      </div>
      <div className="lousa-lida" ref={caixa} tabIndex={0} role="region" aria-label="Lousa da aula">
        <div style={{ width: LARGURA * z, height: altura * z, overflow: 'hidden' }}>
          <div className="lousa-folha-branca" style={{ width: LARGURA, height: altura, transform: `scale(${z})` }}>
            {desenhados.filter(([, d]) => d.tipo === 'imagem').map(([id, d]) => <img key={id} className="peca" src={d.src} alt="Imagem da aula" style={{ left: d.x, top: d.y, width: d.w, height: d.h }} />)}
            {lista.map(([id, t]) => <p key={id} lang={idioma} className="peca lousa-texto" style={{ left: t.x, top: t.y, maxWidth: LARGURA - t.x, fontSize: TAMANHOS[t.tam] ?? TAMANHOS.m, color: CORES_LOUSA[t.cor] ?? CORES_LOUSA.tinta }}>{t.texto}</p>)}
            <svg className="lousa-desenho" width={LARGURA} height={altura} aria-hidden="true">{desenhados.map(([id, d]) => d.tipo !== 'imagem' && <Traco key={id} tipo={d.tipo} cor={d.cor} pontos={d.pontos} />)}</svg>
          </div>
        </div>
      </div>
    </>
  );
}

function Aberta({ lousa, varias }) {
  const { e } = useDados();
  const { valor: desenhos, erro } = useNo(`lousasDesenhos/${lousa.turma.id}/${lousa.id}`);
  return (
    <>
      <Topo titulo={diaLongo(lousa.criadaEm)} sub={[lousa.titulo, varias && lousa.turma.nome].filter(Boolean).join(' · ') || 'Lousa da aula'} voltar="/aluno/materiais" />
      {erro && <p className="erro" role="alert">Não consegui abrir os desenhos e imagens desta lousa.</p>}
      {desenhos === undefined && !erro ? <div role="status"><p className="suave menor" style={{ marginBottom: 10 }}>Buscando os textos e desenhos da aula…</p><i className="osso" style={{ height: 'min(56vw, 480px)', borderRadius: 14 }} aria-hidden="true" /></div> : <Folha textos={lousa.textos} desenhos={desenhos} idioma={e.ajustes.idioma} />}
    </>
  );
}

export function LousaDoAluno({ turmas }) {
  const { turmaId, lousaId } = useParams();
  const { lousas, carregando } = useLousasDoAluno(turmas);
  const lousa = lousas.find((l) => l.id === lousaId && l.turma.id === turmaId);
  if (!lousa) return carregando ? <div role="status"><span className="so-leitor">Abrindo a lousa</span><i className="osso" style={{ height: 'min(56vw, 480px)', borderRadius: 14 }} aria-hidden="true" /></div> : <NaoAchei para="/aluno/materiais" />;
  return <Aberta key={lousa.id} lousa={lousa} varias={turmas.length > 1} />;
}
