// PDF com a biblioteca pdf.js, a mesma do Firefox, servida pelo próprio site.
import { GlobalWorkerOptions, getDocument } from 'pdfjs-dist/legacy/build/pdf.min.mjs';
import operario from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';
import jbig2 from 'pdfjs-dist/wasm/jbig2.wasm?url';
import openjpeg from 'pdfjs-dist/wasm/openjpeg.wasm?url';
import qcms from 'pdfjs-dist/wasm/qcms_bg.wasm?url';

GlobalWorkerOptions.workerSrc = operario;
const fontes = import.meta.glob('/node_modules/pdfjs-dist/standard_fonts/*.{pfb,ttf}', { query: '?url', import: 'default' });
const programas = { 'jbig2.wasm': jbig2, 'openjpeg.wasm': openjpeg, 'qcms_bg.wasm': qcms };
const LIMITE = 14_000_000; // pontos por página; acima disso o iPhone deixa a página em branco

// Fontes comuns e leitores de imagem escaneada só são baixados quando o PDF precisa.
class Pecas {
  async fetch({ filename }) {
    const url = programas[filename] ?? await fontes[`/node_modules/pdfjs-dist/standard_fonts/${filename}`]?.();
    if (!url) throw new Error(`Sem ${filename}`);
    return new Uint8Array(await (await fetch(url)).arrayBuffer());
  }
}

export async function montar(bytes, { palco }) {
  const tarefa = getDocument({ data: bytes, BinaryDataFactory: Pecas, useWorkerFetch: false, isEvalSupported: false, enableXfa: false });
  const doc = await tarefa.promise;
  const no = document.createElement('div');
  no.className = 'leitor-paginas';
  const paginas = [];
  let escala = 1;
  const primeira = (await doc.getPage(1)).getViewport({ scale: 96 / 72 });
  for (let n = 1; n <= doc.numPages; n += 1) {
    const tela = document.createElement('canvas');
    tela.setAttribute('role', 'img');
    tela.setAttribute('aria-label', `Página ${n} de ${doc.numPages}`);
    Object.assign(tela.style, { width: `${primeira.width}px`, height: `${primeira.height}px` });
    no.append(tela);
    paginas.push({ n, tela, perto: false, feita: 0, desenho: null });
  }
  const desenhar = async (p) => {
    const alvo = escala * Math.min(window.devicePixelRatio || 1, 2);
    if (!p.perto || p.feita === alvo) return;
    p.feita = alvo;
    p.desenho?.cancel();
    try {
      const pagina = await doc.getPage(p.n);
      if (!p.perto || p.feita !== alvo) return;
      const { width, height } = pagina.getViewport({ scale: 96 / 72 });
      Object.assign(p.tela.style, { width: `${width}px`, height: `${height}px` });
      const vista = pagina.getViewport({ scale: (96 / 72) * Math.min(alvo, Math.sqrt(LIMITE / (width * height))) });
      const nova = document.createElement('canvas');
      nova.width = Math.ceil(vista.width); nova.height = Math.ceil(vista.height);
      p.desenho = pagina.render({ canvas: nova, viewport: vista });
      await p.desenho.promise;
      if (!p.perto || p.feita !== alvo) return;
      p.tela.width = nova.width; p.tela.height = nova.height;
      p.tela.getContext('2d').drawImage(nova, 0, 0);
      nova.width = 0;
    } catch (x) { if (x?.name !== 'RenderingCancelledException') { console.error(x); p.feita = 0; } }
  };
  // Só as páginas perto da tela ficam desenhadas, para não pesar no telefone.
  const vigia = new IntersectionObserver((mudancas) => {
    for (const m of mudancas) {
      const p = paginas.find((x) => x.tela === m.target);
      p.perto = m.isIntersecting;
      if (p.perto) desenhar(p); else { p.desenho?.cancel(); p.feita = 0; p.tela.width = 0; }
    }
  }, { root: palco, rootMargin: '900px 0px' });
  paginas.forEach((p) => vigia.observe(p.tela));
  return {
    no, largura: primeira.width,
    aoMudarEscala: (nova) => { escala = nova; paginas.forEach(desenhar); },
    fechar: () => { vigia.disconnect(); tarefa.destroy(); },
  };
}
