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
  const t = String(texto ?? '').trim();
  // Só o código da chamada também serve.
  const l = linkSeguro(/^[a-z]{3}-[a-z]{4}-[a-z]{3}$/i.test(t) ? `https://meet.google.com/${t.toLowerCase()}` : t);
  return l && new URL(l).protocol === 'https:' && new URL(l).hostname === 'meet.google.com' ? l : null;
}
