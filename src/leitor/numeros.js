// Como o Excel mostra um número guardado. Sem navegador, para dar para testar.
export const colunaDe = (ref) => [...ref.replace(/[^A-Z]/gi, '').toUpperCase()].reduce((n, x) => n * 26 + x.charCodeAt(0) - 64, 0);
export const letra = (n) => (n > 26 ? letra(Math.floor((n - 1) / 26)) : '') + String.fromCharCode(65 + ((n - 1) % 26));

const PRONTOS = { 1: '0', 2: '0.00', 3: '#,##0', 4: '#,##0.00', 9: '0%', 10: '0.00%', 14: 'dd/mm/yyyy', 15: 'dd/mm/yyyy', 16: 'dd/mm', 17: 'mm/yyyy', 18: 'h:mm', 19: 'h:mm:ss', 20: 'h:mm', 21: 'h:mm:ss', 22: 'dd/mm/yyyy h:mm', 37: '#,##0', 38: '#,##0', 39: '#,##0.00', 40: '#,##0.00', 45: 'mm:ss', 46: 'h:mm:ss', 47: 'mm:ss' };
const dois = (n) => `${n}`.padStart(2, '0');

export function formatar(valor, formato, de1904 = false) {
  if (!Number.isFinite(valor)) return '';
  const codigo = typeof formato === 'number' ? PRONTOS[formato] ?? '' : formato;
  const secoes = codigo.split(';');
  const secao = valor < 0 && secoes[1] ? secoes[1] : secoes[0];
  // Fora o que é texto fixo ("entre aspas"), cor e idioma ([Red], [$-416]) e enfeites de espaço.
  const limpo = secao.replace(/"[^"]*"|\\.|\[[^\]]*\]|_.|\*./g, '');
  if (/[dmyhs]/i.test(limpo) && !/[0#]/.test(limpo)) {
    const t = new Date(Math.round((valor - (de1904 ? 24107 : 25569)) * 86400) * 1000);
    const temHora = /[hs]/i.test(limpo);
    const [d, m, a] = [dois(t.getUTCDate()), dois(t.getUTCMonth() + 1), t.getUTCFullYear()];
    const data = [/d/i.test(limpo) && d, /m/i.test(limpo) && (!temHora || /[dy]/i.test(limpo)) && m, /y/i.test(limpo) && a].filter(Boolean).join('/');
    return [data, temHora && `${dois(t.getUTCHours())}:${dois(t.getUTCMinutes())}${/s/i.test(limpo) ? `:${dois(t.getUTCSeconds())}` : ''}`].filter(Boolean).join(' ');
  }
  if (!/[0#]/.test(limpo) || /E\+/i.test(limpo)) return valor.toLocaleString('pt-BR', { maximumFractionDigits: 9, useGrouping: false });
  const cento = limpo.includes('%');
  const casas = /\.([0#?]+)/.exec(limpo)?.[1] ?? '';
  const texto = Math.abs(cento ? valor * 100 : valor).toLocaleString('pt-BR', { minimumFractionDigits: casas.replace(/[^0]/g, '').length, maximumFractionDigits: casas.length, useGrouping: /[#0],[#0]/.test(limpo) ? 'always' : false });
  const moeda = /\[\$([^\]-]+)/.exec(secao)?.[1] ?? /R\$|US\$|[€£$]/.exec(secao.replace(/\[[^\]]*\]/g, ''))?.[0];
  return `${valor < 0 ? '-' : ''}${moeda ? `${moeda.trim()} ` : ''}${texto}${cento ? '%' : ''}`;
}
