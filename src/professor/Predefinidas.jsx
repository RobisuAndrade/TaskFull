import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ListChecks, Plus, X } from 'lucide-react';
import { useDados } from '../lib/contexto.jsx';
import { useVoltar } from '../lib/voltar.jsx';
import { alunosDa, fichasDe, gruposDe } from '../lib/consultas.js';
import { dividir, ehEspaco } from '../lib/correcao.js';
import { acompanharTexto, criarLacuna, pedeResposta, porLacuna, problema, separar } from '../lib/lacunas.js';
import { deCampos, paraCampoData, somaDias } from '../lib/datas.js';
import { Campo, Confirmar, Ficha, NaoAchei, Topo, Vazio, focarErro, useEnvio, useTelefone } from '../ui/Pecas.jsx';
import { FrasesDaLousa, NaLousa } from '../lousa/FrasesDaLousa.jsx';
import { chaveAtividade } from '../lib/guias.js';
import { Preencher } from '../ui/Lacunas.jsx';

const LISTA = '/professor/materiais/predefinidas';

export function AbasMateriais({ aba }) {
  return (
    <nav className="abas abas-materiais" aria-label="Partes de Materiais">
      <Link to="/professor/materiais" className={aba === 'materiais' ? 'sim' : ''} aria-current={aba === 'materiais' ? 'page' : undefined}>Materiais</Link>
      <Link to={LISTA} className={aba === 'predefinidas' ? 'sim' : ''} aria-current={aba === 'predefinidas' ? 'page' : undefined}>Atividades predefinidas</Link>
    </nav>
  );
}

export function Predefinidas() {
  const { e } = useDados();
  const modelos = [...e.modelos].sort((a, b) => b.mudadoEm - a.mudadoEm);
  return (
    <>
      <Topo titulo="Materiais"><Link className="btn forte" to={`${LISTA}/nova`}>Nova atividade</Link></Topo>
      <AbasMateriais aba="predefinidas" />
      {!modelos.length ? <Vazio titulo="Nenhuma atividade predefinida ainda">Monte uma vez e envie quantas vezes quiser. Cada aluno recebe uma cópia, e o original fica sempre igual.<br /><Link className="btn" to={`${LISTA}/nova`}>Criar a primeira</Link></Vazio> : (
        <ul className="lista">
          {modelos.map((m) => {
            const n = m.lacunas.filter(pedeResposta).length;
            const vezes = e.publicacoes.filter((p) => p.modeloId === m.id).length;
            return (
              <li key={m.id}>
                <span className="icone" aria-hidden="true"><ListChecks size={18} /></span>
                <div className="meio"><Link to={`${LISTA}/${m.id}`}>{m.titulo}</Link><p className="suave menor">{n === 1 ? '1 resposta' : `${n} respostas`}{vezes > 0 && ` · enviada ${vezes === 1 ? '1 vez' : `${vezes} vezes`}`}</p></div>
                <NaLousa chaves={[chaveAtividade(m.id)]} nome={m.titulo} />
                <Link className="btn" to={`${LISTA}/${m.id}/enviar`} aria-label={`Enviar ${m.titulo}`}>Enviar</Link>
              </li>
            );
          })}
        </ul>
      )}
      <FrasesDaLousa />
    </>
  );
}

// O que ainda não foi salvo, enquanto a página estiver aberta.
const semSalvar = new Map();

