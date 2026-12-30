import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { BookOpen, ChevronLeft, Eraser, Hand, Highlighter, ImagePlus, Minus, PanelRight, Pencil, Pin, PinOff, Plus, Redo2, Trash2, Type, Undo2, X } from 'lucide-react';
import { useDados } from '../lib/contexto.jsx';
import { useJanela, useVoltar } from '../lib/voltar.jsx';
import { mesmoDia, diaLongo } from '../lib/datas.js';
import { casaDaTurma } from '../lib/consultas.js';
import { CORES_LOUSA, dentro, fundo, idValido, LARGURA, lousaDeHoje, novoIdLousa } from '../lib/lousa.js';
import { Carregando, NaoAchei, useTelefone } from '../ui/Pecas.jsx';
import { ProximaAula } from '../ui/ProximaAula.jsx';
import { Busca, Guias } from './Apoio.jsx';
import { Quadro } from './Quadro.jsx';
import { AlunoVe, SemRegras } from './ListaLousas.jsx';
import { useEscolha, useNo } from './dados.js';
import { encolherImagem } from './imagem.js';
import './lousa.css';

const FERRAMENTAS = [['mao', 'Mover a lousa', Hand], ['texto', 'Escrever', Type], ['caneta', 'Desenhar', Pencil], ['marca', 'Marca-texto', Highlighter], ['borracha', 'Apagar desenho', Eraser]];
const NOMES_CORES = { tinta: 'Preto', vermelho: 'Vermelho', azul: 'Azul', verde: 'Verde', roxo: 'Roxo' };

export function Lousa() {
  const { e } = useDados();
  const { turmaId, lousaId } = useParams();
  const turma = e.turmas.find((t) => t.id === turmaId);
  if (!turma || (lousaId && !idValido(lousaId))) return <main><NaoAchei para="/professor" /></main>;
  return <Escolher turma={turma} lousaId={lousaId} />;
}

// Sem id, abre a lousa de hoje. Ela só passa a existir no banco quando algo é escrito.
function Escolher({ turma, lousaId }) {
  const { valor: lousas, erro } = useNo(`lousas/${turma.id}`);
  const [idNovo] = useState(novoIdLousa);
  if (erro) return <main><SemRegras /><Link className="btn" style={{ marginTop: 16 }} to={casaDaTurma(turma)}>Voltar</Link></main>;
  if (lousas === undefined) return <Carregando />;
  if (!lousaId || lousaId === 'nova') return <Navigate replace to={`/professor/lousa/${turma.id}/${(!lousaId && lousaDeHoje(lousas)?.id) || idNovo}`} />;
  return <Aberta key={lousaId} turma={turma} id={lousaId} lousas={lousas} />;
}

