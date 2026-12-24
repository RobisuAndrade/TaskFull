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

const utc = (t) => new Date(t).toISOString().replace(/[-:]|\.\d{3}/g, '');

// Abre o Google Agenda com a aula já preenchida. Funciona sem conectar conta nenhuma.
export function linkGoogleAgenda({ titulo, inicio, minutos, detalhes = '', meet }) {
  const p = new URLSearchParams({
    action: 'TEMPLATE',
    text: titulo,
    dates: `${utc(inicio)}/${utc(inicio + minutos * 60_000)}`,
    details: [detalhes, meet && `Chamada: ${meet}`].filter(Boolean).join('\n'),
  });
  if (meet) p.set('location', meet);
  return `https://calendar.google.com/calendar/render?${p}`;
}
