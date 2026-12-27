// Busca sem ligar para acento, maiúscula ou ordem das palavras: "silva mar" acha "Marina Silva".
const limpo = (t) => String(t ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
export function combina(busca, ...textos) {
  const tudo = limpo(textos.join(' '));
  return limpo(busca).split(/\s+/).every((p) => tudo.includes(p));
}
