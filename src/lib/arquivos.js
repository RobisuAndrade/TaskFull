// Fotos e documentos guardados no próprio banco, em texto (base64). Sem Firebase, para dar para testar.
export const MB = 1024 * 1024;
export const LIMITE_ARQUIVO = 5 * MB; // em base64 dá uns 6,7 MB; o banco aceita até 10 MB por texto
export const MAX_ANEXOS = 5;

// Só estes tipos entram. Página da internet e programa ficam de fora, por segurança.
const TIPOS = {
  doc: ['Word', 'application/msword'],
  docx: ['Word', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  odt: ['Documento', 'application/vnd.oasis.opendocument.text'],
  rtf: ['Documento', 'application/rtf'],
  txt: ['Texto', 'text/plain'],
  pdf: ['PDF', 'application/pdf'],
  ppt: ['Apresentação', 'application/vnd.ms-powerpoint'],
  pptx: ['Apresentação', 'application/vnd.openxmlformats-officedocument.presentationml.presentation'],
  xls: ['Planilha', 'application/vnd.ms-excel'],
  xlsx: ['Planilha', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
  jpg: ['Imagem', 'image/jpeg'],
  jpeg: ['Imagem', 'image/jpeg'],
  png: ['Imagem', 'image/png'],
  mp3: ['Áudio', 'audio/mpeg'],
};
export const ACEITOS = Object.keys(TIPOS).map((x) => `.${x}`).join(',');

const final = (nome) => /\.([a-z0-9]+)$/i.exec(nome ?? '')?.[1].toLowerCase();
export const rotuloArquivo = (nome) => TIPOS[final(nome)]?.[0] ?? 'Arquivo';
export const tipoArquivo = (nome) => TIPOS[final(nome)]?.[1] ?? 'application/octet-stream';

// Nome comprido perde o meio, nunca o final, que diz o tipo.
export function nomeCurto(nome) {
  const limpo = nome.replace(/[\u0000-\u001f\u007f/\\]/g, ' ').trim();
  const fim = `.${final(limpo) ?? ''}`;
  return limpo.length <= 120 ? limpo : limpo.slice(0, 120 - fim.length) + fim;
}

export const tamanhoArquivo = (n) => (n >= MB ? `${(n / MB).toFixed(1).replace('.', ',')} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

export const siglaDe = (nome) => (final(nome) ?? '').toUpperCase().slice(0, 4);

// O que o site mostra por dentro, e como. Os formatos antigos (doc, xls, ppt), odt e rtf só abrem baixando.
const LEITORES = { docx: 'documento', xlsx: 'planilha', pptx: 'apresentacao', pdf: 'pdf', jpg: 'imagem', jpeg: 'imagem', png: 'imagem', mp3: 'audio', txt: 'texto' };
export const leitorDe = (nome) => LEITORES[final(nome)] ?? null;
export const formatoNovo = (nome) => ({ doc: '.docx', odt: '.docx', rtf: '.docx', xls: '.xlsx', ppt: '.pptx' }[final(nome)] ?? null);

// Devolve o motivo da recusa, ou null se o arquivo serve.
export function recusaArquivo({ name, size }) {
  if (!TIPOS[final(name)]) return `“${name}” não é de um tipo aceito. Use Word, PDF, PowerPoint, Excel, imagem ou MP3.`;
  if (!size) return `“${name}” está vazio.`;
  if (size > LIMITE_ARQUIVO) return `“${name}” passa de 5 MB. Coloque no Google Drive e cole o link no campo Link.`;
  return null;
}

// O final do nome pode mentir: um programa salvo como "aula.pdf" continua sendo programa. Aqui quem manda é o começo do conteúdo.
const comeca = (b, ...n) => n.every((x, i) => b[i] === x);
const ZIP = (b) => comeca(b, 0x50, 0x4b);
const ANTIGO = (b) => comeca(b, 0xd0, 0xcf, 0x11, 0xe0) || comeca(b, 0x7b, 0x5c, 0x72, 0x74, 0x66) || ZIP(b); // o Word salva .doc destes três jeitos
const JPG = (b) => comeca(b, 0xff, 0xd8, 0xff);
const PNG = (b) => comeca(b, 0x89, 0x50, 0x4e, 0x47);
const IMAGEM = (b) => JPG(b) || PNG(b); // foto JPG com nome .png é comum, e abre igual
const CONTEUDO = {
  docx: ZIP, xlsx: ZIP, pptx: ZIP, odt: ZIP, doc: ANTIGO, xls: ANTIGO, ppt: ANTIGO, jpg: IMAGEM, jpeg: IMAGEM, png: IMAGEM,
  rtf: (b) => comeca(b, 0x7b, 0x5c, 0x72, 0x74, 0x66),
  pdf: (b) => String.fromCharCode(...b).includes('%PDF-'), // o formato aceita alguma coisa antes, dentro dos primeiros 1024
  mp3: (b) => comeca(b, 0x49, 0x44, 0x33) || b.some((x, i) => x === 0xff && (b[i + 1] & 0xe0) === 0xe0),
  txt: (b) => !comeca(b, 0x4d, 0x5a) && !comeca(b, 0x7f, 0x45, 0x4c, 0x46),
};
export const conteudoConfere = (nome, bytes) => Boolean(CONTEUDO[final(nome)]?.(bytes));
export async function recusaConteudo(arquivo) {
  const bytes = new Uint8Array(await arquivo.slice(0, 1024).arrayBuffer());
  return conteudoConfere(arquivo.name, bytes) ? null : `“${arquivo.name}” não é um arquivo ${final(arquivo.name).toUpperCase()} de verdade. Abra no programa dele, salve de novo e envie.`;
}

// "Usar de novo" aproveita o mesmo arquivo em outra turma. Só pode apagar o que nenhuma outra publicação usa.
export const semUso = (ids, publicacoes) => {
  const usados = new Set(publicacoes.flatMap((p) => Object.values(p?.anexos ?? {}).map((a) => a.id)));
  return ids.filter((id) => id && !usados.has(id));
};
