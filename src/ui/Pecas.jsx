import { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Check, ChevronLeft, Eye, EyeOff, FileText, Link2, Pencil, Play, Presentation, Video } from 'lucide-react';
import { diaLongo, hora } from '../lib/datas.js';
import { linkMeet } from '../lib/links.js';
import { alunosDa } from '../lib/consultas.js';
import { useDados } from '../lib/contexto.jsx';
import { useVoltar } from '../lib/voltar.jsx';
import { leitorDe, rotuloArquivo } from '../lib/arquivos.js';
import { Anexo, MarcaArquivo } from './Anexos.jsx';
import { SalvarAgenda } from './SalvarAgenda.jsx';
import { CampoHora } from './Hora.jsx';

const CORES = ['#ffe08a', '#c4ecd6', '#ffd0c7', '#e2d6fb', '#c9ebf2', '#ffd9a8'];
export function Avatar({ nome, cor, foto }) {
  if (foto) return <img className="avatar" src={foto} alt="" />;
  const n = [...nome].reduce((s, c) => (s * 7 + c.codePointAt(0)) % 9973, 0);
  return <span className="avatar" aria-hidden="true" style={{ '--c': cor ?? CORES[n % CORES.length] }}>{[...nome.trim()][0]?.toUpperCase() ?? '?'}</span>;
}

export const Selo = ({ cor = '', children }) => <span className={`selo ${cor}`}>{children}</span>;

export { Carregando } from './Esqueleto.jsx';

// Telefone e tablet em pé usam telas próprias; o mesmo limite está em estilo.css.
const telaPequena = window.matchMedia('(max-width: 899px)');
const ouvirTela = (fn) => { telaPequena.addEventListener('change', fn); return () => telaPequena.removeEventListener('change', fn); };
export const useTelefone = () => useSyncExternalStore(ouvirTela, () => telaPequena.matches);

// Leva até o primeiro campo com erro, que no telefone pode estar fora da tela.
export const focarErro = () => setTimeout(() => document.querySelector('main [aria-invalid="true"]')?.focus(), 50);

// Trava o botão enquanto a gravação não termina, para não enviar duas vezes.
export function useEnvio() {
  const [ocupado, setOcupado] = useState(false);
  const enviar = async (fn) => {
    if (ocupado) return;
    setOcupado(true);
    try { await fn(); } finally { setOcupado(false); }
  };
  return [ocupado, enviar];
}

// Pede um segundo toque antes de fazer algo que não volta atrás.
export function Confirmar({ rotulo, pergunta, sim, disabled, aoConfirmar, className = 'btn perigo', 'aria-label': descricao }) {
  const [aberto, setAberto] = useState(false);
  const caixa = useRef();
  useEffect(() => { if (aberto) caixa.current?.scrollIntoView({ block: 'nearest' }); }, [aberto]);
  if (!aberto) return <button type="button" className={className} aria-label={descricao} disabled={disabled} onClick={() => setAberto(true)}>{rotulo}</button>;
  return (
    <div className="confirmar" ref={caixa} role="group" aria-label={pergunta}>
      <p>{pergunta}</p>
      <div className="fichas">
        <button type="button" className="btn claro" autoFocus onClick={() => setAberto(false)}>Voltar</button>
        <button type="button" className="btn perigo" disabled={disabled} onClick={aoConfirmar}>{sim}</button>
      </div>
    </div>
  );
}

// Guias no alto de uma página. No telefone usa o nome curto, para caberem todas.
export function Guias({ rotulo, base, aba, guias }) {
  const telefone = useTelefone();
  return (
    <nav className="abas guias" aria-label={rotulo}>
      {guias.map(([k, nome, curto], i) => <Link key={k} to={i ? `${base}/${k}` : base} className={aba === k ? 'sim' : ''} aria-current={aba === k ? 'page' : undefined}>{telefone && curto ? <><span className="so-leitor">{nome}</span><span aria-hidden="true">{curto}</span></> : nome}</Link>)}
    </nav>
  );
}

export function Vazio({ titulo, children }) {
  return <div className="vazio"><b>{titulo}</b>{children}</div>;
}

// Título da tela. Também muda o título da aba.
// voltar: para onde ir quando não há tela anterior, como em um link aberto direto.
export function Topo({ titulo, sub, voltar, children }) {
  const { voltar: irParaAnterior } = useVoltar();
  useEffect(() => { document.title = `${titulo} · TaskFull`; }, [titulo]);
  return (
    <header className="topo">
      <div className="titulo-voltar">
        {voltar && <button type="button" className="btn claro quadrado" style={{ borderColor: 'transparent' }} aria-label="Voltar" onClick={() => irParaAnterior(voltar)}><ChevronLeft /></button>}
        <div><h1>{titulo}</h1>{sub && <p className="suave menor">{sub}</p>}</div>
      </div>
      {children && <div className="acoes">{children}</div>}
    </header>
  );
}

