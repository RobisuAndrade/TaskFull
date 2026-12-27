// Conta do recorte da foto. x e y são o meio do quadrado, em pontos da imagem; zoom 1 pega o maior quadrado que cabe.
export const ZOOM_MAX = 4;
const entre = (v, min, max) => Math.min(max, Math.max(min, v));
export const ladoDo = ({ w, h }, zoom) => Math.min(w, h) / zoom;

// O quadrado nunca sai da imagem, para não sobrar canto vazio.
export function encaixar(img, { x, y, zoom }) {
  const z = entre(zoom, 1, ZOOM_MAX);
  const meio = ladoDo(img, z) / 2;
  return { zoom: z, x: entre(x, meio, img.w - meio), y: entre(y, meio, img.h - meio) };
}

// Em foto em pé, o rosto costuma ficar mais para cima do que o meio.
export const recorteInicial = (img) => encaixar(img, { zoom: 1, x: img.w / 2, y: Math.min(img.w, img.h) / 2 + Math.max(0, img.h - img.w) * 0.3 });

// dx e dy: quanto o dedo andou, em partes do quadro (1 = o quadro inteiro). A foto acompanha o dedo.
export const mover = (img, r, dx, dy) => encaixar(img, { ...r, x: r.x - dx * ladoDo(img, r.zoom), y: r.y - dy * ladoDo(img, r.zoom) });

// Aproxima sem tirar do lugar o ponto que está embaixo do dedo ou do mouse (px e py, de 0 a 1 no quadro).
export function aproximar(img, r, zoom, px = 0.5, py = 0.5) {
  const z = entre(zoom, 1, ZOOM_MAX);
  const muda = ladoDo(img, r.zoom) - ladoDo(img, z);
  return encaixar(img, { zoom: z, x: r.x + (px - 0.5) * muda, y: r.y + (py - 0.5) * muda });
}