export function EditarPredefinida() {
  const { e, usuario } = useDados();
  const { id } = useParams();
  const frase = useLocation().state?.frase; // veio de "Usar em atividade", nas frases da lousa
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
  const doInicio = () => ({ titulo: base?.titulo ?? frase?.titulo ?? '', texto: base?.texto ?? '', conteudo: base?.conteudo ?? frase?.texto ?? '', lacunas: base?.lacunas ?? acompanharTexto('', frase?.texto ?? '', []) });
  const [f, setF] = useState(() => semSalvar.get(chave) ?? doInicio());
  const [mudou, setMudou] = useState(() => semSalvar.has(chave));
  const [recuperado, setRecuperado] = useState(mudou);
  const [sel, setSel] = useState(null); // k da lacuna aberta
  const [erros, setErros] = useState({});
  const esquecer = () => { semSalvar.delete(chave); setMudou(false); setRecuperado(false); };
  const poe = (dados) => { setF((x) => ({ ...x, ...dados })); setErros({}); setMudou(true); };
  useEffect(() => {
    if (!mudou) return;
    semSalvar.set(chave, f);
    const segurar = (ev) => ev.preventDefault();
    window.addEventListener('beforeunload', segurar);
    return () => window.removeEventListener('beforeunload', segurar);
  }, [mudou, f, chave]);

  const salvar = (depoisEnviar) => {
    const x = {};
    if (!f.titulo.trim()) x.titulo = 'Dê um nome, para você achar depois.';
    const p = problema(f.conteudo, f.lacunas);
    if (p) { x.conteudo = p.texto; if (p.k) setSel(p.k); }
    setErros(x);
    if (Object.keys(x).length) { focarErro(); return avisar(x.titulo ?? x.conteudo); }
    enviar(async () => {
      const id = await acoes.salvarModelo({ id: base?.id, titulo: f.titulo.trim(), texto: f.texto.trim(), conteudo: f.conteudo, lacunas: f.lacunas });
      if (!id) return;
      esquecer();
      if (depoisEnviar) return navegar(`${LISTA}/${id}/enviar`, { replace: true });
      avisar('Atividade salva. O que você já enviou não muda.');
      concluir(LISTA);
    });
  };
  const aberta = f.lacunas.find((l) => l.k === sel);
  const poeLacuna = (dados) => poe({ lacunas: porLacuna(f.lacunas, { ...aberta, ...dados }) });

  return (
    <>
      <Topo titulo={base ? 'Editar atividade' : 'Nova atividade'} voltar={LISTA} />
      <div className="colunas lado">
        <form className="form" noValidate onSubmit={(ev) => { ev.preventDefault(); salvar(true); }}>
          {recuperado && <div className="recado"><p style={{ flex: 1 }}>Recuperei o que você tinha escrito e não salvou. <button type="button" className="link" onClick={() => { setF(doInicio()); setSel(null); esquecer(); }}>Descartar</button></p></div>}
          <Campo rotulo="Título" maxLength={100} placeholder="Ex.: Artículos: el, la, un, una" value={f.titulo} erro={erros.titulo} onChange={(ev) => poe({ titulo: ev.target.value })} />
          <Campo rotulo="O que o aluno deve fazer (opcional)" maxLength={2000} placeholder="Ex.: Complete com o artigo certo" value={f.texto} onChange={(ev) => poe({ texto: ev.target.value })} />
          <Campo rotulo="1. Escreva as frases, uma em cada linha" filho="textarea" rows={6} maxLength={8000} lang={e.ajustes.idioma} spellCheck={false}
            placeholder={'Ayer yo fui al mercado.\nQuiero comer ___ manzana.'} dica="Pode colar um texto pronto. Onde tiver ___, o site já cria um espaço." value={f.conteudo}
            onChange={(ev) => poe({ conteudo: ev.target.value, lacunas: acompanharTexto(f.conteudo, ev.target.value, f.lacunas) })} />
          <div className="campo">
            <span className="rotulo">2. {telefone ? 'Toque' : 'Clique'} na palavra que o aluno vai completar</span>
            {f.conteudo.trim() ? <Destacar conteudo={f.conteudo} lacunas={f.lacunas} sel={sel} idioma={e.ajustes.idioma}
              aoEscolher={setSel} aoCriar={(ini, fim) => { const l = criarLacuna(f.conteudo, f.lacunas, ini, fim); poe({ lacunas: porLacuna(f.lacunas, l) }); setSel(l.k); }}
              painel={aberta && <Painel key={sel} lacuna={aberta} conteudo={f.conteudo} idioma={e.ajustes.idioma} aoMudar={poeLacuna} aoFechar={() => setSel(null)} aoTirar={() => { poe({ lacunas: f.lacunas.filter((l) => l.k !== sel) }); setSel(null); }} />} />
              : <div className="vazio">As frases aparecem aqui para você destacar.</div>}
            {erros.conteudo && <p className="erro" role="alert">{erros.conteudo}</p>}
          </div>
          <div className="fichas barra-acao">
            <button className="btn forte" disabled={enviando}>Salvar e enviar</button>
            <button type="button" className="btn" disabled={enviando} onClick={() => salvar(false)}>{telefone ? 'Só salvar' : 'Salvar para depois'}</button>
          </div>
          {base && <div><Confirmar rotulo="Excluir atividade" pergunta={`Excluir “${base.titulo}”? O que você já enviou para os alunos continua com eles.`} sim="Excluir" disabled={enviando}
            aoConfirmar={() => enviar(async () => { if (await acoes.excluirModelo(base.id) === false) return; esquecer(); avisar('Atividade excluída.'); concluir(LISTA); })} /></div>}
        </form>
        <details className="previa-aluno acompanha" open={!telefone}>
          <summary><h2>Como o aluno vê</h2></summary>
          <div className="cartao">
            <h3>{f.titulo || 'Título'}</h3>
            {f.texto && <p className="texto-longo" style={{ marginTop: 6 }}>{f.texto}</p>}
            <div style={{ marginTop: 12 }}>{f.conteudo.trim() ? <Preencher partes={separar(f.conteudo, f.lacunas).partes} idioma={e.ajustes.idioma} /> : <p className="suave">As frases aparecem aqui.</p>}</div>
          </div>
        </details>
      </div>
    </>
  );
}

