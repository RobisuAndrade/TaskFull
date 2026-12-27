// Imagem, áudio e texto puro: o navegador já sabe mostrar.
import { tipoArquivo } from '../lib/arquivos.js';

const emUrl = (dados, nome) => `data:${tipoArquivo(nome)};base64,${dados}`;

export async function imagem(dados, nome) {
  const no = new Image();
  no.src = emUrl(dados, nome);
  no.alt = nome;
  await no.decode();
  return { no, largura: no.naturalWidth };
}

export function audio(dados, nome) {
  const no = document.createElement('audio');
  no.controls = true;
  no.src = emUrl(dados, nome);
  no.setAttribute('aria-label', nome);
  return { no, semZoom: true };
}

export function texto(bytes) {
  const no = document.createElement('div');
  no.className = 'leitor-texto';
  try { no.textContent = new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch { no.textContent = new TextDecoder('windows-1252').decode(bytes); }
  return { no };
}
