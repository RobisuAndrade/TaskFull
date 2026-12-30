// O quadro da semana: horários do lado, dias em cima. O professor muda as aulas por aqui; o aluno só olha.
import { Link } from 'react-router-dom';
import { useAgora } from '../lib/agora.js';
import { diaLongo, hora, mesmoDia, nomeDia } from '../lib/datas.js';
import { folgasDoDia, horasFolga, TIPOS_FOLGA } from '../lib/folgas.js';
import { dividirFaixas, doDia, fimDa, limitesDaGrade, limitesEnxutos, minutosDe, minutosDoDia, noMinuto, podeMudar, pontoDeAgora, tempo } from '../lib/grade.js';

// A aula tem a altura da duração: importa em que ponto dela a pessoa segurou.
const ondePegou = (a) => (ev) => { const r = ev.currentTarget.getBoundingClientRect(); return ((ev.clientY - r.top) / r.height) * a.minutos; };

// pegar, arraste, folgas, aoTocarVazio e aoAbrirFolga só vêm na agenda do professor.
// enxuto: mostra só as horas em volta das aulas da semana.
export function Grade({ dias, aulas, turmas, entregas, linkEntrega, folgas = [], escolhida, folgaAberta, aoEscolher, aoAbrirFolga, aoTocarVazio, pegar, arraste, enxuto = false }) {
  const agora = useAgora();
  const daSemana = dias.flatMap((d) => doDia(aulas, d));
  const [h0, h1] = enxuto ? limitesEnxutos(daSemana) : limitesDaGrade(daSemana, folgas.filter((f) => dias.some((d) => folgasDoDia([f], d).length)));
  const horas = Array.from({ length: h1 - h0 }, (_, i) => h0 + i);
  const faixas = dividirFaixas(daSemana);
  const lugar = (de, ate) => {
    const [a, b] = [Math.max(de, h0 * 60), Math.min(ate, h1 * 60)];
    return { top: `${((a - h0 * 60) / ((h1 - h0) * 60)) * 100}%`, height: `${((b - a) / ((h1 - h0) * 60)) * 100}%` };
  };
  const daAula = (inicio, minutos) => lugar(minutosDoDia(inicio), minutosDoDia(inicio) + minutos);
  const tocar = (d) => (ev) => {
    const r = ev.currentTarget.getBoundingClientRect();
    const h = Math.floor(h0 + ((ev.clientY - r.top) / r.height) * (h1 - h0));
    aoTocarVazio(noMinuto(d, Math.max(h0, Math.min(h, h1 - 1)) * 60));
  };
  const temHoje = dias.some((d) => mesmoDia(d, agora));
  const pontoAgora = { top: `${pontoDeAgora(agora, [h0, h1]) * 100}%` };
  const prazos = entregas.filter((p) => dias.some((d) => mesmoDia(p.prazo, d)));
  const experimental = (a) => pegar && turmas.find((t) => t.id === a.turmaId)?.experimental;
  const legenda = [daSemana.some(experimental) && ['experimental', 'Experimental'], daSemana.some((a) => a.semAula) && ['cancelada', 'Não vai ter aula'], pegar && ['fora', 'Folga ou ocupado']].filter(Boolean);
  return (
    <div className="quadro-horas" style={{ '--n': horas.length }}>
      <div className="grade-topo">
        <span />
        {dias.map((d) => (
          <div key={d} className={`grade-nome ${mesmoDia(d, agora) ? 'hoje' : ''}`} data-dia={new Date(d).getDay()} data-soltar-dia={pegar ? d : undefined}>
            <span aria-hidden="true">{nomeDia(d).slice(0, 3)}</span><b className="numeros" aria-hidden="true">{new Date(d).getDate()}</b><span className="so-leitor">{diaLongo(d)}{mesmoDia(d, agora) && ', hoje'}</span>
          </div>
        ))}
      </div>
      {prazos.length > 0 && (
        <div className="grade-entregas">
          <span />
          {dias.map((d) => <div key={d}>{prazos.filter((p) => mesmoDia(p.prazo, d)).map((p) => <Link key={p.id} to={linkEntrega(p)} title={`Entrega: ${p.titulo}`} aria-label={`Entrega: ${p.titulo}, ${diaLongo(d)}`}><b>Entrega</b><span>{p.titulo}</span></Link>)}</div>)}
        </div>
      )}
      <div className="grade-corpo">
        <div className="grade-horas numeros" aria-hidden="true">{horas.map((h) => <span key={h}>{h}h</span>)}{temHoje && <b className="hora-agora" style={pontoAgora}>{hora(agora)}</b>}</div>
        {dias.map((d) => (
          <div key={d} className={`grade-dia ${pegar ? 'livre' : ''} ${mesmoDia(d, agora) ? 'hoje' : ''}`} data-dia={new Date(d).getDay()} data-soltar-hora={pegar ? d : undefined} data-horas={`${h0}-${h1}`} onClick={aoTocarVazio && tocar(d)}>
            {horas.map((h) => <i key={h} className={mesmoDia(d, agora) && new Date(agora).getHours() === h ? 'esta-hora' : undefined} />)}
            {temHoje && <span className={`linha-agora ${mesmoDia(d, agora) ? 'aqui' : ''}`} style={pontoAgora} />}
            {folgasDoDia(folgas, d).map((f) => {
              const texto = [TIPOS_FOLGA[f.tipo].nome, horasFolga(f) || 'dia inteiro'].join(', ');
              return (
                <div key={f.id} className={`janelinha fora ${folgaAberta === f.id ? 'escolhido' : ''}`} style={f.horaDe ? lugar(minutosDe(f.horaDe), minutosDe(f.horaAte)) : { top: 0, height: '100%' }}>
                  <button type="button" title={texto} aria-label={`${texto}, ${diaLongo(d)}`} onClick={(ev) => { ev.stopPropagation(); aoAbrirFolga(f.id); }}>{TIPOS_FOLGA[f.tipo].nome}</button>
                </div>
              );
            })}
            {doDia(aulas, d).map((a) => {
              const [faixa, n] = faixas[a.id];
              const t = turmas.find((x) => x.id === a.turmaId)?.nome;
              const muda = pegar && podeMudar(a, agora);
              const texto = [`${hora(a.inicio)} às ${hora(fimDa(a))}`, t, experimental(a) && 'aula experimental', a.semAula && 'não vai ter aula'].filter(Boolean).join(', ');
              return (
                <div key={a.id} className={`janelinha ${a.semAula ? 'cancelada' : podeMudar(a, agora) ? '' : 'passou'} ${a.id === escolhida ? 'escolhido' : ''} ${arraste?.aula.id === a.id ? 'saindo' : ''} ${experimental(a) ? 'experimental' : ''} ${muda ? 'arrastavel' : ''} ${a.minutos < 45 ? 'curta' : ''}`}
                  style={{ ...daAula(a.inicio, a.minutos), '--faixa': faixa, '--faixas': n }}>
                  <button type="button" title={texto} aria-label={`${texto}, ${diaLongo(d)}`} aria-pressed={a.id === escolhida} onPointerDown={muda ? pegar(a, 'mover', ondePegou(a)) : undefined} onClick={(ev) => { ev.stopPropagation(); aoEscolher(a.id); }}>
                    <span className="numeros">{hora(a.inicio)}</span>{t}
                  </button>
                  {/* Sem o mouse nem o dedo, a duração muda em "Editar". */}
                  {muda && !a.semAula && <span className="puxador" aria-hidden="true" title="Puxe para mudar a duração" onPointerDown={pegar(a, 'esticar')} onClick={(ev) => { ev.stopPropagation(); aoEscolher(a.id); }} />}
                </div>
              );
            })}
            {arraste?.inicio && mesmoDia(arraste.inicio, d) && <span className="janelinha alvo" style={daAula(arraste.inicio, arraste.minutos)} />}
          </div>
        ))}
      </div>
      {legenda.length > 0 && <p className="grade-legenda menor suave" aria-hidden="true">{legenda.map(([classe, nome]) => <span key={classe} className={classe}>{nome}</span>)}</p>}
    </div>
  );
}

// Acompanha o dedo ou o mouse e diz para onde a aula vai, ou quanto ela vai durar.
export function EtiquetaArraste({ arraste }) {
  if (!arraste) return null;
  const { modo, inicio, minutos, x, y, toque, aula } = arraste;
  const passou = modo === 'mover' && inicio !== null && inicio < Date.now();
  const texto = modo === 'esticar' ? `${hora(inicio)} às ${hora(fimDa(arraste))}, ${tempo(minutos)}`
    : inicio === null ? 'Solte em um dia ou horário' : inicio === aula.inicio ? 'Fica onde está' : passou ? 'Esse horário já passou' : `${diaLongo(inicio)}, ${hora(inicio)}`;
  return <div className={`etiqueta-arraste ${passou ? 'nao' : ''} ${toque ? 'toque' : ''}`} style={{ '--x': `${x}px`, '--y': `${y}px` }}>{texto}</div>;
}
