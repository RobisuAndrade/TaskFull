// Compartilhar horários livres: a professora escolhe quais oferece, manda o link e confirma quem pediu.
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Copy } from 'lucide-react';
import { useDados } from '../lib/contexto.jsx';
import { useAgora } from '../lib/agora.js';
import { useEtapa } from '../lib/voltar.jsx';
import { fichasDe } from '../lib/consultas.js';
import { deCampos, diaLongo, diaMes, hora, inicioDaSemana, inicioDoDia, nomeDia, paraCampoData, quando, somaDias } from '../lib/datas.js';
import { arrumarMeet, conferirMeet, ERRO_MEET } from '../lib/campos.js';
import { linkWhats, mostrarTelefone } from '../lib/folgas.js';
import { noMesmoHorario } from '../lib/grade.js';
import { linkMeet } from '../lib/links.js';
import { MAXIMO_HORARIOS, mensagemConfirmada, mensagemHorarios, mensagemRecusada, opcoesDoDia, pedidosDe, quemPediu, recusaHorario, semChoque, vagasDe, vagasLivres } from '../lib/horarios.js';
import { planejarAulas, SEM_REPETIR } from '../lib/repetir.js';
import { enderecoDoSite } from '../ui/CopiarLink.jsx';
import { IconeWhats } from '../ui/IconeWhats.jsx';
import { SeloDia } from '../ui/Dias.jsx';
import { Campo, Confirmar, Ficha, OpcoesTurma, Selo, Topo, Vazio, useEnvio } from '../ui/Pecas.jsx';
import { diasDaSemana, NavegarSemana } from './Agenda.jsx';
import { Repetir } from './Repetir.jsx';

const DURACOES = [30, 45, 60, 90, 120];
const linkDe = (codigo) => `${enderecoDoSite}/horarios/${codigo}`;
const quantos = (n) => (n === 1 ? '1 horário' : `${n} horários`);
const Whats = ({ telefone, texto, children, className = 'btn whats' }) => <a className={className} href={linkWhats(telefone, texto)} target="_blank" rel="noopener noreferrer"><IconeWhats />{children}</a>;

