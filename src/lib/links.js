// Só aceita http e https: evita links perigosos como "javascript:".
export function linkSeguro(texto) {
  const t = String(texto ?? '').trim();
  if (!t) return null;
  try {
    const u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(t) ? t : `https://${t}`);
    return (u.protocol === 'https:' || u.protocol === 'http:') && u.hostname.includes('.') ? u.href : null;
  } catch { return null; }
}

// Nome de pessoa, turma ou página nunca leva < ou >, que só servem para tentar pôr código no site. O banco também recusa.
const NOMES = ['nome', 'comoChamam', 'espaco', 'para'];
export const semTags = (t) => t.replace(/[<>]/g, '');
export const limparNomes = (x, nome = '') => {
  if (typeof x === 'string') return NOMES.includes(nome.split('/').pop()) ? semTags(x) : x;
  if (Array.isArray(x)) return x.map((y) => limparNomes(y));
  return x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, limparNomes(v, k)])) : x;
};

export function linkMeet(texto) {
  const t = String(texto ?? '').trim();
  // Só o código da chamada também serve.
  const l = linkSeguro(/^[a-z]{3}-[a-z]{4}-[a-z]{3}$/i.test(t) ? `https://meet.google.com/${t.toLowerCase()}` : t);
  return l && new URL(l).protocol === 'https:' && new URL(l).hostname === 'meet.google.com' ? l : null;
}
