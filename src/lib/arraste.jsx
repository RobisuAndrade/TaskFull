// Arrastar uma aula para outro dia ou hora, ou puxar a borda de baixo para mudar a duração.
// Com o mouse, é só arrastar; com o dedo, segurar um pouco e arrastar.
// Onde dá para soltar: [data-soltar-dia] troca só o dia; [data-soltar-hora] é a coluna de um dia no quadro e troca dia e hora.
import { useCallback, useEffect, useRef, useState } from 'react';
import { esticar, mesmaHora, minutosDoDia, soltarNaColuna } from './grade.js';

const SEGURAR = 320; // milissegundos com o dedo parado antes de a aula "soltar" da tela
const BORDA = 80; // perto do alto ou do fim da tela, a página rola sozinha

const medir = (coluna, y) => {
  const r = coluna.getBoundingClientRect();
  const [h0, h1] = coluna.dataset.horas.split('-').map(Number);
  return { h0, h1, fracao: (y - r.top) / r.height };
};

// Devolve o início e a duração novos. inicio é null fora da agenda.
function acharAlvo({ aula, modo, pego, coluna, toque }, x, y) {
  if (modo === 'esticar') return { inicio: aula.inicio, minutos: esticar({ aula, ...medir(coluna, y - pego), passo: toque ? 30 : 15 }) };
  const el = document.elementFromPoint(x, y);
  const outra = el?.closest('[data-soltar-hora]');
  const dia = el?.closest('[data-soltar-dia]');
  const inicio = outra ? soltarNaColuna({ aula, dia: Number(outra.dataset.soltarHora), ...medir(outra, y), passo: 30, pego }) : dia ? mesmaHora(aula, Number(dia.dataset.soltarDia)) : null;
  return { inicio, minutos: aula.minutos };
}

export function useArraste(aoSoltar) {
  const [arraste, setArraste] = useState(null); // { aula, modo, x, y, toque, inicio, minutos }
  const g = useRef(null); // o gesto em andamento
  const iniciar = useRef();
  const soltar = useRef(aoSoltar);
  soltar.current = aoSoltar;

  useEffect(() => {
    let quadro;
    const mostrar = () => {
      const { aula, modo, x, y, toque } = g.current;
      g.current.alvo = acharAlvo(g.current, x, y);
      setArraste({ aula, modo, x, y, toque, ...g.current.alvo });
    };
    const rolar = () => {
      if (!g.current?.ativo) return;
      const { y } = g.current;
      const passo = y < BORDA ? -8 : y > window.innerHeight - BORDA ? 8 : 0;
      if (passo) { const antes = window.scrollY; window.scrollBy(0, passo); if (window.scrollY !== antes) mostrar(); }
      quadro = requestAnimationFrame(rolar);
    };
    const comecar = () => {
      g.current.ativo = true;
      if (g.current.toque) navigator.vibrate?.(12);
      mostrar();
      quadro = requestAnimationFrame(rolar);
    };
    const terminar = (vale) => {
      const fim = g.current;
      if (!fim) return;
      clearTimeout(fim.espera);
      cancelAnimationFrame(quadro);
      g.current = null;
      if (!fim.ativo) return;
      setArraste(null);
      // Soltar em cima do próprio cartão não pode contar como clique nele.
      const segurarClique = (ev) => { ev.preventDefault(); ev.stopPropagation(); };
      window.addEventListener('click', segurarClique, true);
      setTimeout(() => window.removeEventListener('click', segurarClique, true), 250);
      if (vale && fim.alvo.inicio !== null && (fim.alvo.inicio !== fim.aula.inicio || fim.alvo.minutos !== fim.aula.minutos)) soltar.current(fim.aula, fim.alvo);
    };
    const mover = (ev) => {
      if (!g.current || ev.pointerId !== g.current.id) return;
      const longe = Math.hypot(ev.clientX - g.current.x0, ev.clientY - g.current.y0);
      Object.assign(g.current, { x: ev.clientX, y: ev.clientY });
      if (g.current.ativo) mostrar();
      else if (g.current.toque) { if (longe > 10) terminar(false); } // é rolagem da página, não arraste
      else if (longe > 5) comecar();
    };
    const soltou = (ev) => { if (ev.pointerId === g.current?.id) terminar(true); };
    const parou = (ev) => { if (ev.pointerId === g.current?.id) terminar(false); };
    const tecla = (ev) => { if (ev.key === 'Escape' && g.current?.ativo) { ev.preventDefault(); terminar(false); } };
    // Enquanto arrasta com o dedo, a página não rola nem abre o menu do telefone.
    const travar = (ev) => { if (g.current?.ativo) ev.preventDefault(); };
    const menu = (ev) => { if (g.current?.toque) ev.preventDefault(); };
    iniciar.current = comecar;
    const eventos = [['pointermove', mover], ['pointerup', soltou], ['pointercancel', parou], ['keydown', tecla], ['contextmenu', menu]];
    for (const [nome, fn] of eventos) window.addEventListener(nome, fn);
    document.addEventListener('touchmove', travar, { passive: false });
    return () => {
      for (const [nome, fn] of eventos) window.removeEventListener(nome, fn);
      document.removeEventListener('touchmove', travar);
      clearTimeout(g.current?.espera);
      cancelAnimationFrame(quadro);
      g.current = null;
    };
  }, []);

  // modo: 'mover' ou 'esticar'. ondePegou: ao mover, em que minuto da aula a pessoa segurou.
  const pegar = useCallback((aula, modo, ondePegou) => (ev) => {
    if (ev.button !== 0 || !ev.isPrimary) return;
    const toque = ev.pointerType !== 'mouse';
    const coluna = ev.currentTarget.closest('[data-soltar-hora]');
    // Ao esticar, conta a distância até a borda, para a aula não pular quando a pessoa segura um pouco fora dela.
    const borda = () => { const r = coluna.getBoundingClientRect(); const { h0, h1 } = medir(coluna, 0); return r.top + ((minutosDoDia(aula.inicio) + aula.minutos - h0 * 60) / ((h1 - h0) * 60)) * r.height; };
    clearTimeout(g.current?.espera);
    g.current = { id: ev.pointerId, aula, modo, coluna, toque, ativo: false, x0: ev.clientX, y0: ev.clientY, x: ev.clientX, y: ev.clientY, pego: modo === 'esticar' ? ev.clientY - borda() : ondePegou(ev) };
    if (toque) g.current.espera = setTimeout(() => iniciar.current(), SEGURAR);
  }, []);
  return [arraste, pegar];
}