// O texto com cada palavra clicável. O painel abre logo abaixo da linha tocada.
function Destacar({ conteudo, lacunas, sel, idioma, aoEscolher, aoCriar, painel }) {
  const aberta = lacunas.find((l) => l.k === sel);
  let pos = 0;
  return (
    <div className="papel destacar" lang={idioma}>
      {conteudo.split('\n').map((linha, n) => {
        const ini = pos;
        const fim = ini + linha.length;
        pos = fim + 1;
        const pedacos = [];
        let i = ini;
        const soltos = (ate) => {
          for (const t of dividir(conteudo.slice(i, ate))) {
            const a = i;
            i += t.length;
            pedacos.push(ehEspaco(t) || !/[\p{L}\p{N}]/u.test(t) ? <span key={a}>{t}</span> : <button type="button" className="palavra" key={a} onClick={() => aoCriar(a, a + t.length)}>{t}</button>);
          }
        };
        for (const l of lacunas.filter((x) => x.ini < fim && x.fim > ini)) {
          if (l.ini > i) soltos(l.ini);
          const ate = Math.min(l.fim, fim);
          pedacos.push(<button type="button" key={l.k} aria-expanded={sel === l.k} className={`palavra marcada ${l.tipo} ${sel === l.k ? 'aberta' : ''}`} onClick={() => aoEscolher(sel === l.k ? null : l.k)}>{conteudo.slice(i, ate)}</button>);
          i = ate;
        }
        soltos(fim);
        return <div key={n}><div className="linha">{pedacos.length ? pedacos : ' '}</div>{aberta && aberta.ini >= ini && aberta.ini <= fim && painel}</div>;
      })}
    </div>
  );
}

const TIPOS = [['escrever', 'O aluno escreve'], ['escolher', 'O aluno escolhe'], ['destaque', 'Só destacar']];

