// Guias que já vêm na lousa. Cada parte pode ir para a lousa com um toque.
// O professor cria as próprias guias dentro do site; elas ficam no banco, em guias/{uid}.
// Uma frase pronta que ele editou fica no mesmo lugar, com a chave da frase. Por isso o título tem no máximo 30 letras.
// O que aparece ou não na lousa fica em lousaMostra/{uid}, pela posição da parte: parte nova entra sempre no fim da guia.
const MODELOS = {
  id: 'modelos', nome: 'Modelos', partes: [
    ['Correção', 'Disse: \nCerto: \nPor quê: '],
    ['Vocabulário novo', 'Vocabulário\n1. \n2. \n3. '],
    ['Conjugar um verbo', 'Verbo: \nyo \ntú \nél / ella / usted \nnosotros \nellos / ustedes ', 'es'],
    ['Resumo da aula', 'Hoje vimos: \nPrecisa treinar: \nPara a próxima aula: '],
  ],
};

const ESPANHOL = [
  { id: 'saudacoes', nome: 'Saudações', partes: [
    ['Tú ou usted?', '¿Cómo estás? (tú, informal)\n¿Cómo está? (usted, formal)\n¿Y tú? / ¿Y usted?'],
    ['Cumprimentar', 'Hola, buenos días\nBuenas tardes\nBuenas noches\n¿Qué tal?\n¡Mucho gusto!'],
    ['Responder', 'Muy bien, gracias\nTodo bien\nMás o menos'],
    ['Despedir-se', 'Hasta luego\nHasta pronto\nHasta mañana\n¡Que tengas un buen día!'],
  ] },
  { id: 'presente', nome: 'Presente', partes: [
    ['Verbos em -ar', 'Hablar\nyo hablo\ntú hablas\nél / ella / usted habla\nnosotros hablamos\nellos / ustedes hablan'],
    ['Verbos em -er', 'Comer\nyo como\ntú comes\nél / ella / usted come\nnosotros comemos\nellos / ustedes comen'],
    ['Verbos em -ir', 'Vivir\nyo vivo\ntú vives\nél / ella / usted vive\nnosotros vivimos\nellos / ustedes viven'],
    ['Ir', 'yo voy\ntú vas\nél / ella / usted va\nnosotros vamos\nellos / ustedes van'],
    ['Tener', 'yo tengo\ntú tienes\nél / ella / usted tiene\nnosotros tenemos\nellos / ustedes tienen'],
  ] },
  { id: 'ser-estar', nome: 'Ser, estar e hay', partes: [
    ['Ser: como é, de onde é', 'soy, eres, es, somos, son\nMi casa es grande.\nSoy de Brasil.'],
    ['Estar: como está, onde está', 'estoy, estás, está, estamos, están\nEstoy cansado.\nEl libro está en la mesa.'],
    ['Hay: existe', 'Hay un parque.\nHay muchos parques.\n(hay não muda no plural)'],
  ] },
  { id: 'artigos', nome: 'Artigos', partes: [
    ['Definidos', 'el libro, los libros\nla mesa, las mesas'],
    ['Indefinidos', 'un libro, unos libros\nuna mesa, unas mesas'],
    ['Só duas contrações', 'a + el = al (voy al trabajo)\nde + el = del (salgo del trabajo)'],
    ['Masculinas que terminam em -a', 'el día\nel mapa\nel problema\nel idioma'],
  ] },
  { id: 'preposicoes', nome: 'Preposições', partes: [
    ['Dias e horas', 'el lunes (na segunda)\na las nueve (às nove)\nen enero (em janeiro)\npor la mañana (de manhã)'],
    ['Por ou para', 'para: objetivo ou destino\nEstudio para aprender.\npor: motivo ou troca\nGracias por tu ayuda.'],
    ['Transporte', 'en autobús\nen metro\nen coche\na pie'],
  ] },
  { id: 'passado', nome: 'Passado', partes: [
    ['Indefinido: já terminou', 'Ayer, la semana pasada, en 2020\nhablé, hablaste, habló, hablamos, hablaron\ncomí, comiste, comió, comimos, comieron'],
    ['Imperfecto: costume, descrição', 'Antes, siempre, de niño\nhablaba, hablabas, hablaba, hablábamos, hablaban\ncomía, comías, comía, comíamos, comían'],
    ['Irregulares comuns', 'ir / ser: fui, fuiste, fue, fuimos, fueron\ntener: tuve, tuviste, tuvo, tuvimos, tuvieron\nhacer: hice, hiciste, hizo, hicimos, hicieron'],
  ] },
  { id: 'gustar', nome: 'Gustar', partes: [
    ['Uma coisa ou um verbo', 'Me gusta el café.\nMe gusta bailar.'],
    ['Mais de uma coisa', 'Me gustan los perros.'],
    ['Para cada pessoa', 'me gusta\nte gusta\nle gusta\nnos gusta\nles gusta'],
  ] },
  { id: 'falsos', nome: 'Falsos amigos', partes: [
    ['Parece, mas não é', 'exquisito = delicioso\nembarazada = grávida\noficina = escritório\nescritorio = escrivaninha\napellido = sobrenome\nvaso = copo\nrato = um tempinho\nlargo = comprido'],
  ] },
  { id: 'frases', nome: 'Frases da aula', partes: [
    ['Para o aluno usar', 'No entendí.\n¿Puedes repetir, por favor?\n¿Cómo se dice… en español?\n¿Qué significa…?\n¿Cómo se escribe?\nMás despacio, por favor.'],
    ['Conectores', 'además (além disso)\nsin embargo (no entanto)\npor eso (por isso)\naunque (embora)\nprimero, después, al final'],
  ] },
];

const CHAVES = new Set([MODELOS, ...ESPANHOL].flatMap((g) => g.partes.map((_, i) => `${g.id}_${i}`)));

// salvas: o que está em guias/{uid}. O que o professor editou entra no lugar do texto original.
export function guiasProntas(idioma = 'es-ES', salvas = null) {
  const lingua = idioma.slice(0, 2);
  return (lingua === 'es' ? [MODELOS, ...ESPANHOL] : [MODELOS]).map(({ id, nome, partes }) => ({
    id, nome, partes: partes.map(([titulo, texto, so]) => ({ titulo, texto, so, chave: `${id}_${partes.findIndex((p) => p[0] === titulo)}` })).filter((p) => !p.so || p.so === lingua)
      .map((p) => (salvas?.[p.chave] ? { ...p, titulo: salvas[p.chave].nome, texto: salvas[p.chave].texto, editada: true } : p)),
  }));
}

// Só as que o professor criou, sem as prontas que ele editou.
export const guiasCriadas = (salvas) => Object.entries(salvas ?? {}).filter(([id]) => !CHAVES.has(id)).map(([id, g]) => ({ id, ...g }));

// Frases aparecem na lousa até a professora desligar. Atividades só aparecem se ela ligar.
export const chaveGuia = (id) => `guia_${id}`;
export const chaveAtividade = (id) => `atividade_${id}`;
export const aparece = (mostra, chave) => mostra?.[chave] ?? !chave.startsWith('atividade_');
