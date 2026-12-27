import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { FileText } from 'lucide-react';
import { useDados } from '../lib/contexto.jsx';
import { useVoltar } from '../lib/voltar.jsx';
import { alunosDaPub, paraCorrigir } from '../lib/consultas.js';
import { lerNota, mostrarNota } from '../lib/correcao.js';
import { Campo, NaoAchei, Selo, Topo, Vazio, focarErro, useEnvio, useTelefone } from '../ui/Pecas.jsx';
import { Gravador, Tocador } from '../ui/Audio.jsx';
import { CanetaVermelha } from '../ui/TextoCorrigido.jsx';
import { MesaExercicio } from './Acompanhar.jsx';
import { ItemFila } from './Inicio.jsx';

export function FilaCorrigir() {
  const { e } = useDados();
  const fila = paraCorrigir(e);
  return (
    <>
      <Topo titulo="Corrigir" sub={fila.length ? `${fila.length} ${fila.length === 1 ? 'resposta esperando' : 'respostas esperando'}` : undefined} />
      {fila.length ? <ul className="lista">{fila.map((x, i) => <ItemFila key={x.id} entrega={x} destaque={i === 0} />)}</ul>
        : <Vazio titulo="Tudo corrigido">Para rever uma correção, abra a turma e toque na nota.<br /><Link className="btn" to="/professor/turmas">Ver turmas</Link></Vazio>}
    </>
  );
}

export function Corrigir() {
  const { e } = useDados();
  const { id } = useParams();
  // Atividade predefinida abre mesmo antes da entrega, para acompanhar ao vivo.
  for (const pub of e.publicacoes) {
    const aluno = pub.partes && id.startsWith(`${pub.id}_`) && alunosDaPub(e, pub).find((a) => id === `${pub.id}_${a.id}`);
    if (aluno) return <MesaExercicio key={id} pub={pub} aluno={aluno} />;
  }
  const entrega = e.entregas.find((x) => x.id === id);
  if (!entrega) return <NaoAchei para="/professor/corrigir" />;
  return <Mesa key={`${id}-${entrega.enviadaEm}`} entrega={entrega} />;
}

