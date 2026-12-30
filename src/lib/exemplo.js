// Dados de exemplo. As datas são calculadas a partir de hoje, então a demonstração não envelhece.
import { acompanharTexto, compilar, novaQuestao, separar } from './lacunas.js';
import { DIA, proximoDiaSemana, somaDias, deCampos, paraCampoData } from './datas.js';

export const VERSAO = 22;

export function criarExemplo(agora = Date.now()) {
  const aulaA2 = proximoDiaSemana(agora, 2, '19:00', 2);
  const aulaB1 = proximoDiaSemana(agora, 4, '20:00', 2);
  const vespera = deCampos(paraCampoData(somaDias(aulaA2, -1)), '23:59');
  const aluno = (id, nome, turmaId) => ({ id, nome, email: `${id}@exemplo.com`, turmaId, ultimoAcesso: agora - (id.codePointAt(0) % 9) * DIA });
  const alunos = [
    aluno('ana', 'Ana', 'a2'), aluno('bruno', 'Bruno', 'a2'), aluno('carla', 'Carla', 'a2'),
    aluno('diego', 'Diego', 'a2'), aluno('elisa', 'Elisa', 'a2'), aluno('fabio', 'Fábio', 'a2'),
    aluno('gabi', 'Gabi', 'b1'), aluno('hugo', 'Hugo', 'b1'), aluno('iris', 'Íris', 'b1'), aluno('joao', 'João', 'b1'),
  ];
  const doA2 = ['ana', 'bruno', 'carla', 'diego', 'elisa', 'fabio'];
  const doB1 = ['gabi', 'hugo', 'iris', 'joao'];
  const pub = (id, turmaId, tema, tipo, titulo, diasAtras, resto) => ({
    id, turmaId, tema, tipo, titulo, texto: '', anexos: [], link: '', respostas: [], prazo: null,
    status: 'publicada', vistoPor: [], criadaEm: agora - diasAtras * DIA, ...resto,
  });

  const publicacoes = [
    pub('fin', 'a2', 'Tema 3: El pasado', 'atividade', 'Mi fin de semana', 2, {
      texto: 'Cuenta qué hiciste el fin de semana. Usa al menos cinco verbos en pasado.',
      anexos: [{ id: 'verbos-pdf', nome: 'Verbos en pretérito indefinido.pdf', tamanho: 184000 }], respostas: ['texto', 'audio'], prazo: vespera,
    }),
    pub('verbos', 'a2', 'Tema 3: El pasado', 'material', 'Verbos en pretérito indefinido', 4, {
      texto: 'Usamos el pretérito indefinido para acciones terminadas en el pasado.\n\nHablar: yo hablé, tú hablaste, él habló\nComer: yo comí, tú comiste, él comió\nIr: yo fui, tú fuiste, él fue\nPreparar: yo preparé, tú preparaste, él preparó',
      anexos: [{ id: 'verbos-pdf', nome: 'Verbos en pretérito indefinido.pdf', tamanho: 184000 }], vistoPor: ['ana', 'bruno', 'carla', 'diego', 'fabio'],
    }),
    pub('historia', 'a2', 'Tema 3: El pasado', 'material', 'Cómo contar una historia', 5, {
      formato: 'video', texto: 'Para ordenar una historia: primero, después, luego, al final.\n\nPrimero me levanté tarde. Después desayuné con mi familia. Al final vimos una película.',
      vistoPor: ['ana', 'bruno', 'carla'],
    }),
    pub('casa', 'a2', 'Tema 2: La rutina', 'material', 'Vocabulario de la casa', 12, {
      texto: 'La cocina, el baño, el dormitorio, el salón, la ventana, la puerta, la mesa, la silla.',
      anexos: [{ id: 'casa-pdf', nome: 'Vocabulario de la casa.pdf', tamanho: 96000 }], vistoPor: doA2,
    }),
    pub('dia', 'a2', 'Tema 2: La rutina', 'atividade', 'Mi día a día', 13, {
      texto: 'Graba un audio contando tu rutina de la mañana.', respostas: ['texto', 'audio'], prazo: agora - 8 * DIA,
    }),
    pub('opinion', 'b1', 'Dar opiniones', 'atividade', 'Una opinión', 9, {
      texto: '¿Es mejor vivir en el campo o en la ciudad? Explica tu opinión.', respostas: ['texto'], prazo: agora - 4 * DIA,
    }),
    pub('conectores', 'b1', 'Dar opiniones', 'material', 'Conectores para debatir', 10, {
      texto: 'Sin embargo, además, por un lado, por otro lado, en cambio, por eso.', vistoPor: ['gabi', 'hugo', 'iris'],
    }),
  ];

  // Atividade predefinida: o original, e uma cópia já enviada para a turma A2.
  const conteudo = 'Tengo ___ perro muy simpático.\n¿Dónde está ___ problema?\n___ flores son para mi madre.\nQuiero comer ___ manzana.';
  const gab = [['escrever', 'un', [], 'É a primeira vez que falo dele, então uso “un”.'], ['escolher', 'el', ['la', 'una'], 'Problema termina em -a, mas é masculino.'], ['escrever', 'Las', [], ''], ['escolher', 'una', ['un', 'el'], 'Qualquer maçã, e a palavra é feminina.']];
  const modelo = {
    id: 'artigos', titulo: 'Artículos: el, la, un, una', texto: 'Complete com o artigo certo.', conteudo, mudadoEm: agora - 3 * DIA,
    lacunas: acompanharTexto('', conteudo, []).map((l, i) => ({ ...l, tipo: gab[i][0], resposta: gab[i][1], opcoes: gab[i][2], porque: gab[i][3] })),
  };
  const copia = separar(conteudo, modelo.lacunas);
  const questoes = [
    { ...novaQuestao('completar', 'Hoy ___ mucho calor.') },
    { ...novaQuestao('escolher', 'Ella ___ en Madrid.'), resposta: 'vive', opcoes: ['vivo', 'vives'] },
    { ...novaQuestao('traduzir', 'Me gusta aprender idiomas.'), resposta: 'Gosto de aprender idiomas / Eu gosto de aprender idiomas' },
    { ...novaQuestao('sentido', 'Me da igual.'), resposta: 'Tanto faz para mim', opcoes: ['Sou igual a ele', 'Ele me deu o mesmo'] },
  ];
  questoes[0].lacunas[0].resposta = 'hace';
  const { conteudo: textoMisto, lacunas: lacunasMistas } = compilar(questoes);
  const misto = { id: 'misto', titulo: 'Um pouco de tudo', texto: '', conteudo: textoMisto, lacunas: lacunasMistas, questoes, mudadoEm: agora - DIA };
  publicacoes.push(pub('artigos-a2', 'a2', '', 'atividade', modelo.titulo, 3, { texto: modelo.texto, partes: copia.partes, modeloId: modelo.id }));

  const entregas = [];
  const correcoes = {};
  const entregar = (pubId, alunoId, texto, enviadaEm, comAudio, correcao) => {
    const id = `${pubId}_${alunoId}`;
    entregas.push({ id, pubId, alunoId, texto, arquivo: '', audio: comAudio ? { exemplo: true, dur: 14 } : null, enviadaEm });
    if (correcao) correcoes[id] = { marcas: [], notasAudio: [], comentarioAudio: null, comentario: '', nota: null, vista: true, devolvidaEm: enviadaEm + DIA / 2, ...correcao };
  };

  entregar('fin', 'bruno', 'Ayer yo fue al mercado con mi hermana. Compramos frutas y pan. Después yo preparó la cena y vimos una película.', agora - 2 * 3_600_000, true);
  entregar('fin', 'carla', 'El sábado yo visité a mis abuelos. Comimos paella y mi abuela conté historias muy divertidas.', agora - DIA, true);
  entregar('fin', 'diego', 'El domingo jugué al fútbol con mis amigos. Yo gané dos veces y después nosotros bebió jugo de naranja.', agora - DIA - 3_600_000, false);
  entregar('fin', 'ana', 'El sábado fui a la playa. Nadé mucho y comí un helado.', agora - 1.5 * DIA, false, { comentario: '¡Excelente, Ana! Os verbos estão todos certos.', nota: 10 });
  const notasDia = { ana: 9.5, bruno: 9, carla: 8, diego: 7.5, elisa: 9, fabio: 7 };
  for (const id of doA2) {
    entregar('dia', id, 'Me despierto en las siete. Tomo café y voy a trabajar en autobús.', agora - 9 * DIA, true, {
      marcas: [{ ini: 4, fim: 4, novo: 'a' }],
      notasAudio: [{ t: 5, texto: '“siete”: som de S, sem chiar' }],
      comentario: 'Muito bom! Para falar as horas usamos “a las”.', nota: notasDia[id], vista: id !== 'elisa',
    });
  }
  entregas.push({ id: 'artigos-a2_bruno', pubId: 'artigos-a2', alunoId: 'bruno', texto: '', arquivo: '', audio: null, respostas: { l1: 'un', l2: 'la', l3: 'Los', l4: 'una' }, enviadaEm: agora - 2 * DIA });
  const notasB1 = { gabi: 9, hugo: 8.5, iris: 9.5, joao: 8 };
  for (const id of doB1) entregar('opinion', id, 'En mi opinión es mejor vivir en el campo porque hay menos ruido. Sin embargo, en la ciudad hay más trabajo.', agora - 5 * DIA, false, { comentario: 'Bons argumentos e bom uso de “sin embargo”.', nota: notasB1[id] });

  const aulas = [];
  for (let i = -1; i < 4; i++) {
    aulas.push({ id: `aula-a2-${i + 1}`, turmaId: 'a2', inicio: somaDias(aulaA2, i * 7), minutos: 60, assunto: i === 0 ? 'Contar o fim de semana' : '', meet: 'exemplo' });
    aulas.push({ id: `aula-b1-${i + 1}`, turmaId: 'b1', inicio: somaDias(aulaB1, i * 7), minutos: 60, assunto: i === 0 ? 'Debate: campo ou cidade' : '', meet: 'exemplo' });
  }

  // Uma aluna cadastrada, com aula marcada, que ainda não abriu o link.
  alunos.push({ id: 'marina', nome: 'Marina', email: '', usuario: '', turmaId: 'marina' });
  aulas.push({ id: 'aula-marina', turmaId: 'marina', inicio: proximoDiaSemana(agora, 3, '18:00', 3), minutos: 60, assunto: '', meet: 'exemplo' });

  // Duas pessoas em aula experimental: uma já fez e falta decidir, a outra ainda vai fazer.
  for (const [id, nome] of [['rafael', 'Rafael'], ['livia', 'Lívia']]) alunos.push({ id, nome, email: '', usuario: '', turmaId: id });
  aulas.push({ id: 'aula-rafael', turmaId: 'rafael', inicio: deCampos(paraCampoData(somaDias(agora, -1)), '17:00'), minutos: 30, assunto: '', meet: 'exemplo' });
  aulas.push({ id: 'aula-livia', turmaId: 'livia', inicio: deCampos(paraCampoData(somaDias(agora, 2)), '10:00'), minutos: 30, assunto: '', meet: 'exemplo' });

  // Um link com horários livres: uma pessoa já escolheu um e espera a resposta.
  const daquiA = (dias, h) => deCampos(paraCampoData(somaDias(agora, dias)), h);
  const livres = [[3, '09:00'], [3, '10:00'], [4, '09:00'], [4, '15:00'], [5, '10:00']].map(([d, h]) => daquiA(d, h));
  const horarios = [{
    codigo: 'livres', minutos: 60, recado: 'As aulas são online, pelo Google Meet.', criadoEm: agora - DIA,
    vagas: Object.fromEntries(livres.map((inicio, i) => [`v${inicio}`, { inicio, ...(i === 1 ? { tomada: 'pedido-otavio' } : {}) }])),
    pedidos: { [`v${livres[1]}`]: { id: 'pedido-otavio', nome: 'Otávio Reis', telefone: '5541976543210', recado: 'Quero treinar conversação.', em: agora - 3_600_000 } },
  }];

  return {
    versao: VERSAO, horarios,
    ajustes: { nome: 'Lucía', comoChamam: 'Profe Lucía', email: 'lucia@exemplo.com', espaco: 'Español con Lucía', idioma: 'es-ES', cor: 'azul' },
    alunoAtual: 'elisa',
    turmas: [
      { id: 'a2', nome: 'Espanhol A2', dia: 2, horario: '19:00', codigo: 'A2-7K4' },
      { id: 'b1', nome: 'Conversação B1', dia: 4, horario: '20:00', codigo: 'B1-M9P' },
      { id: 'marina', nome: 'Marina', codigo: 'marina', individual: true, grupo: null, entrou: false },
      { id: 'rafael', nome: 'Rafael', codigo: 'rafael', individual: true, grupo: null, entrou: false, experimental: true },
      { id: 'livia', nome: 'Lívia', codigo: 'livia', individual: true, grupo: null, entrou: false, experimental: true },
    ],
    alunos, publicacoes, entregas, correcoes, aulas,
    folgas: [], contatos: { ana: { telefone: '5511912345678', email: 'ana@exemplo.com' }, marina: { telefone: '5521998765432', email: '' }, livia: { telefone: '5531987654321', email: '' } }, rascunhos: {}, lembretes: [], modelos: [misto, modelo], gabaritos: { 'artigos-a2': copia.gabarito }, andamento: { 'artigos-a2_carla': { respostas: { l1: 'un', l2: 'el' }, em: agora } },
    guardados: [{ id: 'estudo', turmaId: null, status: 'guardado', vistoPor: [], tipo: 'material', titulo: 'Ideias para aquecer a aula', tema: 'Minhas anotações', texto: '¿Qué hiciste ayer?\n¿Qué vas a hacer el fin de semana?\n¿Cuál es tu comida favorita?', link: '', prazo: null, respostas: [], anexos: [], criadaEm: agora - DIA }],
    lousaMostra: {},
    financeiro: Object.fromEntries([['ana', 'emDia'], ['bruno', 'emDia'], ['carla', 'pendente', 'Combinou de pagar no dia 10.'], ['gabi', 'emDia'], ['hugo', 'pendente']].map(([id, situacao, obs = '']) => [id, { situacao, em: agora - 4 * DIA, obs }])),
    lousas: { a2: { exemplo: {
      titulo: 'Rotina e horários', criadaEm: somaDias(aulaA2, -7), mudadaEm: somaDias(aulaA2, -7), aluno: true,
      textos: {
        a: { x: 40, y: 40, texto: 'Me despierto a las siete.\nDesayuno a las ocho.', cor: 'tinta', tam: 'm' },
        b: { x: 40, y: 180, texto: 'Disse: en las siete\nCerto: a las siete', cor: 'vermelho', tam: 'm' },
        c: { x: 40, y: 320, texto: 'Para a próxima aula: contar o fim de semana', cor: 'azul', tam: 'm' },
      },
    } } },
  };
}
