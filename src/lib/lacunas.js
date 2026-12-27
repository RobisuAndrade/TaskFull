// Atividades predefinidas: um texto com trechos destacados. Cada trecho (lacuna) é de um tipo:
// escrever (o aluno digita), escolher (múltipla escolha) ou destaque (só chama a atenção, sem resposta).
// ini e fim são posições no texto; resposta aceita várias opções separadas por barra: "un / el".
export const LIMITE_LACUNAS = 100;
export const RISCO = /_{2,}/g;
const soRisco = (t) => /^_+$/.test(t);
export const pedeResposta = (x) => x.tipo === 'escrever' || x.tipo === 'escolher';
export const novaChave = (lacunas) => `l${Math.max(0, ...lacunas.map((l) => Number(l.k.slice(1)))) + 1}`;

export function criarLacuna(conteudo, lacunas, ini, fim) {
  const t = conteudo.slice(ini, fim);
  return { k: novaChave(lacunas), ini, fim, tipo: 'escrever', resposta: soRisco(t) ? '' : t, opcoes: [], porque: '' };
}
export const porLacuna = (lacunas, nova) => [...lacunas.filter((l) => l.k !== nova.k && (l.fim <= nova.ini || l.ini >= nova.fim)), nova].sort((a, b) => a.ini - b.ini);

// A professora mudou o texto: as lacunas acompanham as palavras. "___" vira lacuna sozinho.
export function acompanharTexto(antes, depois, lacunas) {
  const menor = Math.min(antes.length, depois.length);
  let p = 0;
  while (p < menor && antes[p] === depois[p]) p++;
  let s = 0;
  while (s < menor - p && antes[antes.length - 1 - s] === depois[depois.length - 1 - s]) s++;
  const fimMudou = antes.length - s;
  const delta = depois.length - antes.length;
  const entrou = depois.slice(p, depois.length - s);
  let saida = [];
  for (const l of lacunas) {
    const velho = antes.slice(l.ini, l.fim);
    const continua = p === fimMudou && l.fim === p && (soRisco(velho) ? soRisco(entrou) : /^[\p{L}\p{M}\p{N}]+$/u.test(entrou));
    let nova = null;
    if (l.fim <= p && !continua) nova = l;
    else if (l.ini >= fimMudou) nova = { ...l, ini: l.ini + delta, fim: l.fim + delta };
    else if (continua || (l.ini <= p && l.fim >= fimMudou)) nova = { ...l, fim: l.fim + delta };
    if (!nova || !depois.slice(nova.ini, nova.fim).trim()) continue;
    const novo = depois.slice(nova.ini, nova.fim);
    saida.push(l.resposta === velho && !soRisco(novo) ? { ...nova, resposta: novo } : nova);
  }
  for (const m of depois.matchAll(RISCO)) {
    const fim = m.index + m[0].length;
    if (!saida.some((l) => l.ini < fim && l.fim > m.index)) saida = porLacuna(saida, criarLacuna(depois, saida, m.index, fim));
  }
  return saida;
}

// O que falta para poder enviar. Devolve { k, texto } ou null.
export function problema(conteudo, lacunas) {
  if (!conteudo.trim()) return { texto: 'Escreva pelo menos uma frase.' };
  if (!lacunas.some(pedeResposta)) return { texto: 'Toque em pelo menos uma palavra para o aluno escrever ou escolher.' };
  if (lacunas.length > LIMITE_LACUNAS) return { texto: `São no máximo ${LIMITE_LACUNAS} destaques em cada atividade.` };
  for (const l of lacunas.filter(pedeResposta)) {
    if (!aceitas(l.resposta, l.tipo).length) return { k: l.k, texto: 'Falta a resposta certa de um espaço.' };
    if (l.tipo === 'escolher' && opcoesDe(l).length < 2) return { k: l.k, texto: 'Coloque pelo menos uma opção errada, para o aluno ter o que escolher.' };
  }
  return null;
}

