// O que ajuda durante a aula: busca no Google, aulas passadas e guias.
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, ExternalLink, FolderOpen, History, ImagePlus, Images, Languages, ListChecks, Pencil, Pin, PinOff, Plus, Search } from 'lucide-react';
import { useDados } from '../lib/contexto.jsx';
import { aparece, chaveAtividade, chaveGuia, guiasCriadas, guiasProntas } from '../lib/guias.js';
import { comEspacos } from '../lib/lacunas.js';
import { rotuloArquivo, tipoArquivo } from '../lib/arquivos.js';
import { emBlob } from '../lib/imagem.js';
import { anotacoes, emOrdem, linkGoogle, novoIdLousa } from '../lib/lousa.js';
import { casaDaTurma } from '../lib/consultas.js';
import { diaLongo } from '../lib/datas.js';
import { Campo, Confirmar, Vazio, useEnvio } from '../ui/Pecas.jsx';
import { useEscolha, useNo, useUid } from './dados.js';

// O Google não deixa abrir dentro de outro site. No computador, abre em uma janela ao lado da lousa.
export function abrirGoogle(tipo, busca, idioma) {
  if (!busca.trim()) return;
  const lado = window.matchMedia('(min-width: 900px)').matches;
  const largura = Math.min(620, Math.round(screen.availWidth / 2));
  const w = window.open(linkGoogle(tipo, busca, idioma), 'taskfull-google', lado ? `popup,width=${largura},height=${screen.availHeight},left=${screen.availWidth - largura},top=0` : '');
  if (w) { w.opener = null; w.focus(); }
}

export function Busca() {
  const { e } = useDados();
  const [q, setQ] = useState('');
  const ir = (tipo) => () => abrirGoogle(tipo, q, e.ajustes.idioma);
  return (
    <form className="lousa-busca" role="search" onSubmit={(ev) => { ev.preventDefault(); ir('pesquisa')(); }}>
      <div className="campo"><input type="search" aria-label="Buscar no Google" placeholder="Buscar no Google" maxLength={300} value={q} onChange={(ev) => setQ(ev.target.value)} /></div>
      <div className="lousa-busca-botoes">
        <button className="btn" disabled={!q.trim()}><Search size={18} aria-hidden="true" />Buscar</button>
        <button type="button" className="btn quadrado" disabled={!q.trim()} aria-label="Buscar imagens" title="Imagens" onClick={ir('imagens')}><Images size={18} /></button>
        <button type="button" className="btn quadrado" disabled={!q.trim()} aria-label="Traduzir" title="Traduzir" onClick={ir('traduzir')}><Languages size={18} /></button>
      </div>
    </form>
  );
}

const Parte = ({ titulo, texto, colocar, children }) => (
  <section className="lousa-parte">
    {titulo && <h3>{titulo}</h3>}
    <p className="texto-longo">{texto}</p>
    <div className="fichas">
      <button type="button" className="link" aria-label={titulo ? `Pôr na lousa: ${titulo}` : undefined} onClick={() => colocar(texto)}><Plus size={18} aria-hidden="true" />Pôr na lousa</button>
      {children}
    </div>
  </section>
);

function Passadas({ turma, lousas, atual, colocar }) {
  const outras = emOrdem(lousas).filter((l) => l.id !== atual);
  if (!outras.length) return <Vazio titulo="Ainda não há aulas passadas">O que você escrever hoje aparece aqui na próxima aula.</Vazio>;
  return (
    <>
      {outras.slice(0, 8).map((l) => {
        const abrir = <Link className="link" to={`/professor/lousa/${turma.id}/${l.id}`}>Abrir</Link>;
        const titulo = `${diaLongo(l.criadaEm)}${l.titulo ? `: ${l.titulo}` : ''}`;
        const texto = anotacoes(l);
        return texto ? <Parte key={l.id} titulo={titulo} texto={texto} colocar={colocar}>{abrir}</Parte>
          : <section className="lousa-parte" key={l.id}><h3>{titulo}</h3><p className="suave">Só desenhos ou imagens.</p>{abrir}</section>;
      })}
      {outras.length > 8 && <Link className="link" to={`${casaDaTurma(turma)}/lousa`}>Ver todas ({outras.length})</Link>}
    </>
  );
}

