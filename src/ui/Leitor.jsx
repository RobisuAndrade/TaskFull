// Mostra um arquivo dentro do site, sem mandar para nenhum serviço de fora.
import { useEffect, useRef, useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { useDados } from '../lib/contexto.jsx';
import { leitorDe } from '../lib/arquivos.js';
import { useTelefone } from './Pecas.jsx';

// Cada leitor é baixado só quando alguém abre aquele tipo de arquivo.
const LEITORES = {
  documento: () => import('../leitor/documento.js').then((m) => m.montar),
  planilha: () => import('../leitor/planilha.js').then((m) => m.montar),
  apresentacao: () => import('../leitor/apresentacao.js').then((m) => m.montar),
  pdf: () => import('../leitor/pdf.js').then((m) => m.montar),
  imagem: () => import('../leitor/simples.js').then((m) => (_, { dados, nome }) => m.imagem(dados, nome)),
  audio: () => import('../leitor/simples.js').then((m) => (_, { dados, nome }) => m.audio(dados, nome)),
  texto: () => import('../leitor/simples.js').then((m) => m.texto),
};

// Os últimos abertos ficam na memória: voltar ao material não gasta a internet nem o limite do banco de novo.
const lidos = new Map();
export async function lerUmaVez(acoes, anexo) {
  const dados = lidos.get(anexo.id) ?? await acoes.lerAnexo(anexo);
  if (!dados) return null;
  lidos.delete(anexo.id);
  lidos.set(anexo.id, dados);
  if (lidos.size > 4) lidos.delete(lidos.keys().next().value);
  return dados;
}

const ZOOMS = [0.5, 0.75, 1, 1.25, 1.5, 2, 3];

export function Leitor({ anexo }) {
  const { acoes, demo } = useDados();
  const telefone = useTelefone();
  const palco = useRef(null);
  const [fase, setFase] = useState('abrindo'); // abrindo, aberto, sem-arquivo, erro
  const [tentativa, setTentativa] = useState(0);
  const [peca, setPeca] = useState(null);
  const [zoom, setZoom] = useState(1);
  const { id, nome } = anexo;
  const tipo = leitorDe(nome);

  useEffect(() => {
    let valendo = true;
    let montada = null;
    setFase('abrindo'); setPeca(null);
    (async () => {
      const [montar, dados] = await Promise.all([LEITORES[tipo](), lerUmaVez(acoes, { id, nome })]);
      if (!valendo) return;
      if (!dados) return setFase('sem-arquivo');
      montada = await montar(Uint8Array.from(atob(dados), (x) => x.charCodeAt(0)), { telefone, palco: palco.current, dados, nome });
      if (!valendo) return montada.fechar?.();
      setPeca(montada); setFase('aberto');
    })().catch((x) => { console.error(x); if (valendo) setFase('erro'); });
    return () => { valendo = false; montada?.fechar?.(); };
  }, [acoes, id, nome, tipo, telefone, tentativa]);

  // 100% é o documento inteiro na largura da tela.
  useEffect(() => {
    if (!peca) return;
    const { no, largura, preencher, aoMudarEscala } = peca;
    palco.current.replaceChildren(no);
    if (peca.semZoom) return;
    const ajustar = () => {
      if (!palco.current) return; // a tela já fechou
      const espaco = palco.current.clientWidth - 2 * parseFloat(getComputedStyle(palco.current).paddingLeft);
      if (espaco <= 0) return;
      const cabe = largura ? espaco / largura : 1;
      const escala = (preencher ? cabe : Math.min(1, cabe)) * zoom;
      no.style.zoom = escala;
      no.style.width = largura ? `${largura}px` : tipo === 'planilha' ? 'max-content' : `${espaco / zoom}px`;
      aoMudarEscala?.(escala);
    };
    ajustar();
    const vigia = new ResizeObserver(ajustar);
    vigia.observe(palco.current);
    return () => vigia.disconnect();
  }, [peca, zoom, tipo]);

  const passo = (n) => setZoom((z) => ZOOMS[Math.max(0, Math.min(ZOOMS.length - 1, ZOOMS.indexOf(z) + n))]);
  return (
    <div className={`leitor de-${tipo}`}>
      {fase === 'aberto' && !peca?.semZoom && (
        <div className="leitor-zoom" role="group" aria-label="Tamanho">
          <button type="button" className="btn claro quadrado" aria-label="Diminuir" disabled={zoom === ZOOMS[0]} onClick={() => passo(-1)}><Minus size={18} /></button>
          <span className="numeros" aria-live="polite">{zoom * 100}%</span>
          <button type="button" className="btn claro quadrado" aria-label="Aumentar" disabled={zoom === ZOOMS.at(-1)} onClick={() => passo(1)}><Plus size={18} /></button>
        </div>
      )}
      {fase === 'abrindo' && <div className="leitor-abrindo" role="status"><p className="suave menor">Trazendo “{nome}” e montando as páginas…</p><i className="osso" /><i className="osso" /><i className="osso" /><i className="osso" /></div>}
      {fase === 'sem-arquivo' && <p className="leitor-recado" role="alert">{demo ? 'Na demonstração, este arquivo é só um exemplo, sem conteúdo.' : 'O arquivo não abriu.'} {!demo && <button type="button" className="link" onClick={() => setTentativa((n) => n + 1)}>Tentar de novo</button>}</p>}
      {fase === 'erro' && <p className="leitor-recado" role="alert">Não consegui mostrar este arquivo aqui. Ele pode ter senha ou estar com defeito. Use Baixar para abrir no seu aparelho.</p>}
      <div className="leitor-palco" ref={palco} hidden={fase !== 'aberto'} tabIndex={0} role="region" aria-label={`Conteúdo de ${nome}`} />
      {peca?.guias?.length > 0 && <Guias guias={peca.guias} />}
    </div>
  );
}

// As abas da planilha, embaixo, como no Excel.
function Guias({ guias }) {
  const barra = useRef(null);
  useEffect(() => { barra.current.replaceChildren(...guias); }, [guias]);
  return <div className="leitor-abas" role="group" aria-label="Abas da planilha" ref={barra} />;
}
