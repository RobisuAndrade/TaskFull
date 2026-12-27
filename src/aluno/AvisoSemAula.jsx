import { Link } from 'react-router-dom';
import { CalendarX2 } from 'lucide-react';
import { useDados } from '../lib/contexto.jsx';
import { aindaVai } from '../lib/consultas.js';
import { diaLongo, hora } from '../lib/datas.js';
import { TIPOS_FOLGA } from '../lib/folgas.js';

export const motivoSemAula = (e, aula) => `${e.ajustes.comoChamam} ${TIPOS_FOLGA[aula.semAula.tipo]?.professor ?? 'não vai poder dar aula'}.`;

// No início do aluno: as aulas que o professor cancelou e que ainda não passaram.
export function AvisoSemAula({ aulas }) {
  const { e } = useDados();
  const lista = aulas.filter((a) => a.semAula && aindaVai(a)).sort((a, b) => a.inicio - b.inicio);
  if (!lista.length) return null;
  return (
    <div className="form" style={{ gap: 10, marginBottom: 20 }}>
      {lista.slice(0, 2).map((a) => (
        <div className="recado" key={a.id}>
          <CalendarX2 size={20} aria-hidden="true" />
          <div style={{ overflowWrap: 'anywhere' }}><b>Não vai ter aula: {diaLongo(a.inicio)}, {hora(a.inicio)}</b><p>{motivoSemAula(e, a)}</p>{a.semAula.recado && <p>“{a.semAula.recado}”</p>}</div>
        </div>
      ))}
      {lista.length > 2 && <Link className="link" to="/aluno/agenda">Mais {lista.length - 2} {lista.length === 3 ? 'aula cancelada' : 'aulas canceladas'}. Ver na agenda</Link>}
    </div>
  );
}
