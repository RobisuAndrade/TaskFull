// Depois de mudar uma aula de dia, de hora ou de duração: conferir, desfazer e avisar os alunos.
import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useDados } from '../lib/contexto.jsx';
import { alunosDa } from '../lib/consultas.js';
import { seguidas } from '../lib/agenda.js';
import { useJanela } from '../lib/voltar.jsx';
import { deCampos, diaLongo, hora, paraCampoData } from '../lib/datas.js';
import { mensagemMudanca, TIPOS_FOLGA } from '../lib/folgas.js';
import { desfazerMudanca, fimDa, noMesmoHorario, tempo } from '../lib/grade.js';
import { Campo, useEnvio } from '../ui/Pecas.jsx';
import { Avisar } from './Folgas.jsx';

const oQueHaJunto = (e, aula) => {
  const junto = noMesmoHorario(e, aula);
  return [...junto.aulas.map((a) => `a aula de ${e.turmas.find((t) => t.id === a.turmaId)?.nome}`), ...junto.folgas.map((f) => TIPOS_FOLGA[f.tipo].nome.toLowerCase())];
};
const dia = (t) => `${diaLongo(t)}, ${hora(t)}`;
export const duracoes = (aula) => [...new Set([30, 45, 60, 90, 120, ...(aula ? [aula.minutos] : [])])].sort((a, b) => a - b);
const completo = (a) => `${diaLongo(a.inicio)}, ${hora(a.inicio)} às ${hora(fimDa(a))} (${tempo(a.minutos)})`;

// A pergunta antes de mudar uma aula, para um toque sem querer não mudar nada.
// perguntar(aula, { inicio, minutos }) mostra o antes e o depois; perguntar(aula) deixa escolher o dia e a hora na própria janela.
// Responde { inicio, minutos }, ou null se a pessoa desistiu (Não, Esc, voltar ou toque fora). Quem chama é que grava.
export function useConfirmarMudanca() {
  const titulo = useId(); // cada tela tem a sua: a agenda e o formulário de editar ficam abertos juntos
  const { caixa, aberta, abrir, fechar } = useJanela(`mudanca${titulo}`);
  const espera = useRef(null); // { responder, resposta }
  const [pedido, setPedido] = useState(null); // { aula, novo }
  // Só responde com a janela já fechada, para a próxima etapa não se misturar com a dela.
  useEffect(() => {
    if (aberta) { if (!espera.current) fechar(); return; } // recarregou ou avançou para uma pergunta que já passou
    const x = espera.current;
    espera.current = null;
    setPedido(null);
    x?.responder(x.resposta);
  }, [aberta]); // eslint-disable-line react-hooks/exhaustive-deps
  const perguntar = (aula, novo = null) => new Promise((responder) => {
    espera.current = { responder, resposta: null };
    setPedido({ aula, novo });
    abrir();
  });
  const sim = (novo) => { if (espera.current) espera.current.resposta = novo; fechar(); };
  const janela = createPortal(
    <dialog className="caixa" ref={caixa} aria-labelledby={titulo} onClose={fechar} onClick={(ev) => ev.target === caixa.current && fechar()}>
      {pedido && <Pergunta {...pedido} titulo={titulo} aoConfirmar={sim} aoDesistir={fechar} />}
    </dialog>, document.body);
  return { janela, perguntar, pedido };
}

