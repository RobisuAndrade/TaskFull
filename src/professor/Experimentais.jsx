import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, MessageCircle, Pencil, X } from 'lucide-react';
import { useDados } from '../lib/contexto.jsx';
import { useEtapa } from '../lib/voltar.jsx';
import { arquivados, experimentais, mensagemExperimental } from '../lib/experimental.js';
import { arrumarMeet, arrumarNome, arrumarTelefone, conferirMeet, conferirTelefone, ERRO_MEET, preciso } from '../lib/campos.js';
import { lerTelefone, linkWhats, mostrarTelefone, pegaAula } from '../lib/folgas.js';
import { mudarPara, noMesmoHorario } from '../lib/grade.js';
import { linkMeet } from '../lib/links.js';
import { deCampos, diaLongo, hora, inicioDaSemana, paraCampoData, quando, somaDias } from '../lib/datas.js';
import { Avatar, Campo, Selo, Topo, Vazio, useEnvio } from '../ui/Pecas.jsx';
import { enderecoDoSite } from '../ui/CopiarLink.jsx';
import { LinkDoAluno } from './Acesso.jsx';
import { AbasAlunos } from './Alunos.jsx';
import { useConfirmarMudanca } from './Mudanca.jsx';

// Um toque só em cada um: os dois têm volta.
export function DecidirExperimental({ ficha, aoDecidir }) {
  const { acoes, avisar } = useDados();
  const [enviando, enviar] = useEnvio();
  const decidir = (vai) => enviar(async () => {
    if (await (vai ? acoes.marcarExperimental(ficha.id, false) : acoes.excluirAluno(ficha.id)) === false) return;
    if (aoDecidir) aoDecidir(vai);
    else avisar(vai ? `${ficha.nome} agora está em Alunos, com o mesmo link.` : `${ficha.nome} foi para os arquivados, em Experimentais.`);
  });
  return (
    <div className="decidir" role="group" aria-label={`${ficha.nome} vai continuar?`}>
      <button type="button" className="btn vai" disabled={enviando} onClick={() => decidir(true)}><Check size={20} aria-hidden="true" />Vai ser aluno</button>
      <button type="button" className="btn perigo" disabled={enviando} onClick={() => decidir(false)}><X size={20} aria-hidden="true" />Não vai</button>
    </div>
  );
}

