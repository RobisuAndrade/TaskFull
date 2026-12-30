// A folha da lousa: textos e imagens embaixo, desenhos por cima.
import { memo, useEffect, useRef, useState } from 'react';
import { ALargeSmall, Grip, Minus, Plus, Search, Trash2 } from 'lucide-react';
import { ALTURA_MAX, CORES_LOUSA, curva, dentro, encosta, escreverPontos, fundo, LARGURA, lerPontos, MARCA_TEXTO, novoIdLousa, TAMANHOS } from '../lib/lousa.js';
import { abrirGoogle } from './Apoio.jsx';

export const ESPESSURA = { caneta: 4, marca: 26 };
const PROXIMO = { p: 'm', m: 'g', g: 'p' };
const MAX_PONTOS = 1500; // um traço enorme vira dois, para caber no limite do banco

export const Traco = memo(function Traco({ tipo, cor, pontos }) {
  return <path d={curva(typeof pontos === 'string' ? lerPontos(pontos) : pontos)} className={tipo} stroke={tipo === 'marca' ? MARCA_TEXTO : CORES_LOUSA[cor] ?? CORES_LOUSA.tinta} strokeWidth={ESPESSURA[tipo]} />;
});

// Caixa que dá para arrastar pela alça, com os botões do que está escolhido.
function Peca({ item, z, ativa, className, style, aoMover, botoes, children, ...resto }) {
  const [desl, setDesl] = useState(null);
  const inicio = useRef();
  const lugar = desl ? dentro({ x: item.x + desl.x, y: item.y + desl.y }) : item;
  const passo = (ev) => ({ x: (ev.clientX - inicio.current.x) / z, y: (ev.clientY - inicio.current.y) / z });
  const soltar = () => { if (desl) aoMover(lugar); inicio.current = null; setDesl(null); };
  return (
    <div className={`peca ${className} ${ativa ? 'ativa' : ''}`} style={{ left: lugar.x, top: lugar.y, ...style }} {...resto}>
      {children}
      {ativa && (
        <div className={`peca-barra ${lugar.y * z < 60 ? 'embaixo' : ''}`} style={{ scale: 1 / z }} onPointerDown={(ev) => ev.preventDefault()} onClick={(ev) => ev.stopPropagation()}>
          <button
            type="button" className="alca" aria-label="Arrastar para mover. Também funciona com as setas do teclado." title="Arraste para mover"
            onPointerDown={(ev) => { ev.currentTarget.setPointerCapture(ev.pointerId); inicio.current = { x: ev.clientX, y: ev.clientY }; }}
            onPointerMove={(ev) => { if (inicio.current) setDesl(passo(ev)); }}
            onPointerUp={soltar} onPointerCancel={() => { inicio.current = null; setDesl(null); }}
            onKeyDown={(ev) => {
              const d = { ArrowLeft: [-20, 0], ArrowRight: [20, 0], ArrowUp: [0, -20], ArrowDown: [0, 20] }[ev.key];
              if (d) { ev.preventDefault(); aoMover(dentro({ x: item.x + d[0], y: item.y + d[1] })); }
            }}
          ><Grip size={18} /></button>
          {botoes}
        </div>
      )}
    </div>
  );
}

function Texto({ item, z, ativa, aoAtivar, aoMudar, aoApagar, idioma, novo }) {
  const [valor, setValor] = useState(item.texto);
  const area = useRef();
  const agora = useRef();
  agora.current = { valor, salvo: item.texto, aoMudar };
  const relogio = useRef();
  // Vale o que está no banco, menos enquanto a pessoa digita aqui.
  useEffect(() => { if (document.activeElement !== area.current) setValor(item.texto); }, [item.texto]);
  const guardar = () => {
    clearTimeout(relogio.current);
    const { valor: v, salvo, aoMudar: mudar } = agora.current;
    if (v.trim() && v !== salvo) mudar({ texto: v });
  };
  useEffect(() => guardar, []);
  const buscar = () => {
    const { selectionStart: a, selectionEnd: b } = area.current;
    abrirGoogle('pesquisa', valor.slice(a, b).trim() || valor.trim().split('\n')[0], idioma);
  };
  return (
    <Peca
      className="lousa-texto" item={item} z={z} ativa={ativa} aoMover={(lugar) => aoMudar({ ...lugar, texto: valor })}
      style={{ maxWidth: LARGURA - item.x, fontSize: TAMANHOS[item.tam] ?? TAMANHOS.m, color: CORES_LOUSA[item.cor] ?? CORES_LOUSA.tinta }}
      botoes={<>
        <button type="button" aria-label="Mudar o tamanho da letra" title="Tamanho da letra" onClick={() => aoMudar({ texto: valor, tam: PROXIMO[item.tam] ?? 'g' })}><ALargeSmall size={20} /></button>
        <button type="button" aria-label="Buscar no Google" title="Buscar no Google" disabled={!valor.trim()} onClick={buscar}><Search size={18} /></button>
        <button type="button" aria-label="Apagar texto" title="Apagar" onClick={aoApagar}><Trash2 size={18} /></button>
      </>}
    >
      <span aria-hidden="true">{`${valor}\u200b`}</span>
      <textarea
        ref={area} aria-label="Texto na lousa" autoFocus={novo} maxLength={4000} spellCheck={false} value={valor} onFocus={aoAtivar}
        onChange={(ev) => { setValor(ev.target.value); clearTimeout(relogio.current); relogio.current = setTimeout(guardar, 600); }}
        onBlur={() => (valor.trim() ? guardar() : aoApagar())}
        onKeyDown={(ev) => { if (ev.key === 'Escape') ev.currentTarget.blur(); }}
      />
    </Peca>
  );
}