function Pergunta({ aula, novo, titulo, aoConfirmar, aoDesistir }) {
  const { e } = useDados();
  const [f, setF] = useState({ data: paraCampoData(aula.inicio), horario: hora(aula.inicio), minutos: String(aula.minutos) });
  const muda = (k) => (ev) => setF({ ...f, [k]: ev.target.value });
  const para = novo ?? (f.data && f.horario ? { inicio: deCampos(f.data, f.horario), minutos: Number(f.minutos) } : null);
  const igual = !para || (para.inicio === aula.inicio && para.minutos === aula.minutos);
  const choque = igual ? [] : oQueHaJunto(e, { ...aula, ...para });
  const mostrar = (a) => (para && para.minutos !== aula.minutos ? completo(a) : dia(a.inicio));
  const confirmar = (ev) => {
    ev.preventDefault();
    ev.stopPropagation(); // a janela pode estar dentro do formulário de editar
    if (!igual) aoConfirmar(para);
  };
  return (
    <form className="form" noValidate onSubmit={confirmar}>
      <h2 id={titulo}>{novo ? 'Quer mudar esta aula?' : 'Mudar dia e horário'}</h2>
      <p>{e.turmas.find((t) => t.id === aula.turmaId)?.nome}</p>
      {!novo && (
        <>
          <Campo rotulo="Dia" type="date" value={f.data} onChange={muda('data')} />
          <Campo rotulo="Horário" type="time" value={f.horario} onChange={muda('horario')} />
          <Campo rotulo="Duração" filho="select" value={f.minutos} onChange={muda('minutos')}>{duracoes(aula).map((m) => <option key={m} value={m}>{m} minutos</option>)}</Campo>
        </>
      )}
      <dl className="antes-depois" aria-live="polite">
        <div><dt>Está</dt><dd>{mostrar(aula)}</dd></div>
        {!igual && <div className="depois"><dt>Vai ficar</dt><dd>{mostrar(para)}</dd></div>}
      </dl>
      {!igual && fimDa(para) < Date.now() && <p className="recado">Esse horário já passou.</p>}
      {choque.length > 0 && <p className="recado"><span>Nesse horário você também tem {choque.join(' e ')}.</span></p>}
      <div className="form" style={{ gap: 8 }}>
        <button className="btn forte cheio" disabled={igual}>Sim, mudar</button>
        <button type="button" className="btn claro cheio" onClick={aoDesistir}>Não, deixar como está</button>
      </div>
    </form>
  );
}

export function PainelMudanca({ aula, antes, turma, aoDesfazer, aoFechar }) {
  const { e, acoes, avisar } = useDados();
  const [enviando, enviar] = useEnvio();
  const [avisados, setAvisados] = useState({});
  const choque = oQueHaJunto(e, aula);
  const soDuracao = aula.inicio === antes.inicio;
  const esticou = aula.minutos !== antes.minutos;
  const titulo = soDuracao ? 'Duração da aula mudou' : 'Aula mudou de horário';
  const alunos = alunosDa(e, turma.id);
  const linha = (id) => ({
    assunto: soDuracao ? 'Nova duração da nossa aula' : 'Novo horário da nossa aula', avisado: avisados[id], aoAbrir: () => setAvisados((x) => ({ ...x, [id]: true })),
    montarTexto: (nome) => mensagemMudanca({ nome, professor: e.ajustes.comoChamam, de: soDuracao ? aula.inicio : aula.remarcadaDe ?? antes.inicio, para: aula.inicio, ate: esticou ? fimDa(aula) : null }),
  });
  const desfazer = () => enviar(async () => {
    if (await acoes.mudarAula(aula.id, desfazerMudanca(antes)) === false) return;
    avisar(soDuracao ? `A aula voltou a ter ${tempo(antes.minutos)}.` : `A aula voltou para ${dia(antes.inicio).toLowerCase()}.`);
    aoDesfazer(antes);
  });
  return (
    <section className="cartao" aria-label={titulo}>
      <h2>{titulo}</h2>
      <p>{turma.nome}</p>
      <p className="suave" style={{ marginTop: 8 }}>Era <s>{esticou ? completo(antes) : dia(antes.inicio)}</s></p>
      <p>Agora é <b>{esticou ? completo(aula) : dia(aula.inicio)}</b></p>
      {seguidas(e.aulas, antes) > 1 && <p className="suave menor" style={{ marginTop: 6 }}>Só esta aula mudou. As das outras semanas continuam iguais.</p>}
      {choque.length > 0 && <p className="recado" style={{ marginTop: 12 }}><span>Nesse horário você também tem {choque.join(' e ')}.</span></p>}
      <button type="button" className="btn cheio" style={{ marginTop: 14 }} disabled={enviando} onClick={desfazer}>Desfazer</button>
      {alunos.length > 0 && (
        <>
          <h3 style={{ marginTop: 18 }}>Avisar os alunos</h3>
          <p className="suave menor" style={{ margin: '4px 0 10px' }}>{soDuracao ? 'A duração nova' : 'O horário novo'} já aparece no site para eles. Aqui, a mensagem abre pronta e você só envia.</p>
          <ul className="lista">
            {!turma.individual && <Avisar grupo={turma} {...linha(turma.id)} />}
            {alunos.map((a) => <Avisar key={a.id} pessoa={a} {...linha(a.id)} />)}
          </ul>
        </>
      )}
      <button type="button" className="btn claro cheio" style={{ marginTop: 16 }} onClick={aoFechar}>Fechar</button>
    </section>
  );
}