// O que a professora guardou para ela e o que já publicou para esta turma ou aluno.
function MeusMateriais({ turma, colocar, colocarImagem }) {
  const { e, acoes, avisar } = useDados();
  const [busca, setBusca] = useState('');
  const [abrindo, abrir] = useEnvio();
  const daqui = (p) => p.tipo === 'material' && p.status === 'publicada' && (p.turmaId === turma.id || p.turmaId === turma.grupo);
  const todos = [...e.guardados, ...e.publicacoes.filter(daqui)].sort((a, b) => b.criadaEm - a.criadaEm);
  const achados = todos.filter((p) => `${p.titulo} ${p.tema} ${p.texto}`.toLowerCase().includes(busca.trim().toLowerCase()));
  if (!todos.length) return <Vazio titulo="Nenhum material ainda">Guarde os seus em Materiais, sem precisar escolher aluno.<br /><Link className="btn" to="/professor/publicar?tipo=material">Guardar material</Link></Vazio>;
  const porImagem = (a) => abrir(async () => {
    const dados = await acoes.lerAnexo(a);
    if (!dados) return;
    await colocarImagem(emBlob(dados, tipoArquivo(a.nome)));
    avisar('A imagem está na lousa.');
  });
  return (
    <>
      {todos.length > 6 && <div className="campo" style={{ margin: '8px 0' }}><input type="search" aria-label="Procurar nos materiais" placeholder="Procurar" value={busca} onChange={(ev) => setBusca(ev.target.value)} /></div>}
      {!achados.length && <p className="suave" style={{ padding: '10px 0' }}>Nada com esse nome.</p>}
      {achados.map((p) => (
        <details className="lousa-material" key={p.id}>
          <summary><b>{p.titulo}</b></summary>
          {p.texto && <Parte texto={p.texto} colocar={colocar} />}
          {p.link && <a className="link" href={p.link} target="_blank" rel="noopener noreferrer"><ExternalLink size={18} aria-hidden="true" />Abrir link</a>}
          {p.anexos.map((a) => (rotuloArquivo(a.nome) === 'Imagem'
            ? <button type="button" className="link" key={a.id} disabled={abrindo} aria-label={`Pôr na lousa: ${a.nome}`} onClick={() => porImagem(a)}><ImagePlus size={18} aria-hidden="true" />{a.nome}</button>
            : <button type="button" className="link" key={a.id} aria-label={`Baixar ${a.nome}`} onClick={() => acoes.baixarAnexo(a)}><Download size={18} aria-hidden="true" />{a.nome}</button>))}
        </details>
      ))}
    </>
  );
}

export function FormGuia({ guia, aoFim, aoCancelar }) {
  const { acoes, avisar } = useDados();
  const uid = useUid();
  const [enviando, enviar] = useEnvio();
  const [f, setF] = useState({ nome: guia?.nome ?? '', texto: guia?.texto ?? '' });
  const salvar = (ev) => {
    ev.preventDefault();
    const dados = { nome: f.nome.trim(), texto: f.texto.trim() };
    if (!dados.nome || !dados.texto) return avisar('Preencha o título e o texto da frase.');
    const id = guia?.id ?? novoIdLousa();
    enviar(async () => { if (await acoes.gravarNo({ [`guias/${uid}/${id}`]: dados }, true) !== false) { avisar('Frase salva.'); aoFim(id); } });
  };
  return (
    <form className="form" onSubmit={salvar}>
      <Campo rotulo="Título" required autoFocus maxLength={30} value={f.nome} onChange={(ev) => setF({ ...f, nome: ev.target.value })} />
      <Campo rotulo="Texto que vai para a lousa" filho="textarea" rows={7} required maxLength={4000} value={f.texto} onChange={(ev) => setF({ ...f, texto: ev.target.value })} />
      <div className="fichas"><button className="btn forte" disabled={enviando}>Salvar frase</button>{(guia || aoCancelar) && <button type="button" className="btn claro" onClick={() => (aoCancelar ? aoCancelar() : aoFim(guia.id))}>Cancelar</button>}</div>
    </form>
  );
}

// Frase que já vem no site. Editar guarda a versão da professora no lugar da original.
function FrasePronta({ frase, colocar }) {
  const [editando, setEditando] = useState(false);
  if (editando) return <section className="lousa-parte"><FormGuia guia={{ id: frase.chave, nome: frase.titulo, texto: frase.texto }} aoFim={() => setEditando(false)} /></section>;
  return <Parte titulo={frase.titulo} texto={frase.texto} colocar={colocar}><button type="button" className="link" aria-label={`Editar ${frase.titulo}`} onClick={() => setEditando(true)}><Pencil size={16} aria-hidden="true" />Editar</button></Parte>;
}

function MinhaGuia({ guia, colocar, aoExcluir }) {
  const { acoes } = useDados();
  const uid = useUid();
  const [editando, setEditando] = useState(false);
  if (editando) return <FormGuia guia={guia} aoFim={() => setEditando(false)} />;
  return (
    <>
      <Parte texto={guia.texto} colocar={colocar} />
      <div className="fichas">
        <button type="button" className="btn claro" onClick={() => setEditando(true)}>Editar</button>
        <Confirmar rotulo="Excluir" pergunta={`Excluir a frase “${guia.nome}”? Não dá para desfazer.`} sim="Excluir frase" aoConfirmar={async () => { if (await acoes.gravarNo({ [`guias/${uid}/${guia.id}`]: null }, true) !== false) aoExcluir(); }} />
      </div>
    </>
  );
}

