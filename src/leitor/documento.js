// Word (.docx) com a biblioteca docx-preview, dentro do navegador.
import { renderAsync } from 'docx-preview';
import { linkDeFora } from './pacote.js';

// Calibri e Cambria não existem no telefone: sem uma segunda opção, o texto cairia em Times.
const comReserva = (fontes) => (/(sans-serif|serif|monospace)\s*$/.test(fontes) ? fontes : `${fontes}, ${/times|georgia|cambria|garamond|book/i.test(fontes) ? 'serif' : /courier|consolas/i.test(fontes) ? 'monospace' : 'Carlito, Arial, sans-serif'}`);
const semRede = (css) => css.replace(/@import[^;]*;?/gi, '').replace(/url\(\s*["']?(?!data:|#)[^)]*\)/gi, 'none');

export async function montar(bytes, { telefone }) {
  const corpo = document.createElement('div');
  const estilos = document.createElement('div');
  await renderAsync(bytes, corpo, estilos, {
    className: 'docx', inWrapper: true, useBase64URL: true, renderAltChunks: false, renderComments: false, ignoreFonts: true,
    // No telefone a folha A4 ficaria com letra minúscula. O texto corre na largura da tela, como no Word do telefone.
    ignoreWidth: telefone, ignoreHeight: telefone, breakPages: !telefone,
  });
  // O arquivo pode vir de qualquer lugar: nada que rode código ou busque algo na internet passa daqui.
  corpo.querySelectorAll('script, iframe, object, embed, form, link, meta').forEach((x) => x.remove());
  for (const x of corpo.querySelectorAll('*')) {
    for (const { name, value } of [...x.attributes]) {
      if (/^on/i.test(name)) x.removeAttribute(name);
      else if (name === 'style') x.setAttribute(name, semRede(value).replace(/font-family:\s*([^;]+)/gi, (_, f) => `font-family: ${comReserva(f)}`));
      else if (/^(src|href|xlink:href)$/i.test(name) && x.localName !== 'a' && !value.startsWith('data:')) x.removeAttribute(name);
    }
    if (x.localName === 'a') {
      const href = x.getAttribute('href') ?? '';
      if (linkDeFora(href)) { x.target = '_blank'; x.rel = 'noopener noreferrer'; } else x.removeAttribute('href');
    }
  }
  const css = [...estilos.querySelectorAll('style')].map((x) => semRede(x.textContent)).join('\n')
    // Os marcadores de lista usam símbolos de uma fonte que só existe no Windows: viram um ponto.
    .replace(/[\uf000-\uf0ff]/g, '•')
    .replace(/font-family:\s*([^;}]+)/gi, (_, f) => `font-family: ${comReserva(f)}`)
    .replace(/(--docx-\w+-font:\s*)([^;}]+)/gi, (_, a, f) => a + comReserva(f));
  const no = document.createElement('div');
  // Separado do resto da página: o estilo do documento não mexe no site, nem o do site no documento.
  const raiz = no.attachShadow({ mode: 'open' });
  const folha = document.createElement('style');
  folha.textContent = `${css}
    :host { display: block; color: #000; font: 11pt/1.3 Carlito, Arial, sans-serif; }
    .docx-wrapper { display: block; padding: 0; background: none; }
    .docx-wrapper > section.docx { position: relative; box-sizing: border-box; margin: 0 auto 16px; background: #fff; box-shadow: 0 1px 4px rgb(20 33 61 / .22); overflow: hidden; overflow-wrap: break-word; }
    .docx-wrapper > section.docx:last-of-type { margin-bottom: 0; }
    img, svg { max-width: 100%; }
    ${telefone ? '.docx-wrapper > section.docx { width: auto !important; min-height: 0 !important; padding: 22px 18px !important; } table { max-width: 100%; } td, th { overflow-wrap: anywhere; }' : ''}`;
  raiz.append(folha, corpo);
  const largura = Math.max(0, ...[...corpo.querySelectorAll('section.docx')].map((x) => (parseFloat(x.style.width) || 0) * (x.style.width.endsWith('pt') ? 96 / 72 : 1)));
  return { no, largura: telefone ? 0 : largura || 816 };
}
