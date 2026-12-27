// Excel (.xlsx): mostra os valores já calculados, com as cores, larguras e formatos principais.
import { abrirPacote, attr, coresDoTema, criar, emCss, filho, filhos, idRel, ligado, mudarLuz, numero, partes, todos } from './pacote.js';
import { colunaDe, formatar, letra } from './numeros.js';

const MAX_LINHAS = 500;
const MAX_COLUNAS = 60;
const TEMA = ['lt1', 'dk1', 'lt2', 'dk2', 'accent1', 'accent2', 'accent3', 'accent4', 'accent5', 'accent6'];
const textoDe = (no) => (filhos(no, 'r').length ? filhos(no, 'r').map((r) => filho(r, 't')?.textContent ?? '').join('') : filho(no, 't')?.textContent ?? '');

function lerEstilos(raiz, cores) {
  const cor = (no) => {
    if (!no) return null;
    const hex = attr(no, 'rgb')?.slice(-6) ?? cores[TEMA[numero(no, 'theme', -1)]];
    const tinta = numero(no, 'tint');
    return hex ? emCss(mudarLuz(partes(hex), (l) => (tinta < 0 ? l * (1 + tinta) : l * (1 - tinta) + tinta))) : null;
  };
  const formatos = Object.fromEntries(filhos(filho(raiz, 'numFmts')).map((x) => [attr(x, 'numFmtId'), attr(x, 'formatCode')]));
  const fontes = filhos(filho(raiz, 'fonts')).map((f) => ({
    ...(filho(f, 'b') && ligado(filho(f, 'b'), 'val', true) ? { fontWeight: '700' } : {}), ...(filho(f, 'i') && ligado(filho(f, 'i'), 'val', true) ? { fontStyle: 'italic' } : {}),
    ...(filho(f, 'u') ? { textDecoration: 'underline' } : filho(f, 'strike') ? { textDecoration: 'line-through' } : {}),
    ...(filho(f, 'sz') ? { fontSize: `${numero(filho(f, 'sz'), 'val', 11)}pt` } : {}), ...(cor(filho(f, 'color')) ? { color: cor(filho(f, 'color')) } : {}),
  }));
  const fundos = filhos(filho(raiz, 'fills')).map((f) => (attr(filho(f, 'patternFill'), 'patternType') === 'solid' ? cor(filho(f, 'patternFill', 'fgColor')) : null));
  const bordas = filhos(filho(raiz, 'borders')).map((b) => Object.fromEntries([['right', 'borderRight'], ['bottom', 'borderBottom'], ['left', 'borderLeft'], ['top', 'borderTop']].flatMap(([de, para]) => {
    const tipo = attr(filho(b, de), 'style');
    return tipo && tipo !== 'none' ? [[para, `${/medium|thick|double/.test(tipo) ? 2 : 1}px solid ${cor(filho(b, de, 'color')) ?? '#000'}`]] : [];
  })));
  return filhos(filho(raiz, 'cellXfs')).map((x) => {
    const a = filho(x, 'alignment');
    const lado = { center: 'center', right: 'right', left: 'left', justify: 'justify', centerContinuous: 'center' }[attr(a, 'horizontal')];
    const altura = { center: 'middle', top: 'top' }[attr(a, 'vertical')];
    const quebra = ligado(a, 'wrapText');
    return {
      formato: formatos[attr(x, 'numFmtId')] ?? numero(x, 'numFmtId'),
      fundo: fundos[numero(x, 'fillId')] ?? null, quebra, lado,
      css: { ...fontes[numero(x, 'fontId')], ...bordas[numero(x, 'borderId')], ...(lado ? { textAlign: lado } : {}), ...(altura ? { verticalAlign: altura } : {}), ...(quebra ? { whiteSpace: 'pre-wrap' } : {}) },
    };
  });
}

