import { Fragment } from 'react';
import { Check, X } from 'lucide-react';
import { embaixo, linhas, pedeResposta } from '../lib/lacunas.js';

// Desenha a atividade linha por linha. "lacuna" desenha cada espaço; "depois" põe algo embaixo da linha.
export function Frases({ partes, idioma, lacuna, depois }) {
  return (
    <ol className="frases" lang={idioma}>
      {linhas(partes).map((linha, i) => (
        <li key={i}>
          {linha[0].tipo === 'titulo' && <p className="enunciado">{linha[0].t}</p>}
          <p>{linha.filter((p) => p.tipo !== 'titulo' && !embaixo(p)).map((p, j) => (pedeResposta(p) ? <Fragment key={p.k}>{lacuna(p)}</Fragment> : p.tipo === 'destaque' ? <mark key={j}>{p.t}</mark> : <Fragment key={j}>{p.t}</Fragment>))}</p>
          {linha.filter(embaixo).map((p) => <div className="embaixo" key={p.k}>{lacuna(p)}</div>)}
          {depois?.(linha.filter(pedeResposta))}
        </li>
      ))}
    </ol>
  );
}

// Várias respostas aceitas são guardadas com barra e mostradas com "ou".
export const ou = (certa) => certa.split(' / ').join(' ou ');

const numerar = (partes) => new Map(partes.filter(pedeResposta).map((p, i) => [p.k, i + 1]));

// O aluno preenche. Sem aoMudar, é só a prévia que a professora vê.
export function Preencher({ partes, idioma, respostas = {}, aoMudar }) {
  const n = numerar(partes);
  const previa = !aoMudar;
  return (
    <Frases partes={partes} idioma={idioma}
      lacuna={(p) => (p.fora ? null : p.tipo === 'livre' ? <textarea rows={2} readOnly={previa} tabIndex={previa ? -1 : undefined} autoCapitalize="sentences" spellCheck={false} maxLength={2000} aria-label={`Resposta ${n.get(p.k)}`} placeholder="Escreva aqui" value={respostas[p.k] ?? ''} onChange={(ev) => aoMudar?.(p.k, ev.target.value)} />
        : p.tipo === 'escolher' ? <span className={`espaco ${respostas[p.k] ? 'tem' : ''}`}>{respostas[p.k] || <>{'\u00a0'}<span className="so-leitor">espaço {n.get(p.k)}</span></>}</span>
        : previa ? <span className="espaco">{'\u00a0'}</span>
          : <input className="espaco" type="text" autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={300} aria-label={`Espaço ${n.get(p.k)}`} style={{ width: `${Math.max(8, (respostas[p.k] ?? '').length + 3)}ch` }} value={respostas[p.k] ?? ''} onChange={(ev) => aoMudar(p.k, ev.target.value)} />)}
      depois={(ps) => ps.filter((p) => p.tipo === 'escolher').map((p) => (
        <div className="fichas escolhas" key={p.k} role="radiogroup" aria-label={`Opções do espaço ${n.get(p.k)}`}>
          {p.opcoes.map((o) => previa ? <span className="ficha" key={o}>{o}</span>
            : <label className="ficha" key={o}><input type="radio" name={p.k} checked={respostas[p.k] === o} onChange={() => aoMudar(p.k, o)} />{o}</label>)}
        </div>
      ))} />
  );
}

// A resposta dentro da frase, já conferida.
export function Conferida({ certo, resposta, pendente }) {
  if (!resposta.trim()) return <span className="espaco falta">em branco</span>;
  if (pendente) return <span className="espaco tem rever">{resposta}</span>;
  const Icone = certo ? Check : X;
  return <span className={`espaco tem ${certo ? 'certa' : 'errada'}`}><Icone size={16} aria-hidden="true" /><span className="so-leitor">{certo ? 'certo: ' : 'errado: '}</span>{resposta}</span>;
}

// O que o aluno vê depois da devolução.
export function ExercicioCorrigido({ partes, itens, idioma }) {
  const de = (k) => ({ ok: false, sobre: '', ...itens[k] });
  return (
    <Frases partes={partes} idioma={idioma}
      lacuna={(p) => <Conferida certo={de(p.k).ok} resposta={de(p.k).sobre} />}
      depois={(ps) => ps.map((p) => {
        const i = de(p.k);
        if (!i.certa && !i.porque && !i.comentario) return null;
        return (
          <div className={`retorno ${i.ok ? 'certa' : ''}`} key={p.k}>
            {i.certa && <p>{i.sobre && <><del>{i.sobre}</del> </>}<b>{ou(i.certa)}</b></p>}
            {i.porque && <p>{i.porque}</p>}
            {i.comentario && <p className="fala">{i.comentario}</p>}
          </div>
        );
      })} />
  );
}
