// O que a pessoa digita chega de muitos jeitos: aqui o site entende, arruma e só reclama do que não dá para entender.
// Cada conferir* recebe o texto e devolve o recado de erro, ou ''. digitando: a pessoa ainda não saiu do campo,
// então só vale reclamar do que mais letras não vão consertar.
import { FINAL_USUARIO } from './admin.js';
import { emailValido, lerTelefone, mostrarTelefone } from './folgas.js';
import { linkMeet, linkSeguro, semTags } from './links.js';

const limpar = (t) => String(t ?? '').normalize('NFKC').replace(/[\u200b-\u200f\u2060\ufeff]/g, '').trim();
export const arrumarNome = (t) => limpar(semTags(limpar(t)).replace(/\s+/g, ' '));

const CONHECIDOS = /^(gmail|hotmail|outlook|yahoo|icloud|live)$/;
// comoEsta: não mexe no que vem depois do @.
export function arrumarEmail(texto, comoEsta = false) {
  let t = limpar(texto).toLowerCase();
  t = /<([^<>]+)>/.exec(t)?.[1] ?? t; // "Ana <ana@gmail.com>", como vem copiado do programa de e-mail
  if (/^mailto:/.test(t)) t = t.slice(7).split('?')[0];
  t = t.replace(/^e-?mail:/, '');
  if (!t.includes('@')) t = t.replace(/\s*(\(at\)|\[at\]|\(arroba\)|\barroba\b)\s*/, '@');
  t = t.replace(/\s+/g, '').replace(/@+/g, '@').replace(/^[.,;:"'(]+|[.,;:"')]+$/g, '');
  const onde = t.lastIndexOf('@');
  if (onde < 1 || comoEsta) return t;
  let site = t.slice(onde + 1).replace(/[,;]/g, '.').replace(/\.{2,}/g, '.').replace(/^\./, '');
  if (CONHECIDOS.test(site)) site += '.com';
  // Finais que não existem: só podem ser erro de digitação.
  site = site.replace(/\.(con|cmo|ocm|vom|xom|comm|c0m)$/, '.com').replace(/\.(combr|com\.bt)$/, '.com.br');
  return `${t.slice(0, onde)}@${site}`;
}

// Estes endereços podem existir de verdade, então o site pergunta em vez de trocar.
const PARECIDOS = {
  'gmail.com': /^(gmial|gmai|gamil|gmal|gnail|gmil|gmaill|gmaul|gimail|gemail)\.com(\.br)?$|^gmail\.(com\.br|co|cm|om|br)$/,
  'hotmail.com': /^(hotmial|hotmai|hotmal|homail|hotmaill|hormail|hotamil|rotmail)\.com(\.br)?$|^hotmail\.(co|cm|om|br)$/,
  'outlook.com': /^(outlok|outloo|outlock|outllok|oulook)\.com$|^outlook\.(co|cm|om)$/,
  'yahoo.com.br': /^(yaho|yahooo|yahho|iahoo)\.com\.br$/,
  'yahoo.com': /^(yaho|yahooo|yahho|iahoo)\.com$/,
};
export function sugerirEmail(texto) {
  const t = arrumarEmail(texto);
  const onde = t.lastIndexOf('@');
  if (onde < 1) return null;
  const nome = t.slice(0, onde).normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  let site = t.slice(onde + 1);
  site = Object.keys(PARECIDOS).find((k) => PARECIDOS[k].test(site)) ?? site;
  const novo = `${nome}@${site}`;
  return novo !== t && emailValido(novo) ? novo : null;
}

export const ERRO_EMAIL = 'Confira o e-mail. Ele precisa ter @ e o final, como .com';
export function conferirEmail(texto, digitando = false) {
  const t = arrumarEmail(texto);
  if (!t) return '';
  if (/[^\x21-\x7e]/.test(t)) return 'O e-mail não leva acento nem ç.';
  if (t.split('@').length > 2) return 'Escreva um e-mail só.';
  if (/[?&,;()<>"\\/]/.test(t)) return 'Tem um sinal que não pode ir em e-mail.';
  if (digitando) return '';
  if (!emailValido(t)) return ERRO_EMAIL;
  return t.endsWith(FINAL_USUARIO) ? 'Use um e-mail de verdade.' : '';
}

// No login também vale o usuário que alguns alunos receberam, como marina.silva.
// Quem criou a conta com o e-mail errado (gmail.con) só entra com ele: aqui o site sugere, sem trocar.
export const arrumarLogin = (texto) => { const t = limpar(texto).toLowerCase(); return /@|\barroba\b|\(at\)/.test(t) ? arrumarEmail(t, true) : t.replace(/\s+/g, '.'); };
export const sugerirLogin = (texto) => {
  const t = arrumarLogin(texto);
  if (!t.includes('@')) return null;
  const certo = arrumarEmail(t);
  return sugerirEmail(certo) ?? (certo !== t && emailValido(certo) ? certo : null);
};

export const ERRO_TELEFONE = 'Escreva com o DDD, como (11) 91234-5678. De outro país, comece com +.';
export const arrumarTelefone = (texto) => { const n = lerTelefone(texto); return n ? mostrarTelefone(n) : limpar(texto); };
export function conferirTelefone(texto, digitando = false) {
  const t = limpar(texto);
  if (!t || lerTelefone(t)) return '';
  const n = t.replace(/\D/g, '').length;
  if (!n && !/^[+(\s]*$/.test(t)) return 'Aqui vai só o número, com o DDD.';
  if (n > 15) return 'Tem números demais. Escreva um telefone só.';
  if (digitando) return '';
  return n === 8 || n === 9 ? 'Falta o DDD, como (11) 91234-5678.' : ERRO_TELEFONE;
}

export const ERRO_MEET = 'O link precisa ser do Meet, como https://meet.google.com/abc-defg-hij';
export const arrumarMeet = (texto) => linkMeet(texto) ?? limpar(texto);
export const conferirMeet = (texto, digitando) => (!limpar(texto) || linkMeet(texto) || (digitando && !/\s/.test(limpar(texto)) && limpar(texto).length < 24) ? '' : ERRO_MEET);
export const ERRO_LINK = 'Este link não parece certo. Copie o endereço inteiro, com https://';
export const arrumarLink = (texto) => linkSeguro(texto) ?? limpar(texto);
export const conferirLink = (texto, digitando) => (digitando || !limpar(texto) || linkSeguro(texto) ? '' : ERRO_LINK);

// O recado aparece quando a pessoa apaga o que tinha escrito, ou sai do campo depois de mexer nele.
export const preciso = (recado) => (texto) => (limpar(texto) ? '' : recado);
export const conferirSenhaNova = (texto, digitando) => {
  const falta = 8 - texto.length;
  return digitando || falta <= 0 ? '' : `Use pelo menos 8 letras ou números. ${falta === 1 ? 'Falta 1.' : `Faltam ${falta}.`}`;
};
