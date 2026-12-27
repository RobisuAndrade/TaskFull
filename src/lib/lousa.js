// Contas da lousa. Sem React e sem Firebase, para dar para testar.
// A lousa tem largura fixa e cresce para baixo. A tela só aproxima ou afasta, então o desenho nunca sai de cima do texto.
import { mesmoDia } from './datas.js';

export const LARGURA = 1200;
export const ALTURA_MAX = 19000;
export const TAMANHOS = { p: 20, m: 28, g: 44 };
export const CORES_LOUSA = { tinta: '#14213d', vermelho: '#c9281c', azul: '#1d4ed8', verde: '#0b7a4b', roxo: '#7a2fc0' };
export const MARCA_TEXTO = '#ffc93c';

// Começa pela hora: em ordem alfabética, os ids ficam na ordem em que foram criados.
export const novoIdLousa = () => Date.now().toString(36) + Array.from(crypto.getRandomValues(new Uint8Array(6)), (n) => (n % 36).toString(36)).join('');
export const idValido = (id) => /^[\w-]{1,64}$/.test(id ?? '');

const limitar = (n, min, max) => Math.round(Math.min(max, Math.max(min, n)));
export const dentro = ({ x, y }) => ({ x: limitar(x, 0, LARGURA - 60), y: limitar(y, 0, ALTURA_MAX) });

export const lerPontos = (s) => s.split(' ').map((p) => p.split(',').map(Number));
export const escreverPontos = (ps) => ps.map(([x, y]) => `${Math.round(x)},${Math.round(y)}`).join(' ');

// Curva que passa pelo meio de cada par de pontos: o traço sai redondo, sem quinas.
export function curva(ps) {
  const [[x, y]] = ps;
  if (ps.length === 1) return `M${x} ${y}h.01`;
  let d = `M${x} ${y}`;
  for (let i = 1; i < ps.length - 1; i++) d += `Q${ps[i][0]} ${ps[i][1]} ${(ps[i][0] + ps[i + 1][0]) / 2} ${(ps[i][1] + ps[i + 1][1]) / 2}`;
  return `${d}L${ps.at(-1)[0]} ${ps.at(-1)[1]}`;
}

function distancia([px, py], [ax, ay], [bx, by]) {
  const dx = bx - ax, dy = by - ay;
  const t = dx || dy ? Math.min(1, Math.max(0, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy))) : 0;
  return Math.hypot(px - ax - t * dx, py - ay - t * dy);
}
export const encosta = (ps, ponto, raio) => ps.some((p, i) => distancia(ponto, ps[Math.max(0, i - 1)], p) <= raio);

const fimDoTexto = ({ x, y, texto, tam }) => {
  const letra = TAMANHOS[tam] ?? TAMANHOS.m;
  const cabem = Math.max(1, Math.floor((LARGURA - x) / (letra * 0.56)));
  return y + texto.split('\n').reduce((n, l) => n + Math.max(1, Math.ceil(l.length / cabem)), 0) * letra * 1.4;
};
// Até onde a lousa está ocupada.
export const fundo = (textos, desenhos) => Math.round(Math.max(0,
  ...Object.values(textos ?? {}).map(fimDoTexto),
  ...Object.values(desenhos ?? {}).map((d) => (d.tipo === 'imagem' ? d.y + d.h : lerPontos(d.pontos).reduce((m, p) => Math.max(m, p[1]), 0)))));

// O que foi escrito, na ordem de leitura: de cima para baixo.
export const anotacoes = (lousa) => Object.values(lousa.textos ?? {}).sort((a, b) => a.y - b.y || a.x - b.x).map((t) => t.texto.trim()).join('\n');

export const emOrdem = (lousas) => Object.entries(lousas ?? {}).map(([id, l]) => ({ id, ...l })).sort((a, b) => b.criadaEm - a.criadaEm);
export const lousaDeHoje = (lousas, agora = Date.now()) => emOrdem(lousas).find((l) => mesmoDia(l.criadaEm, agora));

export function linkGoogle(tipo, busca, idioma = 'es-ES') {
  const q = encodeURIComponent(busca.trim().replace(/\s+/g, ' ').slice(0, 300));
  if (tipo === 'imagens') return `https://www.google.com/search?udm=2&q=${q}`;
  const lingua = idioma.slice(0, 2);
  // Aula de português: a professora procura no sentido contrário.
  if (tipo === 'traduzir') return `https://translate.google.com/?sl=auto&tl=${lingua === 'pt' ? 'es' : 'pt'}&op=translate&text=${q}`;
  return `https://www.google.com/search?q=${q}`;
}
