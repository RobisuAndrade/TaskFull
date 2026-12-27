// "Repetir toda semana": quantas semanas, o que será criado e o que fazer com as folgas. Usado onde se marca aula.
import { diaMes } from '../lib/datas.js';
import { OPCOES_REPETIR } from '../lib/repetir.js';
import { Campo, Ficha } from '../ui/Pecas.jsx';

const lista = (ts) => ts.map(diaMes).join(', ');

// f e poe: os campos do formulário e como mudá-los. plano: o que planejarAulas devolveu.
export function Repetir({ f, poe, plano, erro }) {
  const { inicios, emFolga } = plano;
  const varias = f.repetir !== '1';
  return (
    <>
      <fieldset>
        <legend>Repetir toda semana</legend>
        <div className="fichas">{OPCOES_REPETIR.map(([k, nome]) => <Ficha key={k} tipo="radio" name="repetir" checked={f.repetir === k} onChange={() => poe({ repetir: k })}>{nome}</Ficha>)}</div>
      </fieldset>
      {f.repetir === 'ate' && <Campo rotulo="Última data" type="date" min={f.data} value={f.ate} erro={erro} onChange={(ev) => poe({ ate: ev.target.value })} />}
      {f.repetir !== 'ate' && erro && <p className="erro" role="alert">{erro}</p>}
      {varias && inicios.length > 0 && <p role="status"><b>{inicios.length === 1 ? 'Será criada 1 aula' : `Serão criadas ${inicios.length} aulas`}</b>{inicios.length === 1 ? `, em ${diaMes(inicios[0])}.` : `, uma por semana, de ${diaMes(inicios[0])} a ${diaMes(inicios.at(-1))}.`}</p>}
      {emFolga.length > 0 && (varias ? (
        <div className="recado"><div>
          <p>{f.nasFolgas ? 'Você marcou folga ou compromisso nestes dias, e a aula vai valer mesmo assim' : 'Sem aula nestes dias, porque você marcou folga ou compromisso'}: {lista(emFolga)}.</p>
          <label className="marcar"><input type="checkbox" checked={f.nasFolgas} onChange={(ev) => poe({ nasFolgas: ev.target.checked })} />Marcar aula nesses dias também</label>
        </div></div>
      ) : <p className="recado">Você marcou que não vai dar aula em {lista(emFolga)}. Se salvar, a aula fica valendo mesmo assim.</p>)}
    </>
  );
}
