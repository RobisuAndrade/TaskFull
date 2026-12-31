// O link de horários livres. Abre sem conta: a pessoa escolhe um horário e a professora confirma depois.
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useDados } from './lib/contexto.jsx';
import { useAgora } from './lib/agora.js';
import { diaMes, hora, inicioDoDia } from './lib/datas.js';
import { arrumarNome, arrumarTelefone, conferirTelefone, ERRO_TELEFONE, preciso } from './lib/campos.js';
import { lerTelefone, quandoAula } from './lib/folgas.js';
import { inicioDaChave, vagasDe, vagasLivres } from './lib/horarios.js';
import { SeloDia } from './ui/Dias.jsx';
import { useCorDoConvite } from './ui/FaixaConvite.jsx';
import { Campo, Carregando, Ficha, useEnvio } from './ui/Pecas.jsx';
import { Moldura } from './EntradaReal.jsx';

// Neste aparelho fica só o número do pedido, para a pessoa voltar ao link e ver a resposta.
const chave = (codigo) => `taskfull-horario-${codigo}`;
const lerMeu = (codigo) => { try { return JSON.parse(localStorage.getItem(chave(codigo))); } catch { return null; } };
const guardarMeu = (codigo, x) => { try { if (x) localStorage.setItem(chave(codigo), JSON.stringify(x)); else localStorage.removeItem(chave(codigo)); } catch { /* vale até fechar a página */ } };

function porDia(vagas) {
  const dias = new Map();
  for (const v of vagas) { const d = inicioDoDia(v.inicio); dias.set(d, [...(dias.get(d) ?? []), v]); }
  return [...dias];
}

function Escolher({ codigo, oferta, livres, aoPedir }) {
  const { e, fase, conta } = useDados();
  const [enviando, enviar] = useEnvio();
  const [vaga, setVaga] = useState(null);
  const [f, setF] = useState(() => ({ nome: oferta.nome ?? (fase === 'aluno' ? e.alunos.find((a) => a.id === e.alunoAtual)?.nome : null) ?? '', telefone: '', recado: '' }));
  const [erros, setErros] = useState({});
  const muda = (k) => (ev) => { setF({ ...f, [k]: ev.target.value }); setErros({}); };
  const escolhida = livres.find((v) => v.id === vaga);
  const mandar = (ev) => {
    ev.preventDefault();
    const x = {};
    const telefone = lerTelefone(f.telefone);
    if (!escolhida) x.vaga = vaga ? 'Esse horário acabou de sair da lista. Escolha outro.' : 'Escolha um horário.';
    if (!f.nome.trim()) x.nome = 'Escreva seu nome.';
    if (!oferta.para && !telefone) x.telefone = conferirTelefone(f.telefone) || ERRO_TELEFONE;
    setErros(x);
    if (Object.keys(x).length) return;
    enviar(async () => {
      const r = await conta.pedirHorario(codigo, vaga, { nome: arrumarNome(f.nome), telefone: telefone ?? '', recado: f.recado.trim() });
      if (r.erro) { setVaga(null); setErros({ vaga: r.erro }); } else aoPedir({ vaga, id: r.id });
    });
  };
  return (
    <form className="form" noValidate onSubmit={mandar}>
      {/* Enquanto envia, o horário já saiu da lista: congela o que está na tela. */}
      {enviando ? <p>Enviando o seu pedido…</p> : (
        <ul className="dias-livres">
          {porDia(livres).map(([dia, vagas]) => (
            <li key={dia}><fieldset>
              <legend><SeloDia dia={new Date(dia).getDay()} /> {diaMes(dia)}</legend>
              <div className="fichas">{vagas.map((v) => <Ficha key={v.id} tipo="radio" name="vaga" checked={vaga === v.id} onChange={() => { setVaga(v.id); setErros({}); }}><span className="numeros">{hora(v.inicio)}</span></Ficha>)}</div>
            </fieldset></li>
          ))}
        </ul>
      )}
      <p className="suave menor">Aula de {oferta.minutos} minutos. As horas estão no horário deste aparelho.</p>
      {!oferta.para && <Campo rotulo="Seu nome" autoComplete="name" maxLength={60} arrumar={arrumarNome} validar={preciso('Escreva seu nome.')} value={f.nome} erro={erros.nome} onChange={muda('nome')} />}
      {!oferta.para && <Campo rotulo="Seu WhatsApp" type="tel" autoComplete="tel" maxLength={60} arrumar={arrumarTelefone} validar={conferirTelefone} value={f.telefone} erro={erros.telefone} dica={`Só ${oferta.comoChamam} vê, para confirmar com você.`} onChange={muda('telefone')} />}
      <Campo rotulo="Recado (opcional)" filho="textarea" maxLength={300} value={f.recado} onChange={muda('recado')} />
      {escolhida && <p role="status">Você escolheu <b>{quandoAula(escolhida)}</b>.</p>}
      {erros.vaga && <p className="erro" role="alert">{erros.vaga}</p>}
      <button className="btn forte cheio" disabled={enviando}>{enviando ? 'Reservando o horário…' : 'Pedir este horário'}</button>
    </form>
  );
}

