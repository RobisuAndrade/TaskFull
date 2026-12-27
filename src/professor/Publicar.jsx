import { useEffect, useId, useState } from 'react';
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { FileText, Paperclip, X } from 'lucide-react';
import { useDados } from '../lib/contexto.jsx';
import { alunosDa, casaDaTurma } from '../lib/consultas.js';
import { deCampos, paraCampoData, prazo, somaDias } from '../lib/datas.js';
import { linkSeguro } from '../lib/links.js';
import { Campo, Ficha, NaoAchei, OpcoesTurma, Selo, Topo, Vazio, focarErro, useEnvio, useTelefone } from '../ui/Pecas.jsx';

// O que foi escrito e ainda não foi salvo. Vale enquanto a página estiver aberta, para voltar sem perder nada.
const semSalvar = new Map();

export function Publicar() {
  const { e } = useDados();
  const { id } = useParams();
  const [busca] = useSearchParams();
  const base = e.publicacoes.find((p) => p.id === (id ?? busca.get('copiar')));
  if (id && !base) return <NaoAchei para="/professor" />;
  if (base?.partes) return <Navigate to={`/professor/acompanhar/${base.id}`} replace />;
  if (!e.turmas.length) return <><Topo titulo="Nova publicação" /><Vazio titulo="Cadastre um aluno ou crie uma turma primeiro"><Link className="btn" to="/professor/alunos">Cadastrar aluno</Link></Vazio></>;
  return <Formulario key={id ?? busca.toString()} base={base} editando={Boolean(id)} turmaInicial={busca.get('turma')} />;
}

