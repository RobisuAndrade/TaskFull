// Contorno das formas do PowerPoint, em um desenho de largura w e altura h. Forma desconhecida vira retângulo.
const poligono = (pontos) => (w, h) => `M${pontos.map(([x, y]) => `${x * w} ${y * h}`).join('L')}Z`;
const lados = (n, giro = -Math.PI / 2) => poligono(Array.from({ length: n }, (_, i) => [0.5 + Math.cos(giro + (i * 2 * Math.PI) / n) / 2, 0.5 + Math.sin(giro + (i * 2 * Math.PI) / n) / 2]));
const estrela = (n, dentro) => poligono(Array.from({ length: n * 2 }, (_, i) => { const r = i % 2 ? dentro / 2 : 0.5; const a = -Math.PI / 2 + (i * Math.PI) / n; return [0.5 + Math.cos(a) * r, 0.5 + Math.sin(a) * r]; }));
const arredondado = (w, h, r) => `M${r} 0H${w - r}A${r} ${r} 0 0 1 ${w} ${r}V${h - r}A${r} ${r} 0 0 1 ${w - r} ${h}H${r}A${r} ${r} 0 0 1 0 ${h - r}V${r}A${r} ${r} 0 0 1 ${r} 0Z`;
const elipse = (w, h) => `M0 ${h / 2}A${w / 2} ${h / 2} 0 1 1 ${w} ${h / 2}A${w / 2} ${h / 2} 0 1 1 0 ${h / 2}Z`;
const retangulo = poligono([[0, 0], [1, 0], [1, 1], [0, 1]]);

const FORMAS = {
  rect: retangulo,
  ellipse: elipse,
  roundRect: (w, h, a) => arredondado(w, h, Math.min(w, h) * Math.min(0.5, a.adj ?? 0.16667)),
  line: (w, h) => `M0 0L${w} ${h}`,
  triangle: (w, h, a) => `M${w * (a.adj ?? 0.5)} 0L${w} ${h}L0 ${h}Z`,
  rtTriangle: poligono([[0, 0], [1, 1], [0, 1]]),
  diamond: lados(4), pentagon: lados(5), hexagon: poligono([[0.2, 0], [0.8, 0], [1, 0.5], [0.8, 1], [0.2, 1], [0, 0.5]]), octagon: lados(8, -Math.PI / 8),
  parallelogram: poligono([[0.25, 0], [1, 0], [0.75, 1], [0, 1]]), trapezoid: poligono([[0.25, 0], [0.75, 0], [1, 1], [0, 1]]),
  star4: estrela(4, 0.38), star5: estrela(5, 0.4), star6: estrela(6, 0.58), star8: estrela(8, 0.75),
  rightArrow: poligono([[0, 0.25], [0.65, 0.25], [0.65, 0], [1, 0.5], [0.65, 1], [0.65, 0.75], [0, 0.75]]),
  leftArrow: poligono([[1, 0.25], [0.35, 0.25], [0.35, 0], [0, 0.5], [0.35, 1], [0.35, 0.75], [1, 0.75]]),
  downArrow: poligono([[0.25, 0], [0.75, 0], [0.75, 0.65], [1, 0.65], [0.5, 1], [0, 0.65], [0.25, 0.65]]),
  upArrow: poligono([[0.25, 1], [0.75, 1], [0.75, 0.35], [1, 0.35], [0.5, 0], [0, 0.35], [0.25, 0.35]]),
  leftRightArrow: poligono([[0, 0.5], [0.2, 0], [0.2, 0.25], [0.8, 0.25], [0.8, 0], [1, 0.5], [0.8, 1], [0.8, 0.75], [0.2, 0.75], [0.2, 1]]),
  homePlate: (w, h) => { const p = Math.min(w, h / 2); return `M0 0H${w - p}L${w} ${h / 2}L${w - p} ${h}H0Z`; },
  chevron: (w, h) => { const p = Math.min(w, h / 2); return `M0 0H${w - p}L${w} ${h / 2}L${w - p} ${h}H0L${p} ${h / 2}Z`; },
  wedgeRectCallout: (w, h) => `M0 0H${w}V${h}H${w * 0.42}L${w * 0.29} ${h * 1.125}L${w * 0.17} ${h}H0Z`,
  wedgeRoundRectCallout: (w, h) => { const r = Math.min(w, h) / 6; return `M${r} 0H${w - r}A${r} ${r} 0 0 1 ${w} ${r}V${h - r}A${r} ${r} 0 0 1 ${w - r} ${h}H${w * 0.42}L${w * 0.29} ${h * 1.125}L${w * 0.17} ${h}H${r}A${r} ${r} 0 0 1 0 ${h - r}V${r}A${r} ${r} 0 0 1 ${r} 0Z`; },
};
const IGUAIS = { flowChartProcess: 'rect', flowChartAlternateProcess: 'roundRect', flowChartTerminator: 'roundRect', flowChartDecision: 'diamond', flowChartConnector: 'ellipse', round2SameRect: 'roundRect', round1Rect: 'roundRect', round2DiagRect: 'roundRect', wedgeEllipseCallout: 'ellipse', oval: 'ellipse' };

export function contorno(tipo, w, h, ajustes = {}) {
  if (/connector/i.test(tipo ?? '')) return FORMAS.line(w, h);
  return (FORMAS[IGUAIS[tipo] ?? tipo] ?? retangulo)(w, h, ajustes);
}
