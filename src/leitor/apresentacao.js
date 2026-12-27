// PowerPoint (.pptx): redesenha cada slide com HTML. Animação, vídeo e gráfico ficam de fora.
import { abrirPacote, attr, coresDoTema, criar, emCss, filho, filhos, idRel, ligado, linkDeFora, mudarLuz, numero, partes, todos } from './pacote.js';
import { contorno } from './formas.js';

const PX = 9525; // medidas do Office por ponto da tela
const px = (n) => `${n / PX}px`;
const SVG = 'http://www.w3.org/2000/svg';
const NOMES = { black: '000000', white: 'ffffff', red: 'ff0000', green: '008000', blue: '0000ff', yellow: 'ffff00', gray: '808080', orange: 'ffa500' };
const svg = (nome, atributos) => { const x = document.createElementNS(SVG, nome); for (const [k, v] of Object.entries(atributos)) x.setAttribute(k, v); return x; };
let contagem = 0;

// Cor de <solidFill>, <gs>, <fontRef>... usa: { cores, mapa } do slide; phClr é a cor passada pela forma ao tema.
function corDe(no, usa, daForma) {
  const c = [...(no?.children ?? [])].find((x) => /Clr$/.test(x.localName));
  if (!c) return null;
  const val = attr(c, 'val');
  if (c.localName === 'schemeClr' && val === 'phClr') return daForma ?? null;
  let rgb = partes({ srgbClr: val, sysClr: attr(c, 'lastClr') ?? '000000', prstClr: NOMES[val] ?? '000000', schemeClr: usa.cores[usa.mapa[val] ?? val] ?? '000000' }[c.localName] ?? '000000');
  let alfa = 1;
  for (const m of c.children) {
    const v = numero(m, 'val') / 100000;
    if (m.localName === 'alpha') alfa = v;
    if (m.localName === 'lumMod') rgb = mudarLuz(rgb, (l) => l * v);
    if (m.localName === 'lumOff') rgb = mudarLuz(rgb, (l) => l + v);
    if (m.localName === 'shade') rgb = rgb.map((x) => (x ** 2.2 * v) ** (1 / 2.2));
    if (m.localName === 'tint') rgb = rgb.map((x) => (x ** 2.2 * v + 1 - v) ** (1 / 2.2));
  }
  return emCss(rgb, alfa);
}

const caixaDe = (xfrm) => (filho(xfrm, 'off') && filho(xfrm, 'ext') ? { x: numero(filho(xfrm, 'off'), 'x'), y: numero(filho(xfrm, 'off'), 'y'), w: numero(filho(xfrm, 'ext'), 'cx'), h: numero(filho(xfrm, 'ext'), 'cy'), giro: numero(xfrm, 'rot') / 60000, espelhoH: ligado(xfrm, 'flipH'), espelhoV: ligado(xfrm, 'flipV') } : null);
const posicao = (c) => ({ position: 'absolute', left: px(c.x), top: px(c.y), width: px(c.w), height: px(c.h), ...(c.giro ? { transform: `rotate(${c.giro}deg)` } : {}) });

const lugar = (sp) => todos(filho(sp, 'nvSpPr') ?? filho(sp, 'nvPicPr') ?? filho(sp, 'nvGraphicFramePr'), 'ph')[0];
const familia = (tipo) => ({ ctrTitle: 'title', subTitle: 'body', obj: 'body', null: 'body', undefined: 'body' }[tipo] ?? tipo);
// O mesmo espaço (título, texto...) no layout e no mestre, de onde vêm posição e estilo.
function herdados(ph, partesDe) {
  if (!ph) return [];
  const idx = attr(ph, 'idx'); const tipo = attr(ph, 'type');
  const [layout, mestre] = partesDe;
  const doLayout = todos(layout, 'sp').find((s) => { const p = lugar(s); return p && (idx !== null ? attr(p, 'idx') === idx : familia(attr(p, 'type')) === familia(tipo)); }) ?? todos(layout, 'sp').find((s) => { const p = lugar(s); return p && tipo && attr(p, 'type') === tipo; });
  const alvo = familia(attr(lugar(doLayout), 'type') ?? tipo);
  const doMestre = todos(mestre, 'sp').find((s) => { const p = lugar(s); return p && familia(attr(p, 'type')) === alvo; });
  return [doLayout, doMestre].filter(Boolean);
}

