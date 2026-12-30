// Só aceita http e https: evita links perigosos como "javascript:".
export function linkSeguro(texto) {
  const t = String(texto ?? '').trim();
  if (!t) return null;
  try {
    const u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(t) ? t : `https://${t}`);
    return (u.protocol === 'https:' || u.protocol === 'http:') && u.hostname.includes('.') ? u.href : null;
  } catch { return null; }
}

export function linkMeet(texto) {
  const l = linkSeguro(texto);
  return l && new URL(l).protocol === 'https:' && new URL(l).hostname === 'meet.google.com' ? l : null;
}
