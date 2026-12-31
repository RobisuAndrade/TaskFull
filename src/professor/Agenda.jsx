import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Pencil } from 'lucide-react';
import { useDados } from '../lib/contexto.jsx';
import { deCampos, diaLongo, diaMes, hora, inicioDaSemana, inicioDoDia, paraCampoData, somaDias } from '../lib/datas.js';
import { useEtapa } from '../lib/voltar.jsx';
import { arrumarMeet, conferirMeet, ERRO_MEET } from '../lib/campos.js';
import { linkMeet } from '../lib/links.js';
import { vaiTer } from '../lib/consultas.js';
import { CopiarLink } from '../ui/CopiarLink.jsx';
import { BotaoChamada, Campo, Confirmar, OpcoesTurma, Selo, Topo, Vazio, useEnvio, useTelefone } from '../ui/Pecas.jsx';
import { fimDa, mudarPara, podeMudar, remarcar, tempo } from '../lib/grade.js';
import { useArraste } from '../lib/arraste.jsx';
import { FormFolga, PainelFolga } from './Folgas.jsx';
import { EtiquetaArraste, Grade } from './Grade.jsx';
import { planejarAulas, SEM_REPETIR } from '../lib/repetir.js';
import { Repetir } from './Repetir.jsx';
import { duracoes, PainelMudanca, useConfirmarMudanca } from './Mudanca.jsx';
import { DecidirExperimental } from './Experimentais.jsx';
import { SalvarAgenda, SalvarTodas } from '../ui/SalvarAgenda.jsx';

const periodo = (a, b) => (new Date(a).getMonth() === new Date(b).getMonth() ? `${new Date(a).getDate()} a ${diaMes(b)}` : `${diaMes(a)} a ${diaMes(b)}`);

export const diasDaSemana = (inicio) => Array.from({ length: 7 }, (_, i) => somaDias(inicio, i));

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

