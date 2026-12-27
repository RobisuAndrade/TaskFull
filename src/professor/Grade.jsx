// O quadro no alto da agenda: uma linha por dia e uma janelinha por hora, com o que já está ocupado.
import { diaLongo, hora, mesmoDia, nomeDia } from '../lib/datas.js';
import { folgasDoDia, horasFolga, TIPOS_FOLGA } from '../lib/folgas.js';
import { dividirFaixas, doDia, limitesDaGrade, minutosDe, minutosDoDia, noMinuto, podeMudar } from '../lib/grade.js';

const semana = (d) => new Date(d).getDay();

// diaAberto e aoTocarDia: só no telefone, onde a linha inteira escolhe o dia mostrado embaixo.
export function Grade({ dias, aulas, turmas, folgas, escolhida, aoEscolher, aoAbrirFolga, aoTocarVazio, diaAberto, aoTocarDia, rotuloDia, pegar, arraste }) {
  const agora = Date.now();
  const daSemana = dias.flatMap((d) => doDia(aulas, d));
  const [h0, h1] = limitesDaGrade(daSemana, folgas.filter((f) => dias.some((d) => folgasDoDia([f], d).length)));
  const horas = Array.from({ length: h1 - h0 }, (_, i) => h0 + i);
  const faixas = dividirFaixas(daSemana);
  const lugar = (de, ate) => {
    const [a, b] = [Math.max(de, h0 * 60), Math.min(ate, h1 * 60)];
    return { left: `${((a - h0 * 60) / ((h1 - h0) * 60)) * 100}%`, width: `${((b - a) / ((h1 - h0) * 60)) * 100}%` };
  };
  const daAula = (inicio, minutos) => lugar(minutosDoDia(inicio), minutosDoDia(inicio) + minutos);
  const tocar = (d) => (ev) => {
    if (aoTocarDia) return aoTocarDia(d);
    const r = ev.currentTarget.getBoundingClientRect();
    const h = Math.floor(h0 + ((ev.clientX - r.left) / r.width) * (h1 - h0));
    aoTocarVazio(noMinuto(d, Math.max(h0, Math.min(h, h1 - 1)) * 60));
  };
  const parar = (fn) => (ev) => { ev.stopPropagation(); fn(); };
  return (
    <div className="grade" style={{ '--n': horas.length }}>
      <div className="grade-topo" aria-hidden="true"><span />{horas.map((h) => <span key={h} className="numeros">{h}h</span>)}</div>
      {dias.map((d) => {
        const nome = <><span className="grade-cor" />{nomeDia(d).slice(0, 3)} <b className="numeros">{new Date(d).getDate()}</b></>;
        const classe = `grade-dia ${mesmoDia(d, agora) ? 'hoje' : ''} ${d === diaAberto ? 'aberto' : ''}`;
        return (
          <div key={d} className={classe} data-dia={semana(d)}>
            {aoTocarDia
              ? <button type="button" className="grade-nome" data-soltar-dia={d} aria-pressed={d === diaAberto} aria-label={rotuloDia(d)} onClick={() => aoTocarDia(d)}>{nome}</button>
              : <span className="grade-nome" data-soltar-dia={d}>{nome}</span>}
            {/* O mesmo que está aqui aparece escrito logo abaixo, então o leitor de tela pula o desenho. */}
            <div className="grade-linha" aria-hidden="true" data-soltar-hora={d} data-horas={`${h0}-${h1}`} onClick={tocar(d)}>
              {horas.map((h) => <i key={h} />)}
              {folgasDoDia(folgas, d).map((f) => (
                <button type="button" tabIndex={-1} key={f.id} className="bloco fora" style={f.horaDe ? lugar(minutosDe(f.horaDe), minutosDe(f.horaAte)) : { left: 0, width: '100%' }}
                  title={[TIPOS_FOLGA[f.tipo].nome, horasFolga(f) || 'dia inteiro'].join(', ')} onClick={parar(() => (aoTocarDia ? aoTocarDia(d) : aoAbrirFolga(f.id)))}>{TIPOS_FOLGA[f.tipo].nome}</button>
              ))}
              {doDia(aulas, d).map((a) => {
                const [faixa, n] = faixas[a.id];
                const t = turmas.find((x) => x.id === a.turmaId)?.nome;
                return (
                  <button type="button" tabIndex={-1} key={a.id} className={`bloco ${a.semAula ? 'cancelada' : podeMudar(a, agora) ? '' : 'passou'} ${a.id === escolhida ? 'escolhido' : ''} ${arraste?.aula.id === a.id ? 'saindo' : ''}`}
                    style={{ ...daAula(a.inicio, a.minutos), '--faixa': faixa, '--faixas': n }} title={`${hora(a.inicio)}, ${t}${a.semAula ? ', não vai ter aula' : ''}`}
                    onPointerDown={!aoTocarDia && pegar && podeMudar(a, agora) ? pegar(a, true) : undefined} onClick={parar(() => (aoTocarDia ? aoTocarDia(d) : aoEscolher(a.id)))}>{t}</button>
                );
              })}
              {arraste?.inicio && mesmoDia(arraste.inicio, d) && <span className="bloco alvo" style={daAula(arraste.inicio, arraste.aula.minutos)} />}
            </div>
          </div>
        );
      })}
      <p className="grade-legenda menor suave" aria-hidden="true"><span className="aula-cor">Aula</span><span className="cancelada">Cancelada</span><span className="fora">Folga ou ocupado</span></p>
    </div>
  );
}

// Acompanha o dedo ou o mouse e diz para onde a aula vai.
export function EtiquetaArraste({ arraste }) {
  if (!arraste) return null;
  const { inicio, x, y, toque, aula } = arraste;
  const passou = inicio !== null && inicio < Date.now();
  const texto = inicio === null ? 'Solte em um dia ou horário' : inicio === aula.inicio ? 'Fica onde está' : passou ? 'Esse horário já passou' : `${diaLongo(inicio)}, ${hora(inicio)}`;
  return <div className={`etiqueta-arraste ${passou ? 'nao' : ''} ${toque ? 'toque' : ''}`} style={{ '--x': `${x}px`, '--y': `${y}px` }}>{texto}</div>;
}
