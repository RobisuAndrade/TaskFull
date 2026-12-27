// A imagem vai dentro do banco, então precisa ser pequena: no máximo 900 pontos e uns 150 KB.
const MAXIMO = 200_000;

export async function encolherImagem(arquivo) {
  const foto = await createImageBitmap(arquivo);
  const tela = document.createElement('canvas');
  for (let lado = 900; lado >= 300; lado -= 200) {
    const escala = Math.min(1, lado / Math.max(foto.width, foto.height));
    const w = tela.width = Math.max(1, Math.round(foto.width * escala));
    const h = tela.height = Math.max(1, Math.round(foto.height * escala));
    const c = tela.getContext('2d');
    c.fillStyle = '#fff'; // o fundo transparente viraria preto em JPG
    c.fillRect(0, 0, w, h);
    c.drawImage(foto, 0, 0, w, h);
    for (const q of [0.82, 0.6]) {
      const src = tela.toDataURL('image/jpeg', q);
      if (src.length <= MAXIMO) return { src, w, h };
    }
  }
  throw new Error('Imagem grande demais');
}