function Painel({ lacuna: l, conteudo, idioma, aoMudar, aoTirar, aoFechar }) {
  // Inclui a próxima palavra da mesma linha, para destacar expressões como "me gusta".
  const resto = conteudo.slice(l.fim).match(/^[^\S\n]+[^\s_]+/)?.[0].replace(/[^\p{L}\p{M}\p{N}]+$/u, '');
  const esticar = () => {
    const fim = l.fim + resto.length;
    const texto = conteudo.slice(l.ini, l.fim);
    aoMudar({ fim, resposta: l.resposta === texto ? conteudo.slice(l.ini, fim) : l.resposta });
  };
  const opcoes = l.opcoes.length ? l.opcoes : ['', ''];
  return (
    <div className="caneta" role="group" aria-label={`Destaque “${conteudo.slice(l.ini, l.fim)}”`}>
      <div className="fichas" role="radiogroup" aria-label="O que o aluno faz aqui">
        {TIPOS.map(([v, r]) => <Ficha key={v} tipo="radio" name="tipo-lacuna" checked={l.tipo === v} onChange={() => aoMudar({ tipo: v })}>{r}</Ficha>)}
      </div>
      {l.tipo === 'destaque' ? <p>A palavra aparece colorida para o aluno, sem precisar responder.</p> : (
        <>
          <Campo rotulo="Resposta certa" maxLength={300} autoComplete="off" autoCapitalize="none" lang={idioma} value={l.resposta} dica={l.tipo === 'escrever' ? 'Se mais de uma serve, separe com barra: un / el' : undefined} onChange={(ev) => aoMudar({ resposta: ev.target.value })} />
          {l.tipo === 'escolher' && (
            <div className="campo">
              <span className="rotulo">Opções erradas</span>
              {opcoes.map((o, i) => (
                <div className="opcao-errada" key={i}>
                  <input aria-label={`Opção errada ${i + 1}`} maxLength={100} autoComplete="off" autoCapitalize="none" lang={idioma} value={o} onChange={(ev) => aoMudar({ opcoes: opcoes.map((x, j) => (j === i ? ev.target.value : x)) })} />
                  {opcoes.length > 1 && <button type="button" className="btn claro quadrado" aria-label={`Tirar opção ${i + 1}`} onClick={() => aoMudar({ opcoes: opcoes.filter((_, j) => j !== i) })}><X size={18} aria-hidden="true" /></button>}
                </div>
              ))}
              {opcoes.length < 5 && <button type="button" className="link" onClick={() => aoMudar({ opcoes: [...opcoes, ''] })}><Plus size={18} aria-hidden="true" />Mais uma opção</button>}
            </div>
          )}
          <Campo rotulo="Por quê? (opcional)" maxLength={500} placeholder="Ex.: problema termina em -a, mas é masculino" dica="O aluno vê a explicação depois da correção." value={l.porque} onChange={(ev) => aoMudar({ porque: ev.target.value })} />
        </>
      )}
      <div className="fichas">
        <button type="button" className="btn forte" onClick={aoFechar}>Pronto</button>
        {resto && <button type="button" className="btn" onClick={esticar}>Incluir “{resto.trim()}”</button>}
        <button type="button" className="btn perigo" onClick={aoTirar}>Tirar destaque</button>
      </div>
    </div>
  );
}

