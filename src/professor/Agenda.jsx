import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useDados } from '../lib/contexto.jsx';
import { deCampos, diaLongo, diaMes, hora, inicioDaSemana, inicioDoDia, mesmoDia, nomeDia, paraCampoData, somaDias } from '../lib/datas.js';
import { useEtapa } from '../lib/voltar.jsx';
import { linkMeet } from '../lib/links.js';
import { vaiTer } from '../lib/consultas.js';
import { CopiarLink } from '../ui/CopiarLink.jsx';
import { BotaoChamada, Campo, Confirmar, OpcoesTurma, Selo, Topo, Vazio, useEnvio, useTelefone } from '../ui/Pecas.jsx';
import { folgasDoDia, TIPOS_FOLGA } from '../lib/folgas.js';
import { FormFolga, PainelFolga } from './Folgas.jsx';
import { SalvarAgenda } from '../ui/SalvarAgenda.jsx';

const classeAula = (a, agora) => `evento ${a.semAula ? 'cancelada' : a.inicio + a.minutos * 60_000 < agora ? 'passou' : ''}`;
const EventoFolga = ({ folga, aberta, aoAbrir }) => <button type="button" className="evento fora" aria-pressed={aberta === folga.id} onClick={() => aoAbrir(folga.id)}><b>{TIPOS_FOLGA[folga.tipo].nome}</b></button>;

// folgas só vem na agenda do professor; o aluno vê apenas as aulas canceladas dele.
// No telefone: os sete dias em uma faixa e, embaixo, só o que há no dia tocado.
function SemanaTelefone({ inicio, aulas, entregas, turmas, escolhida, dia: tocado, aoEscolher, linkEntrega, folgas = [], folgaAberta, aoAbrirFolga }) {
  const agora = Date.now();
  const dias = Array.from({ length: 7 }, (_, i) => somaDias(inicio, i));
  const aulasDe = (d) => aulas.filter((a) => mesmoDia(a.inicio, d)).sort((a, b) => a.inicio - b.inicio);
  const entregasDe = (d) => entregas.filter((p) => mesmoDia(p.prazo, d));
  const daFolga = folgas.find((f) => f.id === folgaAberta);
  const daEscolhida = aulas.find((a) => a.id === escolhida)?.inicio;
  const dia = dias.find((d) => daEscolhida && mesmoDia(d, daEscolhida)) ?? dias.find((d) => d === tocado) ?? dias.find((d) => daFolga && folgasDoDia([daFolga], d).length)
    ?? dias.find((d) => mesmoDia(d, agora)) ?? dias.find((d) => aulasDe(d).length || entregasDe(d).length) ?? dias[0];
  const doDia = aulasDe(dia);
  const prazos = entregasDe(dia);
  return (
    <>
      <div className="faixa-dias">
        {dias.map((d) => {
          const n = aulasDe(d).length;
          const m = entregasDe(d).length;
          const fora = folgasDoDia(folgas, d);
          return (
            <button type="button" key={d} className={mesmoDia(d, agora) ? 'hoje' : ''} aria-pressed={d === dia} aria-label={`${diaLongo(d)}${n ? `, ${n} ${n === 1 ? 'aula' : 'aulas'}` : ''}${m ? ', dia de entrega' : ''}${fora.map((f) => `, ${TIPOS_FOLGA[f.tipo].nome.toLowerCase()}`).join('')}`}
              onClick={() => aoEscolher(aulasDe(d).length === 1 ? aulasDe(d)[0].id : null, d)}>
              {nomeDia(d).slice(0, 3)}<b className="numeros">{new Date(d).getDate()}</b>
              <span className="pontos">{n > 0 && <i />}{m > 0 && <i className="entrega" />}{fora.length > 0 && <i className="fora" />}</span>
            </button>
          );
        })}
      </div>
      <h3 style={{ margin: '20px 0 10px' }}>{diaLongo(dia)}</h3>
      <div className="form" style={{ gap: 8 }}>
        {folgasDoDia(folgas, dia).map((f) => <EventoFolga key={f.id} folga={f} aberta={folgaAberta} aoAbrir={aoAbrirFolga} />)}
        {doDia.map((a) => (
          <button type="button" key={a.id} className={classeAula(a, agora)} aria-pressed={escolhida === a.id} onClick={() => aoEscolher(a.id)}>
            <b className="numeros">{hora(a.inicio)}</b><span>{turmas.find((t) => t.id === a.turmaId)?.nome}{a.assunto && <small>{a.assunto}</small>}{a.semAula && <small>Não vai ter aula</small>}</span>
          </button>
        ))}
        {prazos.map((p) => <Link key={p.id} className="evento entrega" to={linkEntrega(p)}><b>Entrega</b><span>{p.titulo}</span></Link>)}
        {!doDia.length && !prazos.length && !folgasDoDia(folgas, dia).length && <p className="suave">Nada marcado neste dia.</p>}
      </div>
    </>
  );
}

