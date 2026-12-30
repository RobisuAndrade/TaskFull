import { Fragment, useEffect, useState } from 'react';
import { useTelefone } from './Pecas.jsx';
import { desmarcar, dividir, ehEspaco, marcar, montar } from '../lib/correcao.js';

const Marca = ({ marca, texto }) => (
  <><del><span className="so-leitor">errado: </span>{texto}</del>{marca.novo && <> <ins><span className="so-leitor">certo: </span>{marca.novo}</ins></>}</>
);

export function TextoCorrigido({ texto, marcas, idioma }) {
  return <div className="papel" lang={idioma}>{montar(texto, marcas).map((t, i) => (t.marca ? <Marca key={i} {...t} /> : <Fragment key={i}>{t.texto}</Fragment>))}</div>;
}

// Toque em uma palavra, ou arraste por cima de várias, para riscar e escrever o certo.
export function CanetaVermelha({ texto, marcas, idioma, aoMudar }) {
  const [sel, setSel] = useState(null); // { ini, fim, novo, existente }
  const [arraste, setArraste] = useState(null);
  const telefone = useTelefone();
  const partes = dividir(texto);

  const abrir = (ini, fim = ini) => {
    const pega = marcas.filter((m) => m.fim >= ini && m.ini <= fim);
    const um = pega.length === 1 && pega[0].ini <= ini && pega[0].fim >= fim ? pega[0] : null;
    setSel(um ? { ...um, existente: true } : { ini: Math.min(ini, ...pega.map((m) => m.ini)), fim: Math.max(fim, ...pega.map((m) => m.fim)), novo: '' });
  };
  // Arraste com o mouse. No celular, toque e use "Incluir próxima palavra".
  const pedacoEm = (ev) => { const n = ev.target.closest?.('[data-i]'); return n ? [Number(n.dataset.i), Number(n.dataset.fim ?? n.dataset.i)] : null; };
  const comecar = (ev) => { const p = pedacoEm(ev); if (ev.button === 0 && p) { ev.preventDefault(); setArraste({ de: p, ate: p }); } };
  const passar = (ev) => { const p = arraste && pedacoEm(ev); if (p && p[0] !== arraste.ate[0]) setArraste({ ...arraste, ate: p }); };
  const soltar = () => {
    if (!arraste) return;
    const { de, ate } = arraste;
    setArraste(null);
    if (de[0] !== ate[0]) abrir(Math.min(de[0], ate[0]), Math.max(de[1], ate[1]));
  };
  useEffect(() => {
    if (!arraste) return;
    window.addEventListener('mouseup', soltar);
    return () => window.removeEventListener('mouseup', soltar);
  });
  const esticar = () => {
    let f = sel.fim + 1;
    while (f < partes.length && ehEspaco(partes[f])) f++;
    if (f < partes.length) setSel({ ...sel, fim: Math.max(f, ...marcas.filter((m) => m.ini <= f && m.fim >= f).map((m) => m.fim)), existente: false });
  };
  const temMais = sel && partes.slice(sel.fim + 1).some((p) => !ehEspaco(p));
  const aplicar = (novo) => { aoMudar(marcar(marcas, { ini: sel.ini, fim: sel.fim, novo })); setSel(null); };
  const faixa = arraste ? { ini: Math.min(arraste.de[0], arraste.ate[0]), fim: Math.max(arraste.de[1], arraste.ate[1]) } : sel;
  const dentro = (i) => faixa && i >= faixa.ini && i <= faixa.fim;
  const tecla = (ev, i) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); abrir(i); } };

  return (
    <>
      <div className="papel caneta-ativa" lang={idioma} onMouseDown={comecar} onMouseMove={passar}>
        {montar(texto, marcas).map((t) => {
          if (t.marca) return <button type="button" key={t.marca.ini} data-i={t.marca.ini} data-fim={t.marca.fim} className={`marca ${dentro(t.marca.ini) ? 'escolhido' : ''}`} onClick={() => abrir(t.marca.ini, t.marca.fim)}><Marca {...t} /></button>;
          if (ehEspaco(t.texto)) return <span key={t.i} className={dentro(t.i) ? 'escolhido' : ''}>{t.texto}</span>;
          return <span key={t.i} data-i={t.i} role="button" tabIndex={0} className={dentro(t.i) ? 'escolhido' : ''} onKeyDown={(ev) => tecla(ev, t.i)} onClick={() => abrir(t.i)}>{t.texto}</span>;
        })}
      </div>
      {!sel && <p className="suave menor" style={{ marginTop: 6 }}>{telefone ? 'Toque em uma palavra para corrigir.' : 'Clique em uma palavra para corrigir, ou arraste por cima de várias.'}</p>}
      {sel && (
        <form className="caneta" onSubmit={(ev) => { ev.preventDefault(); aplicar(sel.novo.trim()); }}>
          <div className="campo">
            <label htmlFor="caneta-novo">Trocar “{partes.slice(sel.ini, sel.fim + 1).join('')}” por</label>
            <input id="caneta-novo" key={sel.ini} autoFocus autoComplete="off" autoCapitalize="none" lang={idioma} value={sel.novo} placeholder="Deixe vazio para só riscar" onChange={(ev) => setSel({ ...sel, novo: ev.target.value })} />
          </div>
          <div className="fichas">
            <button className="btn forte">{sel.novo.trim() ? 'Corrigir' : 'Só riscar'}</button>
            {temMais && <button type="button" className="btn" onClick={esticar}>Incluir próxima palavra</button>}
            {sel.existente && <button type="button" className="btn perigo" onClick={() => { aoMudar(desmarcar(marcas, sel.ini)); setSel(null); }}>Desfazer correção</button>}
            <button type="button" className="btn" onClick={() => setSel(null)}>Cancelar</button>
          </div>
        </form>
      )}
    </>
  );
}