// oferta: o link que está sendo mudado. Sem ela, é um link novo.
function FormHorarios({ oferta, aoFechar, aoSalvar }) {
  const { e, acoes, avisar } = useDados();
  const agora = useAgora();
  const [enviando, enviar] = useEnvio();
  const [antes] = useState(() => vagasLivres(oferta).map((v) => v.inicio));
  const [f, setF] = useState({ para: '', minutos: String(oferta?.minutos ?? 60), de: '08:00', ate: '20:00', recado: oferta?.recado ?? '' });
  const [escolhidos, setEscolhidos] = useState(antes);
  const [semana, setSemana] = useState(inicioDaSemana(Date.now()));
  const [outro, setOutro] = useState({ data: '', horario: '' });
  const [erros, setErros] = useState({});
  const minutos = Number(f.minutos);
  const muda = (k) => (ev) => { setF({ ...f, [k]: ev.target.value }); setErros({}); };
  const poe = (lista) => { setEscolhidos(lista); setErros({}); };
  const alunos = fichasDe(e);
  const dias = diasDaSemana(semana).filter((d) => d >= inicioDoDia(agora));
  const mudarDuracao = (ev) => {
    const ficam = semChoque(e, escolhidos, Number(ev.target.value));
    const saem = escolhidos.length - ficam.length;
    setF({ ...f, minutos: ev.target.value });
    poe(ficam);
    if (saem) avisar(`${quantos(saem)} ${saem === 1 ? 'saiu' : 'saíram'} da escolha, porque não ${saem === 1 ? 'cabe' : 'cabem'} mais com essa duração.`);
  };
  const adicionar = () => {
    if (!outro.data || !outro.horario) return setErros({ outro: 'Escolha o dia e o horário.' });
    const t = deCampos(outro.data, outro.horario);
    const recusa = recusaHorario(e, t, minutos, escolhidos);
    if (recusa) return setErros({ outro: recusa });
    poe([...escolhidos, t]);
    setSemana(inicioDaSemana(t));
    setOutro({ ...outro, horario: '' });
  };
  const salvar = (ev) => {
    ev.preventDefault();
    // Enquanto o formulário estava aberto, um horário pode ter passado ou sido pedido.
    const valem = semChoque(e, escolhidos, minutos).filter((t) => t > Date.now());
    if (!valem.length) return setErros({ geral: 'Escolha pelo menos um horário.' });
    if (valem.length > MAXIMO_HORARIOS) return setErros({ geral: `Escolha até ${MAXIMO_HORARIOS} horários por link.` });
    enviar(async () => {
      const recado = f.recado.trim();
      const ok = oferta
        ? await acoes.mudarHorarios(oferta.codigo, { recado, por: valem.filter((t) => !antes.includes(t)), tirar: antes.filter((t) => !valem.includes(t)) })
        : await acoes.criarHorarios({ para: f.para || null, nome: alunos.find((t) => t.id === f.para)?.nome, minutos, recado, inicios: valem });
      if (ok === false) return;
      avisar(oferta ? 'Horários atualizados. O link continua o mesmo.' : 'Link pronto. Agora mande para o aluno.');
      aoSalvar(oferta ? oferta.codigo : ok);
    });
  };
  return (
    <form className="cartao form oferecer" noValidate onSubmit={salvar}>
      <h2>{oferta ? 'Mudar horários do link' : 'Escolha os horários que quer oferecer'}</h2>
      {!oferta && (
        <div className="duplo">
          <Campo rotulo="Para quem" filho="select" value={f.para} dica={f.para ? 'O link já abre com o nome do aluno.' : 'Quem abrir escreve o nome e o WhatsApp.'} onChange={muda('para')}>
            <option value="">Qualquer pessoa com o link</option>
            <OpcoesTurma turmas={alunos} />
          </Campo>
          <Campo rotulo="Duração da aula" filho="select" value={f.minutos} onChange={mudarDuracao}>{DURACOES.map((m) => <option key={m} value={m}>{m} minutos</option>)}</Campo>
        </div>
      )}
      <div className="duplo">
        <Campo rotulo="Mostrar horas a partir de" type="time" value={f.de} onChange={muda('de')} />
        <Campo rotulo="Até" type="time" value={f.ate} erro={f.de && f.ate && f.de >= f.ate ? 'Precisa ser depois da primeira hora.' : undefined} onChange={muda('ate')} />
      </div>
      <div>
        <NavegarSemana inicio={semana} aoMudar={(t) => setSemana(Math.max(t, inicioDaSemana(Date.now())))} />
        <p className="suave menor">Toque nos horários que quer oferecer. Os que já têm aula, folga ou pedido não aparecem. Dá para escolher em várias semanas.</p>
        <ul className="dias-livres">
          {dias.map((dia) => {
            const opcoes = opcoesDoDia(e, { dia, de: f.de, ate: f.ate, minutos, escolhidos }, agora);
            const todos = opcoes.length > 0 && opcoes.every((t) => escolhidos.includes(t));
            const fora = escolhidos.filter((t) => !opcoes.includes(t));
            return (
              <li key={dia}>
                <fieldset>
                  <legend><SeloDia dia={new Date(dia).getDay()} /> {diaMes(dia)}</legend>
                  {opcoes.length ? (
                    <div className="fichas">
                      {opcoes.map((t) => <Ficha key={t} checked={escolhidos.includes(t)} onChange={() => poe(escolhidos.includes(t) ? escolhidos.filter((x) => x !== t) : [...escolhidos, t])}><span className="numeros">{hora(t)}</span></Ficha>)}
                      <button type="button" className="link" aria-label={`${todos ? 'Limpar' : 'Marcar'} todos os horários de ${nomeDia(dia).toLowerCase()}`} onClick={() => poe(todos ? fora : [...fora, ...opcoes])}>{todos ? 'Limpar o dia' : 'Marcar todos'}</button>
                    </div>
                  ) : <p className="suave menor">Sem horário livre neste dia.</p>}
                </fieldset>
              </li>
            );
          })}
        </ul>
      </div>
      <fieldset>
        <legend>Falta algum horário, como 19:20?</legend>
        <div className="outro-horario">
          <Campo rotulo="Dia" type="date" min={paraCampoData(agora)} value={outro.data} onChange={(ev) => { setOutro({ ...outro, data: ev.target.value }); setErros({}); }} />
          <Campo rotulo="Horário" type="time" value={outro.horario} onChange={(ev) => { setOutro({ ...outro, horario: ev.target.value }); setErros({}); }} />
          <button type="button" className="btn" onClick={adicionar}>Adicionar</button>
        </div>
        {erros.outro && <p className="erro" role="alert">{erros.outro}</p>}
      </fieldset>
      <Campo rotulo="Recado (opcional)" filho="textarea" maxLength={300} value={f.recado} dica="Aparece no alto do link. Por exemplo: a aula é pelo Google Meet." onChange={muda('recado')} />
      <p role="status"><b>{escolhidos.length ? `${quantos(escolhidos.length)} ${escolhidos.length === 1 ? 'escolhido' : 'escolhidos'}` : 'Nenhum horário escolhido ainda'}</b></p>
      {erros.geral && <p className="erro" role="alert">{erros.geral}</p>}
      <div className="fichas"><button className="btn forte" disabled={enviando}>{oferta ? 'Salvar horários' : 'Criar link'}</button><button type="button" className="btn" onClick={aoFechar}>Cancelar</button></div>
    </form>
  );
}

