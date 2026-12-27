// Só no navegador: lê o arquivo escolhido e prepara a foto.
import { ladoDo } from './recorte.js';

const LADO = 256;

export const emBase64 = (arquivo) => new Promise((ok, erro) => {
  const l = new FileReader();
  l.onload = () => ok(l.result.slice(l.result.indexOf(',') + 1));
  l.onerror = () => erro(l.error);
  l.readAsDataURL(arquivo);
});

// Abre a foto escolhida para o recorte. Quem chama libera a memória com URL.revokeObjectURL(url).
export async function abrirFoto(arquivo) {
  const url = URL.createObjectURL(arquivo);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return { url, img, w: img.naturalWidth, h: img.naturalHeight };
  } catch (x) { URL.revokeObjectURL(url); throw x; }
}

// Corta no quadrado escolhido e encolhe: uma foto de 5 MB vira uns 15 KB. Nada da foto original é enviado, nem o local onde foi tirada.
export function recortarFoto({ img, w, h }, { x, y, zoom }) {
  const lado = ladoDo({ w, h }, zoom);
  const tela = document.createElement('canvas');
  tela.width = LADO;
  tela.height = LADO;
  const c = tela.getContext('2d');
  c.fillStyle = '#fff';
  c.fillRect(0, 0, LADO, LADO);
  c.imageSmoothingQuality = 'high';
  c.drawImage(img, x - lado / 2, y - lado / 2, lado, lado, 0, 0, LADO, LADO);
  return tela.toDataURL('image/jpeg', 0.82);
}

export const emBlob = (base64, tipo) => new Blob([Uint8Array.from(atob(base64), (x) => x.charCodeAt(0))], { type: tipo });

export function baixar(base64, nome, tipo) {
  const url = URL.createObjectURL(emBlob(base64, tipo));
  const a = Object.assign(document.createElement('a'), { href: url, download: nome });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