function NovaExperimental({ inicio, aoFechar }) {
  const { e, acoes, avisar, google } = useDados();
  const [enviando, enviar] = useEnvio();
  const [erros, setErros] = useState({});
  const [f, setF] = useState({ nome: '', telefone: '', data: paraCampoData(inicio ?? somaDias(Date.now(), 1)), horario: inicio ? hora(inicio) : '19:00', minutos: '60', meet: '' });
  const muda = (k) => (ev) => { setF({ ...f, [k]: ev.target.value }); setErros({}); };
  const aula = f.data && f.horario ? { id: null, inicio: deCampos(f.data, f.horario), minutos: Number(f.minutos) } : null;
  const ocupado = aula && noMesmoHorario(e, aula).aulas[0];
  const fora = aula && e.folgas.some((x) => pegaAula(x, aula));
  const salvar = (ev) => {
    ev.preventDefault();
    const x = {};
    const meet = linkMeet(f.meet);
    if (!f.nome.trim()) x.nome = 'Escreva o nome da pessoa.';
    if (conferirTelefone(f.telefone)) x.telefone = conferirTelefone(f.telefone);
    if (!f.data) x.data = 'Escolha o dia.';
    if (!f.horario) x.horario = 'Escolha o horário.';
    if (f.meet.trim() && !meet) x.meet = ERRO_MEET;
    setErros(x);
    if (Object.keys(x).length) return;
    enviar(async () => {
      const id = await acoes.cadastrarAluno({ nome: arrumarNome(f.nome), grupo: null, experimental: true });
      if (!id) return;
      if (f.telefone.trim()) await acoes.salvarContato(id, { telefone: lerTelefone(f.telefone), email: '' });
      const ok = await acoes.salvarAulas([{ turmaId: id, inicio: aula.inicio, minutos: aula.minutos, assunto: '', meet: meet ?? '' }], { confirmar: true });
      aoFechar();
      avisar(ok === false ? 'A pessoa entrou na lista, mas a aula não foi marcada. Abra o nome dela e marque de novo.' : 'Aula experimental marcada. Agora mande o convite.');
    });
  };
  return (
    <form className="cartao form" style={{ marginBottom: 28 }} noValidate onSubmit={salvar}>
      <h2>Nova aula experimental</h2>
      <div className="duplo">
        <Campo rotulo="Nome da pessoa" autoFocus maxLength={60} arrumar={arrumarNome} validar={preciso('Escreva o nome da pessoa.')} value={f.nome} erro={erros.nome} onChange={muda('nome')} />
        <Campo rotulo="WhatsApp (opcional)" type="tel" maxLength={60} arrumar={arrumarTelefone} validar={conferirTelefone} dica="Com o DDD, para mandar o convite. Só você vê." value={f.telefone} erro={erros.telefone} onChange={muda('telefone')} />
      </div>
      <div className="duplo">
        <Campo rotulo="Dia" type="date" value={f.data} erro={erros.data} onChange={muda('data')} />
        <Campo rotulo="Horário" type="time" value={f.horario} erro={erros.horario} onChange={muda('horario')} />
        <Campo rotulo="Duração" filho="select" value={f.minutos} onChange={muda('minutos')}>{[30, 45, 60, 90, 120].map((m) => <option key={m} value={m}>{m} minutos</option>)}</Campo>
      </div>
      <Campo rotulo="Link do Meet (opcional)" inputMode="url" arrumar={arrumarMeet} validar={conferirMeet} value={f.meet} erro={erros.meet} dica={google?.conectada ? 'Deixe vazio: o Google cria o link em alguns segundos, e ele vai na mensagem do convite.' : 'Se colocar, ele já vai na mensagem do convite.'} onChange={muda('meet')} />
      {(ocupado || fora) && <p className="recado">{ocupado ? `Você já tem aula nesse horário, com ${e.turmas.find((t) => t.id === ocupado.turmaId)?.nome}.` : 'Você marcou que não vai dar aula nesse horário.'} Se salvar, a aula experimental fica marcada mesmo assim.</p>}
      <div className="fichas"><button className="btn forte" disabled={enviando}>{enviando ? 'Marcando a aula…' : 'Marcar aula experimental'}</button><button type="button" className="btn" onClick={aoFechar}>Cancelar</button></div>
    </form>
  );
}

const SELOS = { decidir: ['sol', 'Falta decidir'], marcada: ['', 'Aula marcada'], semAula: ['', 'Sem aula marcada'] };

function Pendente({ ficha, aula, fase, aoDecidir, aoMudar }) {
  const { e } = useDados();
  const telefone = e.contatos[ficha.id]?.telefone;
  const [cor, rotulo] = SELOS[fase];
  const texto = mensagemExperimental({ nome: ficha.nome, professor: e.ajustes.comoChamam, aula: fase === 'marcada' && aula, meet: linkMeet(aula?.meet), link: `${enderecoDoSite}/acesso/${ficha.codigo}` });
  return (
    <li className="cartao experimental">
      <div className="linha-titulo"><h3><Link to={`/professor/alunos/${ficha.id}`}>{ficha.nome}</Link></h3><Selo cor={cor}>{rotulo}</Selo></div>
      <div>
        {aula ? <p>{fase === 'decidir' && 'A aula foi: '}<button type="button" className="mudar-data" title="Mudar dia e horário" onClick={() => aoMudar(aula)}>{diaLongo(aula.inicio)}, {hora(aula.inicio)}<Pencil size={16} aria-hidden="true" /><span className="so-leitor">, mudar dia e horário</span></button></p>
          : <p>Abra o nome para marcar a aula.</p>}
        {telefone && <p className="suave menor numeros">{mostrarTelefone(telefone)}</p>}
        {aula && <Link className="link menor" to="/professor/agenda" state={{ etapas: { agenda: { semana: inicioDaSemana(aula.inicio), escolhida: aula.id, modo: 'ver' } } }}>Ver na agenda</Link>}
      </div>
      {fase !== 'decidir' && (
        <div className="fichas">
          <a className="btn" href={linkWhats(telefone, texto)} target="_blank" rel="noopener noreferrer"><MessageCircle size={18} aria-hidden="true" />Convite no WhatsApp</a>
          <LinkDoAluno ficha={ficha} className="btn claro" />
        </div>
      )}
      <DecidirExperimental ficha={ficha} aoDecidir={aoDecidir} />
    </li>
  );
}

