import { useEffect, useId, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { Languages, Lightbulb, ListChecks, Plus, TextCursorInput, Trash2, X } from 'lucide-react';
import { useDados } from '../lib/contexto.jsx';
import { useVoltar } from '../lib/voltar.jsx';
import { dividir, ehEspaco } from '../lib/correcao.js';
import { acompanharTexto, compilar, criarLacuna, LIMITE_LACUNAS, novaQuestao, pedeResposta, porLacuna, problemaDaQuestao, questoesDe, tituloDe, TIPOS_QUESTAO } from '../lib/lacunas.js';
import { Campo, Confirmar, Ficha, NaoAchei, Topo, useEnvio, useTelefone } from '../ui/Pecas.jsx';
import { Preencher } from '../ui/Lacunas.jsx';
import { LISTA } from './Predefinidas.jsx';

const ICONES = { completar: TextCursorInput, escolher: ListChecks, traduzir: Languages, sentido: Lightbulb };
let ultimo = 0;
const comId = (q) => ({ ...q, id: ++ultimo }); // só para a tela saber qual é qual
const semId = ({ id, ...q }) => q;

// O que ainda não foi salvo, enquanto a página estiver aberta.
const semSalvar = new Map();

export function EditarPredefinida() {
  const { e, usuario } = useDados();
  const { id } = useParams();
  const frase = useLocation().state?.frase; // texto que veio da lousa
  const base = e.modelos.find((m) => m.id === id);
  if (id !== 'nova' && !base) return <NaoAchei para={LISTA} />;
  return <Editor key={`${id}/${frase?.titulo ?? ''}`} base={base} frase={frase} chave={`${usuario?.uid ?? 'demo'}/${id}/${frase?.titulo ?? ''}`} />;
}

function Editor({ base, frase, chave }) {
  const { e, acoes, avisar } = useDados();
  const [enviando, enviar] = useEnvio();
  const telefone = useTelefone();
  const navegar = useNavigate();
  const { concluir } = useVoltar();
  const doInicio = () => ({
    titulo: base?.titulo ?? frase?.titulo ?? '', texto: base?.texto ?? '',
    questoes: questoesDe(base ?? { conteudo: frase?.texto ?? '', lacunas: acompanharTexto('', frase?.texto ?? '', []) }).map(comId),
  });
  const [f, setF] = useState(() => semSalvar.get(chave) ?? doInicio());
  const [mudou, setMudou] = useState(() => semSalvar.has(chave));
  const [recuperado, setRecuperado] = useState(mudou);
  const [ativa, setAtiva] = useState(null); // questão em que ela está mexendo
  const [focar, setFocar] = useState(null);
  const [erro, setErro] = useState(null); // { id, k, texto }
  const [vendo, setVendo] = useState(false); // no telefone: criar ou ver como o aluno
  const [instrucao, setInstrucao] = useState(Boolean(f.texto));
  const esquecer = () => { semSalvar.delete(chave); setMudou(false); setRecuperado(false); };
  const poe = (fn) => { setF((x) => ({ ...x, ...fn(x) })); setErro(null); setMudou(true); };
  useEffect(() => {
    if (!mudou) return;
    semSalvar.set(chave, f);
    const segurar = (ev) => ev.preventDefault();
    window.addEventListener('beforeunload', segurar);
    return () => window.removeEventListener('beforeunload', segurar);
  }, [mudou, f, chave]);

  const nova = (tipo) => { const q = comId(novaQuestao(tipo)); poe((x) => ({ questoes: [...x.questoes, q] })); setAtiva(q.id); setFocar(q.id); };
  const mudar = (id, dados) => poe((x) => ({ questoes: x.questoes.map((q) => (q.id === id ? { ...q, ...dados } : q)) }));
  const tirar = (id) => poe((x) => ({ questoes: x.questoes.filter((q) => q.id !== id) }));
  // Enter, ou um texto colado com várias linhas: cada linha vira uma questão do mesmo tipo.
  const escrever = (q, valor) => {
    const [primeira, ...resto] = valor.split(/\r?\n/);
    const muda = { frase: primeira, ...(q.tipo === 'completar' ? { lacunas: acompanharTexto(q.frase, primeira, q.lacunas) } : {}) };
    if (!resto.length) return mudar(q.id, muda);
    if (!primeira.trim()) return;
    const linhas = resto.filter((l) => l.trim());
    const novas = (linhas.length ? linhas : ['']).map((l) => comId({ ...novaQuestao(q.tipo, l.trim()), modo: q.modo }));
    poe((x) => ({ questoes: x.questoes.flatMap((y) => (y.id === q.id ? [{ ...y, ...muda }, ...novas] : [y])) }));
    setAtiva(novas.at(-1).id);
    setFocar(novas.at(-1).id);
  };

  const pronta = compilar(f.questoes);
  const salvar = (depoisEnviar) => {
    // Uma questão vazia no fim (de um Enter a mais) não atrapalha.
    const questoes = f.questoes.filter((q) => q.frase.trim() || q.resposta.trim());
    const falta = (x) => { setErro(x); setVendo(false); avisar(x.texto); if (x.id) setTimeout(() => document.getElementById(`questao-${x.id}`)?.scrollIntoView({ block: 'center' }), 50); };
    if (!questoes.length) return falta({ texto: f.questoes.length ? 'Escreva pelo menos uma frase.' : 'Escolha um tipo de questão para começar.' });
    for (const q of questoes) { const p = problemaDaQuestao(q); if (p) return falta({ id: q.id, ...p }); }
    if (pronta.lacunas.length > LIMITE_LACUNAS || pronta.conteudo.length > 8000) return falta({ texto: 'A atividade ficou grande demais. Divida em duas.' });
    enviar(async () => {
      const { conteudo, lacunas } = compilar(questoes);
      const titulo = f.titulo.trim() || tituloDe(questoes[0]);
      const id = await acoes.salvarModelo({ id: base?.id, titulo, texto: f.texto.trim(), conteudo, lacunas, questoes: questoes.map(semId) });
      if (!id) return;
      esquecer();
      if (depoisEnviar) return navegar(`${LISTA}/${id}/enviar`, { replace: true });
      avisar('Atividade salva. O que você já enviou não muda.');
      concluir(LISTA);
    });
  };

  const previa = (
    <Previa titulo={f.titulo} texto={f.texto} partes={pronta.partes} idioma={e.ajustes.idioma} linha={f.questoes.filter((q) => q.frase.trim()).findIndex((q) => q.id === ativa)} />
  );
  return (
    <>
      <Topo titulo={telefone ? 'Atividade' : base ? 'Editar atividade' : 'Nova atividade'} voltar={LISTA}>
        {telefone && (
          <div className="alternar" role="radiogroup" aria-label="O que mostrar">
            <Ficha tipo="radio" name="vendo" checked={!vendo} onChange={() => setVendo(false)}>Criar</Ficha>
            <Ficha tipo="radio" name="vendo" checked={vendo} onChange={() => setVendo(true)}>Aluno vê</Ficha>
          </div>
        )}
      </Topo>
      <div className="criar-atividade">
        <form className="form" noValidate onSubmit={(ev) => { ev.preventDefault(); salvar(true); }}>
          {telefone && vendo ? previa : (
            <>
              {recuperado && <div className="recado"><p style={{ flex: 1 }}>Recuperei o que você tinha escrito e não salvou. <button type="button" className="link" onClick={() => { setF(doInicio()); setErro(null); esquecer(); }}>Descartar</button></p></div>}
              {f.questoes.length > 0 && (
                <>
                  <Campo rotulo="Nome da atividade" maxLength={100} placeholder="Se deixar vazio, eu dou um nome" value={f.titulo} onChange={(ev) => { const titulo = ev.target.value; poe(() => ({ titulo })); }} />
                  {instrucao && <Campo rotulo="Recado para o aluno" maxLength={2000} value={f.texto} onChange={(ev) => { const texto = ev.target.value; poe(() => ({ texto })); }} />}
                  <ol className="questoes">
                    {f.questoes.map((q, i) => (
                      <Questao key={q.id} q={q} n={i + 1} erro={erro?.id === q.id ? erro : null} focar={focar === q.id} ativa={ativa === q.id} idioma={e.ajustes.idioma}
                        aoEntrar={() => setAtiva(q.id)} aoFocar={() => setFocar(null)} aoEscrever={(v) => escrever(q, v)} aoMudar={(d) => mudar(q.id, d)} aoTirar={() => tirar(q.id)} />
                    ))}
                  </ol>
                </>
              )}
              <Tipos primeira={!f.questoes.length} aoEscolher={nova} />
              {f.questoes.length > 0 && !instrucao && <button type="button" className="link" onClick={() => setInstrucao(true)}><Plus size={18} aria-hidden="true" />Colocar um recado para o aluno</button>}
            </>
          )}
          {f.questoes.length > 0 && (
            <div className="fichas barra-acao">
              {erro && !erro.id && <p className="erro" role="alert">{erro.texto}</p>}
              <button className="btn forte" disabled={enviando}>Salvar e enviar</button>
              <button type="button" className="btn" disabled={enviando} onClick={() => salvar(false)}>{telefone ? 'Só salvar' : 'Salvar para depois'}</button>
            </div>
          )}
          {base && !vendo && <div><Confirmar rotulo="Excluir atividade" pergunta={`Excluir “${base.titulo}”? O que você já enviou para os alunos continua com eles.`} sim="Excluir" disabled={enviando}
            aoConfirmar={() => enviar(async () => { if (await acoes.excluirModelo(base.id) === false) return; esquecer(); avisar('Atividade excluída.'); concluir(LISTA); })} /></div>}
        </form>
        {!telefone && <aside aria-label="Como o aluno vê"><h2>Como o aluno vê</h2>{previa}</aside>}
      </div>
    </>
  );
}

function Tipos({ primeira, aoEscolher }) {
  return (
    <section>
      <h2>{primeira ? 'O que o aluno vai fazer?' : 'Próxima questão'}</h2>
      {primeira && <p className="suave">Escolha um para começar. Você pode misturar na mesma atividade.</p>}
      <div className={`tipos ${primeira ? 'grandes' : ''}`}>
        {Object.entries(TIPOS_QUESTAO).map(([tipo, t]) => {
          const Icone = ICONES[tipo];
          return <button type="button" key={tipo} onClick={() => aoEscolher(tipo)}><Icone size={primeira ? 24 : 18} aria-hidden="true" /><span><b>{t.nome}</b>{primeira && <span className="suave menor">{t.exemplo}</span>}</span></button>;
        })}
      </div>
    </section>
  );
}

// Acompanha a questão em que a professora está mexendo.
function Previa({ titulo, texto, partes, idioma, linha }) {
  const caixa = useRef();
  useEffect(() => {
    const c = caixa.current;
    const li = c?.querySelectorAll('.frases > li')[linha];
    if (li && c.scrollHeight > c.clientHeight) c.scrollTop += li.getBoundingClientRect().top - c.getBoundingClientRect().top - 60;
  }, [linha, partes.length]);
  return (
    <div className="cartao previa-atividade" ref={caixa}>
      <h3>{titulo || 'Atividade'}</h3>
      {texto && <p className="texto-longo">{texto}</p>}
      {partes.length ? <Preencher partes={partes} idioma={idioma} /> : <p className="suave">Vai aparecendo aqui enquanto você escreve.</p>}
    </div>
  );
}

function Questao({ q, n, erro, focar, ativa, idioma, aoEntrar, aoFocar, aoEscrever, aoMudar, aoTirar }) {
  const { nome, exemplo } = TIPOS_QUESTAO[q.tipo];
  const Icone = ICONES[q.tipo];
  const campo = useRef();
  useEffect(() => { if (focar) { campo.current?.focus(); campo.current?.scrollIntoView({ block: 'nearest' }); aoFocar(); } }, [focar]);
  const comOpcoes = q.tipo === 'escolher' || (q.tipo === 'sentido' && q.modo === 'escolher');
  const portugues = q.tipo === 'traduzir' || q.tipo === 'sentido';
  const dica = { completar: 'Aperte Enter para criar a próxima.', escolher: 'Use ___ onde a resposta entra, ou escreva uma pergunta.' }[q.tipo];
  return (
    <li className="cartao questao" id={`questao-${q.id}`} onClick={aoEntrar} onFocus={(ev) => { if (ev.target.matches('textarea, input:not([type=radio])')) aoEntrar(); }}>
      <div className="linha-titulo">
        <h3><Icone size={18} aria-hidden="true" />{n}. {nome}</h3>
        <button type="button" className="btn claro quadrado" aria-label={`Tirar questão ${n}`} title="Tirar questão" onClick={aoTirar}><Trash2 size={18} aria-hidden="true" /></button>
      </div>
      <div className="campo">
        <textarea ref={campo} rows={1} className="frase" aria-label={`Frase da questão ${n}`} aria-describedby={dica && ativa ? `dica-${q.id}` : undefined} aria-invalid={(erro && !q.frase.trim()) || undefined} maxLength={2000} lang={idioma} spellCheck={false} placeholder={`Ex.: ${exemplo}`} value={q.frase} onChange={(ev) => aoEscrever(ev.target.value)} />
        {dica && ativa && <p className="suave menor" id={`dica-${q.id}`}>{dica}</p>}
      </div>
      {q.tipo === 'completar' && q.frase.trim() && <Completar q={q} erro={erro} ativa={ativa} idioma={idioma} aoMudar={aoMudar} />}
      {q.tipo === 'sentido' && (
        <div className="fichas" role="radiogroup" aria-label="Como o aluno responde">
          <Ficha tipo="radio" name={`modo-${q.id}`} checked={q.modo === 'escolher'} onChange={() => aoMudar({ modo: 'escolher' })}>Escolhe entre opções</Ficha>
          <Ficha tipo="radio" name={`modo-${q.id}`} checked={q.modo === 'escrever'} onChange={() => aoMudar({ modo: 'escrever' })}>Explica com as palavras dele</Ficha>
        </div>
      )}
      {comOpcoes && <Opcoes resposta={q.resposta} opcoes={q.opcoes} idioma={portugues ? 'pt-BR' : idioma} aoMudar={aoMudar} />}
      {q.tipo !== 'completar' && !comOpcoes && (
        <Campo rotulo={q.tipo === 'traduzir' ? 'Tradução esperada (opcional)' : 'Resposta esperada (opcional)'} filho="textarea" rows={1} maxLength={1000} value={q.resposta}
          dica={q.tipo === 'traduzir' ? 'Se o aluno escrever igual, já fica certo. Se escrever de outro jeito, você confere.' : 'Ajuda você na hora de conferir.'} onChange={(ev) => aoMudar({ resposta: ev.target.value })} />
      )}
      {q.tipo !== 'completar' && <Porque valor={q.porque} aoMudar={(porque) => aoMudar({ porque })} />}
      {erro && <p className="erro" role="alert">{erro.texto}</p>}
    </li>
  );
}

function Opcoes({ resposta, opcoes, idioma, aoMudar }) {
  const erradas = opcoes.length ? opcoes : ['', ''];
  const extra = { autoComplete: 'off', autoCapitalize: 'none', lang: idioma, maxLength: 300 };
  return (
    <div className="opcoes">
      <div className="opcao certa"><span>Certa</span><input aria-label="Opção certa" {...extra} value={resposta} onChange={(ev) => aoMudar({ resposta: ev.target.value })} /></div>
      {erradas.map((o, i) => (
        <div className="opcao" key={i}>
          <span>Errada</span>
          <input aria-label={`Opção errada ${i + 1}`} {...extra} value={o} onChange={(ev) => aoMudar({ opcoes: erradas.map((x, j) => (j === i ? ev.target.value : x)) })} />
          {erradas.length > 1 && <button type="button" className="btn claro quadrado" aria-label={`Tirar opção errada ${i + 1}`} onClick={() => aoMudar({ opcoes: erradas.filter((_, j) => j !== i) })}><X size={18} aria-hidden="true" /></button>}
        </div>
      ))}
      {erradas.length < 5 && <button type="button" className="link" onClick={() => aoMudar({ opcoes: [...erradas, ''] })}><Plus size={18} aria-hidden="true" />Mais uma opção</button>}
      <p className="suave menor">Para o aluno, a ordem é trocada.</p>
    </div>
  );
}

function Porque({ valor, aoMudar }) {
  const [aberto, setAberto] = useState(Boolean(valor));
  if (!aberto) return <button type="button" className="link" onClick={() => setAberto(true)}><Plus size={18} aria-hidden="true" />Explicar o porquê</button>;
  return <Campo rotulo="Por quê?" maxLength={500} dica="O aluno vê depois da correção." value={valor} onChange={(ev) => aoMudar(ev.target.value)} />;
}

// A frase com cada palavra clicável. Um toque já cria o espaço, com a própria palavra como resposta certa.
function Completar({ q, erro, ativa, idioma, aoMudar }) {
  const telefone = useTelefone();
  const [sel, setSel] = useState(null);
  const { frase, lacunas } = q;
  // Um ___ ainda não tem resposta, então o painel dele já aparece aberto.
  // Só a questão em que ela está mexendo fica aberta, para a tela não ficar comprida.
  const aberta = (ativa || erro) ? lacunas.find((l) => l.k === (erro?.k ?? sel)) ?? lacunas.find((l) => pedeResposta(l) && !l.resposta.trim()) : undefined;
  const poe = (dados) => { setSel(aberta.k); aoMudar({ lacunas: porLacuna(lacunas, { ...aberta, ...dados }) }); };
  const pedacos = [];
  let i = 0;
  const soltos = (ate) => {
    for (const t of dividir(frase.slice(i, ate))) {
      const a = i;
      i += t.length;
      pedacos.push(ehEspaco(t) || !/[\p{L}\p{N}]/u.test(t) ? <span key={a}>{t}</span>
        : <button type="button" className="palavra" key={a} onClick={() => { const l = criarLacuna(frase, lacunas, a, a + t.length); aoMudar({ lacunas: porLacuna(lacunas, l) }); setSel(l.k); }}>{t}</button>);
    }
  };
  for (const l of lacunas) {
    soltos(l.ini);
    pedacos.push(<button type="button" key={l.k} aria-expanded={aberta?.k === l.k} className={`palavra marcada ${l.tipo} ${aberta?.k === l.k ? 'aberta' : ''}`} onClick={() => setSel(sel === l.k ? null : l.k)}>{frase.slice(l.ini, l.fim)}</button>);
    i = l.fim;
  }
  soltos(frase.length);
  return (
    <div className="campo">
      <span className="rotulo">{telefone ? 'Toque' : 'Clique'} na palavra que o aluno vai completar</span>
      <div className="papel destacar" lang={idioma}>{pedacos}{aberta && <Painel key={aberta.k} lacuna={aberta} frase={frase} idioma={idioma} aoMudar={poe} aoTirar={() => { setSel(null); aoMudar({ lacunas: lacunas.filter((l) => l.k !== aberta.k) }); }} />}</div>
    </div>
  );
}

const TIPOS = [['escrever', 'Aluno escreve'], ['escolher', 'Aluno escolhe'], ['destaque', 'Só destacar']];

function Painel({ lacuna: l, frase, idioma, aoMudar, aoTirar }) {
  const texto = frase.slice(l.ini, l.fim);
  const grupo = useId();
  const [outras, setOutras] = useState(l.resposta !== texto);
  // Inclui a próxima palavra, para destacar expressões como "me gusta".
  const resto = !texto.startsWith('__') && frase.slice(l.fim).match(/^\s+[^\s_]+/)?.[0].replace(/[^\p{L}\p{M}\p{N}]+$/u, '');
  const esticar = () => { const fim = l.fim + resto.length; aoMudar({ fim, resposta: l.resposta === texto ? frase.slice(l.ini, fim) : l.resposta }); };
  return (
    <div className="caneta" role="group" aria-label={`Espaço “${texto}”`}>
      <div className="fichas" role="radiogroup" aria-label="O que o aluno faz aqui">
        {TIPOS.map(([v, r]) => <Ficha key={v} tipo="radio" name={grupo} checked={l.tipo === v} onChange={() => aoMudar({ tipo: v })}>{r}</Ficha>)}
      </div>
      {l.tipo === 'escolher' && <Opcoes resposta={l.resposta} opcoes={l.opcoes} idioma={idioma} aoMudar={aoMudar} />}
      {l.tipo === 'escrever' && (outras
        ? <Campo rotulo="Resposta certa" maxLength={300} autoComplete="off" autoCapitalize="none" lang={idioma} value={l.resposta} dica="Se mais de uma serve, separe com barra: un / el" onChange={(ev) => aoMudar({ resposta: ev.target.value })} />
        : <p>Resposta certa: <b>{l.resposta}</b> <button type="button" className="link" onClick={() => setOutras(true)}>Aceitar outra também</button></p>)}
      {l.tipo !== 'destaque' && <Porque valor={l.porque} aoMudar={(porque) => aoMudar({ porque })} />}
      <div className="fichas">
        {resto && <button type="button" className="btn" onClick={esticar}>Juntar “{resto.trim()}”</button>}
        <button type="button" className="btn perigo" onClick={aoTirar}>Tirar</button>
      </div>
    </div>
  );
}