function Mesa({ entrega }) {
  const { e, acoes, avisar, demo } = useDados();
  const [enviando, enviar] = useEnvio();
  const telefone = useTelefone();
  const { concluir } = useVoltar();
  const aluno = e.alunos.find((a) => a.id === entrega.alunoId);
  const pub = e.publicacoes.find((p) => p.id === entrega.pubId);
  const [c, setC] = useState(() => ({ marcas: [], notasAudio: [], comentario: '', comentarioAudio: null, nota: null, devolvidaEm: null, ...e.correcoes[entrega.id] }));
  const [nota, setNota] = useState(c.nota === null ? '' : mostrarNota(c.nota));
  const [erro, setErro] = useState('');
  const fila = paraCorrigir(e);
  const pos = fila.findIndex((x) => x.id === entrega.id);
  const proxima = fila.length > 1 || pos < 0 ? fila[(pos + 1) % fila.length] : null;

  // Salva sozinho meio segundo depois da última mudança. O aluno só vê depois de devolver.
  const espera = useRef(null);
  const gravarJa = useRef();
  gravarJa.current = () => { if (!espera.current) return; clearTimeout(espera.current.id); const { dados } = espera.current; espera.current = null; acoes.salvarCorrecao(entrega.id, dados); };
  const salvar = (mudou) => {
    const dados = { ...c, ...mudou };
    setC(dados);
    clearTimeout(espera.current?.id);
    espera.current = { dados, id: setTimeout(() => gravarJa.current(), 500) };
  };
  useEffect(() => {
    const sair = () => gravarJa.current();
    window.addEventListener('pagehide', sair);
    return () => { window.removeEventListener('pagehide', sair); sair(); };
  }, []);

  const devolver = (ev) => {
    ev.preventDefault();
    const n = nota.trim() ? lerNota(nota) : null;
    if (nota.trim() && n === null) { setErro('A nota vai de 0 a 10. Ex.: 8,5'); return focarErro(); }
    clearTimeout(espera.current?.id);
    espera.current = null;
    const dados = { ...c, nota: n, devolvidaEm: Date.now(), vista: false };
    enviar(async () => {
      if (await acoes.salvarCorrecao(entrega.id, dados) === false) return;
      avisar(c.devolvidaEm ? `Correção de ${aluno.nome} atualizada.` : `Correção devolvida para ${aluno.nome}.`);
      if (c.devolvidaEm) return setC(dados);
      concluir(proxima ? `/professor/corrigir/${proxima.id}` : '/professor/corrigir');
    });
  };

  return (
    <>
      <Topo titulo={aluno.nome} sub={`${pub.titulo} · ${pos >= 0 ? `${pos + 1} de ${fila.length}${telefone ? '' : ' para corrigir'}` : 'já devolvida'}`} voltar="/professor/corrigir">
        {proxima && <Link className="btn" to={`/professor/corrigir/${proxima.id}`}>{telefone ? 'Próximo' : pos >= 0 ? 'Próximo aluno' : 'Corrigir pendentes'}</Link>}
      </Topo>
      <div className="colunas lado">
        <div>
          <details className="bloco pedido"><summary className="suave">O que foi pedido</summary><p className="texto-longo" style={{ marginTop: 8 }}>{pub.texto}</p></details>
          {entrega.texto && <section className="bloco"><h2>Texto</h2><CanetaVermelha texto={entrega.texto} idioma={e.ajustes.idioma} marcas={c.marcas} aoMudar={(marcas) => salvar({ marcas })} /></section>}
          {entrega.audio && (
            <section className="bloco">
              <h2>Áudio do aluno</h2>
              <Tocador audio={entrega.audio} fala={entrega.texto} notas={c.notasAudio}
                aoAnotar={(n) => salvar({ notasAudio: [...c.notasAudio, n].sort((a, b) => a.t - b.t) })}
                aoTirarNota={(i) => salvar({ notasAudio: c.notasAudio.filter((_, j) => j !== i) })} />
            </section>
          )}
          {entrega.arquivo && <section className="bloco"><h2>Arquivo do aluno</h2><div className="anexo"><FileText size={18} aria-hidden="true" />{entrega.arquivo}</div></section>}
        </div>
        <form className="form acompanha" style={{ alignContent: 'start' }} noValidate onSubmit={devolver}>
          <Campo rotulo="Comentário" filho="textarea" maxLength={3000} value={c.comentario} placeholder={`O que ${aluno.nome} fez bem e o que pode melhorar`} onChange={(ev) => salvar({ comentario: ev.target.value })} />
          {demo && <div className="campo"><span className="rotulo">Comentário por áudio</span><Gravador audio={c.comentarioAudio} fala={c.comentario} aoMudar={(a) => salvar({ comentarioAudio: a })} /></div>}
          <div className="campo">
            <label htmlFor="nota">Nota</label>
            <div className="campo-nota numeros"><input id="nota" inputMode="decimal" autoComplete="off" maxLength={5} value={nota} aria-invalid={Boolean(erro)} aria-describedby="nota-dica" onChange={(ev) => { setNota(ev.target.value); setErro(''); const n = lerNota(ev.target.value); if (!c.devolvidaEm) salvar({ nota: n }); }} /><span className="suave">de 10</span></div>
            <p id="nota-dica" className={erro ? 'erro' : 'suave menor'}>{erro || 'Pode deixar vazio se não quiser dar nota.'}</p>
          </div>
          <div className="barra-acao"><button className="btn forte cheio" disabled={enviando}>{c.devolvidaEm ? 'Devolver de novo' : `Devolver para ${aluno.nome}`}</button></div>
          <p className="suave menor">{c.devolvidaEm ? <><Selo cor="verde">Devolvida</Selo> O aluno já vê as mudanças que você faz no texto e no comentário.</> : 'Fica salvo enquanto você corrige. O aluno só vê depois que você devolver.'}</p>
        </form>
      </div>
    </>
  );
}