function numerar(n, tipo) {
  const romano = (x) => [[10, 'x'], [9, 'ix'], [5, 'v'], [4, 'iv'], [1, 'i']].reduce((s, [v, l]) => { while (x >= v) { s += l; x -= v; } return s; }, '');
  const base = /^alpha/.test(tipo) ? String.fromCharCode(97 + ((n - 1) % 26)) : /^roman/.test(tipo) ? romano(n) : `${n}`;
  const x = /Uc/.test(tipo) ? base.toUpperCase() : base;
  return /ParenBoth/.test(tipo) ? `(${x})` : /ParenR/.test(tipo) ? `${x})` : /Plain/.test(tipo) ? x : `${x}.`;
}

// estilos: listas <lstStyle> da mais próxima para a mais distante.
function escrever(txBody, estilos, usa, corPadrao, corpos, forcado = {}) {
  const corpoPr = [txBody, ...corpos].map((x) => filho(x, 'bodyPr')).filter(Boolean);
  const doCorpo = (nome, padrao) => { const x = corpoPr.find((b) => b.hasAttribute(nome)); return x ? attr(x, nome) : padrao; };
  const ajuste = corpoPr.map((b) => filho(b, 'normAutofit')).find(Boolean);
  const encolhe = numero(ajuste, 'fontScale', 100000) / 100000;
  const aperta = numero(ajuste, 'lnSpcReduction') / 100000;
  const caixa = criar('div', {
    position: 'absolute', inset: '0', display: 'flex', flexDirection: 'column', justifyContent: { ctr: 'center', b: 'flex-end' }[doCorpo('anchor', 't')] ?? 'flex-start',
    padding: [['tIns', 45720], ['rIns', 91440], ['bIns', 45720], ['lIns', 91440]].map(([n, p]) => px(Number(doCorpo(n, p)))).join(' '),
    whiteSpace: doCorpo('wrap', 'square') === 'none' ? 'pre' : 'pre-wrap', overflowWrap: 'break-word',
    ...(/vert270/.test(doCorpo('vert', '')) ? { writingMode: 'vertical-rl', rotate: '180deg' } : /^(vert|eaVert)$/.test(doCorpo('vert', '')) ? { writingMode: 'vertical-rl' } : {}),
  });
  const contas = {};
  for (const p of filhos(txBody, 'p')) {
    const pPr = filho(p, 'pPr');
    const nivel = numero(pPr, 'lvl');
    const niveis = [pPr, ...[filho(txBody, 'lstStyle'), ...estilos].map((l) => filho(l, `lvl${nivel + 1}pPr`) ?? filho(l, 'defPPr'))].filter(Boolean);
    const doPar = (nome) => { const x = niveis.find((l) => l.hasAttribute(nome)); return x ? attr(x, nome) : null; };
    const noPar = (nome) => niveis.map((l) => filho(l, nome)).find(Boolean);
    const defs = niveis.map((l) => filho(l, 'defRPr')).filter(Boolean);
    const estiloDe = (rPr) => {
      const de = [rPr, ...defs].filter(Boolean);
      const val = (nome) => { const x = de.find((r) => r.hasAttribute(nome)); return x ? attr(x, nome) : null; };
      const fonte = de.map((r) => attr(filho(r, 'latin'), 'typeface')).find(Boolean) ?? '+mn-lt';
      const nome = { '+mj-lt': usa.fontes.titulo, '+mn-lt': usa.fontes.texto }[fonte] ?? fonte;
      const cor = (rPr && corDe(filho(rPr, 'solidFill'), usa)) ?? forcado.cor ?? corPadrao ?? de.map((r) => corDe(filho(r, 'solidFill'), usa)).find(Boolean);
      const base = Number(val('baseline') ?? 0);
      const riscos = [val('u') && val('u') !== 'none' && 'underline', /^(sng|dbl)Strike$/.test(val('strike') ?? '') && 'line-through'].filter(Boolean).join(' ');
      return {
        fontSize: `${(Number(val('sz') ?? 1800) / 100) * encolhe * (base ? 0.65 : 1) * (96 / 72)}px`, fontFamily: `"${nome.replace(/["\\]/g, '')}", Carlito, Arial, sans-serif`,
        ...(forcado.negrito || /^(1|true)$/.test(val('b') ?? '') ? { fontWeight: '700' } : {}), ...(/^(1|true)$/.test(val('i') ?? '') ? { fontStyle: 'italic' } : {}),
        ...(riscos ? { textDecoration: riscos } : {}), ...(cor ? { color: cor } : {}), ...(val('cap') === 'all' ? { textTransform: 'uppercase' } : {}), ...(base ? { verticalAlign: base > 0 ? 'super' : 'sub' } : {}),
      };
    };
    const trechos = filhos(p).filter((x) => /^(r|br|fld)$/.test(x.localName));
    const primeiro = estiloDe(filho(trechos.find((x) => x.localName !== 'br'), 'rPr') ?? filho(p, 'endParaRPr'));
    const espaco = (nome) => { const x = noPar(nome); return x ? (filho(x, 'spcPts') ? `${numero(filho(x, 'spcPts'), 'val') / 75}px` : `${(numero(filho(x, 'spcPct'), 'val') / 100000) * 1.2}em`) : '0'; };
    const linha = noPar('lnSpc');
    const margem = Number(doPar('marL') ?? 0); const recuo = Number(doPar('indent') ?? 0);
    const par = criar('div', {
      fontSize: primeiro.fontSize, marginTop: caixa.children.length ? espaco('spcBef') : '0', marginBottom: espaco('spcAft'), paddingLeft: px(margem), textIndent: px(recuo),
      textAlign: { ctr: 'center', r: 'right', just: 'justify' }[doPar('algn')] ?? 'left',
      lineHeight: filho(linha, 'spcPts') ? `${numero(filho(linha, 'spcPts'), 'val') / 75}px` : `${(numero(filho(linha, 'spcPct'), 'val', 100000) / 100000 - aperta) * 1.2}`,
    });
    const marca = niveis.map((l) => filhos(l).find((x) => /^bu(None|Char|AutoNum|Blip)$/.test(x.localName))).find(Boolean);
    if (marca && marca.localName !== 'buNone' && trechos.length) {
      const automatica = marca.localName === 'buAutoNum';
      contas[nivel] = automatica ? (contas[nivel] ?? numero(marca, 'startAt', 1) - 1) + 1 : 0;
      // Símbolos de Wingdings não existem em outras fontes: viram um ponto.
      const sinal = automatica ? numerar(contas[nivel], attr(marca, 'type')) : /^[\u2010-\u2bff*o»>·-]$/.test(attr(marca, 'char') ?? '') && !/wingdings|symbol/i.test(attr(noPar('buFont'), 'typeface') ?? '') ? attr(marca, 'char') : '•';
      const corMarca = corDe(noPar('buClr'), usa);
      par.append(criar('span', { ...primeiro, textDecoration: 'none', fontWeight: '400', display: 'inline-block', minWidth: px(Math.max(0, -recuo)), textIndent: '0', ...(corMarca ? { color: corMarca } : {}) }, `${sinal}${recuo < 0 ? '' : ' '}`));
    } else for (const k of Object.keys(contas)) if (Number(k) >= nivel) delete contas[k];
    for (const t of trechos) {
      if (t.localName === 'br') { par.append(document.createElement('br')); continue; }
      const rPr = filho(t, 'rPr');
      const texto = attr(t, 'type') === 'slidenum' ? `${usa.pagina}` : filho(t, 't')?.textContent ?? '';
      const clique = filho(rPr, 'hlinkClick');
      const url = clique && linkDeFora(usa.rels[idRel(clique)]?.alvo);
      const span = criar(url ? 'a' : 'span', { ...estiloDe(rPr), ...(url ? { color: emCss(partes(usa.cores.hlink ?? '0563C1')) } : {}) }, texto);
      if (url) Object.assign(span, { href: url, target: '_blank', rel: 'noopener noreferrer' });
      par.append(span);
    }
    if (!trechos.length) par.append(criar('br', {}));
    caixa.append(par);
  }
  return caixa;
}