export function EnviarPredefinida() {
  const { e, acoes, avisar } = useDados();
  const [enviando, enviar] = useEnvio();
  const { concluir } = useVoltar();
  const { id } = useParams();
  const [endereco] = useSearchParams();
  const para = e.turmas.find((t) => t.id === endereco.get('para')); // quem vem da página de uma turma ou aluno já traz o destino
  const [turmas, setTurmas] = useState(para && !para.individual ? [para.id] : []);
  const [alunos, setAlunos] = useState(para?.individual ? [para.id] : []); // "turma/aluno"
  const [comPrazo, setComPrazo] = useState(false);
  const [data, setData] = useState(() => paraCampoData(somaDias(Date.now(), 7)));
  const [erros, setErros] = useState({});
  const modelo = e.modelos.find((m) => m.id === id);
  if (!modelo) return <NaoAchei para={LISTA} />;
  const grupos = gruposDe(e);
  const individuais = fichasDe(e);
  // Quem tem espaço individual aparece uma vez só, por ele.
  const jaTem = new Set(individuais.map((t) => t.id));
  const pessoas = [
    ...individuais.map((t) => ({ v: t.id, nome: t.nome, destino: { turmaId: t.id } })),
    ...grupos.flatMap((t) => alunosDa(e, t.id).filter((a) => !jaTem.has(a.id)).map((a) => ({ v: `${t.id}/${a.id}`, nome: a.nome, turma: t, destino: { turmaId: t.id, alunoId: a.id } }))),
  ].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  const jaVai = (p) => turmas.some((t) => t === p.destino.turmaId || alunosDa(e, t).some((a) => a.id === p.v));
  const escolhidos = pessoas.filter((p) => alunos.includes(p.v) && !jaVai(p));
  const troca = (lista, v) => (lista.includes(v) ? lista.filter((x) => x !== v) : [...lista, v]);

  const mandar = (ev) => {
    ev.preventDefault();
    const destinos = [...turmas.map((turmaId) => ({ turmaId })), ...escolhidos.map((p) => p.destino)];
    const prazo = comPrazo && data ? deCampos(data, '23:59') : null;
    const x = {};
    if (!destinos.length) x.quem = 'Escolha uma turma ou um aluno.';
    if (comPrazo && !prazo) x.data = 'Escolha até quando entregar.';
    else if (prazo && prazo < Date.now()) x.data = 'Esta data já passou.';
    setErros(x);
    if (Object.keys(x).length) return focarErro();
    enviar(async () => {
      const ids = await acoes.enviarModelo(modelo, destinos, prazo);
      if (!ids) return;
      avisar('Enviada. Ela já aparece no início do aluno.');
      concluir(ids.length === 1 ? `/professor/acompanhar/${ids[0]}` : LISTA);
    });
  };
  if (!e.turmas.length) return <><Topo titulo="Enviar atividade" voltar={LISTA} /><Vazio titulo="Ainda não há para quem enviar"><Link className="btn" to="/professor/alunos">Cadastrar aluno</Link></Vazio></>;
  return (
    <div className="estreito">
      <Topo titulo="Enviar atividade" sub={modelo.titulo} voltar={LISTA} />
      <form className="form" style={{ gap: 26 }} noValidate onSubmit={mandar}>
        {grupos.length > 0 && <fieldset><legend>Para uma turma inteira</legend><div className="fichas">{grupos.map((t) => <Ficha key={t.id} checked={turmas.includes(t.id)} onChange={() => { setTurmas(troca(turmas, t.id)); setErros({}); }}>{t.nome}</Ficha>)}</div></fieldset>}
        {pessoas.length > 0 && (
          <fieldset>
            <legend>{grupos.length ? 'Ou só para alguns alunos' : 'Para quem'}</legend>
            <div className="fichas">{pessoas.map((p) => { const junto = jaVai(p); return <Ficha key={p.v} disabled={junto} checked={junto || alunos.includes(p.v)} onChange={() => { setAlunos(troca(alunos, p.v)); setErros({}); }}>{p.nome}{p.turma && grupos.length > 1 && <span className="suave menor">{p.turma.nome}</span>}</Ficha>; })}</div>
          </fieldset>
        )}
        <fieldset>
          <legend>Prazo</legend>
          <div className="fichas">
            <Ficha tipo="radio" name="prazo" checked={!comPrazo} onChange={() => setComPrazo(false)}>Sem prazo, para fazer na aula</Ficha>
            <Ficha tipo="radio" name="prazo" checked={comPrazo} onChange={() => setComPrazo(true)}>Escolher uma data</Ficha>
          </div>
          {comPrazo && <div style={{ marginTop: 14 }}><Campo rotulo="Entregar até" type="date" value={data} erro={erros.data} dica="Vale até o fim do dia." onChange={(ev) => { setData(ev.target.value); setErros({}); }} /></div>}
        </fieldset>
        <div className="barra-acao">{erros.quem && <p className="erro" role="alert">{erros.quem}</p>}<button className="btn forte cheio" disabled={enviando}>{enviando ? 'Enviando' : 'Enviar'}</button></div>
        <p className="suave menor">Cada envio é uma cópia. O original continua igual em Atividades predefinidas.</p>
      </form>
    </div>
  );
}
