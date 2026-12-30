import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { FileText, Paperclip } from 'lucide-react';
import { useDados } from '../lib/contexto.jsx';
import { useEtapa, useVoltar } from '../lib/voltar.jsx';
import { correcaoDe, entregaDe } from '../lib/consultas.js';
import { mostrarNota } from '../lib/correcao.js';
import { prazo, quando } from '../lib/datas.js';
import { ConteudoPub, IconePub, NaoAchei, Selo, Topo, useEnvio } from '../ui/Pecas.jsx';
import { Gravador, Tocador } from '../ui/Audio.jsx';
import { TextoCorrigido } from '../ui/TextoCorrigido.jsx';
import { ExercicioCorrigido } from '../ui/Lacunas.jsx';
import { ResponderExercicio } from './Exercicio.jsx';
import { useAluno } from './Aluno.jsx';

export function AtividadeAluno() {
  const { e } = useDados();
  const { id } = useParams();
  const { aluno, pubs } = useAluno();
  const [editando, etapa] = useEtapa('editar', false);
  const pub = pubs.find((p) => p.id === id && p.tipo === 'atividade');
  if (!pub) return <NaoAchei para="/aluno" />;
  const entrega = entregaDe(e, id, aluno.id);
  const Fazer = pub.partes ? ResponderExercicio : Responder;
  const correcao = entrega && correcaoDe(e, entrega.id);
  return (
    <div className="estreito">
      {correcao ? <Correcao pub={pub} entrega={entrega} c={correcao} />
        : entrega && !editando ? <Entregue pub={pub} entrega={entrega} aoEditar={() => etapa.abrir()} />
          : <Fazer key={pub.id} pub={pub} aluno={aluno} entrega={entrega} aoEntregar={() => { etapa.fechar(); window.scrollTo(0, 0); }} />}
    </div>
  );
}

function Responder({ pub, aluno, entrega, aoEntregar }) {
  const { e, acoes, demo } = useDados();
  const [enviando, enviar] = useEnvio();
  const chave = `${pub.id}_${aluno.id}`;
  const [f, setF] = useState(() => ({ texto: '', audio: null, arquivo: '', ...entrega, ...e.rascunhos[chave] }));
  const [erro, setErro] = useState('');
  const pede = (t) => pub.respostas.includes(t) && (demo || t === 'texto');
  const primeira = useRef(true);

  // Guarda o rascunho meio segundo depois da última mudança.
  useEffect(() => {
    if (primeira.current) { primeira.current = false; return; }
    const id = setTimeout(() => acoes.guardarRascunho(chave, { texto: f.texto, audio: f.audio, arquivo: f.arquivo }), 500);
    return () => clearTimeout(id);
  }, [f, chave, acoes]);

  const poe = (d) => { setF((x) => ({ ...x, ...d })); setErro(''); };
  const entregar = (ev) => {
    ev.preventDefault();
    const dados = { texto: f.texto.trim(), audio: f.audio, arquivo: f.arquivo };
    if (!dados.texto && !dados.audio && !dados.arquivo) return setErro('Sua resposta está vazia. Escreva, grave ou anexe algo antes de entregar.');
    enviar(async () => { if (await acoes.entregar(pub.id, aluno.id, dados) !== false) aoEntregar(); });
  };
  return (
    <>
      <Topo titulo={pub.titulo} sub={pub.prazo ? `Entrega até ${prazo(pub.prazo)}` : undefined} voltar="/aluno" />
      <ConteudoPub pub={pub} />
      <form className="form" style={{ marginTop: 26 }} onSubmit={entregar}>
        {pede('texto') && (
          <div className="campo"><label htmlFor="resposta">Sua resposta</label><textarea id="resposta" style={{ minHeight: 170 }} lang={e.ajustes.idioma} maxLength={8000} value={f.texto} onChange={(ev) => poe({ texto: ev.target.value })} /></div>
        )}
        {pede('audio') && <div className="campo"><span className="rotulo">{pede('texto') ? 'Agora leia em voz alta' : 'Grave sua resposta'}</span><Gravador audio={f.audio} fala={f.texto} aoMudar={(audio) => poe({ audio })} /></div>}
        {pede('arquivo') && (
          <div className="campo">
            <span className="rotulo">Seu arquivo</span>
            {f.arquivo && <div className="anexo"><FileText size={18} aria-hidden="true" />{f.arquivo}</div>}
            <label className="ficha" style={{ justifySelf: 'start' }}><input type="file" onChange={(ev) => { if (ev.target.files[0]) poe({ arquivo: ev.target.files[0].name }); }} /><Paperclip size={17} style={{ display: 'block' }} aria-hidden="true" />{f.arquivo ? 'Trocar arquivo' : 'Escolher arquivo'}</label>
            <p className="suave menor">Na demonstração só o nome do arquivo é guardado.</p>
          </div>
        )}
        <div className="barra-acao">
          {erro && <p className="erro" role="alert">{erro}</p>}
          <button className="btn forte cheio" disabled={enviando}>{enviando ? 'Enviando' : 'Entregar'}</button>
        </div>
        <p className="suave menor">Se sair no meio, sua resposta fica guardada neste aparelho.</p>
      </form>
    </>
  );
}

