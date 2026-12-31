import { useId, useState } from 'react';
import { createPortal } from 'react-dom';
import { CalendarCheck2, CalendarPlus, Check, Download, ExternalLink } from 'lucide-react';
import { useDados } from '../lib/contexto.jsx';
import { useJanela } from '../lib/voltar.jsx';
import { vaiTer } from '../lib/consultas.js';
import { diaLongo, diaMes, hora, nomeDia } from '../lib/datas.js';
import { arquivoAgenda, conciliar, emSequencias, eventoDaAula, linkArquivo, linkGoogleAgenda, quantasCabem, seguidas } from '../lib/agenda.js';
import { useSalvas } from '../lib/salvas.js';

// O iPad se apresenta como Mac, mas tem toque.
const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const android = /Android/.test(navigator.userAgent);
const semServidor = import.meta.env.MODE === 'previa';
const IMPORTAR = 'https://calendar.google.com/calendar/u/0/r/settings/export';
const quantas = (n) => `${n} ${n === 1 ? 'aula' : 'aulas'}`;
const diaHora = (a) => `${diaLongo(a.inicio)}, ${hora(a.inicio)}`;

// `professor` muda o nome do evento: o professor vê o aluno, o aluno vê o professor.
function useEventos(professor) {
  const { e } = useDados();
  return (aula, turma, vezes = 1) => eventoDaAula({ aula, turma, professor, vezes, comoChamam: e.ajustes.comoChamam, alunos: e.alunos.filter((a) => a.turmaId === aula.turmaId) });
}

// O iPhone precisa do arquivo vindo do servidor. Nos outros, se não couber no endereço, a própria página monta.
const arquivo = (eventos) => (semServidor || quantasCabem(eventos) < eventos.length
  ? { href: `data:text/calendar;charset=utf-8,${encodeURIComponent(arquivoAgenda(eventos))}`, download: 'aulas-taskfull.ics' }
  // Com o site instalado na tela inicial do iPhone, o arquivo só abre fora dele.
  : { href: linkArquivo(eventos), ...(navigator.standalone ? { target: '_blank', rel: 'noopener' } : {}) });

const novaAba = { target: '_blank', rel: 'noopener noreferrer' };

function Janela({ janela: { caixa, aberta, fechar }, titulo, children }) {
  const id = useId();
  return createPortal(
    <dialog className="caixa" ref={caixa} aria-labelledby={id} onClose={fechar} onClick={(x) => x.target === caixa.current && fechar()}>
      {aberta && (
        <div className="form">
          <h2 id={id}>{titulo}</h2>
          {children}
          <button type="button" className="btn claro" onClick={fechar}>Fechar</button>
        </div>
      )}
    </dialog>, document.body);
}

export function SalvarAgenda({ aula, turma, professor = false, className = 'link' }) {
  const { e, google } = useDados();
  const janela = useJanela(`agenda${useId()}`);
  const evento = useEventos(professor);
  const { salvas, marcar, esquecer } = useSalvas(professor);
  const [todas, setTodas] = useState(false);
  if (!vaiTer(aula) || (professor && google?.conectada)) return null; // com a conta ligada, salvar à mão repetiria a aula
  const serie = seguidas(e.aulas, aula);
  const lista = todas ? serie : [aula];
  const antes = salvas[aula.id];
  const igual = antes?.inicio === aula.inicio && antes.minutos === aula.minutos;
  const repetidas = lista.filter((a) => salvas[a.id]).length;
  const opcao = (chave, rotulo, link) => (
    // Voltar no mesmo instante cancelaria o arquivo que está abrindo nesta aba.
    <a key={chave} className="btn opcao-agenda" onClick={() => { marcar(lista); (link.target ? janela.fechar : janela.fecharSemVoltar)(); }} {...link}><CalendarPlus size={20} aria-hidden="true" />{rotulo}</a>
  );
  const opcoes = () => {
    const doArquivo = arquivo(lista.map((a) => evento(a, turma)));
    const google = opcao('google', 'Google Agenda', { href: linkGoogleAgenda(evento(aula, turma, lista.length)), ...novaAba });
    const iphone = opcao('iphone', 'iPhone ou iPad', doArquivo);
    const samsung = opcao('samsung', 'Samsung ou outra agenda', doArquivo);
    return apple ? [iphone, google, samsung] : [google, iphone, samsung];
  };
  return (
    <>
      <button type="button" className={className} aria-haspopup="dialog" onClick={janela.abrir}>{igual ? <CalendarCheck2 size={18} aria-hidden="true" /> : <CalendarPlus size={18} aria-hidden="true" />}{igual ? 'Já salva na agenda' : 'Salvar na minha agenda'}</button>
      <Janela janela={janela} titulo="Salvar na minha agenda">
        <div>
          <p>{evento(aula, turma).titulo}</p>
          <p className="suave">{diaHora(aula)}</p>
        </div>
        {antes && (
          <div className="recado">
            <div>
              <p>{igual ? 'Você já salvou esta aula por aqui. Se salvar de novo, ela pode ficar repetida.' : `Você salvou esta aula quando ela era ${diaHora(antes).toLowerCase()}. Apague a antiga da sua agenda antes de salvar.`}</p>
              <button type="button" className="link" onClick={() => esquecer([aula.id])}>{igual ? 'Não salvei' : 'Já apaguei'}</button>
            </div>
          </div>
        )}
        {serie.length > 1 && <label className="marcar"><input type="checkbox" checked={todas} onChange={(x) => setTodas(x.target.checked)} />Salvar as {serie.length} aulas seguidas, uma por semana</label>}
        {todas && !antes && repetidas > 0 && <p className="recado">{repetidas === 1 ? 'Uma delas já foi salva' : `${repetidas} delas já foram salvas`} por aqui e pode ficar repetida. Para salvar só as que faltam, use “Salvar na agenda”, no alto da Agenda.</p>}
        {janela.aberta && opcoes()}
        <p className="suave menor">
          {android && 'Para Samsung ou outra agenda, abra o arquivo que baixar e escolha a agenda. '}
          {!android && !apple && 'Para salvar no iPhone ou no Samsung, abra o TaskFull no próprio telefone. No computador, essas opções baixam um arquivo. '}
          Se a aula mudar, apague da agenda e salve de novo.
        </p>
      </Janela>
    </>
  );
}

