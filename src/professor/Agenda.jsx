import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useDados } from '../lib/contexto.jsx';
import { deCampos, diaLongo, diaMes, hora, inicioDaSemana, inicioDoDia, mesmoDia, nomeDia, paraCampoData, somaDias } from '../lib/datas.js';
import { linkMeet } from '../lib/links.js';
import { BotaoChamada, Campo, LinkAgenda, Selo, Topo, Vazio, useEnvio } from '../ui/Pecas.jsx';

export function Semana({ inicio, aulas, entregas, turmas, escolhida, aoEscolher, linkEntrega }) {
  const agora = Date.now();
  return (
    <div className="semana">
      {Array.from({ length: 7 }, (_, i) => somaDias(inicio, i)).map((dia) => (
        <div key={dia} className={`dia ${mesmoDia(dia, agora) ? 'hoje' : ''}`}>
          <p className="data">{nomeDia(dia).slice(0, 3)}<b className="numeros">{new Date(dia).getDate()}</b>{mesmoDia(dia, agora) && <span className="so-leitor">hoje</span>}</p>
          <div className="itens">
            {aulas.filter((a) => mesmoDia(a.inicio, dia)).sort((a, b) => a.inicio - b.inicio).map((a) => (
              <button type="button" key={a.id} className={`evento ${a.inicio + a.minutos * 60_000 < agora ? 'passou' : ''}`} aria-pressed={escolhida === a.id} onClick={() => aoEscolher(a.id)}>
                <b className="numeros">{hora(a.inicio)}</b>{turmas.find((t) => t.id === a.turmaId)?.nome}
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

function FormAula({ aula, aoFechar, aoSalvar }) {
  const { e, acoes, avisar } = useDados();
  const [enviando, enviar] = useEnvio();
  const t0 = e.turmas[0];
  const [f, setF] = useState(() => aula
    ? { turmaId: aula.turmaId, data: paraCampoData(aula.inicio), horario: hora(aula.inicio), minutos: String(aula.minutos), assunto: aula.assunto, meet: aula.meet === 'exemplo' ? '' : aula.meet, repetir: false }
    : { turmaId: t0.id, data: paraCampoData(somaDias(Date.now(), 1)), horario: t0.horario, minutos: '60', assunto: '', meet: '', repetir: false });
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
    const dados = { turmaId: f.turmaId, inicio, minutos: Number(f.minutos), assunto: f.assunto.trim(), meet: meet ?? (aula?.meet === 'exemplo' ? 'exemplo' : '') };
    enviar(async () => {
      const ok = await (aula ? acoes.mudarAula(aula.id, dados) : acoes.salvarAulas(Array.from({ length: f.repetir ? 8 : 1 }, (_, i) => ({ ...dados, inicio: somaDias(inicio, i * 7) }))));
      if (ok === false) return;
      avisar(aula ? 'Aula atualizada.' : f.repetir ? '8 aulas marcadas, uma por semana.' : 'Aula marcada.');
      aoSalvar(inicio);
    });
  };
  return (
    <form className="form" noValidate onSubmit={salvar}>
      <h2>{aula ? 'Editar aula' : 'Nova aula'}</h2>
      <Campo rotulo="Turma" filho="select" value={f.turmaId} onChange={(ev) => poe({ turmaId: ev.target.value, ...(aula ? {} : { horario: e.turmas.find((t) => t.id === ev.target.value).horario }) })}>{e.turmas.map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}</Campo>
      <Campo rotulo="Dia" type="date" value={f.data} erro={erros.data} onChange={muda('data')} />
      <Campo rotulo="Horário" type="time" value={f.horario} erro={erros.horario} onChange={muda('horario')} />
      <Campo rotulo="Duração" filho="select" value={f.minutos} onChange={muda('minutos')}>{[30, 45, 60, 90, 120].map((m) => <option key={m} value={m}>{m} minutos</option>)}</Campo>
      <Campo rotulo="Assunto (opcional)" maxLength={80} value={f.assunto} onChange={muda('assunto')} />
      <Campo rotulo="Link do Meet (opcional)" inputMode="url" value={f.meet} erro={erros.meet} dica="Cole o link da chamada. Depois de conectar a conta Google, ele será criado sozinho." onChange={muda('meet')} />
      {!aula && <label className="marcar"><input type="checkbox" checked={f.repetir} onChange={(ev) => poe({ repetir: ev.target.checked })} />Repetir toda semana, por 8 semanas</label>}
      <div className="fichas"><button className="btn forte" disabled={enviando}>{aula ? 'Salvar' : 'Marcar aula'}</button><button type="button" className="btn" onClick={aoFechar}>Cancelar</button></div>
    </form>
  );
}

export function CartaoGoogle() {
  return (
    <div className="cartao">
      <div className="linha-titulo"><h2>Google Agenda e Meet</h2><Selo>Em breve</Selo></div>
      <p className="suave" style={{ marginTop: 8 }}>Ao conectar a conta Google, cada aula marcada aqui vai para a agenda já com o link do Meet.</p>
      <button type="button" className="btn cheio" disabled style={{ marginTop: 14 }}>Conectar conta Google</button>
    </div>
  );
}

export function Agenda() {
  const { e, acoes, avisar } = useDados();
  const [semana, setSemana] = useState(() => inicioDaSemana(Date.now()));
  const [escolhida, setEscolhida] = useState(null);
  const [modo, setModo] = useState('ver'); // ver, nova, editar
  const aula = e.aulas.find((a) => a.id === escolhida);
  const turma = aula && e.turmas.find((t) => t.id === aula.turmaId);
  const entregas = e.publicacoes.filter((p) => p.status === 'publicada' && p.prazo);
  // Em tela menor o painel fica embaixo da semana: rola até ele quando abre algo.
  const painel = useRef();
  useEffect(() => { if (escolhida || modo !== 'ver') painel.current?.scrollIntoView({ block: 'nearest' }); }, [escolhida, modo]);
  const salvou = (inicio) => { setModo('ver'); setSemana(inicioDaSemana(inicioDoDia(inicio))); };
  if (!e.turmas.length) return <><Topo titulo="Agenda" /><Vazio titulo="Crie uma turma primeiro"><Link className="btn" to="/professor/turmas">Criar turma</Link></Vazio></>;
  return (
    <>
      <Topo titulo="Agenda"><button type="button" className="btn forte" onClick={() => { setModo('nova'); setEscolhida(null); }}>Nova aula</button></Topo>
      <div className="colunas lado agenda">
        <section aria-label="Semana">
          <NavegarSemana inicio={semana} aoMudar={setSemana} />
          <Semana inicio={semana} aulas={e.aulas} entregas={entregas} turmas={e.turmas} escolhida={escolhida} aoEscolher={(id) => { setEscolhida(id); setModo('ver'); }} linkEntrega={(p) => `/professor/publicar/${p.id}`} />
        </section>
        <div className="painel-agenda" ref={painel}>
          {modo === 'nova' && <FormAula key="nova" aoFechar={() => setModo('ver')} aoSalvar={salvou} />}
          {modo === 'editar' && aula && <FormAula key={aula.id} aula={aula} aoFechar={() => setModo('ver')} aoSalvar={salvou} />}
          {modo === 'ver' && aula && (
            <section className="cartao" aria-label="Aula escolhida">
              <h2>{turma.nome}</h2>
              <p>{diaLongo(aula.inicio)}, {hora(aula.inicio)}</p>
              <p className="suave">{aula.minutos} minutos{aula.assunto && ` · ${aula.assunto}`}</p>
              <div className="form" style={{ gap: 8, marginTop: 14 }}>
                {aula.meet ? <BotaoChamada aula={aula} texto="Abrir chamada" /> : <button type="button" className="btn sol cheio" onClick={() => setModo('editar')}>Adicionar link do Meet</button>}
                <LinkAgenda aula={aula} turma={turma} className="btn cheio" />
                <div className="duplo" style={{ gap: 8, gridTemplateColumns: '1fr 1fr' }}>
                  <button type="button" className="btn claro" onClick={() => setModo('editar')}>Editar</button>
                  <button type="button" className="btn perigo" onClick={async () => { setEscolhida(null); if (await acoes.excluirAula(aula.id) !== false) avisar('Aula desmarcada.'); }}>Desmarcar</button>
                </div>
              </div>
            </section>
          )}
          {modo === 'ver' && !aula && <p className="suave">Toque em uma aula para abrir a chamada, mudar o horário ou desmarcar.</p>}
          {modo === 'ver' && <CartaoGoogle />}
        </div>
      </div>
    </>
  );
}
