import { useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import { useDados } from '../lib/contexto.jsx';
import { useVoltar } from '../lib/voltar.jsx';
import { CORES } from '../App.jsx';
import { preciso } from '../lib/campos.js';
import { semNomeProprio, sugerirEspaco } from '../lib/montar.js';
import { BoasVindas } from '../ui/BoasVindas.jsx';
import { TrocarFoto } from '../ui/Foto.jsx';
import { Campo, Topo, useEnvio } from '../ui/Pecas.jsx';
import { CartaoGoogle } from './Google.jsx';

const NOMES = { azul: 'Azul', verde: 'Verde', vinho: 'Vinho', roxo: 'Roxo', petroleo: 'Azul-petróleo' };
const IDIOMAS = [['es-ES', 'Espanhol'], ['en-US', 'Inglês'], ['fr-FR', 'Francês'], ['it-IT', 'Italiano'], ['de-DE', 'Alemão'], ['pt-BR', 'Português']];

export function Ajustes() {
  const { e, acoes, avisar, conta } = useDados();
  const [enviando, enviar] = useEnvio();
  const { concluir } = useVoltar();
  // Enquanto a página não tem nome próprio, a tela recebe o professor e já sugere um.
  const [primeira] = useState(() => semNomeProprio(e.ajustes));
  const [f, setF] = useState(() => (primeira ? { ...e.ajustes, espaco: sugerirEspaco(e.ajustes.nome) } : e.ajustes));
  useEffect(() => { conta?.perfilVisto?.(); }, [conta]);
  const muda = (k) => (ev) => setF({ ...f, [k]: ev.target.value });
  const salvar = (ev) => {
    ev.preventDefault();
    const dados = { ...f, nome: f.nome.trim(), comoChamam: f.comoChamam.trim(), espaco: f.espaco.trim() };
    if (!dados.nome || !dados.comoChamam || !dados.espaco) return avisar('Preencha os três nomes.');
    enviar(async () => {
      if (await acoes.salvarAjustes(dados) === false) return;
      avisar(primeira ? `Pronto, sua página se chama ${dados.espaco}.` : 'Perfil salvo.');
      if (primeira) concluir('/professor');
    });
  };
  return (
    <>
      <Topo titulo={primeira ? 'Boas-vindas! Este é o seu perfil' : 'Seu perfil'} sub={primeira ? 'Confira seu nome e escolha o nome da sua página.' : undefined} />
      <div className="colunas lado">
        <form className="form estreito" onSubmit={salvar}>
          <div className="nome-pagina">
            <Campo rotulo="Nome da sua página" required maxLength={24} validar={preciso('Dê um nome para a sua página.')} dica="Pode ser o seu nome ou o nome do seu curso. Aparece no menu e nos convites." value={f.espaco} onChange={muda('espaco')} />
            <div>
              <p className="menor">Assim o aluno vê:</p>
              <BoasVindas ajustes={{ ...f, foto: e.ajustes.foto }} />
            </div>
          </div>
          <TrocarFoto nome={e.ajustes.nome} foto={e.ajustes.foto} quemVe="Seus alunos veem esta foto." />
          <Campo rotulo="Seu nome" required maxLength={40} validar={preciso('Escreva seu nome.')} value={f.nome} onChange={muda('nome')} />
          <Campo rotulo="Como os alunos veem você" required maxLength={40} validar={preciso('Escreva como os alunos veem você.')} dica="Ex.: Profe Lucía, Prof. Marcos, Teacher Ana" value={f.comoChamam} onChange={muda('comoChamam')} />
          <Campo rotulo="Língua das respostas" filho="select" dica="Usada para ler os textos em voz alta com o sotaque certo." value={f.idioma} onChange={muda('idioma')}>{IDIOMAS.map(([v, r]) => <option key={v} value={v}>{r}</option>)}</Campo>
          <fieldset>
            <legend>Cor</legend>
            <div className="cores">{Object.entries(CORES).map(([k, c]) => <label key={k} className="cor" style={{ '--c': c }} title={NOMES[k]}><input type="radio" name="cor" aria-label={NOMES[k]} checked={f.cor === k} onChange={() => setF({ ...f, cor: k })} /><Check size={22} aria-hidden="true" /></label>)}</div>
          </fieldset>
          <button className="btn forte" disabled={enviando} style={{ justifySelf: 'start' }}>{primeira ? 'Salvar e começar' : 'Salvar perfil'}</button>
        </form>
        <div><CartaoGoogle /></div>
      </div>
    </>
  );
}
