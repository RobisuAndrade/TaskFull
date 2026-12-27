// Arrastar uma aula e soltar em outro dia ou hora. Com o mouse, é só arrastar; com o dedo, segurar um pouco e arrastar.
// Onde dá para soltar: [data-soltar-dia] troca só o dia; [data-soltar-hora] é a linha de um dia na grade e troca dia e hora.
import { useCallback, useEffect, useRef, useState } from 'react';
import { mesmaHora, minutosDoDia, soltarNaLinha } from './grade.js';

const SEGURAR = 320; // milissegundos com o dedo parado antes de a aula "soltar" da tela
const BORDA = 80; // perto do alto ou do fim da tela, a página rola sozinha

function acharAlvo({ aula, pego }, x, y) {
  const el = document.elementFromPoint(x, y);
  const linha = el?.closest('[data-soltar-hora]');
  if (linha) {
    const r = linha.getBoundingClientRect();
    const [h0, h1] = linha.dataset.horas.split('-').map(Number);
    const passo = r.width / (h1 - h0) < 30 ? 60 : 30; // no telefone a janelinha é estreita: vai de hora em hora
    return soltarNaLinha({ aula, dia: Number(linha.dataset.soltarHora), fracao: (x - r.left) / r.width, h0, h1, passo, pego });
  }
  const dia = el?.closest('[data-soltar-dia]');
  return dia ? mesmaHora(aula, Number(dia.dataset.soltarDia)) : null;
}

export function useArraste(aoSoltar) {
  const [arraste, setArraste] = useState(null); // { aula, x, y, toque, inicio }: inicio é o horário novo, ou null fora da agenda
  const g = useRef(null); // o gesto em andamento
  const iniciar = useRef();
  const soltar = useRef(aoSoltar);
  soltar.current = aoSoltar;

  useEffect(() => {
    let quadro;
    const mostrar = () => {
      const { aula, x, y, toque } = g.current;
      g.current.inicio = acharAlvo(g.current, x, y);
      setArraste({ aula, x, y, toque, inicio: g.current.inicio });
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
      if (vale && fim.inicio !== null && fim.inicio !== fim.aula.inicio) soltar.current(fim.aula, fim.inicio);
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

  // naGrade: o cartão tem o tamanho da duração, então importa em que ponto dele a pessoa segurou.
  const pegar = useCallback((aula, naGrade = false) => (ev) => {
    if (ev.button !== 0 || !ev.isPrimary) return;
    const toque = ev.pointerType !== 'mouse';
    const r = ev.currentTarget.getBoundingClientRect();
    clearTimeout(g.current?.espera);
    g.current = { id: ev.pointerId, aula, toque, ativo: false, inicio: null, x0: ev.clientX, y0: ev.clientY, x: ev.clientX, y: ev.clientY, pego: naGrade ? ((ev.clientX - r.left) / r.width) * Math.min(aula.minutos, 1440 - minutosDoDia(aula.inicio)) : null };
    if (toque) g.current.espera = setTimeout(() => iniciar.current(), SEGURAR);
  }, []);
  return [arraste, pegar];
}