function Formulario({ base, editando, turmaInicial }) {
  const { e, acoes, avisar, demo, usuario } = useDados();
  const [enviando, enviar] = useEnvio();
  const telefone = useTelefone();
  const navegar = useNavigate();
  const idArquivo = useId();
  const idTemas = useId();
  const chave = `${usuario?.uid ?? 'demo'}/${editando ? base.id : `nova/${base?.id ?? ''}/${turmaInicial ?? ''}`}`;
  const doInicio = () => ({
    tipo: base?.tipo ?? 'atividade', titulo: base?.titulo ?? '', texto: base?.texto ?? '', tema: base?.tema ?? '',
    anexos: base?.anexos ?? [], link: base?.link ?? '', respostas: demo && base?.respostas?.length ? base.respostas : ['texto'],
    turmaId: (editando && base.turmaId) || e.turmas.find((t) => t.id === turmaInicial)?.id || e.turmas[0].id,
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
  const total = alunosDa(e, f.turmaId).length;
  const casa = (id) => casaDaTurma(e.turmas.find((t) => t.id === id));
  const publicada = editando && base.status === 'publicada';
  const fimDoPrazo = f.data ? deCampos(f.data, '23:59') : null;
  const temas = [...new Set(e.publicacoes.filter((p) => p.turmaId === f.turmaId).map((p) => p.tema).filter(Boolean))];

  const salvar = (status) => {
    const x = {};
    const link = linkSeguro(f.link);
    if (!f.titulo.trim()) x.titulo = 'Escreva um título.';
    if (f.link.trim() && !link) x.link = 'Este link não parece certo. Copie o endereço inteiro, com https://';
    if (status === 'publicada') {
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
    const ok = await acoes.salvarPublicacao({
      ...(editando ? { id: base.id } : {}), ...(base?.formato ? { formato: base.formato } : {}),
      tipo: f.tipo, titulo: f.titulo.trim(), texto: f.texto.trim(), tema: f.tema.trim(), anexos: f.anexos, link: link ?? '',
      respostas: atividade ? f.respostas : [], turmaId: f.turmaId, prazo: atividade ? fimDoPrazo : null, status,
    });
    if (ok === false) return;
    esquecer();
    avisar(status === 'rascunho' ? 'Rascunho salvo. Só você vê.' : publicada ? 'Mudanças salvas.' : 'Publicado. Os alunos já podem ver.');
    navegar(casa(f.turmaId));
    });
  };

  const excluir = editando && !confirmar && <button type="button" className="btn perigo" style={{ justifySelf: 'start' }} onClick={() => setConfirmar(true)}>Excluir</button>;

  return (
    <>
      <Topo titulo={editando ? 'Editar publicação' : telefone ? 'Publicar' : 'Nova publicação'} voltar={editando ? casa(base.turmaId) : e.turmas.some((t) => t.id === turmaInicial) ? casa(turmaInicial) : '/professor'}>
        {!publicada && (
          <div className="alternar" role="radiogroup" aria-label="Tipo de publicação">
            {[['material', 'Material'], ['atividade', 'Atividade']].map(([v, r]) => <Ficha key={v} tipo="radio" name="tipo" checked={f.tipo === v} onChange={() => poe({ tipo: v })}>{r}</Ficha>)}
          </div>
        )}
      </Topo>
      <div className="colunas lado">
        <form className="form" noValidate onSubmit={(ev) => { ev.preventDefault(); salvar('publicada'); }}>
          {recuperado && <div className="recado"><p style={{ flex: 1 }}>Recuperei o que você tinha escrito e não salvou. <button type="button" className="link" onClick={() => { setF(doInicio()); esquecer(); }}>Descartar</button></p></div>}
          <Campo rotulo="Título" maxLength={100} value={f.titulo} erro={erros.titulo} onChange={muda('titulo')} />
          <Campo rotulo={atividade ? 'O que o aluno deve fazer' : 'Texto do material'} filho="textarea" maxLength={5000} value={f.texto} erro={erros.texto} onChange={muda('texto')} />
          <div className="duplo">
            <Campo rotulo="Para quem" filho="select" disabled={publicada} value={f.turmaId} onChange={muda('turmaId')}><OpcoesTurma turmas={e.turmas} /></Campo>
            <div>
              <Campo rotulo="Tema da aula" list={idTemas} maxLength={60} placeholder="Ex.: Tema 4: El futuro" value={f.tema} onChange={muda('tema')} />
              <datalist id={idTemas}>{temas.map((t) => <option key={t} value={t} />)}</datalist>
            </div>
          </div>
          <Campo rotulo="Link (opcional)" inputMode="url" placeholder="YouTube, Google Drive ou outro site" value={f.link} erro={erros.link} onChange={muda('link')} />
          {demo && <div className="campo">
            <span className="rotulo">Anexos</span>
            {f.anexos.map((a) => <div className="anexo" key={a}><FileText size={18} aria-hidden="true" />{a}<button type="button" className="btn quadrado" aria-label={`Tirar ${a}`} onClick={() => poe({ anexos: f.anexos.filter((x) => x !== a) })}><X size={18} /></button></div>)}
            <label className="ficha" htmlFor={idArquivo} style={{ justifySelf: 'start' }}>
              <input id={idArquivo} type="file" multiple onChange={(ev) => { poe({ anexos: [...new Set([...f.anexos, ...Array.from(ev.target.files, (x) => x.name)])] }); ev.target.value = ''; }} />
              <Paperclip size={17} style={{ display: 'block' }} aria-hidden="true" />{f.anexos.length ? 'Adicionar outro' : 'Escolher arquivo'}
            </label>
            <p className="suave menor">Na demonstração só o nome do arquivo é guardado.</p>
          </div>}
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
              <div className="duplo"><Campo rotulo="Entregar até" type="date" value={f.data} erro={erros.data} dica="Vale até o fim do dia." onChange={muda('data')} /></div>
            </>
          )}
          <div className="fichas barra-acao">
            <button className="btn forte" disabled={enviando}>{publicada ? 'Salvar mudanças' : total ? `Publicar para ${total} ${total === 1 ? 'aluno' : 'alunos'}` : 'Publicar'}</button>
            {!publicada && <button type="button" className="btn" disabled={enviando} onClick={() => salvar('rascunho')}>{telefone ? 'Rascunho' : 'Salvar rascunho'}</button>}
            {!telefone && excluir}
          </div>
          {telefone && excluir}
          {confirmar && (
            <div className="cartao" role="alert">
              <b>Excluir “{base.titulo}”?</b>
              <p className="suave">{base.tipo === 'atividade' ? 'As respostas e correções dos alunos também são apagadas.' : 'Os alunos deixam de ver este material.'} Não dá para desfazer.</p>
              <div className="fichas" style={{ marginTop: 12 }}>
                <button type="button" className="btn perigo" disabled={enviando} onClick={() => enviar(async () => { esquecer(); navegar(casa(base.turmaId)); if (await acoes.excluirPublicacao(base.id) !== false) avisar('Publicação excluída.'); })}>Excluir de vez</button>
                <button type="button" className="btn" onClick={() => setConfirmar(false)}>Manter</button>
              </div>
            </div>
          )}
        </form>
        <details className="previa-aluno acompanha" open={!telefone}>
          <summary><h2>Como o aluno vê</h2></summary>
          <div className="cartao">
            {atividade && <Selo cor="sol">Pendente</Selo>}
            <h3 style={{ marginTop: atividade ? 10 : 0 }}>{f.titulo || 'Título'}</h3>
            {atividade && fimDoPrazo && <p className="suave menor">Entrega até {prazo(fimDoPrazo)}</p>}
            <p className="texto-longo" style={{ margin: '10px 0' }}>{f.texto || <span className="suave">O texto aparece aqui.</span>}</p>
            {f.anexos.map((a) => <div className="anexo menor" style={{ marginTop: 8 }} key={a}><FileText size={16} aria-hidden="true" />{a}</div>)}
            {atividade && <div className="btn forte cheio" aria-hidden="true" style={{ marginTop: 14, pointerEvents: 'none' }}>Responder</div>}
          </div>
        </details>
      </div>
    </>
  );
}