// Confere enquanto a pessoa escreve. O erro espera uma pausa curta, para não piscar, e some assim que fica certo.
function useNaHora({ validar, arrumar, value, onChange }) {
  const [erro, setErro] = useState('');
  const mexeu = useRef(false);
  const espera = useRef();
  useEffect(() => () => clearTimeout(espera.current), []);
  // O valor mudou por fora (sugestão aceita, formulário limpo): o recado acompanha.
  useEffect(() => { if (erro && value !== undefined) setErro(validar?.(value, false) ?? ''); }, [value]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!validar && !arrumar) return { onChange };
  const depois = (ms, x) => { clearTimeout(espera.current); espera.current = setTimeout(() => setErro(x), ms); };
  return {
    erro,
    onChange: (ev) => {
      const v = ev.target.value;
      mexeu.current = true;
      onChange?.(ev);
      // Com o recado na tela, qualquer letra já confere tudo; sem ele, só o que mais letras não consertam.
      const x = validar?.(v, !erro) ?? '';
      if (!x) { clearTimeout(espera.current); setErro(''); } else if (erro) setErro(x); else depois(500, x);
    },
    onBlur: (ev) => {
      const v = arrumar ? arrumar(ev.target.value) : ev.target.value;
      if (v !== ev.target.value) onChange?.({ target: { value: v } });
      // Espera o clique terminar: o recado empurra a tela, e o botão fugiria do dedo.
      if (validar && (v || mexeu.current)) depois(200, validar(v, false));
    },
  };
}

// Senha não recebe value: com ele, o React escreve o que foi digitado no HTML da página, e o F12 mostra.
// type="time" abre o menu de horas do site (Hora.jsx), e não o do navegador.
// validar, arrumar e sugerir vêm de lib/campos.js.
export function Campo({ rotulo, dica, erro: erroDaTela, filho, children, validar, arrumar, sugerir, ...resto }) {
  const Filho = filho ?? (resto.type === 'time' ? CampoHora : 'input');
  const id = useId();
  const [mostrar, setMostrar] = useState(false);
  const [fora, setFora] = useState(true); // o cursor não está no campo
  const { erro: naHora, ...ouvir } = useNaHora({ validar, arrumar, value: resto.value, onChange: resto.onChange });
  const erro = erroDaTela || naHora;
  const sugestao = sugerir && fora ? sugerir(resto.value) : null;
  const extra = erro || dica || sugestao ? `${id}-d` : undefined;
  const senha = resto.type === 'password';
  if (senha) delete resto.value;
  if (sugerir) Object.assign(ouvir, { onFocus: () => setFora(false), onBlur: ((sair) => (ev) => { sair?.(ev); setFora(true); })(ouvir.onBlur) });
  const entrada = <Filho id={id} aria-invalid={erro ? true : undefined} aria-describedby={extra} {...resto} {...ouvir} {...(senha && mostrar ? { type: 'text', autoCapitalize: 'none', spellCheck: false } : {})}>{children}</Filho>;
  return (
    <div className="campo">
      <label htmlFor={id}>{rotulo}</label>
      {senha ? (
        <div className="senha">
          {entrada}
          <button type="button" aria-label="Mostrar senha" aria-pressed={mostrar} onClick={() => setMostrar(!mostrar)}>{mostrar ? <EyeOff size={20} aria-hidden="true" /> : <Eye size={20} aria-hidden="true" />}</button>
        </div>
      ) : entrada}
      {(erro || dica || sugestao) && (
        <div id={extra} aria-live="polite">
          {(erro || (dica && !sugestao)) && <p className={erro ? 'erro' : 'suave menor'}>{erro || dica}</p>}
          {sugestao && <p className="menor">Você quis dizer <button type="button" className="link sugestao" onClick={() => resto.onChange({ target: { value: sugestao } })}>{sugestao}</button>?</p>}
        </div>
      )}
    </div>
  );
}

