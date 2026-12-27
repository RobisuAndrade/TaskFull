import { useEffect } from 'react';
import { CORES } from '../App.jsx';
import { DIAS_SEMANA, diaLongo, diaMes, hora, horaCurta, nomeDia } from '../lib/datas.js';
import { Avatar } from './Pecas.jsx';

// O alto da tela do convite: quem convidou e para qual aula. Usado no site real e na demonstração.
// Aqui a pessoa ainda não entrou na conta, então só aparece o que foi copiado para o convite.
export function FaixaConvite({ convite, aula }) {
  const { comoChamam, nome, dia, horario, cor } = convite;
  useEffect(() => { document.title = `Convite de ${comoChamam} · TaskFull`; }, [comoChamam]);
  useEffect(() => { document.documentElement.style.setProperty('--marca', CORES[cor] ?? CORES.azul); }, [cor]);
  return (
    <>
      <div className="quem-convida"><Avatar nome={comoChamam} cor="#fff" /><p><b>{comoChamam}</b> convidou você para {aula ? 'a aula' : 'a turma'}</p></div>
      <h1>{aula?.assunto || nome}</h1>
      {aula ? (
        <div className="quando-aula">
          <span className="folha numeros" aria-hidden="true"><i>{nomeDia(aula.inicio).slice(0, 3)}</i><b>{new Date(aula.inicio).getDate()}</b><i>{diaMes(aula.inicio).split(' ')[2].slice(0, 3)}</i></span>
          <p><span className="so-leitor">{diaLongo(aula.inicio)}, </span><b className="numeros">{hora(aula.inicio)}</b>{aula.minutos} minutos{aula.assunto && <><br />Turma {nome}</>}</p>
        </div>
      ) : <p>{DIAS_SEMANA[dia]}, {horaCurta(horario)}</p>}
    </>
  );
}