const limpar = (t) => String(t ?? '').normalize('NFC').replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim();
const simples = (t) => limpar(t).toLowerCase().replace(/^[¿¡"“.,;:]+|[.,;:!?"”]+$/g, '').trim();
const semAcento = (t) => simples(t).normalize('NFD').replace(/\p{M}/gu, '');
export const aceitas = (resposta, tipo) => (tipo === 'escolher' ? [limpar(resposta)] : String(resposta ?? '').split('/').map(limpar)).filter(Boolean);
// Em ordem alfabética, para a posição não entregar a resposta.
export const opcoesDe = (l) => [...new Set([l.resposta, ...(l.opcoes ?? [])].map(limpar).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es'));

// Separa a cópia do aluno (sem as respostas) do gabarito, que só a professora lê.
export function separar(conteudo, lacunas) {
  const partes = [];
  const gabarito = {};
  let pos = 0;
  for (const l of [...lacunas].sort((a, b) => a.ini - b.ini)) {
    if (l.ini > pos) partes.push({ t: conteudo.slice(pos, l.ini) });
    if (l.tipo === 'destaque') partes.push({ tipo: 'destaque', t: conteudo.slice(l.ini, l.fim) });
    else {
      partes.push(l.tipo === 'escolher' ? { k: l.k, tipo: l.tipo, opcoes: opcoesDe(l) } : { k: l.k, tipo: l.tipo });
      gabarito[l.k] = { resposta: aceitas(l.resposta, l.tipo).join(' / '), ...(l.porque?.trim() ? { porque: l.porque.trim() } : {}) };
    }
    pos = l.fim;
  }
  if (pos < conteudo.length) partes.push({ t: conteudo.slice(pos) });
  return { partes, gabarito };
}

// Uma lista de pedaços por linha do texto, sem as linhas vazias.
export function linhas(partes) {
  const saida = [[]];
  for (const p of partes) {
    if (pedeResposta(p)) { saida.at(-1).push(p); continue; }
    p.t.split('\n').forEach((t, i) => { if (i) saida.push([]); if (t) saida.at(-1).push({ ...p, t }); });
  }
  return saida.filter((l) => l.some((p) => p.k || p.t.trim()));
}

export function conferir(resposta, certa, tipo) {
  if (!limpar(resposta)) return 'vazia';
  const ok = aceitas(certa, tipo);
  if (ok.some((x) => simples(x) === simples(resposta))) return 'certa';
  return ok.some((x) => semAcento(x) === semAcento(resposta)) ? 'acento' : 'errada';
}

// Junta a conferência automática com o que a professora decidiu. A decisão dela vale enquanto a resposta for a mesma.
export function avaliar(partes, gabarito = {}, respostas = {}, itens = {}) {
  return partes.filter(pedeResposta).map((p) => {
    const resposta = respostas[p.k] ?? '';
    const situacao = conferir(resposta, gabarito[p.k]?.resposta, p.tipo);
    const item = itens[p.k] ?? {};
    const decidiu = typeof item.ok === 'boolean' && item.sobre === resposta;
    return { k: p.k, resposta, situacao, certo: decidiu ? item.ok : situacao === 'certa', certa: gabarito[p.k]?.resposta ?? '', porque: gabarito[p.k]?.porque ?? '', comentario: item.comentario ?? '' };
  });
}
export const notaSugerida = (itens) => (itens.length ? Math.round((itens.filter((i) => i.certo).length / itens.length) * 100) / 10 : null);
export const preenchidas = (respostas) => Object.values(respostas ?? {}).filter((r) => limpar(r)).length;

// O que o aluno recebe na devolução: só aqui a resposta certa chega até ele.
export const itensDevolvidos = (avaliados) => Object.fromEntries(avaliados.map((i) => [i.k, {
  ok: i.certo, sobre: i.resposta, ...(i.certo ? {} : { certa: i.certa }), ...(i.porque ? { porque: i.porque } : {}), ...(i.comentario.trim() ? { comentario: i.comentario.trim() } : {}),
}]));

// A atividade na lousa: espaço em branco no lugar da resposta, e as opções em ordem alfabética, para não entregar a certa.
export function comEspacos(conteudo, lacunas) {
  let texto = '';
  let i = 0;
  for (const l of lacunas.filter(pedeResposta).sort((a, b) => a.ini - b.ini)) {
    texto += `${conteudo.slice(i, l.ini)}____${l.tipo === 'escolher' ? ` (${opcoesDe(l).join(' / ')})` : ''}`;
    i = l.fim;
  }
  return texto + conteudo.slice(i);
}
