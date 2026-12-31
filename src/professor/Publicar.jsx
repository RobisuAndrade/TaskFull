import { useEffect, useId, useState } from 'react';
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom';
import { FileText } from 'lucide-react';
import { useDados } from '../lib/contexto.jsx';
import { useVoltar } from '../lib/voltar.jsx';
import { alunosDa, casaDaTurma } from '../lib/consultas.js';
import { deCampos, paraCampoData, prazo, somaDias } from '../lib/datas.js';
import { arrumarLink, conferirLink, ERRO_LINK, preciso } from '../lib/campos.js';
import { linkSeguro } from '../lib/links.js';
import { EscolherAnexos } from '../ui/Anexos.jsx';
import { Campo, Ficha, NaoAchei, OpcoesTurma, Selo, Topo, Vazio, focarErro, useEnvio, useTelefone } from '../ui/Pecas.jsx';

// O que foi escrito e ainda não foi salvo. Vale enquanto a página estiver aberta, para voltar sem perder nada.
const semSalvar = new Map();

export function Publicar() {
  const { e } = useDados();
  const { id } = useParams();
  const [busca] = useSearchParams();
  const base = [...e.publicacoes, ...e.guardados].find((p) => p.id === (id ?? busca.get('copiar')));
  if (id && !base) return <NaoAchei para="/professor" />;
  if (base?.partes) return <Navigate to={`/professor/acompanhar/${base.id}`} replace />;
  if (!e.turmas.length && busca.get('tipo') !== 'material' && !(id && base.tipo === 'material')) return <><Topo titulo="Nova publicação" /><Vazio titulo="Cadastre um aluno ou crie uma turma primeiro"><Link className="btn" to="/professor/alunos">Cadastrar aluno</Link></Vazio></>;
  return <Formulario key={id ?? busca.toString()} base={base} editando={Boolean(id)} turmaInicial={busca.get('turma')} tipoInicial={busca.get('tipo') === 'material' ? 'material' : 'atividade'} />;
}

