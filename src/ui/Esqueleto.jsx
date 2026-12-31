// Enquanto os dados não chegam, a tela já aparece no formato que vai ter, e conta o que está sendo buscado.
import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Check } from 'lucide-react';
import { useDados } from '../lib/contexto.jsx';
import { ultimaCasa } from '../lib/carga.js';

const Osso = ({ l, a, r, className = '' }) => <i className={`osso ${className}`} style={{ width: l, height: a, borderRadius: r }} />;
const vezes = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));

export const LinhasEsqueleto = ({ n = 4 }) => (
  <div className="lista" aria-hidden="true">{vezes(n, (i) => <div className="esq-linha" key={i}><Osso l={36} a={36} r="50%" /><span><Osso l={`${58 - (i % 3) * 11}%`} a={15} /><Osso l={`${36 - (i % 2) * 9}%`} a={12} /></span></div>)}</div>
);
// Um cartão grande em cima e as linhas embaixo.
const Cartoes = ({ n = 6 }) => <div className="cartoes-material">{vezes(n, (i) => <div className="esq-cartao" key={i}><Osso a={116} r={0} /><span><Osso l="86%" a={15} /><Osso l="56%" a={15} /><Osso l="94%" a={12} /><Osso l="66%" a={12} /></span></div>)}</div>;
const FormEsqueleto = ({ n = 5 }) => <div className="form estreito">{vezes(n, (i) => <div className="campo" key={i}><Osso l={`${26 + (i % 3) * 8}%`} a={14} /><Osso a={46} /></div>)}<Osso l={150} a={44} /></div>;
const Quadro = () => <div className="esq-quadro">{vezes(8, (i) => <Osso key={i} a={50} />)}{vezes(48, (i) => <Osso key={i} a={36} className={[11, 21, 28, 37].includes(i) ? 'cheio' : ''} />)}</div>;

function Miolo({ caminho }) {
  const parte = caminho.split('/')[2] ?? '';
  const corpo = parte === 'agenda' ? <Quadro />
    : parte === 'materiais' ? <Cartoes />
      : ['ajustes', 'conta', 'publicar', 'atividade'].includes(parte) ? <FormEsqueleto />
        : parte ? <LinhasEsqueleto n={6} />
          : <div className="colunas lado"><div className="form"><LinhasEsqueleto n={4} /></div><Osso a={210} r={14} /></div>;
  return <><Osso l="min(260px, 60%)" a={30} className="esq-titulo" />{corpo}</>;
}

const Dentro = ({ caminho }) => (
  <div className="app com-lateral">
    <div className="lateral">
      <Osso l={128} a={26} className="esq-logo" />
      <nav>{vezes(caminho.startsWith('/admin') ? 3 : caminho.startsWith('/aluno') ? 4 : 5, (i) => <span key={i}><Osso l={22} a={22} r={6} /><Osso l={i % 2 ? 74 : 96} a={12} /></span>)}</nav>
      <Osso l={36} a={36} r="50%" className="esq-conta" />
    </div>
    <main><Miolo caminho={caminho} /></main>
  </div>
);

const DePorta = () => (
  <div className="porta">
    <div className="faixa"><Osso l={120} a={26} className="esq-logo" /><Osso l="92%" a={36} /><Osso l="60%" a={36} /></div>
    <div className="dentro"><FormEsqueleto n={3} /></div>
  </div>
);

const Lousa = () => <main className="esq-lousa"><Osso l={220} a={30} /><Osso a="calc(100dvh - 130px)" r={14} /></main>;

// Só aparece se demorar um pouco: em internet rápida, os dados chegam antes.
function Andamento({ passos }) {
  const [demorou, setDemorou] = useState(false);
  useEffect(() => { const id = setTimeout(() => setDemorou(true), 9000); return () => clearTimeout(id); }, []);
  const agora = passos.findIndex((p) => !p.pronto);
  return (
    <div className="andamento" role="status">
      <ul>{passos.map((p, i) => <li key={p.nome} className={p.pronto ? 'pronto' : i === agora ? 'agora' : ''}><span aria-hidden="true">{p.pronto && <Check size={14} strokeWidth={3} />}</span>{p.nome}{p.pronto && <span className="so-leitor">, pronto</span>}</li>)}</ul>
      {demorou && <p>Está demorando mais que o normal. Confira a internet.</p>}
    </div>
  );
}

// passos: o que está sendo buscado de verdade, em ordem: [{ nome, pronto }].
export function Carregando({ passos }) {
  const { pathname } = useLocation();
  const dados = useDados(); // vazio enquanto o próprio site ainda está chegando
  // Quem acabou de entrar já vê o formato do seu lado, assim que se sabe qual é.
  const caminho = pathname === '/' ? dados?.casa ?? ultimaCasa() ?? '/' : (pathname === '/entrar' && dados?.casa) || pathname;
  const dentro = /^\/(professor|aluno|admin)(\/|$)/.test(caminho);
  return (
    <div className="esqueleto">
      <div aria-hidden="true">{caminho.startsWith('/professor/lousa/') ? <Lousa /> : dentro ? <Dentro caminho={caminho} /> : <DePorta />}</div>
      <Andamento passos={passos ?? dados?.carga ?? [{ nome: 'Abrindo o site', pronto: false }]} />
    </div>
  );
}