function desenharAba(raiz, { estilos, frases, de1904 }) {
  const celulas = new Map(); // "linha,coluna"
  const alturas = {};
  const escondidas = new Set();
  let ultimaLinha = 0; let ultimaColuna = 0; let cortou = false;
  let linhaAtual = 0;
  for (const l of filhos(filho(raiz, 'sheetData'), 'row')) {
    const n = numero(l, 'r', linhaAtual + 1); linhaAtual = n;
    if (n > MAX_LINHAS) { cortou ||= filhos(l, 'c').some((c) => c.children.length); continue; }
    if (ligado(l, 'hidden')) escondidas.add(n);
    if (attr(l, 'ht')) alturas[n] = numero(l, 'ht') * 96 / 72;
    let coluna = 0;
    for (const c of filhos(l, 'c')) {
      coluna = attr(c, 'r') ? colunaDe(attr(c, 'r')) : coluna + 1;
      const estilo = estilos[numero(c, 's')] ?? { css: {}, formato: 0 };
      const v = filho(c, 'v')?.textContent;
      const tipo = attr(c, 't');
      const eNumero = v !== undefined && (!tipo || tipo === 'n');
      const texto = tipo === 's' ? frases[v] ?? '' : tipo === 'inlineStr' ? textoDe(filho(c, 'is')) : v === undefined ? '' : tipo === 'b' ? (v === '1' ? 'VERDADEIRO' : 'FALSO') : eNumero ? formatar(Number(v), estilo.formato, de1904) : v;
      if (!texto && !estilo.fundo && !Object.keys(estilo.css).some((k) => k.startsWith('border'))) continue;
      if (coluna > MAX_COLUNAS) { cortou ||= Boolean(texto); continue; }
      celulas.set(`${n},${coluna}`, { texto, estilo, eNumero });
      if (texto || estilo.fundo) { ultimaLinha = Math.max(ultimaLinha, n); ultimaColuna = Math.max(ultimaColuna, coluna); }
    }
  }
  const juntas = new Map(); const cobertas = new Set();
  for (const m of todos(raiz, 'mergeCell')) {
    const [a, b = a] = attr(m, 'ref').split(':');
    const [l1, c1, l2, c2] = [parseInt(a.replace(/\D/g, ''), 10), colunaDe(a), Math.min(MAX_LINHAS, parseInt(b.replace(/\D/g, ''), 10)), Math.min(MAX_COLUNAS, colunaDe(b))];
    if (l1 > MAX_LINHAS || c1 > MAX_COLUNAS) continue;
    juntas.set(`${l1},${c1}`, [l2 - l1 + 1, c2 - c1 + 1]);
    for (let l = l1; l <= l2; l += 1) for (let c = c1; c <= c2; c += 1) if (l !== l1 || c !== c1) cobertas.add(`${l},${c}`);
    if (celulas.has(`${l1},${c1}`)) { ultimaLinha = Math.max(ultimaLinha, l2); ultimaColuna = Math.max(ultimaColuna, c2); }
  }
  const padrao = numero(filho(raiz, 'sheetFormatPr'), 'defaultColWidth', 9.14);
  const larguras = {};
  for (const c of filhos(filho(raiz, 'cols'))) for (let i = numero(c, 'min'); i <= Math.min(MAX_COLUNAS, numero(c, 'max')); i += 1) larguras[i] = ligado(c, 'hidden') ? 0 : numero(c, 'width', padrao);
  const colunas = Array.from({ length: Math.max(6, ultimaColuna) }, (_, i) => i + 1);
  // Data ou número que não cabe alarga a coluna, em vez de virar ##### como no Excel.
  const minimas = {};
  for (const [k, x] of celulas) if (x.eNumero) { const c = Number(k.split(',')[1]); minimas[c] = Math.max(minimas[c] ?? 0, x.texto.length * 7.6 + 10); }
  const px = (c) => (larguras[c] === 0 ? 0 : Math.round(Math.max((larguras[c] ?? padrao) * 7 + 5, minimas[c] ?? 0)));
  const grade = !(attr(filho(raiz, 'sheetViews', 'sheetView'), 'showGridLines') === '0');

  const tabela = criar('table', { width: `${colunas.reduce((s, c) => s + px(c), 40)}px` });
  tabela.className = `planilha ${grade ? '' : 'sem-grade'}`;
  tabela.append(criar('colgroup', {}, criar('col', { width: '40px' }), ...colunas.map((c) => criar('col', { width: `${px(c)}px` }))));
  tabela.append(criar('thead', {}, criar('tr', {}, criar('td', {}), ...colunas.map((c) => criar('th', {}, letra(c))))));
  const corpo = criar('tbody', {});
  for (let l = 1; l <= Math.max(12, ultimaLinha); l += 1) {
    if (escondidas.has(l)) continue;
    const linha = criar('tr', alturas[l] ? { height: `${alturas[l]}px` } : {}, criar('th', {}, `${l}`));
    for (const c of colunas) {
      if (cobertas.has(`${l},${c}`)) continue;
      const x = celulas.get(`${l},${c}`);
      const td = criar('td', x?.estilo.css ?? {}, x?.texto ?? '');
      if (x?.estilo.fundo) td.style.backgroundColor = x.estilo.fundo;
      if (x?.eNumero && !x.estilo.lado) td.style.textAlign = 'right';
      const [rs, cs] = juntas.get(`${l},${c}`) ?? [1, 1];
      if (rs > 1) td.rowSpan = rs;
      if (cs > 1) td.colSpan = cs;
      // Texto comprido passa por cima da vizinha vazia, como no Excel.
      if (x?.texto && !x.eNumero && cs === 1 && !x.estilo.quebra && !celulas.get(`${l},${c + 1}`)) td.className = 'passa';
      linha.append(td);
    }
    corpo.append(linha);
  }
  tabela.append(corpo);
  return { tabela, cortou };
}

