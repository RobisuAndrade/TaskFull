// Só no navegador: lê o arquivo escolhido e prepara a foto.
const LADO = 256;

export const emBase64 = (arquivo) => new Promise((ok, erro) => {
  const l = new FileReader();
  l.onload = () => ok(l.result.slice(l.result.indexOf(',') + 1));
  l.onerror = () => erro(l.error);
  l.readAsDataURL(arquivo);
});

// Corta no quadrado e encolhe: uma foto de 5 MB vira uns 15 KB. Nada da foto original é enviado, nem o local onde foi tirada.
export async function prepararFoto(arquivo) {
  const url = URL.createObjectURL(arquivo);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const { naturalWidth: w, naturalHeight: h } = img;
    const lado = Math.min(w, h);
    const tela = document.createElement('canvas');
    tela.width = LADO;
    tela.height = LADO;
    const c = tela.getContext('2d');
    c.fillStyle = '#fff';
    c.fillRect(0, 0, LADO, LADO);
    c.imageSmoothingQuality = 'high';
    // Em foto em pé, o rosto costuma ficar mais para cima do que o meio.
    c.drawImage(img, (w - lado) / 2, (h - lado) * 0.3, lado, lado, 0, 0, LADO, LADO);
    return tela.toDataURL('image/jpeg', 0.82);
  } finally { URL.revokeObjectURL(url); }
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
