// A correção em cima do texto: o texto do aluno nunca é alterado.
// Cada marca guarda de qual pedaço até qual pedaço ela vale e o que entra no lugar.
export const dividir = (texto) =>
  texto.match(/[\p{L}\p{M}\p{N}]+(?:['’-][\p{L}\p{M}\p{N}]+)*|\s+|[^\p{L}\p{M}\p{N}\s]/gu) ?? [];

export const ehEspaco = (p) => /^\s+$/.test(p);

export function marcar(marcas, nova) {
  const fora = marcas.filter((m) => m.fim < nova.ini || m.ini > nova.fim);
  return [...fora, nova].sort((a, b) => a.ini - b.ini);
}

export const desmarcar = (marcas, ini) => marcas.filter((m) => m.ini !== ini);

// Lista de trechos para desenhar: soltos ({i, texto}) e marcados ({marca, texto})
export function montar(texto, marcas = []) {
  const partes = dividir(texto);
  const saida = [];
  for (let i = 0; i < partes.length; i++) {
    const marca = marcas.find((m) => m.ini === i);
    if (marca) {
      saida.push({ marca, texto: partes.slice(i, marca.fim + 1).join('') });
      i = marca.fim;
    } else saida.push({ i, texto: partes[i] });
  }
  return saida;
}

// "8,5" vira 8.5. Fora de 0 a 10, ou texto inválido, devolve null.
export function lerNota(texto) {
  const t = String(texto).trim().replace(',', '.');
  if (!/^\d{1,2}(\.\d{1,2})?$/.test(t)) return null;
  const n = Number(t);
  return n >= 0 && n <= 10 ? n : null;
}
export const mostrarNota = (n) => n.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 2 });