function Imagem({ item, z, ativa, aoAtivar, aoMudar, aoApagar }) {
  const tamanho = (n) => () => { const w = Math.round(Math.min(LARGURA, Math.max(80, item.w * n))); aoMudar({ w, h: Math.max(1, Math.round((item.h * w) / item.w)) }); };
  return (
    <Peca
      className="lousa-imagem" item={item} z={z} ativa={ativa} aoMover={aoMudar} style={{ width: item.w, height: item.h }}
      botoes={<>
        <button type="button" aria-label="Diminuir imagem" title="Diminuir" onClick={tamanho(0.8)}><Minus size={18} /></button>
        <button type="button" aria-label="Aumentar imagem" title="Aumentar" onClick={tamanho(1.25)}><Plus size={18} /></button>
        <button type="button" aria-label="Apagar imagem" title="Apagar" onClick={aoApagar}><Trash2 size={18} /></button>
      </>}
    >
      <button type="button" className="lousa-foto" aria-label="Imagem na lousa" onClick={aoAtivar}><img src={item.src} alt="" draggable={false} /></button>
    </Peca>
  );
}

export function Quadro({ rolagem, z, textos, desenhos, ferramenta, cor, ativo, setAtivo, mudar, atual, idioma }) {
  const folha = useRef();
  const [novo, setNovo] = useState(null); // texto que ainda não tem nada escrito
  const [traco, setTraco] = useState(null);
  const [apagados, setApagados] = useState(null);
  const gesto = useRef(null);
  const riscando = ferramenta === 'caneta' || ferramenta === 'marca' || ferramenta === 'borracha';
  const altura = Math.min(ALTURA_MAX + 1000, Math.max(1600, fundo(textos, desenhos) + 900));
  const ponto = (ev) => { const r = folha.current.getBoundingClientRect(); return [(ev.clientX - r.left) / z, (ev.clientY - r.top) / z]; };

  const mudarTexto = (id, parte) => {
    const base = atual.current.textos[id] ?? (novo?.id === id ? novo.item : null);
    if (!base) return;
    if (novo?.id === id) {
      if (!(parte.texto ?? '').trim()) return setNovo({ id, item: { ...base, ...parte } });
      setNovo(null);
    }
    mudar({ [`textos/${id}`]: { ...base, ...parte } });
  };
  const apagarTexto = (id) => {
    if (novo?.id === id) setNovo(null);
    if (atual.current.textos[id]) mudar({ [`textos/${id}`]: null });
    setAtivo((a) => (a === id ? null : a));
  };
  const clicar = (ev) => {
    if (ev.target !== folha.current) return;
    if (ferramenta !== 'texto') return setAtivo(null);
    const [x, y] = ponto(ev);
    const id = novoIdLousa();
    setNovo({ id, item: { ...dentro({ x: Math.min(x, LARGURA - 260), y: y - 20 }), texto: '', cor, tam: 'm' } });
    setAtivo(id);
  };

  const apagarEm = (p) => {
    for (const [id, d] of Object.entries(atual.current.desenhos)) {
      if (d.tipo !== 'imagem' && !gesto.current.apagar.has(id) && encosta(lerPontos(d.pontos), p, 10 + ESPESSURA[d.tipo] / 2)) gesto.current.apagar.add(id);
    }
    setApagados(new Set(gesto.current.apagar));
  };
  const guardarTraco = (pontos) => mudar({ [`desenhos/${novoIdLousa()}`]: { tipo: ferramenta, cor, pontos: escreverPontos(pontos) } });
  const riscar = (ev) => {
    if (!ev.isPrimary || ev.button !== 0) return;
    ev.preventDefault();
    ev.currentTarget.setPointerCapture(ev.pointerId);
    const p = ponto(ev);
    if (ferramenta === 'borracha') { gesto.current = { apagar: new Set() }; apagarEm(p); } else { gesto.current = { pontos: [p] }; setTraco([p]); }
  };
  const continuar = (ev) => {
    if (!gesto.current || !ev.isPrimary) return;
    const eventos = ev.nativeEvent.getCoalescedEvents?.() ?? [];
    for (const x of eventos.length ? eventos : [ev]) {
      const p = ponto(x).map((n, i) => Math.min(i ? altura : LARGURA, Math.max(0, n)));
      if (gesto.current.apagar) { apagarEm(p); continue; }
      const ps = gesto.current.pontos;
      if (Math.hypot(p[0] - ps.at(-1)[0], p[1] - ps.at(-1)[1]) < 3) continue;
      ps.push(p);
      if (ps.length >= MAX_PONTOS) { guardarTraco(ps); gesto.current.pontos = [p]; }
    }
    if (gesto.current.pontos) setTraco([...gesto.current.pontos]);
  };
  const largar = (ev) => {
    if (!gesto.current || !ev.isPrimary) return;
    const { apagar, pontos } = gesto.current;
    gesto.current = null;
    if (pontos) guardarTraco(pontos);
    else if (apagar.size) mudar(Object.fromEntries([...apagar].map((id) => [`desenhos/${id}`, null])));
    setTraco(null);
    setApagados(null);
  };

  // Com o mouse, a mãozinha arrasta a folha. No toque, o próprio navegador já rola.
  const mao = useRef(null);
  const pegar = (ev) => { if (ferramenta === 'mao' && ev.pointerType === 'mouse' && ev.button === 0 && ev.target === folha.current) { ev.currentTarget.setPointerCapture(ev.pointerId); mao.current = true; } };
  const arrastar = (ev) => { if (mao.current) rolagem.current.scrollBy(-ev.movementX, -ev.movementY); };
  const soltar = () => { mao.current = null; };

  const lista = Object.entries(novo ? { ...textos, [novo.id]: textos?.[novo.id] ?? novo.item } : textos ?? {}).sort(([a], [b]) => (a < b ? -1 : 1));
  const desenhados = Object.entries(desenhos ?? {});
  const vazia = !lista.length && !desenhados.length && !traco;
  return (
    <div className="lousa-rolagem" ref={rolagem}>
      <div className="lousa-espaco" style={{ width: LARGURA * z, height: altura * z }}>
        <div ref={folha} className={`lousa-folha-branca com-${ferramenta}`} style={{ width: LARGURA, height: altura, transform: `scale(${z})` }} onClick={clicar} onPointerDown={pegar} onPointerMove={arrastar} onPointerUp={soltar} onPointerCancel={soltar}>
          {vazia && <p className="lousa-dica" style={{ fontSize: 17 / z }}>{ferramenta === 'texto' ? 'Clique em qualquer lugar e escreva.' : 'Escolha escrever ou desenhar.'}</p>}
          {desenhados.filter(([, d]) => d.tipo === 'imagem').map(([id, d]) => <Imagem key={id} item={d} z={z} ativa={ativo === id} aoAtivar={() => setAtivo(id)} aoMudar={(p) => mudar({ [`desenhos/${id}`]: { ...d, ...(p.x === undefined ? p : { x: p.x, y: p.y }) } })} aoApagar={() => { setAtivo(null); mudar({ [`desenhos/${id}`]: null }); }} />)}
          {lista.map(([id, t]) => <Texto key={id} item={t} z={z} ativa={ativo === id} novo={novo?.id === id} idioma={idioma} aoAtivar={() => setAtivo(id)} aoMudar={(p) => mudarTexto(id, p)} aoApagar={() => apagarTexto(id)} />)}
          <svg className="lousa-desenho" width={LARGURA} height={altura} aria-hidden="true" style={riscando ? { pointerEvents: 'auto', touchAction: 'none' } : undefined} onPointerDown={riscar} onPointerMove={continuar} onPointerUp={largar} onPointerCancel={largar}>
            {desenhados.map(([id, d]) => d.tipo !== 'imagem' && !apagados?.has(id) && <Traco key={id} tipo={d.tipo} cor={d.cor} pontos={d.pontos} />)}
            {traco && <Traco tipo={ferramenta} cor={cor} pontos={traco} />}
          </svg>
        </div>
      </div>
    </div>
  );
}