function Entregue({ pub, entrega, aoEditar }) {
  const { concluir } = useVoltar();
  const { e } = useDados();
  const podeEditar = !pub.prazo || pub.prazo > Date.now();
  return (
    <>
      <div className="entregue">
        <div className="certo"><svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.500l4.500 4.500L19 7.500" /></svg></div>
        <h1>Entregue!</h1>
        <p style={{ marginTop: 8 }}>{e.ajustes.comoChamam} já recebeu. A correção aparece no seu início quando ficar pronta.</p>
      </div>
      <ul className="lista"><li><IconePub pub={pub} /><div className="meio"><b>{pub.titulo}</b><span className="suave menor">Entregue {quando(entrega.enviadaEm)}</span></div><Selo>Entregue</Selo></li></ul>
      <div className="form" style={{ gap: 6, marginTop: 24 }}>
        <button type="button" className="btn forte cheio" onClick={() => concluir('/aluno', { longe: true })}>Voltar ao início</button>
        {podeEditar && <button type="button" className="link" style={{ justifyContent: 'center' }} onClick={aoEditar}>Editar resposta{pub.prazo && ` até ${prazo(pub.prazo)}`}</button>}
      </div>
    </>
  );
}

function Correcao({ pub, entrega, c }) {
  const { e, acoes } = useDados();
  useEffect(() => { if (!c.vista) acoes.marcarCorrecaoVista(entrega.id); }, [c.vista, entrega.id, acoes]);
  return (
    <>
      <Topo titulo={pub.titulo} sub="Corrigida" voltar="/aluno/notas" />
      <div className="resultado">
        {c.nota !== null && <p className="valor numeros"><span className="so-leitor">Nota </span>{mostrarNota(c.nota)}</p>}
        <p className="texto-longo">{c.comentario || 'Sua atividade foi corrigida.'}</p>
      </div>
      {c.comentarioAudio && <section className="bloco"><h2>Comentário de {e.ajustes.comoChamam}</h2><Tocador audio={c.comentarioAudio} fala={c.comentario} /></section>}
      {pub.partes && <section className="bloco"><h2>Suas respostas</h2><ExercicioCorrigido partes={pub.partes} itens={c.itens} idioma={e.ajustes.idioma} /></section>}
      {entrega.texto && <section className="bloco"><h2>Seu texto</h2><TextoCorrigido texto={entrega.texto} marcas={c.marcas} idioma={e.ajustes.idioma} /></section>}
      {entrega.audio && <section className="bloco"><h2>Seu áudio</h2><Tocador audio={entrega.audio} fala={entrega.texto} notas={c.notasAudio} /></section>}
      {entrega.arquivo && <section className="bloco"><h2>Seu arquivo</h2><div className="anexo"><FileText size={18} aria-hidden="true" />{entrega.arquivo}</div></section>}
    </>
  );
}
