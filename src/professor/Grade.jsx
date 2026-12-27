// O quadro no alto da agenda: uma linha por dia e uma janelinha por hora, com o que já está ocupado.
import { diaLongo, hora, mesmoDia, nomeDia } from '../lib/datas.js';
import { folgasDoDia, horasFolga, TIPOS_FOLGA } from '../lib/folgas.js';
import { dividirFaixas, doDia, limitesDaGrade, minutosDe, minutosDoDia, noMinuto, podeMudar } from '../lib/grade.js';

// O quadro tem o tamanho da duração: importa em que ponto dele a pessoa segurou.
const ondePegou = (a) => (ev) => { const r = ev.currentTarget.getBoundingClientRect(); return ((ev.clientX - r.left) / r.width) * a.minutos; };
const DEDO = 22; // a janelinha é mais estreita que o dedo: vale segurar perto dela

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
  const segurar = (d) => (ev) => {
    const r = ev.currentTarget.getBoundingClientRect();
    const px = (min) => r.left + ((min / 60 - h0) / (h1 - h0)) * r.width;
    const perto = doDia(aulas, d).filter((a) => podeMudar(a, agora)).map((a) => [Math.abs(ev.clientX - px(minutosDoDia(a.inicio) + a.minutos / 2)), a]).sort((x, y) => x[0] - y[0])[0];
    if (perto && perto[0] <= DEDO) pegar(perto[1], perto[1].minutos / 2)(ev);
  };
  const parar = (fn) => (ev) => { ev.stopPropagation(); fn(); };
  return (
    <div className="quadro-horas" style={{ '--n': horas.length }}>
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
            <div className="grade-linha" aria-hidden="true" data-soltar-hora={d} data-horas={`${h0}-${h1}`} onPointerDown={aoTocarDia ? segurar(d) : undefined} onClick={tocar(d)}>
              {horas.map((h) => <i key={h} />)}
              {folgasDoDia(folgas, d).map((f) => (
                <button type="button" tabIndex={-1} key={f.id} className="janelinha fora" style={f.horaDe ? lugar(minutosDe(f.horaDe), minutosDe(f.horaAte)) : { left: 0, width: '100%' }}
                  title={[TIPOS_FOLGA[f.tipo].nome, horasFolga(f) || 'dia inteiro'].join(', ')} onClick={parar(() => (aoTocarDia ? aoTocarDia(d) : aoAbrirFolga(f.id)))}>{TIPOS_FOLGA[f.tipo].nome}</button>
              ))}
              {doDia(aulas, d).map((a) => {
                const [faixa, n] = faixas[a.id];
                const { nome: t, experimental } = turmas.find((x) => x.id === a.turmaId) ?? {};
                return (
                  <button type="button" tabIndex={-1} key={a.id} className={`janelinha ${a.semAula ? 'cancelada' : podeMudar(a, agora) ? '' : 'passou'} ${a.id === escolhida ? 'escolhido' : ''} ${arraste?.aula.id === a.id ? 'saindo' : ''} ${experimental ? 'experimental' : ''}`}
                    style={{ ...daAula(a.inicio, a.minutos), '--faixa': faixa, '--faixas': n }} title={`${hora(a.inicio)}, ${t}${experimental ? ', aula experimental' : ''}${a.semAula ? ', não vai ter aula' : ''}`}
                    onPointerDown={!aoTocarDia && podeMudar(a, agora) ? pegar(a, ondePegou(a)) : undefined} onClick={parar(() => (aoTocarDia ? aoTocarDia(d) : aoEscolher(a.id)))}>{t}</button>
                );
              })}
              {arraste?.inicio && mesmoDia(arraste.inicio, d) && <span className="janelinha alvo" style={daAula(arraste.inicio, arraste.aula.minutos)} />}
            </div>
          </div>
        );
      })}
      <p className="grade-legenda menor suave" aria-hidden="true">{daSemana.some((a) => turmas.find((t) => t.id === a.turmaId)?.experimental) && <span className="experimental">Experimental</span>}<span className="cancelada">Cancelada</span><span className="fora">Folga ou ocupado</span></p>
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