const NOVA_EXPERIMENTAL = '+experimental';
const NOVO_ALUNO = '+aluno';

function FormConfirmar({ pedido, aoFechar, aoConfirmar }) {
  const { e, acoes, avisar, google } = useDados();
  const [enviando, enviar] = useEnvio();
  const [quem, setQuem] = useState(() => quemPediu(e, pedido) ?? NOVA_EXPERIMENTAL);
  const [f, setF] = useState({ meet: '', ...SEM_REPETIR });
  const [erros, setErros] = useState({});
  const poe = (d) => { setF((x) => ({ ...x, ...d })); setErros({}); };
  const plano = planejarAulas({ ...f, data: paraCampoData(pedido.inicio), horario: hora(pedido.inicio), minutos: pedido.minutos }, e.folgas);
  const novo = quem.startsWith('+');
  const salvar = (ev) => {
    ev.preventDefault();
    const meet = linkMeet(f.meet);
    const x = {};
    if (f.meet.trim() && !meet) x.meet = ERRO_MEET;
    if (plano.erro) x.repetir = plano.erro;
    setErros(x);
    if (Object.keys(x).length) return;
    enviar(async () => {
      const id = novo ? await acoes.cadastrarAluno({ nome: pedido.nome, grupo: null, experimental: quem === NOVA_EXPERIMENTAL }) : quem;
      if (!id) return;
      if (novo && pedido.telefone) await acoes.salvarContato(id, { telefone: pedido.telefone, email: '' });
      const ok = await acoes.salvarAulas(plano.inicios.map((inicio) => ({ turmaId: id, inicio, minutos: pedido.minutos, assunto: '', meet: meet ?? '' })), { confirmar: true });
      // A pessoa já entrou na lista: na segunda tentativa, não cria outra.
      if (ok === false) { setQuem(id); return; }
      if (await acoes.responderPedido(pedido, true) === false) avisar('A aula foi marcada, mas o pedido continua na lista. Recarregue a página.');
      aoConfirmar({ tipo: 'sim', turmaId: id, nome: pedido.nome, telefone: pedido.telefone || e.contatos[id]?.telefone, aula: { inicio: plano.inicios[0], minutos: pedido.minutos }, quantas: plano.inicios.length, meet });
    });
  };
  return (
    <form className="form" noValidate onSubmit={salvar}>
      <Campo rotulo="Quem é" filho="select" value={quem} dica={novo ? 'O site cria o link dessa pessoa e já marca a aula.' : undefined} onChange={(ev) => setQuem(ev.target.value)}>
        <optgroup label="Pessoa nova"><option value={NOVA_EXPERIMENTAL}>{pedido.nome}: aula experimental</option><option value={NOVO_ALUNO}>{pedido.nome}: já é aluno</option></optgroup>
        <OpcoesTurma turmas={e.turmas} />
      </Campo>
      <Campo rotulo="Link do Meet (opcional)" inputMode="url" arrumar={arrumarMeet} validar={conferirMeet} value={f.meet} erro={erros.meet} dica={google?.conectada ? 'Deixe vazio: o Google cria o link sozinho.' : undefined} onChange={(ev) => poe({ meet: ev.target.value })} />
      <Repetir f={f} poe={poe} plano={plano} erro={erros.repetir} />
      <div className="fichas"><button className="btn forte" disabled={enviando}>{enviando ? 'Marcando a aula…' : 'Confirmar aula'}</button><button type="button" className="btn claro" onClick={aoFechar}>Cancelar</button></div>
    </form>
  );
}

