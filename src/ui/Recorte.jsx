import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ZoomIn, ZoomOut } from 'lucide-react';
import { aproximar, ladoDo, mover, recorteInicial, ZOOM_MAX } from '../lib/recorte.js';
import { recortarFoto } from '../lib/imagem.js';

const SETAS = { ArrowLeft: [0.04, 0], ArrowRight: [-0.04, 0], ArrowUp: [0, 0.04], ArrowDown: [0, -0.04] };

// Janela para escolher o pedaço da foto. imagem: { url, img, w, h }, já aberta.
export function Recorte({ imagem, enviando, aoSalvar, aoFechar }) {
  const caixa = useRef();
  const quadro = useRef();
  const dedos = useRef(new Map());
  const titulo = useId();
  const [r, setR] = useState(() => recorteInicial(imagem));
  useEffect(() => { caixa.current.showModal(); }, []);

  // Direto no elemento: o React não deixa segurar a rolagem da página no onWheel.
  useEffect(() => {
    const el = quadro.current;
    const rodar = (ev) => {
      ev.preventDefault();
      const q = el.getBoundingClientRect();
      const passo = Math.max(-60, Math.min(60, ev.deltaMode ? ev.deltaY * 30 : ev.deltaY));
      setR((x) => aproximar(imagem, x, x.zoom * Math.exp(-passo * 0.004), (ev.clientX - q.left) / q.width, (ev.clientY - q.top) / q.height));
    };
    el.addEventListener('wheel', rodar, { passive: false });
    return () => el.removeEventListener('wheel', rodar);
  }, [imagem]);

  const pegar = (ev) => {
    if (dedos.current.size >= 2) return;
    ev.currentTarget.setPointerCapture(ev.pointerId);
    dedos.current.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
  };
  const soltar = (ev) => dedos.current.delete(ev.pointerId);
  // Um dedo move. Dois dedos movem e aproximam ao mesmo tempo.
  const arrastar = (ev) => {
    if (!dedos.current.has(ev.pointerId)) return;
    const medir = () => {
      const p = [...dedos.current.values()];
      const meio = { x: p.reduce((s, d) => s + d.x, 0) / p.length, y: p.reduce((s, d) => s + d.y, 0) / p.length };
      return { meio, abertura: p.length > 1 ? Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) : 0 };
    };
    const antes = medir();
    dedos.current.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    const depois = medir();
    const q = quadro.current.getBoundingClientRect();
    setR((x) => {
      const m = mover(imagem, x, (depois.meio.x - antes.meio.x) / q.width, (depois.meio.y - antes.meio.y) / q.height);
      return antes.abertura && depois.abertura ? aproximar(imagem, m, m.zoom * (depois.abertura / antes.abertura), (depois.meio.x - q.left) / q.width, (depois.meio.y - q.top) / q.height) : m;
    });
  };
  const teclar = (ev) => {
    const s = SETAS[ev.key];
    if (!s) return;
    ev.preventDefault();
    setR((x) => mover(imagem, x, ...s));
  };

  const lado = ladoDo(imagem, r.zoom);
  const parte = (n) => `${(n / lado) * 100}%`;
  return createPortal(
    <dialog className="caixa" ref={caixa} aria-labelledby={titulo} onClose={aoFechar}>
      <div className="form">
        <div><h2 id={titulo}>Ajustar foto</h2><p className="suave menor">Arraste para mover. O que ficar no círculo aparece no seu perfil.</p></div>
        <div className="recorte" ref={quadro} tabIndex={0} role="group" aria-label="Foto. Use as setas do teclado para mover." onKeyDown={teclar}
          onPointerDown={pegar} onPointerMove={arrastar} onPointerUp={soltar} onPointerCancel={soltar} onLostPointerCapture={soltar}>
          <img src={imagem.url} alt="" draggable={false} style={{ width: parte(imagem.w), height: parte(imagem.h), left: parte(lado / 2 - r.x), top: parte(lado / 2 - r.y) }} />
        </div>
        <label className="zoom">
          <ZoomOut size={20} aria-hidden="true" />
          <input type="range" min={1} max={ZOOM_MAX} step={0.01} value={r.zoom} aria-label="Aproximar" aria-valuetext={`${Math.round(r.zoom * 100)}%`} onChange={(ev) => { const z = Number(ev.target.value); setR((x) => aproximar(imagem, x, z)); }} />
          <ZoomIn size={20} aria-hidden="true" />
        </label>
        <div className="fichas botoes-recorte">
          <button type="button" className="btn claro" disabled={enviando} onClick={aoFechar}>Cancelar</button>
          <button type="button" className="btn forte" disabled={enviando} onClick={() => aoSalvar(recortarFoto(imagem, r))}>{enviando ? 'Salvando' : 'Salvar foto'}</button>
        </div>
      </div>
    </dialog>, document.body);
}
