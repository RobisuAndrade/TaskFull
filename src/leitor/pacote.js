// Word, Excel e PowerPoint são pacotes .zip com XML dentro. Tudo é lido aqui no navegador: o arquivo não vai para nenhum outro site.
import JSZip from 'jszip';

export const filhos = (no, nome) => [...(no?.children ?? [])].filter((x) => !nome || x.localName === nome);
export const filho = (no, ...nomes) => nomes.reduce((x, nome) => filhos(x, nome)[0], no);
export const todos = (no, nome) => [...(no?.getElementsByTagNameNS('*', nome) ?? [])];
export const attr = (no, nome) => no?.getAttribute(nome) ?? null;
export const numero = (no, nome, padrao = 0) => { const v = parseFloat(attr(no, nome)); return Number.isFinite(v) ? v : padrao; };
export const ligado = (no, nome, padrao = false) => { const v = attr(no, nome); return v === null ? padrao : v === '1' || v === 'true'; };
export const idRel = (no, nome = 'id') => no?.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', nome) || null;

const IMAGENS = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', svg: 'image/svg+xml', webp: 'image/webp', bmp: 'image/bmp' };

export async function abrirPacote(bytes) {
  const zip = await JSZip.loadAsync(bytes);
  const xmls = new Map();
  const xml = (caminho) => {
    if (!xmls.has(caminho)) {
      xmls.set(caminho, (async () => {
        const texto = await zip.file(caminho)?.async('string');
        return texto ? new DOMParser().parseFromString(texto, 'application/xml').documentElement : null;
      })());
    }
    return xmls.get(caminho);
  };
  // As ligações de uma parte com as outras: { rId1: { tipo, alvo, fora } }
  const ligacoes = async (caminho) => {
    const corte = caminho.lastIndexOf('/') + 1;
    const raiz = await xml(`${caminho.slice(0, corte)}_rels/${caminho.slice(corte)}.rels`);
    return Object.fromEntries(filhos(raiz).map((r) => {
      const alvo = attr(r, 'Target') ?? '';
      const fora = attr(r, 'TargetMode') === 'External';
      return [attr(r, 'Id'), { tipo: attr(r, 'Type')?.split('/').pop(), alvo: fora ? alvo : new URL(alvo, `http://x/${caminho}`).pathname.slice(1), fora }];
    }));
  };
  const imagem = async (caminho) => {
    const tipo = IMAGENS[caminho.split('.').pop().toLowerCase()];
    const dados = tipo && await zip.file(decodeURIComponent(caminho))?.async('base64');
    return dados ? `data:${tipo};base64,${dados}` : null;
  };
  return { xml, ligacoes, imagem };
}

// Só estes endereços viram link. "javascript:" e parecidos ficam de fora.
export const linkDeFora = (x) => (/^(https?:|mailto:)/i.test(x ?? '') ? x : null);

export function criar(nome, estilo, ...dentro) {
  const no = document.createElement(nome);
  Object.assign(no.style, estilo);
  no.append(...dentro.filter((x) => x !== null && x !== undefined));
  return no;
}

// Cores do tema, na ordem dos nomes que o Office usa.
export function coresDoTema(tema) {
  const cores = {};
  for (const x of filhos(filho(tema, 'themeElements', 'clrScheme'))) {
    const c = x.children[0];
    cores[x.localName] = attr(c, 'lastClr') ?? attr(c, 'val') ?? '000000';
  }
  return cores;
}

const limitar = (x) => Math.max(0, Math.min(1, x));
export const partes = (hex) => [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255 || 0);
export const emCss = (rgb, alfa = 1) => `rgb(${rgb.map((x) => Math.round(limitar(x) * 255)).join(' ')}${alfa < 1 ? ` / ${alfa}` : ''})`;

// Clarear e escurecer mexe só na luz da cor (HSL), como no Office.
export function mudarLuz(rgb, conta) {
  const max = Math.max(...rgb); const min = Math.min(...rgb); const d = max - min;
  const l = (max + min) / 2;
  const s = d ? d / (1 - Math.abs(2 * l - 1)) : 0;
  const [r, g, b] = rgb;
  const h = !d ? 0 : max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  const l2 = limitar(conta(l));
  const c = (1 - Math.abs(2 * l2 - 1)) * limitar(s);
  const x = c * (1 - Math.abs((h % 2) - 1));
  const base = [[c, x, 0], [x, c, 0], [0, c, x], [0, x, c], [x, 0, c], [c, 0, x]][Math.floor(h) % 6];
  return base.map((v) => v + l2 - c / 2);
}