function Pedido({ pedido, aoResponder }) {
  const { e, acoes } = useDados();
  const [aberto, etapa] = useEtapa(`pedido-${pedido.id}`, false);
  const [enviando, enviar] = useEnvio();
  const passou = pedido.inicio < Date.now();
  const ocupado = noMesmoHorario(e, { id: null, ...pedido });
  const com = ocupado.aulas[0] && e.turmas.find((t) => t.id === ocupado.aulas[0].turmaId)?.nome;
  const recusar = () => enviar(async () => {
    if (await acoes.responderPedido(pedido, false) === false) return;
    aoResponder({ tipo: 'nao', nome: pedido.nome, telefone: pedido.telefone || e.contatos[pedido.para]?.telefone, inicio: pedido.inicio, codigo: pedido.codigo });
  });
  return (
    <li className="cartao form pedido-horario">
      <div>
        <div className="linha-titulo"><h3>{pedido.nome}</h3><Selo cor="sol">{passou ? 'Já passou' : 'Espera você'}</Selo></div>
        <p><b>{diaLongo(pedido.inicio)}, {hora(pedido.inicio)}</b> · {pedido.minutos} minutos</p>
        <p className="suave menor">{[pedido.telefone && mostrarTelefone(pedido.telefone), `Pediu ${quando(pedido.em)}`].filter(Boolean).join(' · ')}</p>
        {pedido.recado && <p className="texto-longo" style={{ marginTop: 8 }}>“{pedido.recado}”</p>}
      </div>
      {!passou && (com || ocupado.folgas.length > 0) && <p className="recado">{com ? `Você já tem aula nesse horário, com ${com}.` : 'Você marcou que não vai dar aula nesse horário.'} Se confirmar, esta aula fica marcada mesmo assim.</p>}
      {aberto ? <FormConfirmar pedido={pedido} aoFechar={etapa.fechar} aoConfirmar={(x) => { etapa.trocar(undefined); aoResponder(x); }} /> : (
        <div className="fichas">
          {!passou && <button type="button" className="btn vai" onClick={() => etapa.abrir()}>Confirmar</button>}
          <Confirmar rotulo={passou ? 'Tirar da lista' : 'Recusar'} disabled={enviando} sim={passou ? 'Tirar' : 'Recusar pedido'} pergunta={passou ? 'Tirar este pedido da lista?' : 'Recusar? O horário volta a aparecer no link. Para ele não voltar, tire em “Mudar horários”.'} aoConfirmar={recusar} />
          {pedido.telefone && <Whats telefone={pedido.telefone} texto="">Conversar</Whats>}
        </div>
      )}
    </li>
  );
}

// Fica no alto depois da resposta, com a mensagem pronta: o site não avisa a pessoa sozinho.
function Respondido({ feito, aoFechar }) {
  const { e } = useDados();
  const caixa = useRef();
  useEffect(() => { caixa.current?.scrollIntoView({ block: 'nearest' }); }, []);
  const professor = e.ajustes.comoChamam;
  const turma = e.turmas.find((t) => t.id === feito.turmaId);
  const sim = feito.tipo === 'sim';
  const texto = sim
    ? mensagemConfirmada({ ...feito, professor, link: turma?.individual && !turma.entrou ? `${enderecoDoSite}/acesso/${turma.codigo}` : null })
    : mensagemRecusada({ ...feito, professor, link: linkDe(feito.codigo) });
  return (
    <div className="recado sem-nome" role="status" ref={caixa}>
      <p>{sim ? <><b>Aula marcada com {turma?.nome ?? feito.nome}.</b> {diaLongo(feito.aula.inicio)}, {hora(feito.aula.inicio)}{feito.quantas > 1 && `, e mais ${feito.quantas - 1} nas semanas seguintes`}. Avise a pessoa.</> : <><b>Pedido de {feito.nome} recusado.</b> Avise para a pessoa escolher outro horário.</>}</p>
      <div className="fichas">
        <Whats telefone={feito.telefone} texto={texto}>Avisar no WhatsApp</Whats>
        {sim && <Link className="btn claro" to="/professor/agenda" state={{ etapas: { agenda: { semana: inicioDaSemana(feito.aula.inicio), modo: 'ver' } } }}>Ver na agenda</Link>}
        <button type="button" className="btn claro" onClick={aoFechar}>Fechar</button>
      </div>
    </div>
  );
}