export async function montar(bytes) {
  const pacote = await abrirPacote(bytes);
  const livro = await pacote.xml('xl/workbook.xml');
  if (!livro) throw new Error('Não é uma planilha.');
  const rels = await pacote.ligacoes('xl/workbook.xml');
  const caminho = (tipo) => Object.values(rels).find((r) => r.tipo === tipo)?.alvo;
  const cores = coresDoTema(await pacote.xml(caminho('theme') ?? ''));
  const estilos = lerEstilos(await pacote.xml(caminho('styles') ?? ''), cores);
  const frases = filhos(await pacote.xml(caminho('sharedStrings') ?? ''), 'si').map(textoDe);
  const de1904 = ligado(filho(livro, 'workbookPr'), 'date1904');
  const abas = filhos(filho(livro, 'sheets')).filter((a) => !/hidden/i.test(attr(a, 'state') ?? '') && rels[idRel(a)]?.tipo === 'worksheet');
  if (!abas.length) throw new Error('Planilha sem abas.');
  const no = criar('div', {});
  const guias = [];
  const mostrar = async (i) => {
    const alvo = rels[idRel(abas[i])].alvo;
    const { tabela, cortou } = desenharAba(await pacote.xml(alvo), { estilos, frases, de1904 });
    const temDesenho = Object.values(await pacote.ligacoes(alvo)).some((r) => r.tipo === 'drawing');
    const avisos = [cortou && `Aqui aparecem as primeiras ${MAX_LINHAS} linhas e ${MAX_COLUNAS} colunas.`, temDesenho && 'Gráficos e imagens desta aba só aparecem no Excel.'].filter(Boolean);
    no.replaceChildren(tabela, ...(avisos.length ? [Object.assign(criar('p', {}, `${avisos.join(' ')} Baixe o arquivo para ver tudo.`), { className: 'planilha-aviso' })] : []));
    guias.forEach((g, j) => g.setAttribute('aria-pressed', `${i === j}`));
  };
  abas.forEach((a, i) => {
    const g = criar('button', {}, attr(a, 'name') ?? `Aba ${i + 1}`);
    g.type = 'button';
    g.addEventListener('click', () => mostrar(i).catch(console.error));
    guias.push(g);
  });
  await mostrar(0);
  return { no, guias: guias.length > 1 ? guias : [] };
}