const MOTIVOS = { mudou: 'mudou de horário ou duração', cancelada: 'foi cancelada', desmarcada: 'foi desmarcada' };

function Dias({ titulo, aulas, detalhe }) {
  return (
    <details className="dias-agenda">
      <summary>{titulo}</summary>
      <ul>{aulas.map((a) => <li key={a.id}>{diaHora(a)}<span className="suave">{detalhe(a)}</span></li>)}</ul>
    </details>
  );
}

function Todas({ turmas, professor }) {
  const { e } = useDados();
  const evento = useEventos(professor);
  const { salvas, marcar, esquecer } = useSalvas(professor);
  // A lista fica como estava ao abrir, para não sumir da tela o que a pessoa acabou de tocar.
  const [vista, setVista] = useState(() => conciliar(e.aulas, salvas, turmas.map((t) => t.id)));
  const [noGoogle, setNoGoogle] = useState([]); // ids que já foram pelo link do Google: não entram no arquivo
  const [apagadas, setApagadas] = useState(false);
  const { novas, canceladas, apagar } = vista;
  const turmaDe = (a) => turmas.find((t) => t.id === a.turmaId) ?? { nome: 'Aula' };
  const nome = (a) => (professor || !turmaDe(a).individual ? turmaDe(a).nome : e.ajustes.comoChamam);
  const feita = (a) => salvas[a.id]?.inicio === a.inicio && salvas[a.id].minutos === a.minutos;
  const doLote = novas.filter((a) => !noGoogle.includes(a.id));
  const eventos = doLote.map((a) => evento(a, turmaDe(a)));
  // No iPhone o arquivo só abre pelo endereço, que tem limite. O que não couber vai na próxima vez.
  const lote = apple ? doLote.slice(0, quantasCabem(eventos)) : doLote;
  const baixou = lote.length > 0 && lote.every(feita);
  const recomecar = (ids) => { esquecer(ids); setVista(conciliar(e.aulas, Object.fromEntries(Object.entries(salvas).filter(([id]) => !ids.includes(id))), turmas.map((t) => t.id))); };

  const doArquivo = (rotulo) => (
    <a className="btn opcao-agenda" onClick={() => marcar(lote)} {...arquivo(eventos.slice(0, lote.length))}>{apple ? <CalendarPlus size={20} aria-hidden="true" /> : <Download size={20} aria-hidden="true" />}{rotulo}</a>
  );
  const google = (
    <div className="form" key="google">
      <h3>Google Agenda</h3>
      {apple || android ? (
        <>
          <p className="suave menor">No telefone, o Google salva um horário semanal por vez. Toque em cada um e confirme em “Salvar”.</p>
          {emSequencias(novas).map((g) => {
            const pronta = g.every(feita);
            return (
              <div className="sequencia" key={g[0].id}>
                <a className="btn opcao-agenda" href={linkGoogleAgenda(evento(g[0], turmaDe(g[0]), g.length))} {...novaAba} onClick={() => { marcar(g); setNoGoogle([...noGoogle, ...g.map((a) => a.id)]); }}>
                  {pronta ? <Check size={20} aria-hidden="true" /> : <CalendarPlus size={20} aria-hidden="true" />}
                  <span>{nome(g[0])}<small>{g.length === 1 ? diaHora(g[0]) : `${nomeDia(g[0].inicio)}, ${hora(g[0].inicio)}, ${quantas(g.length)} a partir de ${diaMes(g[0].inicio)}`}</small></span>
                </a>
                {pronta && <button type="button" className="link" onClick={() => { const ids = g.map((a) => a.id); esquecer(ids); setNoGoogle(noGoogle.filter((id) => !ids.includes(id))); }}>Não salvei</button>}
              </div>
            );
          })}
        </>
      ) : (
        <ol className="passos">
          <li>{doArquivo(`Baixar arquivo com ${quantas(lote.length)}`)}</li>
          <li><a className="btn opcao-agenda" href={IMPORTAR} {...novaAba}><ExternalLink size={20} aria-hidden="true" />Abrir a importação do Google</a></li>
          <li>Escolha o arquivo baixado e clique em “Importar”.</li>
        </ol>
      )}
    </div>
  );
  const outra = apple ? (
    <div className="form" key="outra">
      <h3>iPhone ou iPad</h3>
      {doArquivo(`Salvar ${quantas(lote.length)}`)}
      <p className="suave menor">Na tela que abrir, toque para adicionar todas.{lote.length < doLote.length && ` São ${doLote.length} no total: depois, abra de novo para salvar as que faltam.`}</p>
    </div>
  ) : android ? (
    <div className="form" key="outra">
      <h3>Samsung ou outra agenda</h3>
      {doArquivo(`Baixar arquivo com ${quantas(lote.length)}`)}
      <p className="suave menor">Abra o arquivo que baixar e escolha a agenda.</p>
    </div>
  ) : (
    <p className="suave menor" key="outra">O mesmo arquivo serve para Outlook e Apple. Para salvar no iPhone ou no Samsung, abra o TaskFull no próprio telefone.</p>
  );

  return (
    <>
      <p>{novas.length ? <><b>{quantas(novas.length)}</b> para salvar.</> : vista.salvas.length ? 'Todas as próximas aulas já foram salvas por aqui.' : 'Nenhuma aula marcada para salvar.'}{novas.length > 0 && vista.salvas.length > 0 && ` ${vista.salvas.length === 1 ? 'A outra já foi salva e fica' : `As outras ${vista.salvas.length} já foram salvas e ficam`} de fora, para não repetir.`}</p>
      {apagar.length > 0 && !apagadas && (
        <div className="recado">
          <div>
            <b>Apague da sua agenda</b>
            <ul>{apagar.map((a) => <li key={a.id}>{nome(a)}, {diaHora(a).toLowerCase()}: {MOTIVOS[a.motivo]}</li>)}</ul>
            <button type="button" className="link" onClick={() => { esquecer(apagar.filter((a) => salvas[a.id]?.inicio === a.inicio).map((a) => a.id)); setApagadas(true); }}>Já apaguei</button>
          </div>
        </div>
      )}
      {canceladas.length > 0 && <Dias titulo={`${quantas(canceladas.length)} ${canceladas.length === 1 ? 'cancelada fica' : 'canceladas ficam'} de fora`} aulas={canceladas} detalhe={(a) => ` · ${nome(a)}, não vai ter aula`} />}
      {novas.length > 0 && (apple ? [lote.length > 0 && outra, google] : [google, lote.length > 0 && outra])}
      {baixou && <p className="recado"><span>Marquei {quantas(lote.length)} como {lote.length === 1 ? 'salva' : 'salvas'}. <button type="button" className="link" onClick={() => recomecar(lote.map((a) => a.id))}>Não salvei</button></span></p>}
      {!novas.length && vista.salvas.length > 0 && <button type="button" className="btn" onClick={() => recomecar(vista.salvas.map((a) => a.id))}>Quero salvar de novo</button>}
      <p className="suave menor">O TaskFull lembra só o que você salvou por ele neste aparelho. Ele não vê o que já existe na sua agenda.</p>
    </>
  );
}

// Todas as próximas aulas destas turmas de uma vez, menos as que a pessoa já salvou e as canceladas.
export function SalvarTodas({ turmas, professor = false, className = 'btn' }) {
  const { e, google } = useDados();
  const janela = useJanela(`agenda-todas${useId()}`);
  const { salvas } = useSalvas(professor);
  const c = conciliar(e.aulas, salvas, turmas.map((t) => t.id));
  if (professor && google?.conectada) return null;
  if (!c.novas.length && !c.salvas.length && !c.apagar.length) return null;
  const pronto = !c.novas.length && !c.apagar.length;
  return (
    <>
      <button type="button" className={className} aria-haspopup="dialog" onClick={janela.abrir}>
        {pronto ? <CalendarCheck2 size={18} aria-hidden="true" /> : <CalendarPlus size={18} aria-hidden="true" />}
        {pronto ? 'Aulas salvas na agenda' : c.novas.length ? `Salvar ${quantas(c.novas.length)} na agenda` : 'Atualizar minha agenda'}
      </button>
      <Janela janela={janela} titulo="Salvar aulas na minha agenda"><Todas turmas={turmas} professor={professor} /></Janela>
    </>
  );
}