function Oferta({ oferta, recem, aoMudar }) {
  const { e, acoes, avisar } = useDados();
  const agora = useAgora();
  const caixa = useRef();
  const [enviando, enviar] = useEnvio();
  useEffect(() => { if (recem) caixa.current?.scrollIntoView({ block: 'center' }); }, [recem]);
  const livres = vagasLivres(oferta, agora);
  const confirmadas = vagasDe(oferta).filter((v) => v.confirmada).length;
  const pedidos = Object.keys(oferta.pedidos).length;
  const nome = oferta.para && (e.turmas.find((t) => t.id === oferta.para)?.nome ?? oferta.nome);
  const link = linkDe(oferta.codigo);
  const copiar = async () => {
    try { await navigator.clipboard.writeText(link); avisar('Link copiado.'); }
    catch { caixa.current?.querySelector('input').select(); avisar('Não consegui copiar sozinho. O link está selecionado: copie por aí.'); }
  };
  return (
    <li className={`cartao form oferta ${recem ? 'recem' : ''}`} ref={caixa}>
      <div>
        <div className="linha-titulo"><h3>{nome ? `Para ${nome}` : 'Para qualquer pessoa com o link'}</h3>{!livres.length && <Selo>Sem horário livre</Selo>}</div>
        <p className="suave menor">{[`Aula de ${oferta.minutos} minutos`, `criado ${quando(oferta.criadoEm)}`, confirmadas && `${confirmadas} ${confirmadas === 1 ? 'confirmado' : 'confirmados'}`, pedidos && `${pedidos} esperando você`].filter(Boolean).join(' · ')}</p>
        {livres.length > 0 && <p style={{ marginTop: 8 }}><b>{quantos(livres.length)} {livres.length === 1 ? 'livre' : 'livres'}:</b> {livres.slice(0, 4).map((v) => `${nomeDia(v.inicio).toLowerCase()}, ${diaMes(v.inicio)}, ${hora(v.inicio)}`).join('; ')}{livres.length > 4 && ` e mais ${livres.length - 4}`}.</p>}
      </div>
      {livres.length > 0 && (
        <div className="link-e-copiar">
          <Campo rotulo="Link dos horários" readOnly value={link} onFocus={(ev) => ev.target.select()} />
          <button type="button" className="btn" onClick={copiar}><Copy size={18} aria-hidden="true" />Copiar</button>
        </div>
      )}
      <div className="fichas">
        {livres.length > 0 && <Whats telefone={e.contatos[oferta.para]?.telefone} texto={mensagemHorarios({ nome, professor: e.ajustes.comoChamam, link })}>Enviar por WhatsApp</Whats>}
        <button type="button" className="btn claro" onClick={aoMudar}>Mudar horários</button>
        <Confirmar rotulo="Encerrar link" disabled={enviando} sim="Encerrar" pergunta={`Encerrar este link? Quem abrir não vê mais nada.${pedidos ? ' O pedido que espera a sua resposta também some.' : ''} As aulas já marcadas continuam.`} aoConfirmar={() => enviar(async () => { if (await acoes.encerrarHorarios(oferta.codigo) !== false) avisar('Link encerrado.'); })} />
      </div>
    </li>
  );
}

export function Horarios() {
  const { e } = useDados();
  const [aberto, etapa] = useEtapa('horarios', null); // 'novo' ou o código do link que está sendo mudado
  const [feito, setFeito] = useState(null);
  const [recem, setRecem] = useState(null);
  const pedidos = pedidosDe(e);
  const mudando = aberto && e.horarios.find((h) => h.codigo === aberto);
  if (aberto === 'novo' || mudando) {
    return (
      <>
        <Topo titulo="Compartilhar horários" voltar="/professor/agenda" />
        <FormHorarios key={aberto} oferta={mudando || null} aoFechar={etapa.fechar} aoSalvar={(codigo) => { setRecem(codigo); etapa.fechar(); }} />
      </>
    );
  }
  return (
    <>
      <Topo titulo="Compartilhar horários" voltar="/professor/agenda" sub="O aluno abre o link, vê quando você pode e escolhe um horário."><button type="button" className="btn forte" onClick={() => etapa.abrir('novo')}>Escolher horários</button></Topo>
      {feito && <Respondido key={`${feito.nome}-${feito.tipo}-${feito.inicio ?? feito.aula.inicio}`} feito={feito} aoFechar={() => setFeito(null)} />}
      {pedidos.length > 0 && <section className="bloco"><h2>Pedidos para confirmar</h2><ul className="grade experimentais">{pedidos.map((p) => <Pedido key={p.id} pedido={p} aoResponder={setFeito} />)}</ul></section>}
      {e.horarios.length > 0 ? <section className="bloco"><h2>Links criados</h2><ul className="grade ofertas">{e.horarios.map((h) => <Oferta key={h.codigo} oferta={h} recem={h.codigo === recem} aoMudar={() => etapa.abrir(h.codigo)} />)}</ul></section>
        : <Vazio titulo="Nenhum link de horários ainda">Escolha os horários que quer oferecer. O site cria um link, e quem abrir vê só esses horários, sem saber dos seus outros alunos.</Vazio>}
    </>
  );
}
