// Depois de mudar uma aula de dia, de hora ou de duração: conferir, desfazer e avisar os alunos.
import { useState } from 'react';
import { useDados } from '../lib/contexto.jsx';
import { alunosDa } from '../lib/consultas.js';
import { seguidas } from '../lib/agenda.js';
import { diaLongo, hora } from '../lib/datas.js';
import { mensagemMudanca, TIPOS_FOLGA } from '../lib/folgas.js';
import { desfazerMudanca, fimDa, noMesmoHorario, tempo } from '../lib/grade.js';
import { useEnvio } from '../ui/Pecas.jsx';
import { Avisar } from './Folgas.jsx';

const dia = (t) => `${diaLongo(t)}, ${hora(t)}`;
const completo = (a) => `${diaLongo(a.inicio)}, ${hora(a.inicio)} às ${hora(fimDa(a))} (${tempo(a.minutos)})`;

export function PainelMudanca({ aula, antes, turma, aoDesfazer, aoFechar }) {
  const { e, acoes, avisar } = useDados();
  const [enviando, enviar] = useEnvio();
  const [avisados, setAvisados] = useState({});
  const junto = noMesmoHorario(e, aula);
  const nomeDe = (a) => e.turmas.find((t) => t.id === a.turmaId)?.nome;
  const choque = [...junto.aulas.map((a) => `a aula de ${nomeDe(a)}`), ...junto.folgas.map((f) => TIPOS_FOLGA[f.tipo].nome.toLowerCase())];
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
