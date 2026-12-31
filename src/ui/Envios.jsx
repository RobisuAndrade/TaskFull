import { useDados } from '../lib/contexto.jsx';

// O que o banco não salvou. A tela já voltou ao que está salvo; tentar de novo manda a mudança outra vez.
export function NaoSalvo() {
  const { envios } = useDados();
  const { falhas = [], salvando = 0 } = envios ?? {};
  if (!falhas.length) return salvando ? <div className="salvando">Salvando…</div> : null;
  const n = falhas.length;
  const motivo = falhas.find((f) => f.motivo)?.motivo;
  return (
    <div className="nao-salvo" role="alert">
      <p><b>{n === 1 ? 'A última mudança não foi salva.' : `${n} mudanças não foram salvas.`}</b> A tela voltou ao que está salvo.{motivo && ` ${motivo}`}</p>
      <div className="fichas">
        <button type="button" className="btn sol" onClick={envios.repetir}>Tentar de novo</button>
        <button type="button" className="btn claro" onClick={envios.descartar}>Descartar</button>
      </div>
    </div>
  );
}