// Opções de um campo "para quem": as turmas e, separados, os alunos cadastrados.
export function OpcoesTurma({ turmas }) {
  const opcoes = (ts) => ts.map((t) => <option key={t.id} value={t.id}>{t.nome}</option>);
  const emOrdem = (ts) => opcoes([...ts].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')));
  const [grupos, todas] = [turmas.filter((t) => !t.individual), turmas.filter((t) => t.individual)];
  if (!todas.length) return opcoes(grupos);
  const [fichas, experimentais] = [todas.filter((t) => !t.experimental), todas.filter((t) => t.experimental)];
  return <>{grupos.length > 0 && <optgroup label="Turmas">{opcoes(grupos)}</optgroup>}{fichas.length > 0 && <optgroup label="Só um aluno">{emOrdem(fichas)}</optgroup>}{experimentais.length > 0 && <optgroup label="Aula experimental">{emOrdem(experimentais)}</optgroup>}</>;
}

export function Ficha({ children, tipo = 'checkbox', ...resto }) {
  return <label className="ficha"><input type={tipo} {...resto} /><Check size={16} aria-hidden="true" />{children}</label>;
}

const noDrive = (link) => /^https:\/\/(drive|docs)\.google\.com\//.test(link ?? '');
export const formatoDe = (p) => (p.formato === 'video' || /youtu|vimeo/.test(p.link ?? '') ? 'Vídeo' : p.anexos?.length ? rotuloArquivo(p.anexos[0].nome) : noDrive(p.link) ? 'Google Drive' : p.link ? 'Link' : 'Texto');
export function IconePub({ pub }) {
  const Icone = pub.tipo === 'atividade' ? Pencil : pub.anexos?.length ? FileText : { Vídeo: Play, Link: Link2, 'Google Drive': Link2, Texto: BookOpen }[formatoDe(pub)];
  return <span className="icone" aria-hidden="true"><Icone size={18} /></span>;
}

export function BotaoChamada({ aula, texto, className = 'btn sol cheio' }) {
  const { avisar } = useDados();
  const link = linkMeet(aula.meet);
  if (link) return <a className={className} href={link} target="_blank" rel="noopener noreferrer"><Video size={18} aria-hidden="true" />{texto}</a>;
  return (
    <button type="button" className={className} onClick={() => avisar(aula.meet === 'exemplo'
      ? 'Esta aula é de exemplo, então não tem chamada de verdade.'
      : 'Esta aula ainda está sem link do Meet.')}>
      <Video size={18} aria-hidden="true" />{texto}
    </button>
  );
}

export function CartaoAula({ aula, turma, texto, professor, destaque }) {
  const { e } = useDados();
  const alunos = alunosDa(e, turma.id).map((a) => a.nome);
  return (
    <div className={`aula sobre-marca ${destaque ? 'destaque' : ''}`}>
      <p>{diaLongo(aula.inicio)}</p>
      <p className="hora numeros">{hora(aula.inicio)}</p>
      <p>até as {hora(aula.inicio + aula.minutos * 60_000)}</p>
      <p>{turma.individual && professor ? <>{turma.experimental ? 'Aula experimental com' : 'Com'} <b>{turma.nome}</b></> : turma.nome}{aula.assunto && `: ${aula.assunto}`}</p>
      {professor && !turma.individual && alunos.length > 0 && <p>Com <b>{alunos.slice(0, 4).join(', ')}</b>{alunos.length > 4 && ` e mais ${alunos.length - 4}`}</p>}
      <BotaoChamada aula={aula} texto={texto} />
      {professor && <Link className="btn cheio" to={`/professor/lousa/${turma.id}`}><Presentation size={18} aria-hidden="true" />Abrir lousa</Link>}
      <SalvarAgenda aula={aula} turma={turma} professor={professor} />
    </div>
  );
}

export function ConteudoPub({ pub, folha }) {
  const link = pub.link && <a className="link" href={pub.link} target="_blank" rel="noopener noreferrer"><Link2 size={18} aria-hidden="true" />{noDrive(pub.link) ? 'Abrir no Google Drive' : 'Abrir link'}</a>;
  // Para ler: o texto em uma folha, e o primeiro arquivo já aberto. Os outros esperam um toque, para não gastar internet.
  const primeiro = folha && pub.anexos.find((a) => leitorDe(a.nome));
  return (
    <>
      {folha ? (pub.texto || link) && <article className="folha-texto">{pub.texto && <p className="texto-longo">{pub.texto}</p>}{link}</article>
        : <>{pub.texto && <p className="texto-longo">{pub.texto}</p>}{link && <p style={{ marginTop: 12 }}>{link}</p>}</>}
      {pub.anexos.length > 0 && <div className="anexos">{pub.anexos.map((a) => <Anexo key={a.id} anexo={a} abrirLogo={a === primeiro} />)}</div>}
    </>
  );
}

// Um material na lista: a capa em cima e o texto embaixo. children: o que vem no pé do cartão.
export function CartaoMaterial({ pub, para, detalhe, children }) {
  const anexo = pub.anexos[0];
  const formato = formatoDe(pub);
  return (
    <li className="cartao-material">
      <div className="capa" data-tipo={formato} aria-hidden="true">
        {anexo ? <><span className="capa-folha"><i /><i /><i /><i /><i /><i /></span><MarcaArquivo nome={anexo.nome} />{pub.anexos.length > 1 && <span className="capa-mais">+{pub.anexos.length - 1}</span>}</>
          : pub.texto && formato === 'Texto' ? <span className="capa-folha escrita">{pub.texto.slice(0, 260)}</span>
            : <IconePub pub={pub} />}
      </div>
      <div className="cartao-material-texto">
        <h3><Link to={para}>{pub.titulo || 'Sem título'}</Link></h3>
        {pub.texto && <p className="descricao">{pub.texto}</p>}
        <p className="suave menor">{[formato, detalhe].filter(Boolean).join(' · ')}</p>
      </div>
      {children}
    </li>
  );
}

export const NaoAchei = ({ para }) => <><Topo titulo="Não encontrei esta página" /><p>Ela pode ter sido excluída.</p><Link className="btn" style={{ marginTop: 16 }} to={para} replace>Voltar</Link></>;