// Fica no alto da lista até a próxima decisão, para desfazer um toque errado.
function Decidido({ id, nome, vai, aoDesfazer }) {
  const { acoes } = useDados();
  const [enviando, enviar] = useEnvio();
  const desfazer = () => enviar(async () => { if (await (vai ? acoes.marcarExperimental(id, true) : acoes.restaurarAluno(id)) !== false) aoDesfazer(); });
  return (
    <div className="recado sem-nome" role="status">
      <p>{vai ? <><b>{nome}</b> agora está em Alunos. O link e a senha continuam os mesmos.</> : <><b>{nome}</b> foi para os arquivados. O link parou de funcionar e a aula saiu da agenda.</>}</p>
      <div className="fichas">
        {vai && <Link className="btn forte" to={`/professor/alunos/${id}`}>Marcar as próximas aulas</Link>}
        <button type="button" className="btn claro" disabled={enviando} onClick={desfazer}>Desfazer</button>
      </div>
    </div>
  );
}

export function Experimentais() {
  const { e, acoes, avisar } = useDados();
  const [novo, etapa] = useEtapa('novo', false);
  const [feito, setFeito] = useState(null);
  const [enviando, enviar] = useEnvio();
  const { janela, perguntar } = useConfirmarMudanca();
  const mudar = async (aula) => {
    const certo = await perguntar(aula);
    if (!certo || await acoes.mudarAula(aula.id, mudarPara(aula, certo)) === false) return;
    avisar(`Aula mudada para ${diaLongo(certo.inicio).toLowerCase()}, ${hora(certo.inicio)}. O convite no WhatsApp já vai com o horário novo.`);
  };
  const lista = experimentais(e);
  const guardados = arquivados(e);
  return (
    <>
      {janela}
      <Topo titulo="Aulas experimentais">{!novo && <button type="button" className="btn forte" onClick={() => etapa.abrir()}>Nova experimental</button>}</Topo>
      <AbasAlunos aba="experimentais" />
      {novo && <NovaExperimental inicio={typeof novo === 'number' ? novo : null} aoFechar={etapa.fechar} />}
      {feito && <Decidido key={`${feito.id}-${feito.vai}`} {...feito} aoDesfazer={() => setFeito(null)} />}
      {lista.length ? (
        <section className="bloco">
          <h2>Pendentes</h2>
          <ul className="grade experimentais">{lista.map((x) => <Pendente key={x.ficha.id} {...x} aoMudar={mudar} aoDecidir={(vai) => setFeito({ id: x.ficha.id, nome: x.ficha.nome, vai })} />)}</ul>
        </section>
      ) : !novo && <Vazio titulo="Nenhuma aula experimental pendente">Marque uma para quem quer conhecer a sua aula. Depois é só dizer se a pessoa vai ser aluno ou não.</Vazio>}
      {guardados.length > 0 && (
        <section className="bloco" style={{ marginTop: 32 }}>
          <h2>Arquivados</h2>
          <ul className="lista">
            {guardados.map((t) => (
              <li key={t.id}>
                <Avatar nome={t.nome} />
                <div className="meio"><b>{t.nome}</b><span className="suave menor">{[`Arquivado ${quando(t.excluidaEm)}`, e.contatos[t.id]?.telefone && mostrarTelefone(e.contatos[t.id].telefone)].filter(Boolean).join(' · ')}</span></div>
                <button type="button" className="btn" disabled={enviando} aria-label={`Trazer ${t.nome} de volta`} onClick={() => enviar(async () => { if (await acoes.restaurarAluno(t.id) === false) return; if (feito?.id === t.id) setFeito(null); avisar(`${t.nome} voltou para os pendentes, com o mesmo link.`); })}>Trazer de volta</button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