export function Semana(props) {
  const telefone = useTelefone();
  return telefone ? <SemanaTelefone key={props.inicio} {...props} /> : <SemanaComputador {...props} />;
}

function SemanaComputador({ inicio, aulas, entregas, turmas, escolhida, aoEscolher, linkEntrega, folgas = [], folgaAberta, aoAbrirFolga }) {
  const agora = Date.now();
  return (
    <div className="semana">
      {Array.from({ length: 7 }, (_, i) => somaDias(inicio, i)).map((dia) => (
        <div key={dia} className={`dia ${mesmoDia(dia, agora) ? 'hoje' : ''}`}>
          <p className="data">{nomeDia(dia).slice(0, 3)}<b className="numeros">{new Date(dia).getDate()}</b>{mesmoDia(dia, agora) && <span className="so-leitor">hoje</span>}</p>
          <div className="itens">
            {folgasDoDia(folgas, dia).map((f) => <EventoFolga key={f.id} folga={f} aberta={folgaAberta} aoAbrir={aoAbrirFolga} />)}
            {aulas.filter((a) => mesmoDia(a.inicio, dia)).sort((a, b) => a.inicio - b.inicio).map((a) => (
              <button type="button" key={a.id} className={classeAula(a, agora)} aria-pressed={escolhida === a.id} onClick={() => aoEscolher(a.id)}>
                <b className="numeros">{hora(a.inicio)}</b>{turmas.find((t) => t.id === a.turmaId)?.nome}{a.semAula && <small>Não vai ter aula</small>}
              </button>
            ))}
            {entregas.filter((p) => mesmoDia(p.prazo, dia)).map((p) => <Link key={p.id} className="evento entrega" to={linkEntrega(p)}><b>Entrega</b>{p.titulo}</Link>)}
          </div>
        </div>
      ))}
    </div>
  );
}

const periodo = (a, b) => (new Date(a).getMonth() === new Date(b).getMonth() ? `${new Date(a).getDate()} a ${diaMes(b)}` : `${diaMes(a)} a ${diaMes(b)}`);

export function NavegarSemana({ inicio, aoMudar }) {
  return (
    <div className="linha-titulo" style={{ marginBottom: 12 }}>
      <h2>{periodo(inicio, somaDias(inicio, 6))}</h2>
      <div className="fichas" style={{ flexWrap: 'nowrap', flex: 'none' }}>
        <button type="button" className="btn claro quadrado" aria-label="Semana anterior" onClick={() => aoMudar(somaDias(inicio, -7))}><ChevronLeft size={20} /></button>
        <button type="button" className="btn claro" onClick={() => aoMudar(inicioDaSemana(Date.now()))}>Hoje</button>
        <button type="button" className="btn claro quadrado" aria-label="Próxima semana" onClick={() => aoMudar(somaDias(inicio, 7))}><ChevronRight size={20} /></button>
      </div>
    </div>
  );
}

