import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check } from 'lucide-react';
import { useDados } from '../lib/contexto.jsx';
import { CORES } from '../App.jsx';
import { TrocarFoto } from '../ui/Foto.jsx';
import { Campo, Topo, useEnvio } from '../ui/Pecas.jsx';
import { CartaoGoogle } from './Agenda.jsx';

const NOMES = { azul: 'Azul', verde: 'Verde', vinho: 'Vinho', roxo: 'Roxo', petroleo: 'Azul-petróleo' };
const IDIOMAS = [['es-ES', 'Espanhol'], ['en-US', 'Inglês'], ['fr-FR', 'Francês'], ['it-IT', 'Italiano'], ['de-DE', 'Alemão'], ['pt-BR', 'Português']];

export function Ajustes() {
  const { e, acoes, avisar, demo, conta } = useDados();
  const [enviando, enviar] = useEnvio();
  const [f, setF] = useState(e.ajustes);
  const muda = (k) => (ev) => setF({ ...f, [k]: ev.target.value });
  const salvar = (ev) => {
    ev.preventDefault();
    const dados = { ...f, nome: f.nome.trim(), comoChamam: f.comoChamam.trim(), espaco: f.espaco.trim() };
    if (!dados.nome || !dados.comoChamam || !dados.espaco) return avisar('Preencha os três nomes.');
    enviar(async () => { if (await acoes.salvarAjustes(dados) !== false) avisar('Ajustes salvos.'); });
  };
  return (
    <>
      <Topo titulo="Ajustes">{demo ? <Link className="btn" to="/">Sair</Link> : <button type="button" className="btn" onClick={conta.sair}>Sair</button>}</Topo>
      <div className="colunas lado">
        <form className="form estreito" onSubmit={salvar}>
          <TrocarFoto nome={e.ajustes.nome} foto={e.ajustes.foto} quemVe="Seus alunos veem esta foto." />
          <Campo rotulo="Seu nome" required maxLength={40} value={f.nome} onChange={muda('nome')} />
          <Campo rotulo="Como os alunos veem você" required maxLength={40} dica="Ex.: Profe Lucía, Prof. Marcos, Teacher Ana" value={f.comoChamam} onChange={muda('comoChamam')} />
          <Campo rotulo="Nome do seu espaço" required maxLength={24} dica="Aparece no menu e no convite dos alunos." value={f.espaco} onChange={muda('espaco')} />
          <Campo rotulo="Língua das respostas" filho="select" dica="Usada para ler os textos em voz alta com o sotaque certo." value={f.idioma} onChange={muda('idioma')}>{IDIOMAS.map(([v, r]) => <option key={v} value={v}>{r}</option>)}</Campo>
          <fieldset>
            <legend>Cor</legend>
            <div className="cores">{Object.entries(CORES).map(([k, c]) => <label key={k} className="cor" style={{ '--c': c }} title={NOMES[k]}><input type="radio" name="cor" aria-label={NOMES[k]} checked={f.cor === k} onChange={() => setF({ ...f, cor: k })} /><Check size={22} aria-hidden="true" /></label>)}</div>
          </fieldset>
          <button className="btn forte" disabled={enviando} style={{ justifySelf: 'start' }}>Salvar ajustes</button>
        </form>
        <div><CartaoGoogle /></div>
      </div>
    </>
  );
}