// No computador, as guias ficam na lateral e abrem ao passar o mouse; clicar deixa aberta. No telefone, abrem ao tocar.
export function Guias({ telefone, turma, lousas, atual, colocar, colocarImagem }) {
  const { e } = useDados();
  const { valor } = useNo(`guias/${useUid()}`);
  const [fixa, setFixa] = useEscolha('guia-fixa', null); // guia que fica aberta ao lado da lousa, sem cobrir
  const [aberta, setAberta] = useState(telefone ? null : fixa);
  const [presa, setPresa] = useState(Boolean(fixa));
  const caixa = useRef();
  const espera = useRef();
  const fechar = () => { clearTimeout(espera.current); setAberta(null); setPresa(false); if (!telefone) setFixa(null); };
  const abrir = (id) => { setAberta(id); if (fixa) setFixa(id); };
  useEffect(() => () => clearTimeout(espera.current), []);
  useEffect(() => {
    if (telefone || !aberta || fixa) return;
    const fora = (ev) => { if (!caixa.current?.contains(ev.target)) fechar(); };
    const esc = (ev) => { if (ev.key === 'Escape') fechar(); };
    document.addEventListener('pointerdown', fora);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', fora); document.removeEventListener('keydown', esc); };
  }, [telefone, aberta, fixa]);

  const minhas = guiasCriadas(valor).filter((g) => aparece(e.lousaMostra, chaveGuia(g.id)));
  const prontas = guiasProntas(e.ajustes.idioma, valor).map((g) => ({ ...g, partes: g.partes.filter((p) => aparece(e.lousaMostra, p.chave)) })).filter((g) => g.partes.length);
  const atividades = e.modelos.filter((m) => aparece(e.lousaMostra, chaveAtividade(m.id)));
  const guias = [
    { id: 'passadas', nome: 'Aulas passadas', Icone: History, corpo: <Passadas turma={turma} lousas={lousas} atual={atual} colocar={colocar} /> },
    { id: 'materiais', nome: 'Meus materiais', Icone: FolderOpen, corpo: <MeusMateriais turma={turma} colocar={colocar} colocarImagem={colocarImagem} /> },
    ...(atividades.length ? [{ id: 'atividades', nome: 'Atividades', Icone: ListChecks, corpo: atividades.map((m) => <Parte key={m.id} titulo={m.titulo} texto={comEspacos(m.conteudo, m.lacunas)} colocar={colocar} />) }] : []),
  ];
  const frases = [
    ...prontas.map((g) => ({ ...g, corpo: g.partes.map((p) => <FrasePronta key={p.chave} frase={p} colocar={colocar} />) })),
    ...minhas.map((g) => ({ ...g, corpo: <MinhaGuia guia={g} colocar={colocar} aoExcluir={fechar} /> })),
    { id: 'nova', nome: 'Nova frase', Icone: Plus, corpo: <FormGuia aoFim={abrir} /> },
  ];
  const escolher = <Link className="link menor" to="/professor/materiais/frases">Escolher e editar as frases</Link>;
  const titulo = <h2 className="lousa-secao">Frases de apoio</h2>;

  if (telefone) {
    return (
      <div className="lousa-guias">
        {[...guias, ...frases].map(({ id, nome, Icone, corpo }) => (
          <div key={id}>
            {id === frases[0].id && titulo}
            <button type="button" className="lousa-guia" aria-expanded={aberta === id} onClick={() => setAberta(aberta === id ? null : id)}>{Icone && <Icone size={18} aria-hidden="true" />}{nome}</button>
            {aberta === id && <div className="lousa-corpo">{corpo}</div>}
          </div>
        ))}
        {escolher}
      </div>
    );
  }
  const depois = (fn, ms) => { clearTimeout(espera.current); espera.current = setTimeout(fn, ms); };
  const botao = ({ id, nome, Icone }) => (
    <button
      key={id} type="button" className="lousa-guia" aria-expanded={aberta === id}
      onPointerEnter={(ev) => { if (ev.pointerType === 'mouse' && !presa) depois(() => setAberta(id), aberta ? 60 : 130); }}
      onClick={() => { clearTimeout(espera.current); if (aberta === id && presa) return fechar(); abrir(id); setPresa(true); }}
    >{Icone && <Icone size={18} aria-hidden="true" />}{nome}</button>
  );
  const vista = [...guias, ...frases].find((g) => g.id === aberta);
  return (
    <div className="lousa-guias" ref={caixa} onPointerEnter={() => clearTimeout(espera.current)} onPointerLeave={(ev) => { if (ev.pointerType === 'mouse' && !presa) depois(fechar, 280); }}>
      <div className="lousa-nomes">{guias.map(botao)}{titulo}{frases.map(botao)}{escolher}</div>
      {vista && (
        <section className={`lousa-painel ${fixa ? 'fixa' : ''}`} aria-label={vista.nome} key={aberta} onFocus={() => setPresa(true)}>
          <div className="linha-titulo"><h2>{vista.nome}</h2><button type="button" className="lousa-fixar" aria-pressed={Boolean(fixa)} onClick={() => { setFixa(fixa ? null : aberta); setPresa(true); }}>{fixa ? <PinOff size={16} aria-hidden="true" /> : <Pin size={16} aria-hidden="true" />}{fixa ? 'Soltar' : 'Fixar'}</button></div>
          <div className="lousa-corpo">{vista.corpo}</div>
        </section>
      )}
    </div>
  );
}