// turmaFixa: na página de um aluno, a aula já é dele.
export function FormAula({ aula, turmaFixa, aoFechar, aoSalvar }) {
  const { e, acoes, avisar } = useDados();
  const [enviando, enviar] = useEnvio();
  const t0 = e.turmas.find((t) => t.id === turmaFixa) ?? e.turmas[0];
  const [f, setF] = useState(() => aula
    ? { turmaId: aula.turmaId, data: paraCampoData(aula.inicio), horario: hora(aula.inicio), minutos: String(aula.minutos), assunto: aula.assunto, meet: aula.meet === 'exemplo' ? '' : aula.meet, repetir: false }
    : { turmaId: t0.id, data: paraCampoData(somaDias(Date.now(), 1)), horario: t0.horario ?? '19:00', minutos: '60', assunto: '', meet: '', repetir: false });
  const [erros, setErros] = useState({});
  const poe = (d) => { setF((x) => ({ ...x, ...d })); setErros({}); };
  const muda = (k) => (ev) => poe({ [k]: ev.target.value });
  const salvar = (ev) => {
    ev.preventDefault();
    const x = {};
    if (!f.data) x.data = 'Escolha o dia.';
    if (!f.horario) x.horario = 'Escolha o horário.';
    const meet = linkMeet(f.meet);
    if (f.meet.trim() && !meet) x.meet = 'O link precisa ser do Meet, como https://meet.google.com/abc-defg-hij';
    setErros(x);
    if (Object.keys(x).length) return;
    const inicio = deCampos(f.data, f.horario);
    const dados = { turmaId: f.turmaId, inicio, minutos: Number(f.minutos), assunto: f.assunto.trim(), meet: meet ?? (aula?.meet === 'exemplo' ? 'exemplo' : ''),
      // Trocar o dia ou o horário de uma aula cancelada é remarcar: ela volta a valer.
      ...(aula?.semAula ? { semAula: aula.inicio === inicio && aula.turmaId === f.turmaId ? aula.semAula : null } : {}) };
    enviar(async () => {
      const ok = await (aula ? acoes.mudarAula(aula.id, dados) : acoes.salvarAulas(Array.from({ length: f.repetir ? 8 : 1 }, (_, i) => ({ ...dados, inicio: somaDias(inicio, i * 7) }))));
      if (ok === false) return;
      avisar(aula ? 'Aula atualizada.' : f.repetir ? '8 aulas marcadas, uma por semana.' : 'Aula marcada.');
      aoSalvar(dados);
    });
  };
  const dias = f.data ? Array.from({ length: f.repetir ? 8 : 1 }, (_, i) => somaDias(deCampos(f.data, '12:00'), i * 7)) : [];
  const fora = dias.filter((d) => folgasDoDia(e.folgas, d).length);
  return (
    <form className="form" noValidate onSubmit={salvar}>
      <h2>{aula ? 'Editar aula' : 'Nova aula'}</h2>
      {!turmaFixa && <Campo rotulo="Com quem" filho="select" value={f.turmaId} onChange={(ev) => poe({ turmaId: ev.target.value, ...(aula ? {} : { horario: e.turmas.find((t) => t.id === ev.target.value).horario ?? f.horario }) })}><OpcoesTurma turmas={e.turmas} /></Campo>}
      <Campo rotulo="Dia" type="date" value={f.data} erro={erros.data} onChange={muda('data')} />
      <Campo rotulo="Horário" type="time" value={f.horario} erro={erros.horario} onChange={muda('horario')} />
      <Campo rotulo="Duração" filho="select" value={f.minutos} onChange={muda('minutos')}>{[30, 45, 60, 90, 120].map((m) => <option key={m} value={m}>{m} minutos</option>)}</Campo>
      <Campo rotulo="Assunto (opcional)" maxLength={80} value={f.assunto} onChange={muda('assunto')} />
      <Campo rotulo="Link do Meet (opcional)" inputMode="url" value={f.meet} erro={erros.meet} dica="Cole o link da chamada. Depois de conectar a conta Google, ele será criado sozinho." onChange={muda('meet')} />
      {!aula && <label className="marcar"><input type="checkbox" checked={f.repetir} onChange={(ev) => poe({ repetir: ev.target.checked })} />Repetir toda semana, por 8 semanas</label>}
      {fora.length > 0 && <p className="recado">Você marcou que não vai dar aula em {fora.map(diaMes).join(', ')}. Se salvar, a aula fica valendo mesmo assim.</p>}
      <div className="fichas"><button className="btn forte" disabled={enviando}>{aula ? 'Salvar' : 'Marcar aula'}</button><button type="button" className="btn" onClick={aoFechar}>Cancelar</button></div>
    </form>
  );
}

export function CartaoGoogle() {
  return (
    <div className="cartao">
      <div className="linha-titulo"><h2>Google Agenda e Meet</h2><Selo>Em breve</Selo></div>
      <p className="suave" style={{ marginTop: 8 }}>Ao conectar a conta Google, cada aula marcada aqui vai para a agenda já com o link do Meet. Por enquanto, abra a aula e toque em “Salvar na minha agenda”.</p>
      <button type="button" className="btn cheio" disabled style={{ marginTop: 14 }}>Conectar conta Google</button>
    </div>
  );
}