// turmaFixa: na página de um aluno, a aula já é dele. inicio: o horário tocado no quadro.
export function FormAula({ aula, turmaFixa, inicio: tocado, aoFechar, aoSalvar }) {
  const { e, acoes, avisar } = useDados();
  const [enviando, enviar] = useEnvio();
  const t0 = e.turmas.find((t) => t.id === turmaFixa) ?? e.turmas[0];
  const [f, setF] = useState(() => aula
    ? { turmaId: aula.turmaId, data: paraCampoData(aula.inicio), horario: hora(aula.inicio), minutos: String(aula.minutos), assunto: aula.assunto, meet: aula.meet === 'exemplo' ? '' : aula.meet, ...SEM_REPETIR }
    : { turmaId: t0.id, data: paraCampoData(tocado ?? somaDias(Date.now(), 1)), horario: tocado ? hora(tocado) : t0.horario ?? '19:00', minutos: '60', assunto: '', meet: '', ...SEM_REPETIR });
  const [erros, setErros] = useState({});
  const { janela, perguntar } = useConfirmarMudanca();
  const poe = (d) => { setF((x) => ({ ...x, ...d })); setErros({}); };
  const muda = (k) => (ev) => poe({ [k]: ev.target.value });
  const plano = planejarAulas(f, e.folgas);
  const salvar = async (ev) => {
    ev.preventDefault();
    const x = {};
    if (!f.data) x.data = 'Escolha o dia.';
    if (!f.horario) x.horario = 'Escolha o horário.';
    const meet = linkMeet(f.meet);
    if (f.meet.trim() && !meet) x.meet = ERRO_MEET;
    if (plano.erro) x.repetir = plano.erro;
    setErros(x);
    if (Object.keys(x).length) return;
    const inicio = aula ? deCampos(f.data, f.horario) : plano.inicios[0];
    const dados = { turmaId: f.turmaId, inicio, minutos: Number(f.minutos), assunto: f.assunto.trim(), meet: meet ?? (aula?.meet === 'exemplo' ? 'exemplo' : ''),
      // Outra turma: para ela, a aula é nova.
      ...(aula ? (({ semAula = null, remarcadaDe = null }) => ({ semAula, remarcadaDe }))(aula.turmaId === f.turmaId ? remarcar(aula, inicio) : {}) : {}) };
    if (aula && (inicio !== aula.inicio || dados.minutos !== aula.minutos) && !await perguntar(aula, { inicio, minutos: dados.minutos })) {
      // O que foi escrito no assunto e no link continua no formulário.
      poe({ data: paraCampoData(aula.inicio), horario: hora(aula.inicio), minutos: String(aula.minutos) });
      return avisar('A aula continua no dia e no horário de antes.');
    }
    enviar(async () => {
      const ok = await (aula ? acoes.mudarAula(aula.id, dados) : acoes.salvarAulas(plano.inicios.map((t) => ({ ...dados, inicio: t }))));
      if (ok === false) return;
      avisar(aula ? 'Aula atualizada.' : plano.inicios.length > 1 ? `${plano.inicios.length} aulas marcadas, uma por semana.` : 'Aula marcada.');
      aoSalvar(dados);
    });
  };
  return (
    <form className="form" noValidate onSubmit={salvar}>
      {aula && janela}
      <h2>{aula ? 'Editar aula' : 'Nova aula'}</h2>
      {!turmaFixa && <Campo rotulo="Com quem" filho="select" value={f.turmaId} onChange={(ev) => poe({ turmaId: ev.target.value, ...(aula || tocado ? {} : { horario: e.turmas.find((t) => t.id === ev.target.value).horario ?? f.horario }) })}><OpcoesTurma turmas={e.turmas} /></Campo>}
      {!turmaFixa && !aula && <p className="menor">É uma pessoa nova? <Link className="link" to="/professor/experimentais" state={{ etapas: { novo: tocado ?? true } }}>Marcar aula experimental</Link></p>}
      <Campo rotulo="Dia" type="date" value={f.data} erro={erros.data} onChange={muda('data')} />
      <Campo rotulo="Horário" type="time" value={f.horario} erro={erros.horario} onChange={muda('horario')} />
      <Campo rotulo="Duração" filho="select" value={f.minutos} onChange={muda('minutos')}>{duracoes(aula).map((m) => <option key={m} value={m}>{m} minutos</option>)}</Campo>
      <Campo rotulo="Assunto (opcional)" maxLength={80} value={f.assunto} onChange={muda('assunto')} />
      <Campo rotulo="Link do Meet (opcional)" inputMode="url" arrumar={arrumarMeet} validar={conferirMeet} value={f.meet} erro={erros.meet} dica="Cole o link da chamada. Depois de conectar a conta Google, ele será criado sozinho." onChange={muda('meet')} />
      {!aula && <Repetir f={f} poe={poe} plano={plano} erro={erros.repetir} />}
      {aula && plano.emFolga.length > 0 && <p className="recado">Você marcou que não vai dar aula em {diaMes(plano.emFolga[0])}. Se salvar, a aula fica valendo mesmo assim.</p>}
      <div className="fichas"><button className="btn forte" disabled={enviando}>{aula ? 'Salvar' : 'Marcar aula'}</button><button type="button" className="btn" onClick={aoFechar}>Cancelar</button></div>
    </form>
  );
}

export function CartaoGoogle() {
  return (
    <div className="cartao">
      <div className="linha-titulo"><h2>Google Agenda e Meet</h2><Selo>Em breve</Selo></div>
      <p className="suave" style={{ marginTop: 8 }}>Ao conectar a conta Google, cada aula marcada aqui vai para a agenda já com o link do Meet. Por enquanto, use “Salvar na agenda”, no alto da Agenda.</p>
      <button type="button" className="btn cheio" disabled style={{ marginTop: 14 }}>Conectar conta Google</button>
    </div>
  );
}