const PASSOS = [{ nome: 'Abrindo o link', pronto: true }, { nome: 'Buscando os horários livres', pronto: false }];

export function EscolherHorario() {
  const { fase, conta } = useDados();
  const { codigo } = useParams();
  const agora = useAgora();
  const [oferta, setOferta] = useState(undefined);
  const [falhou, setFalhou] = useState(false);
  const [meu, setMeu] = useState(() => lerMeu(codigo));
  useCorDoConvite(oferta);
  useEffect(() => { if (oferta) document.title = `Horários de ${oferta.comoChamam} · TaskFull`; }, [oferta?.comoChamam]);
  useEffect(() => conta.ouvirHorarios(codigo, (h, erro) => { setOferta(h); setFalhou(Boolean(erro)); }), [codigo, conta]);

  if (falhou) return <Moldura faixa={<h1>Não consegui abrir o link</h1>}><p>Confira a internet e recarregue a página.</p></Moldura>;
  if (oferta === undefined) return <Carregando passos={PASSOS} />;
  if (!oferta) return <Moldura faixa={<h1>Este link não vale mais</h1>}><p>Peça um link novo para quem dá a aula.</p></Moldura>;

  const livres = vagasLivres(oferta, agora);
  // O link de um aluno só serve para uma escolha, mesmo se ele abrir em outro aparelho.
  const pedida = vagasDe(oferta).find((v) => v.tomada && (oferta.para ? true : v.id === meu?.vaga && v.tomada === meu.id));
  const tela = (titulo, texto, corpo) => <Moldura espaco={oferta.espaco} faixa={<><h1>{titulo}</h1><p style={{ marginTop: 10 }}>{texto}</p></>}>{corpo}</Moldura>;
  if (pedida) {
    return tela(pedida.confirmada ? 'Aula confirmada' : 'Pedido enviado', <>{quandoAula(pedida).replace(/^./, (c) => c.toUpperCase())}, com {oferta.comoChamam}.</>, pedida.confirmada
      ? <p>Está marcado. Se precisar mudar, fale com {oferta.comoChamam}.</p>
      : <p>O horário ficou reservado para você. {oferta.comoChamam} ainda vai confirmar. Você pode abrir este link de novo para ver a resposta.</p>);
  }
  const recusado = meu && inicioDaChave(meu.vaga) > agora;
  return tela(oferta.nome ? `Oi, ${oferta.nome.split(' ')[0]}!` : 'Escolha um horário', <>Estes são os horários livres de {oferta.comoChamam}.</>, (
    <>
      {fase === 'professor' && <p className="recado" style={{ marginBottom: 18 }}>É assim que o aluno vê o seu link. Se você pedir um horário aqui, o pedido vale de verdade.</p>}
      {recusado && <p className="recado" style={{ marginBottom: 18 }}>O horário que você pediu, {quandoAula({ inicio: inicioDaChave(meu.vaga) })}, não deu certo. Escolha outro.</p>}
      {oferta.recado && <p className="texto-longo" style={{ marginBottom: 18 }}>{oferta.recado}</p>}
      {livres.length ? <Escolher codigo={codigo} oferta={oferta} livres={livres} aoPedir={(x) => { guardarMeu(codigo, x); setMeu(x); }} />
        : <p>Todos os horários já foram escolhidos. Fale com {oferta.comoChamam} para combinar outro.</p>}
      {fase === 'professor' && <Link className="link" to="/professor/agenda/horarios">Voltar para os meus horários</Link>}
    </>
  ));
}