// Semana, dia e aula aberta. Voltar passa por cada um antes de sair da agenda.
export function useAgenda() {
  const limpa = { dia: null, escolhida: null, folgaId: null, modo: 'ver' };
  const [vista, { abrir, trocar, fechar }] = useEtapa('agenda', { semana: inicioDaSemana(Date.now()), ...limpa });
  return {
    ...vista, fechar, trocar: (d) => trocar({ ...vista, ...d }), abrir: (d) => abrir({ ...vista, ...d }),
    mudarSemana: (semana) => {
      // Com um formulário aberto, olhar outras semanas não fecha o que está sendo escrito.
      if (vista.modo === 'nova' || vista.modo === 'folga') trocar({ ...vista, semana, dia: null });
      else if (semana !== vista.semana || vista.escolhida || vista.modo !== 'ver') abrir({ semana, ...limpa });
    },
    // Trocar de uma aula para outra não empilha: voltar fecha a aula de uma vez.
    escolher: (id, dia = vista.dia) => { if (id !== vista.escolhida || dia !== vista.dia || vista.modo !== 'ver') (id && !vista.escolhida ? abrir : trocar)({ ...vista, escolhida: id, dia, folgaId: null, modo: 'ver' }); },
  };
}

export function Agenda() {
  const { e, acoes, avisar } = useDados();
  const telefone = useTelefone();
  const { semana, dia, escolhida, modo, folgaId, ...agenda } = useAgenda(); // modo: ver, nova, editar, folga (formulário), avisar (folga já marcada)
  const [recem, setRecem] = useState(null);
  const aula = e.aulas.find((a) => a.id === escolhida);
  const turma = aula && e.turmas.find((t) => t.id === aula.turmaId);
  const folga = e.folgas.find((f) => f.id === folgaId);
  const abrirFolga = (id) => (modo === 'avisar' ? agenda.trocar : agenda.abrir)({ escolhida: null, folgaId: id, modo: 'avisar' });
  const entregas = e.publicacoes.filter((p) => p.status === 'publicada' && p.prazo);
  // Em tela menor o painel fica embaixo da semana: rola até ele quando abre algo.
  const painel = useRef();
  useEffect(() => { if ((escolhida && !telefone) || modo !== 'ver') painel.current?.scrollIntoView({ block: 'nearest' }); }, [escolhida, modo, telefone, folgaId]);
  const noDia = (dados) => ({ modo: 'ver', semana: inicioDaSemana(dados.inicio), dia: inicioDoDia(dados.inicio) });
  const salvou = (dados) => { agenda.trocar(noDia(dados)); setRecem(dados); };
  // A aula recém-marcada já abre, para dar para salvar na agenda ou convidar.
  useEffect(() => {
    const a = recem && e.aulas.findLast((x) => x.inicio === recem.inicio && x.turmaId === recem.turmaId);
    if (a) { agenda.trocar({ ...noDia(recem), escolhida: a.id }); setRecem(null); }
  }, [recem, e.aulas]);
  if (!e.turmas.length) return <><Topo titulo="Agenda" /><Vazio titulo="Cadastre um aluno ou crie uma turma primeiro"><Link className="btn" to="/professor/alunos">Cadastrar aluno</Link></Vazio></>;
  return (
    <>
      <Topo titulo="Agenda">
        <button type="button" className="btn" onClick={() => modo !== 'folga' && agenda.abrir({ modo: 'folga', escolhida: null, folgaId: null })}>Dia sem aula</button>
        <button type="button" className="btn forte" onClick={() => modo !== 'nova' && agenda.abrir({ modo: 'nova', escolhida: null, folgaId: null })}>Nova aula</button>
      </Topo>
      <div className="colunas lado agenda">
        <section aria-label="Semana">
          <NavegarSemana inicio={semana} aoMudar={agenda.mudarSemana} />
          <Semana inicio={semana} aulas={e.aulas} entregas={entregas} turmas={e.turmas} escolhida={escolhida} dia={dia} folgas={e.folgas} folgaAberta={modo === 'avisar' ? folgaId : null} aoAbrirFolga={abrirFolga} aoEscolher={agenda.escolher} linkEntrega={(p) => `/professor/publicar/${p.id}`} />
        </section>
        <div className="painel-agenda" ref={painel}>
          {modo === 'nova' && <FormAula key="nova" aoFechar={agenda.fechar} aoSalvar={salvou} />}
          {modo === 'editar' && aula && <FormAula key={aula.id} aula={aula} aoFechar={agenda.fechar} aoSalvar={salvou} />}
          {modo === 'folga' && <FormFolga key={folgaId ?? aula?.id ?? 'nova'} folga={folga} aula={folga ? null : aula} dia={dia} aoFechar={agenda.fechar}
            aoSalvar={({ id, de }) => { const d = inicioDoDia(deCampos(de, '12:00')); agenda.trocar({ semana: inicioDaSemana(d), dia: d, escolhida: null, folgaId: id, modo: 'avisar' }); }} />}
          {modo === 'avisar' && folga && <PainelFolga key={folga.id} folga={folga} aoEditar={() => agenda.abrir({ modo: 'folga' })} aoFechar={agenda.fechar} />}
          {modo === 'ver' && aula?.semAula && (
            <section className="cartao" aria-label="Aula escolhida">
              <h2>{turma.nome}</h2>
              <p>{diaLongo(aula.inicio)}, {hora(aula.inicio)}</p>
              <p style={{ marginTop: 8 }}><Selo cor="vermelho">Não vai ter aula</Selo></p>
              <div className="form" style={{ gap: 8, marginTop: 14 }}>
                {e.folgas.some((f) => f.id === aula.semAula.marca) && <button type="button" className="btn forte cheio" onClick={() => abrirFolga(aula.semAula.marca)}>Avisar os alunos</button>}
                <button type="button" className="btn cheio" onClick={() => agenda.abrir({ modo: 'editar' })}>Remarcar</button>
                <button type="button" className="btn claro" onClick={async () => { if (await acoes.voltarAula(aula.id) !== false) avisar('A aula voltou a valer. Avise quem já recebeu a mensagem.'); }}>Vai ter aula, sim</button>
              </div>
            </section>
          )}
          {modo === 'ver' && aula && !aula.semAula && (
            <section className="cartao" aria-label="Aula escolhida">
              <h2>{turma.nome}</h2>
              <p>{diaLongo(aula.inicio)}, {hora(aula.inicio)}</p>
              <p className="suave">{aula.minutos} minutos{aula.assunto && ` · ${aula.assunto}`}</p>
              <div className="form" style={{ gap: 8, marginTop: 14 }}>
                {aula.meet ? <BotaoChamada aula={aula} texto="Abrir chamada" /> : <button type="button" className="btn sol cheio" onClick={() => agenda.abrir({ modo: 'editar' })}>Adicionar link do Meet</button>}
                {turma.individual && <CopiarLink key={aula.id} caminho={`/acesso/${turma.codigo}`} rotulo="Copiar link do aluno" copiado={`Link de ${turma.nome} copiado. Mande só para essa pessoa.`} className="btn cheio" />}
                {!turma.individual && vaiTer(aula) && <CopiarLink key={aula.id} caminho={`/entrar/${turma.codigo}/${aula.id}`} antes={() => acoes.convidarParaAula(aula.id)} rotulo="Copiar convite desta aula" copiado="Convite copiado. O aluno abre já vendo seu nome e esta aula." className="btn cheio" />}
                <SalvarAgenda aula={aula} turma={turma} professor className="btn cheio" />
                <button type="button" className="btn claro" onClick={() => agenda.abrir({ modo: 'editar' })}>Editar</button>
                {vaiTer(aula) && <button type="button" className="btn claro" onClick={() => agenda.abrir({ modo: 'folga', folgaId: null })}>Não vou dar esta aula</button>}
                <Confirmar key={`desmarcar-${aula.id}`} rotulo="Desmarcar" pergunta="Desmarcar esta aula? Ela some também para os alunos." sim="Desmarcar aula" aoConfirmar={async () => { agenda.fechar(); if (await acoes.excluirAula(aula.id) !== false) avisar('Aula desmarcada.'); }} />
              </div>
            </section>
          )}
          {modo === 'ver' && !aula && !telefone && <p className="suave">Clique em uma aula para abrir a chamada, salvar na sua agenda, mudar o horário ou desmarcar.</p>}
          {modo === 'ver' && <CartaoGoogle />}
        </div>
      </div>
    </>
  );
}