// Fundo ou preenchimento em CSS. Devolve null quando não há.
async function pintura(no, usa, daForma) {
  const x = [...(no?.children ?? [])].find((c) => /^(solid|grad|blip|patt|no)Fill$/.test(c.localName));
  if (!x || x.localName === 'noFill') return x ? { nada: true } : null;
  if (x.localName === 'solidFill') return { cor: corDe(x, usa, daForma) };
  if (x.localName === 'pattFill') return { cor: corDe(filho(x, 'bgClr'), usa, daForma) };
  if (x.localName === 'blipFill') { const url = await figura(x, usa); return url ? { imagem: url } : null; }
  const pontos = filhos(filho(x, 'gsLst')).map((g) => [numero(g, 'pos') / 1000, corDe(g, usa, daForma) ?? 'transparent']).sort((a, b) => a[0] - b[0]);
  return { pontos, angulo: numero(filho(x, 'lin'), 'ang', 5400000) / 60000, redondo: Boolean(filho(x, 'path')) };
}
const fundoCss = (p) => (p?.cor ? p.cor : p?.imagem ? `center / 100% 100% no-repeat url("${p.imagem}")` : p?.pontos ? `${p.redondo ? 'radial-gradient(' : `linear-gradient(${p.angulo + 90}deg, `}${p.pontos.map(([n, c]) => `${c} ${n}%`).join(', ')})` : '');
const figura = (blipFill, usa) => { const alvo = usa.rels[idRel(filho(blipFill, 'blip'), 'embed')]; return alvo && !alvo.fora ? usa.pacote.imagem(alvo.alvo) : null; };

function caminhoLivre(geometria, w, h) {
  return filhos(filho(geometria, 'pathLst'), 'path').map((c) => {
    const [ex, ey] = [w / (numero(c, 'w') || w * PX), h / (numero(c, 'h') || h * PX)];
    let atual = [0, 0];
    return filhos(c).map((x) => {
      const pontos = filhos(x, 'pt').map((p) => [numero(p, 'x') * ex, numero(p, 'y') * ey]);
      if (x.localName === 'close') return 'Z';
      if (x.localName === 'arcTo') {
        const [rx, ry] = [numero(x, 'wR') * ex, numero(x, 'hR') * ey];
        const [a, v] = [numero(x, 'stAng') / 60000, numero(x, 'swAng') / 60000].map((g) => (g * Math.PI) / 180);
        atual = [atual[0] + rx * (Math.cos(a + v) - Math.cos(a)), atual[1] + ry * (Math.sin(a + v) - Math.sin(a))];
        return `A${rx} ${ry} 0 ${Math.abs(v) > Math.PI ? 1 : 0} ${v > 0 ? 1 : 0} ${atual.join(' ')}`;
      }
      if (pontos.length) atual = pontos.at(-1);
      return `${{ moveTo: 'M', lnTo: 'L', cubicBezTo: 'C', quadBezTo: 'Q' }[x.localName] ?? 'L'}${pontos.flat().join(' ')}`;
    }).join('');
  }).join('');
}

async function desenharForma(sp, c, spPr, usa) {
  const estilo = filho(sp, 'style');
  const [w, h] = [c.w / PX, c.h / PX];
  const refFundo = filho(estilo, 'fillRef'); const refLinha = filho(estilo, 'lnRef');
  const tinta = await pintura(spPr, usa) ?? (numero(refFundo, 'idx') ? { cor: corDe(refFundo, usa) } : null);
  const ln = filho(spPr, 'ln');
  const semLinha = filho(ln, 'noFill');
  const corLinha = semLinha ? null : corDe(filho(ln, 'solidFill'), usa) ?? (numero(refLinha, 'idx') ? corDe(refLinha, usa) : null);
  if ((!tinta || tinta.nada) && !corLinha) return null;
  const livre = filho(spPr, 'custGeom'); const pronta = filho(spPr, 'prstGeom');
  const ajustes = Object.fromEntries(todos(pronta, 'gd').map((g) => [attr(g, 'name'), Number((attr(g, 'fmla') ?? '').replace('val ', '')) / 100000]));
  const d = livre ? caminhoLivre(livre, w, h) : contorno(attr(pronta, 'prst'), w, h, ajustes);
  const desenho = svg('svg', { width: Math.max(1, w), height: Math.max(1, h), 'aria-hidden': 'true' });
  Object.assign(desenho.style, { position: 'absolute', inset: '0', overflow: 'visible', ...(c.espelhoH || c.espelhoV ? { transform: `scale(${c.espelhoH ? -1 : 1}, ${c.espelhoV ? -1 : 1})` } : {}) });
  let preenche = tinta?.cor ?? 'none';
  if (tinta?.pontos || tinta?.imagem) {
    const id = `leitor-${contagem += 1}`;
    const def = tinta.imagem ? svg('pattern', { id, width: 1, height: 1 }) : tinta.redondo ? svg('radialGradient', { id }) : svg('linearGradient', { id, gradientTransform: `rotate(${tinta.angulo} .5 .5)` });
    if (tinta.imagem) def.append(svg('image', { href: tinta.imagem, width: w, height: h, preserveAspectRatio: 'none' }));
    else for (const [n, cor] of tinta.pontos) { const s = svg('stop', { offset: `${n}%` }); s.style.stopColor = cor; def.append(s); }
    desenho.append(def);
    preenche = `url(#${id})`;
  }
  const linha = svg('path', { d, 'stroke-width': Math.max(0.75, numero(ln, 'w', 9525) / PX) });
  linha.style.fill = /^line$|connector/i.test(attr(pronta, 'prst') ?? '') ? 'none' : preenche;
  linha.style.stroke = corLinha ?? 'none';
  const traco = attr(filho(ln, 'prstDash'), 'val');
  if (traco && traco !== 'solid') linha.style.strokeDasharray = /dot/i.test(traco) && !/dash/i.test(traco) ? '2 3' : '7 4';
  for (const [ponta, onde] of [['headEnd', 'start'], ['tailEnd', 'end']]) {
    const tipo = attr(filho(ln, ponta), 'type');
    if (!tipo || tipo === 'none' || !corLinha) continue;
    const id = `leitor-${contagem += 1}`;
    const seta = svg('marker', { id, viewBox: '0 0 10 10', refX: 8, refY: 5, markerWidth: 5, markerHeight: 5, orient: 'auto-start-reverse' });
    const v = svg('path', { d: 'M0 0L10 5L0 10Z' }); v.style.fill = corLinha;
    seta.append(v); desenho.append(seta); linha.setAttribute(`marker-${onde}`, `url(#${id})`);
  }
  desenho.append(linha);
  return desenho;
}

function desenharTabela(tbl, usa) {
  const pr = filho(tbl, 'tblPr');
  const [cabecalho, listras] = [ligado(pr, 'firstRow'), ligado(pr, 'bandRow')];
  const comEstilo = Boolean(filho(pr, 'tableStyleId')?.textContent) && !/2D5ABB26|5940675A/.test(filho(pr, 'tableStyleId').textContent);
  const destaque = partes(usa.cores.accent1 ?? '4472C4');
  const tabela = criar('table', { position: 'absolute', inset: '0', width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed' });
  tabela.append(criar('colgroup', {}, ...filhos(filho(tbl, 'tblGrid')).map((g) => criar('col', { width: px(numero(g, 'w')) }))));
  filhos(tbl, 'tr').forEach((tr, i) => {
    const titulo = cabecalho && i === 0;
    const linha = criar('tr', { height: px(numero(tr, 'h')) });
    for (const tc of filhos(tr, 'tc')) {
      if (ligado(tc, 'hMerge') || ligado(tc, 'vMerge')) continue;
      const tcPr = filho(tc, 'tcPr');
      const semFundo = filho(tcPr, 'noFill');
      const fundo = corDe(filho(tcPr, 'solidFill'), usa) ?? (semFundo || !comEstilo ? null : titulo ? emCss(destaque) : listras && (i + (cabecalho ? 1 : 0)) % 2 === 0 ? emCss(destaque.map((x) => x * 0.35 + 0.65)) : emCss(destaque.map((x) => x * 0.18 + 0.82)));
      const texto = escrever(filho(tc, 'txBody'), [usa.outros, usa.padrao], usa, null, [], titulo && comEstilo ? { cor: '#fff', negrito: true } : {});
      Object.assign(texto.style, { position: 'static', padding: '0' });
      const td = criar('td', { verticalAlign: { ctr: 'middle', b: 'bottom' }[attr(tcPr, 'anchor')] ?? 'top', padding: [['marT', 45720], ['marR', 91440], ['marB', 45720], ['marL', 91440]].map(([n, p]) => px(numero(tcPr, n, p))).join(' '), border: comEstilo ? '1px solid #fff' : '1px solid #0006', ...(fundo ? { background: fundo } : {}) }, texto);
      for (const [n, lado] of [['lnL', 'borderLeft'], ['lnR', 'borderRight'], ['lnT', 'borderTop'], ['lnB', 'borderBottom']]) {
        const b = filho(tcPr, n);
        if (b) td.style[lado] = filho(b, 'noFill') ? 'none' : `${Math.max(1, numero(b, 'w', 12700) / PX)}px solid ${corDe(filho(b, 'solidFill'), usa) ?? '#000'}`;
      }
      td.colSpan = numero(tc, 'gridSpan', 1); td.rowSpan = numero(tc, 'rowSpan', 1);
      linha.append(td);
    }
    tabela.append(linha);
  });
  return tabela;
}

const recado = (texto) => criar('div', { position: 'absolute', inset: '0', display: 'grid', placeItems: 'center', padding: '12px', border: '1px dashed #6b7794', background: '#eef1f8', color: '#14213d', font: '16px/1.3 Arial, sans-serif', textAlign: 'center' }, texto);

async function desenharItem(sp, usa, soFixos) {
  const nome = sp.localName;
  if (nome === 'AlternateContent') {
    const escolha = filho(sp, 'Fallback')?.children.length ? filho(sp, 'Fallback') : filho(sp, 'Choice');
    return Promise.all(filhos(escolha).map((x) => desenharItem(x, usa, soFixos))).then((x) => criar('div', { display: 'contents' }, ...x));
  }
  if (!/^(sp|pic|cxnSp|grpSp|graphicFrame)$/.test(nome)) return null;
  const ph = lugar(sp);
  if (soFixos && ph) return null; // no layout e no mestre, estes são só o lugar do texto
  if (ligado(filho(sp, ...{ sp: ['nvSpPr', 'cNvPr'], pic: ['nvPicPr', 'cNvPr'], cxnSp: ['nvCxnSpPr', 'cNvPr'], grpSp: ['nvGrpSpPr', 'cNvPr'], graphicFrame: ['nvGraphicFramePr', 'cNvPr'] }[nome]), 'hidden')) return null;
  if (nome === 'grpSp') {
    const xfrm = filho(sp, 'grpSpPr', 'xfrm');
    const c = caixaDe(xfrm);
    const dentro = await Promise.all(filhos(sp).map((x) => desenharItem(x, usa, soFixos)));
    if (!c) return criar('div', { display: 'contents' }, ...dentro);
    const [ox, oy, ow, oh] = [numero(filho(xfrm, 'chOff'), 'x', c.x), numero(filho(xfrm, 'chOff'), 'y', c.y), numero(filho(xfrm, 'chExt'), 'cx', c.w) || c.w, numero(filho(xfrm, 'chExt'), 'cy', c.h) || c.h];
    const escala = `scale(${ow ? (c.w / ow) * (c.espelhoH ? -1 : 1) : 1}, ${oh ? (c.h / oh) * (c.espelhoV ? -1 : 1) : 1})`;
    const miolo = criar('div', { position: 'absolute', left: '0', top: '0', transformOrigin: '0 0', transform: `${c.espelhoH || c.espelhoV ? `translate(${c.espelhoH ? px(c.w) : 0}, ${c.espelhoV ? px(c.h) : 0}) ` : ''}${escala} translate(${px(-ox)}, ${px(-oy)})` }, ...dentro);
    return criar('div', posicao(c), miolo);
  }
  const origem = herdados(ph, usa.partesDe);
  if (nome === 'graphicFrame') {
    const c = caixaDe(filho(sp, 'xfrm')) ?? origem.map((s) => caixaDe(filho(s, 'spPr', 'xfrm'))).find(Boolean);
    if (!c) return null;
    const dados = filho(sp, 'graphic', 'graphicData');
    const tbl = filho(dados, 'tbl');
    if (tbl) return criar('div', posicao(c), desenharTabela(tbl, usa));
    const diagrama = todos(dados, 'relIds')[0];
    if (diagrama) {
      const relacao = todos(await usa.pacote.xml(usa.rels[idRel(diagrama, 'dm')]?.alvo ?? ''), 'dataModelExt')[0];
      const alvo = usa.rels[attr(relacao, 'relId')]?.alvo;
      const arvore = alvo && filho(await usa.pacote.xml(alvo), 'spTree');
      if (arvore) { const rels = await usa.pacote.ligacoes(alvo); return criar('div', posicao(c), ...await Promise.all(filhos(arvore, 'sp').map((x) => desenharItem(x, { ...usa, rels }, false)))); }
    }
    const previa = todos(dados, 'pic')[0];
    const url = previa && await figura(filho(previa, 'blipFill'), usa);
    return criar('div', posicao(c), url ? Object.assign(criar('img', { width: '100%', height: '100%' }), { src: url, alt: '' }) : recado(`${/chart/.test(attr(dados, 'uri') ?? '') ? 'Gráfico' : 'Item'}: aparece só no PowerPoint. Baixe o arquivo para ver.`));
  }
  const spPr = filho(sp, 'spPr');
  const c = caixaDe(filho(spPr, 'xfrm')) ?? origem.map((s) => caixaDe(filho(s, 'spPr', 'xfrm'))).find(Boolean);
  if (!c) return null;
  const caixa = criar('div', posicao(c));
  if (nome === 'pic') {
    const blipFill = filho(sp, 'blipFill');
    const url = await figura(blipFill, usa);
    if (!url) { caixa.append(recado('Imagem em um formato que só o PowerPoint abre.')); return caixa; }
    const r = filho(blipFill, 'srcRect');
    const [l, t, d, b] = ['l', 't', 'r', 'b'].map((x) => numero(r, x) / 100000);
    const recorte = attr(filho(spPr, 'prstGeom'), 'prst');
    const moldura = criar('div', { position: 'absolute', inset: '0', overflow: 'hidden', ...(recorte && recorte !== 'rect' ? { clipPath: `path("${contorno(recorte, c.w / PX, c.h / PX)}")` } : {}), ...(c.espelhoH || c.espelhoV ? { transform: `scale(${c.espelhoH ? -1 : 1}, ${c.espelhoV ? -1 : 1})` } : {}) },
      Object.assign(criar('img', { position: 'absolute', maxWidth: 'none', width: `${100 / (1 - l - d || 1)}%`, height: `${100 / (1 - t - b || 1)}%`, left: `${(-l * 100) / (1 - l - d || 1)}%`, top: `${(-t * 100) / (1 - t - b || 1)}%` }), { src: url, alt: attr(filho(sp, 'nvPicPr', 'cNvPr'), 'descr') ?? '' }));
    caixa.append(moldura);
    const linha = filho(spPr, 'ln') && await desenharForma(sp, c, semPreenchimento(spPr), usa);
    if (linha) caixa.append(linha);
    return caixa;
  }
  const temPintura = [...(spPr?.children ?? [])].some((x) => /Fill$/.test(x.localName)) || filho(sp, 'style');
  const forma = await desenharForma(sp, c, spPr, usa) ?? (!temPintura && origem.length ? await desenharForma(sp, c, filho(origem.find((s) => [...(filho(s, 'spPr')?.children ?? [])].some((x) => /Fill$/.test(x.localName))), 'spPr'), usa) : null);
  if (forma) caixa.append(forma);
  const txBody = filho(sp, 'txBody');
  if (txBody && nome === 'sp') {
    const tipo = familia(attr(ph, 'type') ?? undefined);
    const doMestre = !ph ? usa.outros : tipo === 'title' ? usa.titulos : /^(dt|ftr|sldNum)$/.test(tipo) ? usa.outros : usa.corpos;
    const corpos = origem.map((s) => filho(s, 'txBody')).filter(Boolean);
    caixa.append(escrever(txBody, [...corpos.map((b) => filho(b, 'lstStyle')), doMestre, usa.padrao].filter(Boolean), usa, corDe(filho(sp, 'style', 'fontRef'), usa), corpos));
  }
  return caixa;
}

// Só a borda da imagem: a mesma forma, sem o preenchimento.
function semPreenchimento(spPr) {
  const copia = spPr.cloneNode(true);
  for (const x of [...copia.children]) if (/Fill$/.test(x.localName)) x.remove();
  return copia;
}

export async function montar(bytes) {
  const pacote = await abrirPacote(bytes);
  const raiz = await pacote.xml('ppt/presentation.xml');
  if (!raiz) throw new Error('Não é uma apresentação.');
  const relsRaiz = await pacote.ligacoes('ppt/presentation.xml');
  const [w, h] = [numero(filho(raiz, 'sldSz'), 'cx', 12192000), numero(filho(raiz, 'sldSz'), 'cy', 6858000)];
  const no = criar('div', {});
  no.className = 'leitor-paginas';
  const slides = filhos(filho(raiz, 'sldIdLst')).map((s) => relsRaiz[idRel(s)]?.alvo).filter(Boolean);
  const parte = async (caminho) => ({ caminho, xml: caminho ? await pacote.xml(caminho) : null, rels: caminho ? await pacote.ligacoes(caminho) : {} });
  const da = (x, tipo) => parte(Object.values(x.rels).find((r) => r.tipo === tipo)?.alvo);
  let pagina = 0;
  for (const caminho of slides) {
    pagina += 1;
    const slide = await parte(caminho);
    if (!slide.xml || attr(slide.xml, 'show') === '0') continue;
    const layout = await da(slide, 'slideLayout');
    const mestre = await da(layout, 'slideMaster');
    const tema = (await da(mestre, 'theme')).xml;
    const mapaDe = (x) => Object.fromEntries([...(x?.attributes ?? [])].map((a) => [a.name, a.value]));
    const troca = [slide, layout].map((x) => filho(x.xml, 'clrMapOvr', 'overrideClrMapping')).find(Boolean);
    const fontes = filho(tema, 'themeElements', 'fontScheme');
    const usa = {
      pacote, pagina, cores: coresDoTema(tema), mapa: mapaDe(troca ?? filho(mestre.xml, 'clrMap')), partesDe: [layout.xml, mestre.xml],
      fontes: { titulo: attr(filho(fontes, 'majorFont', 'latin'), 'typeface') || 'Calibri', texto: attr(filho(fontes, 'minorFont', 'latin'), 'typeface') || 'Calibri' },
      titulos: filho(mestre.xml, 'txStyles', 'titleStyle'), corpos: filho(mestre.xml, 'txStyles', 'bodyStyle'), outros: filho(mestre.xml, 'txStyles', 'otherStyle'), padrao: filho(raiz, 'defaultTextStyle'),
    };
    const folha = criar('div', { position: 'relative', width: px(w), height: px(h), overflow: 'hidden', background: '#fff', color: emCss(partes(usa.cores[usa.mapa.tx1 ?? 'dk1'] ?? '000000')) });
    folha.setAttribute('role', 'group');
    folha.setAttribute('aria-label', `Slide ${pagina} de ${slides.length}`);
    for (const x of [slide, layout, mestre]) {
      const bg = filho(x.xml, 'cSld', 'bg');
      if (!bg) continue;
      const css = fundoCss(filho(bg, 'bgPr') ? await pintura(filho(bg, 'bgPr'), { ...usa, rels: x.rels }) : { cor: corDe(filho(bg, 'bgRef'), usa) });
      if (css) folha.style.background = css;
      break;
    }
    const camadas = [[slide, false]];
    if (ligado(slide.xml, 'showMasterSp', true)) { camadas.unshift([layout, true]); if (ligado(layout.xml, 'showMasterSp', true)) camadas.unshift([mestre, true]); }
    for (const [x, fixos] of camadas) {
      for (const item of filhos(filho(x.xml, 'cSld', 'spTree'))) {
        // Um item estranho não pode derrubar a apresentação inteira.
        try { const feito = await desenharItem(item, { ...usa, rels: x.rels }, fixos); if (feito) folha.append(feito); } catch (erro) { console.error(erro); }
      }
    }
    no.append(folha);
  }
  if (!no.children.length) throw new Error('Apresentação sem slides.');
  return { no, largura: w / PX, preencher: true };
}