function Aberta({ turma, id, lousas }) {
  const { e, acoes, avisar, demo, conectado } = useDados();
  const telefone = useTelefone();
  const lousa = lousas?.[id];
  const { valor: desenhos, erro } = useNo(`lousasDesenhos/${turma.id}/${id}`);
  const [ferramenta, setFerramenta] = useState(telefone ? 'mao' : 'texto');
  const [cor, setCor] = useState('tinta');
  const [ativo, setAtivo] = useState(null);
  const [zoom, setZoom] = useState(null); // null: cabe na tela
  const [cabe, setCabe] = useState(1);
  const [salvando, setSalvando] = useState(0);
  const [, repintar] = useReducer((n) => n + 1, 0);
  const aulaHoje = e.aulas.find((a) => a.turmaId === turma.id && a.assunto && mesmoDia(a.inicio, Date.now()));
  const [titulo, setTitulo] = useState(lousa?.titulo ?? aulaHoje?.assunto ?? '');
  const [mostraNova, setMostraNova] = useState(true); // vale até a lousa existir no banco
  const alunoVe = lousa ? lousa.aluno === true : mostraNova;
  const passos = useRef({ feitos: [], desfeitos: [] });
  const rolagem = useRef();
  const guias = useJanela('guias');
  const { voltar: sair } = useVoltar();
  const arquivo = useRef();
  const z = zoom ?? cabe;
  const [menuFixo, setMenuFixo] = useEscolha('menu-fixo', true);

  const atual = useRef();
  atual.current = { existe: Boolean(lousa), titulo, mostraNova, textos: lousa?.textos ?? {}, desenhos: desenhos ?? {} };

  const gravar = useCallback(async (m) => {
    const agora = Date.now();
    const base = `lousas/${turma.id}/${id}`;
    const { existe, titulo: t, mostraNova: aluno } = atual.current;
    setSalvando((n) => n + 1);
    await acoes.gravarNo({ [`${base}/mudadaEm`]: agora, ...(existe ? {} : { [`${base}/criadaEm`]: agora, [`${base}/titulo`]: t.trim(), [`${base}/aluno`]: aluno }), ...m });
    setSalvando((n) => n - 1);
  }, [acoes, turma.id, id]);

  // Chaves: "textos/id" ou "desenhos/id". Valor null apaga.
  const aplicar = useCallback((m) => gravar(Object.fromEntries(Object.entries(m).map(([k, v]) => {
    const [tipo, item] = k.split('/');
    return [`${tipo === 'textos' ? 'lousas' : 'lousasDesenhos'}/${turma.id}/${id}/${tipo === 'textos' ? 'textos/' : ''}${item}`, v];
  }))), [gravar, turma.id, id]);
  const mudar = useCallback((depois) => {
    const antes = Object.fromEntries(Object.keys(depois).map((k) => { const [tipo, item] = k.split('/'); return [k, atual.current[tipo][item] ?? null]; }));
    passos.current.feitos.push({ antes, depois });
    passos.current.desfeitos = [];
    aplicar(depois);
  }, [aplicar]);
  const voltar = useCallback((de, para, lado) => {
    const p = passos.current[de].pop();
    if (!p) return;
    passos.current[para].push(p);
    setAtivo(null);
    aplicar(p[lado]);
    repintar();
  }, [aplicar]);
  const desfazer = useCallback(() => voltar('feitos', 'desfeitos', 'antes'), [voltar]);
  const refazer = useCallback(() => voltar('desfeitos', 'feitos', 'depois'), [voltar]);

  const mostrar = (y) => setTimeout(() => rolagem.current?.scrollTo({ top: Math.max(0, y * z - 80), left: 0, behavior: 'smooth' }), 60);
  // Põe embaixo do que já existe, para não cobrir nada.
  const lugarLivre = () => dentro({ x: 40, y: fundo(atual.current.textos, atual.current.desenhos) + 50 });
  const colocar = (texto) => {
    const lugar = lugarLivre();
    // O banco aceita até 4000 letras por texto: o que passar disso continua em outra caixa, logo abaixo.
    const caixas = {};
    let y = lugar.y;
    for (let i = 0; i < texto.length; i += 4000) {
      const caixa = { ...dentro({ x: lugar.x, y }), texto: texto.slice(i, i + 4000), cor, tam: 'm' };
      caixas[`textos/${novoIdLousa()}`] = caixa;
      y = fundo({ caixa }) + 30;
    }
    mudar(caixas);
    if (telefone) { guias.fechar(); avisar('Está na lousa.'); }
    mostrar(lugar.y);
  };
  const colocarImagem = async (f) => {
    try {
      const { src, w, h } = await encolherImagem(f);
      const lugar = lugarLivre();
      const largura = Math.min(w, 560);
      const item = novoIdLousa();
      mudar({ [`desenhos/${item}`]: { tipo: 'imagem', ...lugar, w: largura, h: Math.round((largura * h) / w), src } });
      if (ferramenta !== 'mao' && ferramenta !== 'texto') setFerramenta('mao');
      setAtivo(item);
      guias.fechar();
      mostrar(lugar.y);
    } catch (x) { console.error(x); avisar('Não consegui abrir essa imagem. Tente em JPG ou PNG.'); }
  };
  const chamadas = useRef();
  chamadas.current = { colocarImagem };

  useEffect(() => {
    const teclar = (ev) => {
      if (!(ev.ctrlKey || ev.metaKey) || ev.altKey || ev.target.closest('input, textarea')) return;
      const k = ev.key.toLowerCase();
      if (k === 'z' || k === 'y') { ev.preventDefault(); (k === 'y' || ev.shiftKey ? refazer : desfazer)(); }
    };
    const colar = (ev) => {
      const f = [...(ev.clipboardData?.files ?? [])].find((x) => x.type.startsWith('image/'));
      if (f) { ev.preventDefault(); chamadas.current.colocarImagem(f); }
    };
    document.addEventListener('keydown', teclar);
    document.addEventListener('paste', colar);
    return () => { document.removeEventListener('keydown', teclar); document.removeEventListener('paste', colar); };
  }, [desfazer, refazer]);

  const pronta = desenhos !== undefined;
  useEffect(() => {
    if (!pronta || erro) return;
    // No telefone a letra ficaria miúda: a lousa abre maior que a tela e dá para arrastar.
    const o = new ResizeObserver(([x]) => setCabe(Math.min(1.6, Math.max(0.6, x.contentRect.width / LARGURA))));
    o.observe(rolagem.current);
    return () => o.disconnect();
  }, [pronta, erro]);
  useEffect(() => { document.title = `Lousa: ${turma.nome} · TaskFull`; }, [turma.nome]);

  if (erro) return <main><SemRegras /></main>;
  if (!pronta) return <Carregando />;

  const escolherCor = (c) => {
    setCor(c);
    const t = ativo && atual.current.textos[ativo];
    if (t) mudar({ [`textos/${ativo}`]: { ...t, cor: c } });
    else if (ferramenta === 'borracha' || ferramenta === 'marca') setFerramenta('caneta');
  };
  const limpar = () => {
    const tudo = ['textos', 'desenhos'].flatMap((k) => Object.keys(atual.current[k]).map((i) => [`${k}/${i}`, null]));
    if (!tudo.length) return;
    setAtivo(null);
    mudar(Object.fromEntries(tudo));
    avisar('Lousa limpa. Para trazer tudo de volta, toque em Desfazer.');
  };
  const salvarTitulo = () => { if (lousa ? titulo.trim() !== (lousa.titulo ?? '') : titulo.trim() && titulo !== aulaHoje?.assunto) gravar({ [`lousas/${turma.id}/${id}/titulo`]: titulo.trim() }); };
  const mudarVer = (v) => { setMostraNova(v); if (lousa) gravar({ [`lousas/${turma.id}/${id}/aluno`]: v }); };
  const mudarZoom = (n) => setZoom(Math.min(2.4, Math.max(0.4, Math.round((z + n) * 10) / 10)));
  const apoio = <><Busca /><Guias telefone={telefone} turma={turma} lousas={lousas} atual={id} colocar={colocar} colocarImagem={colocarImagem} /></>;
  const estado = !demo && !conectado ? 'Sem internet. Não feche a página.' : salvando ? 'Salvando…' : lousa ? 'Salvo' : '';

  return (
    <main className="lousa">
      {telefone && <ProximaAula papel="professor" />}
      <header className="lousa-topo">
        <button type="button" className="btn claro quadrado" aria-label="Sair da lousa" onClick={() => sair(`${casaDaTurma(turma)}/lousa`, '/professor/lousa/')}><ChevronLeft /></button>
        <div className="lousa-nome">
          <h1>{turma.nome}</h1>
          <input aria-label="Assunto da aula" placeholder={lousa ? diaLongo(lousa.criadaEm) : 'Assunto da aula'} maxLength={80} value={titulo} onChange={(ev) => setTitulo(ev.target.value)} onBlur={salvarTitulo} onKeyDown={(ev) => { if (ev.key === 'Enter') ev.currentTarget.blur(); }} />
        </div>
        <p className="suave menor lousa-estado" role="status">{estado}</p>
        {!telefone && <AlunoVe turma={turma} ligado={alunoVe} aoMudar={mudarVer} />}
        {!telefone && <ProximaAula papel="professor" />}
        {telefone && <button type="button" className="btn" onClick={() => guias.abrir()}><BookOpen size={18} aria-hidden="true" />Guias</button>}
      </header>

      <div className="lousa-barra" role="toolbar" aria-label="Ferramentas da lousa">
        <div className="lousa-grupo" role="group" aria-label="Ferramenta">
          {FERRAMENTAS.map(([k, nome, Icone]) => <button key={k} type="button" aria-pressed={ferramenta === k} aria-label={nome} title={nome} onClick={() => { setFerramenta(k); setAtivo(null); }}><Icone size={20} /></button>)}
        </div>
        <div className="lousa-grupo" role="group" aria-label="Cor">
          {Object.entries(CORES_LOUSA).map(([k, c]) => <button key={k} type="button" className="lousa-cor" style={{ '--c': c }} aria-pressed={cor === k} aria-label={NOMES_CORES[k]} title={NOMES_CORES[k]} onPointerDown={(ev) => ev.preventDefault()} onClick={() => escolherCor(k)} />)}
        </div>
        <div className="lousa-grupo">
          <button type="button" aria-label="Pôr imagem" title="Pôr imagem (ou cole com Ctrl+V)" onClick={() => arquivo.current.click()}><ImagePlus size={20} /></button>
          <button type="button" aria-label="Desfazer" title="Desfazer" disabled={!passos.current.feitos.length} onClick={desfazer}><Undo2 size={20} /></button>
          <button type="button" aria-label="Refazer" title="Refazer" disabled={!passos.current.desfeitos.length} onClick={refazer}><Redo2 size={20} /></button>
          <button type="button" aria-label="Limpar a lousa" title="Limpar a lousa" onClick={limpar}><Trash2 size={20} /></button>
        </div>
        <div className="lousa-grupo lousa-zoom">
          <button type="button" aria-label="Diminuir" title="Diminuir" onClick={() => mudarZoom(-0.2)}><Minus size={20} /></button>
          <button type="button" className="numeros" aria-label="Voltar ao tamanho da tela" title="Voltar ao tamanho da tela" onClick={() => setZoom(null)}>{Math.round(z * 100)}%</button>
          <button type="button" aria-label="Aumentar" title="Aumentar" onClick={() => mudarZoom(0.2)}><Plus size={20} /></button>
        </div>
        <input ref={arquivo} type="file" accept="image/*" hidden onChange={(ev) => { const f = ev.target.files[0]; ev.target.value = ''; if (f) colocarImagem(f); }} />
      </div>

      <div className="lousa-meio">
        <Quadro rolagem={rolagem} z={z} textos={lousa?.textos} desenhos={desenhos} ferramenta={ferramenta} cor={cor} ativo={ativo} setAtivo={setAtivo} mudar={mudar} atual={atual} idioma={e.ajustes.idioma} />
        {!telefone && (
          <div className={`lousa-canto ${menuFixo ? '' : 'solto'}`}>
            {!menuFixo && <button type="button" className="lousa-aba" onClick={(ev) => ev.currentTarget.focus()}><PanelRight size={18} aria-hidden="true" />Menu</button>}
            <aside className="lousa-lado" aria-label="Apoio da aula">
              <button type="button" className="lousa-fixar" aria-pressed={menuFixo} title={menuFixo ? 'O menu passa a aparecer só quando você leva o mouse até a borda' : 'O menu passa a aparecer sempre'} onClick={() => setMenuFixo(!menuFixo)}>{menuFixo ? <PinOff size={16} aria-hidden="true" /> : <Pin size={16} aria-hidden="true" />}{menuFixo ? 'Soltar menu' : 'Fixar menu'}</button>
              {apoio}
            </aside>
          </div>
        )}
      </div>

      {telefone && (
        <dialog className="caixa lousa-folha" ref={guias.caixa} aria-label="Busca e guias" onClose={guias.fechar} onClick={(ev) => ev.target === guias.caixa.current && guias.fechar()}>
          <div className="linha-titulo"><h2>Busca e guias</h2><button type="button" className="btn claro quadrado" aria-label="Fechar" onClick={guias.fechar}><X size={20} /></button></div>
          <AlunoVe turma={turma} ligado={alunoVe} aoMudar={mudarVer} />
          {apoio}
        </dialog>
      )}
    </main>
  );
}
