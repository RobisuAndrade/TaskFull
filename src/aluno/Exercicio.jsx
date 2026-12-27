import { useEffect, useRef, useState } from 'react';
import { useDados } from '../lib/contexto.jsx';
import { pedeResposta, preenchidas } from '../lib/lacunas.js';
import { prazo } from '../lib/datas.js';
import { Topo, useEnvio } from '../ui/Pecas.jsx';
import { Preencher } from '../ui/Lacunas.jsx';

// Cada letra é guardada no banco quase na hora: a professora acompanha durante a aula,
// e o aluno continua de onde parou em outro aparelho.
export function ResponderExercicio({ pub, aluno, entrega, aoEntregar }) {
  const { e, acoes } = useDados();
  const [enviando, enviar] = useEnvio();
  const [respostas, setRespostas] = useState(() => e.andamento[`${pub.id}_${aluno.id}`]?.respostas ?? entrega?.respostas ?? {});
  const [avisou, setAvisou] = useState('');
  const espera = useRef(null);
  const guardarJa = useRef();
  guardarJa.current = () => { if (!espera.current) return; clearTimeout(espera.current.id); const { dados } = espera.current; espera.current = null; acoes.guardarAndamento(pub.id, aluno.id, dados); };
  useEffect(() => {
    const sair = () => guardarJa.current();
    window.addEventListener('pagehide', sair);
    return () => { window.removeEventListener('pagehide', sair); sair(); };
  }, []);
  const mudar = (k, v) => {
    const dados = { ...respostas, [k]: v };
    setRespostas(dados);
    setAvisou('');
    clearTimeout(espera.current?.id);
    espera.current = { dados, id: setTimeout(() => guardarJa.current(), 400) };
  };
  const total = pub.partes.filter(pedeResposta).length;
  const feitas = preenchidas(respostas);
  const entregar = (ev) => {
    ev.preventDefault();
    if (!feitas) return setAvisou('Preencha pelo menos um espaço antes de entregar.');
    if (feitas < total && !avisou) return setAvisou(`${total - feitas === 1 ? 'Falta 1 espaço' : `Faltam ${total - feitas} espaços`}. Se quiser entregar assim mesmo, toque em Entregar de novo.`);
    enviar(async () => {
      clearTimeout(espera.current?.id);
      espera.current = null;
      if (await acoes.entregar(pub.id, aluno.id, { respostas }) !== false) aoEntregar();
      else acoes.guardarAndamento(pub.id, aluno.id, respostas);
    });
  };
  return (
    <>
      <Topo titulo={pub.titulo} sub={pub.prazo ? `Entrega até ${prazo(pub.prazo)}` : undefined} voltar="/aluno" />
      {pub.texto && <p className="texto-longo">{pub.texto}</p>}
      <form className="form" style={{ marginTop: 20 }} onSubmit={entregar} onKeyDown={(ev) => { if (ev.key === 'Enter' && ev.target.type === 'text') ev.preventDefault(); }}>
        <Preencher partes={pub.partes} idioma={e.ajustes.idioma} respostas={respostas} aoMudar={mudar} />
        <div className="barra-acao">
          {avisou && <p className="erro" role="alert">{avisou}</p>}
          <button className="btn forte cheio" disabled={enviando}>{enviando ? 'Enviando' : `Entregar (${feitas} de ${total})`}</button>
        </div>
        <p className="suave menor">Suas respostas são guardadas sozinhas, e {e.ajustes.comoChamam} pode acompanhar enquanto você faz.</p>
      </form>
    </>
  );
}