function Formulario({ base, editando, turmaInicial, tipoInicial }) {
  const { e, acoes, avisar, demo, usuario } = useDados();
  const [enviando, enviar] = useEnvio();
  const telefone = useTelefone();
  const { voltar, concluir } = useVoltar();
  const idTemas = useId();
  const chave = `${usuario?.uid ?? 'demo'}/${editando ? base.id : `nova/${base?.id ?? ''}/${turmaInicial ?? ''}/${tipoInicial}`}`;
  const doInicio = () => ({
    tipo: base?.tipo ?? tipoInicial, titulo: base?.titulo ?? '', texto: base?.texto ?? '', tema: base?.tema ?? '',
    anexos: base?.anexos ?? [], link: base?.link ?? '', respostas: demo && base?.respostas?.length ? base.respostas : ['texto'],
    // Vazio: a professora guarda só para ela, sem turma nem aluno.
    turmaId: editando && base.status === 'guardado' ? '' : (editando && base.turmaId) || e.turmas.find((t) => t.id === turmaInicial)?.id || (!base && tipoInicial === 'material' ? '' : e.turmas[0]?.id ?? ''),
    data: paraCampoData(base?.prazo && (editando || base.prazo > Date.now()) ? base.prazo : somaDias(Date.now(), 7)),
  });
  const [f, setF] = useState(() => semSalvar.get(chave) ?? doInicio());
  const [mudou, setMudou] = useState(() => semSalvar.has(chave));
  const [recuperado, setRecuperado] = useState(mudou);
  const [erros, setErros] = useState({});
  const [confirmar, setConfirmar] = useState(false);
  const poe = (dados) => { setF((x) => ({ ...x, ...dados })); setErros({}); setMudou(true); };
  const esquecer = () => { semSalvar.delete(chave); setMudou(false); setRecuperado(false); };
  useEffect(() => {
    if (!mudou) return;
    semSalvar.set(chave, f);
    const segurar = (ev) => ev.preventDefault();
    window.addEventListener('beforeunload', segurar);
    return () => window.removeEventListener('beforeunload', segurar);
  }, [mudou, f, chave]);
  const muda = (k) => (ev) => poe({ [k]: ev.target.value });
  const atividade = f.tipo === 'atividade';
  const soMeu = !f.turmaId;
  const guardado = editando && base.status === 'guardado';
  const total = alunosDa(e, f.turmaId).length;
  const casa = (id) => !id ? '/professor/materiais' : casaDaTurma(e.turmas.find((t) => t.id === id));
  const publicada = editando && base.status === 'publicada';
  const fimDoPrazo = f.data ? deCampos(f.data, '23:59') : null;
  const temas = [...new Set((soMeu ? e.guardados : e.publicacoes).filter((p) => soMeu || p.turmaId === f.turmaId).map((p) => p.tema).filter(Boolean))];

  const salvar = (status) => {
    const x = {};
    const link = linkSeguro(f.link);
    if (!f.titulo.trim()) x.titulo = 'Escreva um título.';
    if (f.link.trim() && !link) x.link = ERRO_LINK;
    if (status !== 'rascunho') {
      if (atividade && !f.texto.trim()) x.texto = 'Explique o que o aluno deve fazer.';
      if (atividade && !f.respostas.length) x.respostas = 'Escolha pelo menos um jeito de responder.';
      if (atividade && !fimDoPrazo) x.data = 'Escolha até quando entregar.';
      else if (atividade && !publicada && fimDoPrazo < Date.now()) x.data = 'Esta data já passou.';
      if (!atividade && !f.texto.trim() && !link && !f.anexos.length) x.texto = 'Escreva algo, coloque um link ou anexe um arquivo.';
    }
    setErros(x);
    if (Object.keys(x).length) focarErro();
    if (Object.keys(x).length) return avisar('Falta acertar um campo. Veja o aviso em vermelho.');
    enviar(async () => {
    // Primeiro sobem os arquivos. Se um falhar, os que já subiram não precisam subir de novo.
    let { anexos } = f;
    for (const a of anexos.filter((y) => !y.id)) {
      const idArquivo = await acoes.enviarArquivo(a.arquivo);
      if (!idArquivo) return;
      anexos = anexos.map((y) => (y === a ? { id: idArquivo, nome: a.nome, tamanho: a.tamanho } : y));
      setF((y) => ({ ...y, anexos }));
    }
    const ok = await acoes.salvarPublicacao({
      ...(editando ? { id: base.id } : {}), ...(base?.formato ? { formato: base.formato } : {}),
      tipo: f.tipo, titulo: f.titulo.trim(), texto: f.texto.trim(), tema: f.tema.trim(), anexos, link: link ?? '',
      respostas: atividade ? f.respostas : [], turmaId: f.turmaId, prazo: atividade ? fimDoPrazo : null, status,
    });
    if (ok === false) return;
    esquecer();
    avisar(status === 'guardado' ? 'Material guardado. Só você vê, e ele aparece na lousa em “Meus materiais”.' : status === 'rascunho' ? 'Rascunho salvo. Só você vê.' : publicada ? 'Mudanças salvas.' : 'Publicado. Os alunos já podem ver.');
    if (editando) voltar(casa(f.turmaId)); else concluir(casa(f.turmaId));
    });
  };

  const excluir = editando && !confirmar && <button type="button" className="btn perigo" style={{ justifySelf: 'start' }} onClick={() => setConfirmar(true)}>Excluir</button>;

  return (
    <>
      <Topo titulo={guardado ? 'Editar material' : editando ? 'Editar publicação' : soMeu ? 'Novo material' : telefone ? 'Publicar' : 'Nova publicação'} voltar={editando ? casa(base.turmaId) : e.turmas.some((t) => t.id === turmaInicial) ? casa(turmaInicial) : tipoInicial === 'material' ? '/professor/materiais' : '/professor'}>
        {!publicada && !guardado && e.turmas.length > 0 && (
          <div className="alternar" role="radiogroup" aria-label="Tipo de publicação">
            {[['material', 'Material'], ['atividade', 'Atividade']].map(([v, r]) => <Ficha key={v} tipo="radio" name="tipo" checked={f.tipo === v} onChange={() => poe({ tipo: v, ...(v === 'atividade' && soMeu ? { turmaId: e.turmas[0].id } : {}) })}>{r}</Ficha>)}
          </div>
        )}
      </Topo>
      <div className="colunas lado">
        <form className="form" noValidate onSubmit={(ev) => { ev.preventDefault(); salvar(soMeu ? 'guardado' : 'publicada'); }}>
          {recuperado && <div className="recado"><p style={{ flex: 1 }}>Recuperei o que você tinha escrito e não salvou. <button type="button" className="link" onClick={() => { setF(doInicio()); esquecer(); }}>Descartar</button></p></div>}
          <Campo rotulo="Título" maxLength={100} validar={preciso('Escreva um título.')} value={f.titulo} erro={erros.titulo} onChange={muda('titulo')} />
          <Campo rotulo={atividade ? 'O que o aluno deve fazer' : 'Texto do material'} filho="textarea" maxLength={5000} dica={atividade ? undefined : 'O começo aparece como descrição, para saber do que se trata sem abrir.'} value={f.texto} erro={erros.texto} onChange={muda('texto')} />
          <div className="duplo">
            <Campo rotulo="Para quem" filho="select" disabled={publicada || guardado} dica={guardado ? 'Para mandar a um aluno, use Enviar na lista de Materiais.' : undefined} value={f.turmaId} onChange={muda('turmaId')}>{!atividade && <option value="">Só para mim</option>}<OpcoesTurma turmas={e.turmas} /></Campo>
            <div>
              <Campo rotulo="Tema da aula" list={idTemas} maxLength={60} placeholder="Ex.: Tema 4: El futuro" value={f.tema} onChange={muda('tema')} />
              <datalist id={idTemas}>{temas.map((t) => <option key={t} value={t} />)}</datalist>
            </div>
          </div>
          <Campo rotulo="Link (opcional)" inputMode="url" placeholder="YouTube, Google Drive ou outro site" arrumar={arrumarLink} validar={conferirLink} value={f.link} erro={erros.link} onChange={muda('link')} />
          <EscolherAnexos anexos={f.anexos} aoMudar={(anexos) => poe({ anexos })} />
          {atividade && (
            <>
              {demo && <fieldset>
                <legend>Como o aluno responde</legend>
                <div className="fichas">
                  {[['texto', 'Texto'], ['audio', 'Áudio'], ['arquivo', 'Arquivo']].map(([v, r]) => (
                    <Ficha key={v} checked={f.respostas.includes(v)} onChange={(ev) => poe({ respostas: ev.target.checked ? [...f.respostas, v] : f.respostas.filter((x) => x !== v) })}>{r}</Ficha>
                  ))}
                </div>
                {erros.respostas && <p className="erro">{erros.respostas}</p>}
              </fieldset>}
              <div className="duplo"><Campo rotulo="Entregar até" type="date" validar={(v) => (!v ? 'Escolha até quando entregar.' : !publicada && deCampos(v, '23:59') < Date.now() ? 'Esta data já passou.' : '')} value={f.data} erro={erros.data} dica="Vale até o fim do dia." onChange={muda('data')} /></div>
            </>
          )}
          <div className="fichas barra-acao">
            <button className="btn forte" disabled={enviando}>{enviando && f.anexos.some((a) => !a.id) ? 'Enviando arquivo' : publicada || guardado ? 'Salvar mudanças' : soMeu ? 'Guardar material' : total ? `Publicar para ${total} ${total === 1 ? 'aluno' : 'alunos'}` : 'Publicar'}</button>
            {!publicada && !soMeu && <button type="button" className="btn" disabled={enviando} onClick={() => salvar('rascunho')}>{telefone ? 'Rascunho' : 'Salvar rascunho'}</button>}
            {!telefone && excluir}
          </div>
          {telefone && excluir}
          {confirmar && (
            <div className="cartao" role="alert">
              <b>Excluir “{base.titulo}”?</b>
              <p className="suave">{base.tipo === 'atividade' ? 'As respostas e correções dos alunos também são apagadas.' : guardado ? 'Ele também sai de “Meus materiais”, na lousa.' : 'Os alunos deixam de ver este material.'} Não dá para desfazer.</p>
              <div className="fichas" style={{ marginTop: 12 }}>
                <button type="button" className="btn perigo" disabled={enviando} onClick={() => enviar(async () => { esquecer(); voltar(casa(base.turmaId), '/professor/materiais/ver/'); if (await acoes.excluirPublicacao(base.id) !== false) avisar(guardado ? 'Material excluído.' : 'Publicação excluída.'); })}>Excluir de vez</button>
                <button type="button" className="btn" onClick={() => setConfirmar(false)}>Manter</button>
              </div>
            </div>
          )}
        </form>
        {!soMeu && <details className="previa-aluno acompanha" open={!telefone}>
          <summary><h2>Como o aluno vê</h2></summary>
          <div className="cartao">
            {atividade && <Selo cor="sol">Pendente</Selo>}
            <h3 style={{ marginTop: atividade ? 10 : 0 }}>{f.titulo || 'Título'}</h3>
            {atividade && fimDoPrazo && <p className="suave menor">Entrega até {prazo(fimDoPrazo)}</p>}
            <p className="texto-longo" style={{ margin: '10px 0' }}>{f.texto || <span className="suave">O texto aparece aqui.</span>}</p>
            {f.anexos.map((a) => <div className="anexo menor" style={{ marginTop: 8 }} key={a.chave ?? a.id}><FileText size={16} aria-hidden="true" />{a.nome}</div>)}
            {atividade && <div className="btn forte cheio" aria-hidden="true" style={{ marginTop: 14, pointerEvents: 'none' }}>Responder</div>}
          </div>
        </details>}
      </div>
    </>
  );
}