// Semana, dia e aula aberta. Voltar passa por cada um antes de sair da agenda.
export function useAgenda() {
  const limpa = { dia: null, escolhida: null, folgaId: null, modo: 'ver', antes: null, tocado: null };
  const [vista, { abrir, trocar, fechar }] = useEtapa('agenda', { semana: inicioDaSemana(Date.now()), ...limpa });
  return {
    ...vista, fechar, trocar: (d) => trocar({ ...vista, ...d }), abrir: (d) => abrir({ ...vista, ...d }),
    mudarSemana: (semana) => {
      // Com um formulário aberto, olhar outras semanas não fecha o que está sendo escrito.
      if (vista.modo === 'nova' || vista.modo === 'folga') trocar({ ...vista, semana, dia: null });
      else if (semana !== vista.semana || vista.escolhida || vista.modo !== 'ver') abrir({ semana, ...limpa });
    },
    // Trocar de uma aula para outra não empilha: voltar fecha a aula de uma vez.
    escolher: (id, dia = vista.dia) => { if (id !== vista.escolhida || dia !== vista.dia || vista.modo !== 'ver') (id && !vista.escolhida ? abrir : trocar)({ ...vista, escolhida: id, dia, folgaId: null, modo: 'ver', antes: null }); },
  };
}

export function Agenda() {
  const { e, acoes, avisar } = useDados();
  const telefone = useTelefone();
  const { semana, dia, escolhida, modo, folgaId, antes, tocado, ...agenda } = useAgenda(); // modo: ver, nova, editar, folga (formulário), avisar (folga já marcada), mudou (aula com horário novo; antes: como ela era)
  const [recem, setRecem] = useState(null);
  const aula = e.aulas.find((a) => a.id === escolhida);
  const turma = aula && e.turmas.find((t) => t.id === aula.turmaId);
  const folga = e.folgas.find((f) => f.id === folgaId);
  const abrirFolga = (id) => (modo === 'avisar' ? agenda.trocar : agenda.abrir)({ escolhida: null, folgaId: id, modo: 'avisar' });
  const entregas = e.publicacoes.filter((p) => p.status === 'publicada' && p.prazo);
  // Em tela menor o painel fica embaixo da semana: rola até ele quando abre algo.
  const painel = useRef();
  useEffect(() => { if (escolhida || modo !== 'ver') painel.current?.scrollIntoView({ block: 'nearest' }); }, [escolhida, modo, folgaId]);
  const noDia = (dados) => ({ modo: 'ver', semana: inicioDaSemana(dados.inicio), dia: inicioDoDia(dados.inicio) });
  const salvou = (dados) => { agenda.trocar(noDia(dados)); setRecem(dados); };
  const mudou = (era, inicio) => (modo === 'mudou' ? agenda.trocar : agenda.abrir)({ ...noDia({ inicio }), modo: 'mudou', escolhida: era.id, antes: era, folgaId: null });
  const [mudando, setMudando] = useState(false);
  const { janela, perguntar, pedido } = useConfirmarMudanca();
  // Sem `novo`, a pessoa escolhe o dia e a hora na janela.
  const mudarAula = async (a, novo) => {
    setMudando(true);
    const certo = await perguntar(a, novo);
    const ok = certo && await acoes.mudarAula(a.id, mudarPara(a, certo));
    setMudando(false);
    if (!certo) return novo && avisar('A aula ficou onde estava.');
    if (ok === false) return;
    if (podeMudar({ ...a, ...certo, semAula: null })) mudou(a, certo.inicio); else agenda.trocar({ ...noDia(certo), escolhida: a.id });
  };
  const [arraste, pegar] = useArraste((a, novo) => {
    if (novo.inicio !== a.inicio && novo.inicio < Date.now()) return avisar('Esse horário já passou. A aula ficou onde estava.');
    mudarAula(a, novo);
  });
  // Com um formulário aberto, arrastar perderia o que está sendo escrito.
  const pegarAula = mudando || ['nova', 'editar', 'folga'].includes(modo) ? () => () => {} : pegar;
  const abrirNova = (inicio) => (inicio < Date.now() ? avisar('Esse horário já passou.') : agenda.abrir({ modo: 'nova', escolhida: null, folgaId: null, tocado: inicio }));
  // A aula recém-marcada já abre, para dar para salvar na agenda ou convidar.
  useEffect(() => {
    const a = recem && e.aulas.findLast((x) => x.inicio === recem.inicio && x.turmaId === recem.turmaId);
    if (a) { agenda.trocar({ ...noDia(recem), escolhida: a.id }); setRecem(null); }
  }, [recem, e.aulas]);
  if (!e.turmas.length) return <><Topo titulo="Agenda" /><Vazio titulo="Cadastre um aluno ou crie uma turma primeiro"><Link className="btn" to="/professor/alunos">Cadastrar aluno</Link> <Link className="btn" to="/professor/experimentais">Marcar aula experimental</Link> <Link className="btn" to="/professor/agenda/horarios">Compartilhar horários</Link></Vazio></>;
  return (
    <>
      {janela}
      <Topo titulo="Agenda">
        <SalvarTodas turmas={e.turmas} professor className="btn" />
        <Link className="btn" to="/professor/agenda/horarios">Compartilhar horários</Link>
        <button type="button" className="btn" onClick={() => modo !== 'folga' && agenda.abrir({ modo: 'folga', escolhida: null, folgaId: null })}>Dia sem aula</button>
        <button type="button" className="btn forte" onClick={() => modo !== 'nova' && agenda.abrir({ modo: 'nova', escolhida: null, folgaId: null, tocado: null })}>Nova aula</button>
      </Topo>
      <div className="colunas lado agenda">
        <section aria-label="Semana">
          <NavegarSemana inicio={semana} aoMudar={agenda.mudarSemana} />
          {telefone && <p className="suave menor" style={{ marginBottom: 8 }}>Segure a aula e arraste para mudar o horário. Segure a borda de baixo e puxe para mudar a duração.</p>}
          <Grade dias={diasDaSemana(semana)} aulas={e.aulas} turmas={e.turmas} entregas={entregas} linkEntrega={(p) => `/professor/publicar/${p.id}`} folgas={e.folgas} folgaAberta={modo === 'avisar' ? folgaId : null}
            escolhida={escolhida} aoEscolher={agenda.escolher} aoAbrirFolga={abrirFolga} aoTocarVazio={abrirNova} pegar={pegarAula} arraste={arraste ?? (pedido?.novo && { aula: pedido.aula, ...pedido.novo })} />
        </section>
        <div className="painel-agenda" ref={painel}>
          {modo === 'nova' && <FormAula key={`nova-${tocado}`} inicio={tocado} aoFechar={agenda.fechar} aoSalvar={salvou} />}
          {modo === 'editar' && aula && <FormAula key={aula.id} aula={aula} aoFechar={agenda.fechar} aoSalvar={(dados) => ((dados.inicio !== aula.inicio || dados.minutos !== aula.minutos) && dados.turmaId === aula.turmaId && podeMudar(dados) ? agenda.trocar({ ...noDia(dados), modo: 'mudou', antes: aula }) : salvou(dados))} />}
          {modo === 'mudou' && aula && antes && <PainelMudanca key={`${aula.id}-${aula.inicio}-${aula.minutos}`} aula={aula} antes={antes} turma={turma} aoFechar={() => agenda.trocar({ modo: 'ver', antes: null })} aoDesfazer={(a) => agenda.trocar({ ...noDia(a), escolhida: a.id, antes: null })} />}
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
              <button type="button" className="mudar-data" title="Mudar dia e horário" onClick={() => mudarAula(aula)}>{diaLongo(aula.inicio)}, {hora(aula.inicio)} às {hora(fimDa(aula))}<Pencil size={16} aria-hidden="true" /><span className="so-leitor">, mudar dia e horário</span></button>
              <p className="suave">{tempo(aula.minutos)}{aula.assunto && ` · ${aula.assunto}`}</p>
              {turma.experimental && <div className="form" style={{ gap: 10, marginTop: 12 }}><p><Selo cor="sol">Aula experimental</Selo></p><DecidirExperimental key={turma.id} ficha={turma} /></div>}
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
          {modo === 'ver' && !aula && !telefone && <p className="suave">Arraste uma aula para mudar o dia ou a hora. Puxe a borda de baixo para mudar a duração. Clique nela para ver o resto, ou em um horário livre para marcar uma aula.</p>}
          {modo === 'ver' && <CartaoGoogle />}
        </div>
      </div>
      <EtiquetaArraste arraste={arraste} />
    </>
  );
}
