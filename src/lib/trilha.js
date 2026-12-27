// Por onde a pessoa passou nesta aba. O navegador não conta de onde ela veio, então o site anota.
// Sem React nem navegador, para dar para testar.
const parte = (caminho) => caminho.split('/')[1];

export const NOVA = { lista: [], pos: -1 };

// tipo: PUSH (tela nova), REPLACE (troca a atual) ou POP (voltar, avançar ou recarregar).
export function anotar({ lista, pos }, tipo, tela) {
  if (lista[pos]?.key === tela.key) return { lista: lista.with(pos, tela), pos };
  if (tipo === 'PUSH') return { lista: [...lista.slice(0, pos + 1), tela], pos: pos + 1 };
  if (tipo === 'REPLACE' && pos >= 0) return { lista: lista.with(pos, tela), pos };
  const achada = lista.findIndex((x) => x.key === tela.key);
  return achada < 0 ? { lista: [tela], pos: 0 } : { lista, pos: achada };
}

// Quantos passos voltar para chegar à tela anterior, sem sair da área (professor, aluno, admin). 0: não há para onde.
// pular: começo do endereço das telas que não contam, como outras lousas ao sair da lousa.
export function passosAteAnterior({ lista, pos }, area, pular) {
  for (let i = pos - 1; i >= 0; i -= 1) {
    if (parte(lista[i].caminho) !== parte(area)) return 0;
    if (!pular || !lista[i].caminho.startsWith(pular)) return i - pos;
  }
  return 0;
}

// Quantos passos voltar para chegar a um endereço. longe: procura além da tela imediatamente anterior.
export function passosAte({ lista, pos }, destino, longe) {
  for (let i = pos - 1; i >= (longe ? 0 : Math.max(0, pos - 1)); i -= 1) if (lista[i].caminho === destino) return i - pos;
  return 0;
}
