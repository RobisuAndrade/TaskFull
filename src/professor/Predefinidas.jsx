import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ListChecks } from 'lucide-react';
import { useDados } from '../lib/contexto.jsx';
import { useVoltar } from '../lib/voltar.jsx';
import { alunosDa, fichasDe, gruposDe } from '../lib/consultas.js';
import { questoesDe } from '../lib/lacunas.js';
import { deCampos, paraCampoData, somaDias } from '../lib/datas.js';
import { Campo, Ficha, Guias, NaoAchei, Topo, Vazio, focarErro, useEnvio } from '../ui/Pecas.jsx';
import { NaLousa } from '../lousa/FrasesDaLousa.jsx';
import { chaveAtividade } from '../lib/guias.js';

export const LISTA = '/professor/materiais/predefinidas';

const ABAS = [['materiais', 'Materiais'], ['predefinidas', 'Atividades predefinidas', 'Atividades'], ['frases', 'Frases de apoio na lousa', 'Frases de apoio']];

export const AbasMateriais = ({ aba }) => <Guias rotulo="Partes de Materiais" base="/professor/materiais" aba={aba} guias={ABAS} />;

export function Predefinidas() {
  const { e } = useDados();
  const modelos = [...e.modelos].sort((a, b) => b.mudadoEm - a.mudadoEm);
  return (
    <>
      <Topo titulo="Materiais"><Link className="btn forte" to={`${LISTA}/nova`}>Nova atividade</Link></Topo>
      <AbasMateriais aba="predefinidas" />
      {!modelos.length ? <Vazio titulo="Nenhuma atividade predefinida ainda">Monte uma vez e envie quantas vezes quiser. Cada aluno recebe uma cópia, e o original fica sempre igual.<br /><Link className="btn" to={`${LISTA}/nova`}>Criar a primeira</Link></Vazio> : (
        <ul className="lista">
          {modelos.map((m) => {
            const n = questoesDe(m).length;
            const vezes = e.publicacoes.filter((p) => p.modeloId === m.id).length;
            return (
              <li key={m.id}>
                <span className="icone" aria-hidden="true"><ListChecks size={18} /></span>
                <div className="meio"><Link to={`${LISTA}/${m.id}`}>{m.titulo}</Link><p className="suave menor">{n === 1 ? '1 questão' : `${n} questões`}{vezes > 0 && ` · enviada ${vezes === 1 ? '1 vez' : `${vezes} vezes`}`}</p></div>
                <NaLousa chaves={[chaveAtividade(m.id)]} nome={m.titulo} />
                <Link className="btn" to={`${LISTA}/${m.id}/enviar`} aria-label={`Enviar ${m.titulo}`}>Enviar</Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

export function EnviarPredefinida() {
  const { e, acoes, avisar } = useDados();
  const [enviando, enviar] = useEnvio();
  const { concluir } = useVoltar();
  const { id } = useParams();
  const [endereco] = useSearchParams();
  const para = e.turmas.find((t) => t.id === endereco.get('para')); // quem vem da página de uma turma ou aluno já traz o destino
  const [turmas, setTurmas] = useState(para && !para.individual ? [para.id] : []);
  const [alunos, setAlunos] = useState(para?.individual ? [para.id] : []); // "turma/aluno"
  const [comPrazo, setComPrazo] = useState(false);
  const [data, setData] = useState(() => paraCampoData(somaDias(Date.now(), 7)));
  const [erros, setErros] = useState({});
  const modelo = e.modelos.find((m) => m.id === id);
  if (!modelo) return <NaoAchei para={LISTA} />;
  const grupos = gruposDe(e);
  const individuais = fichasDe(e);
  // Quem tem espaço individual aparece uma vez só, por ele.
  const jaTem = new Set(individuais.map((t) => t.id));
  const pessoas = [
    ...individuais.map((t) => ({ v: t.id, nome: t.nome, destino: { turmaId: t.id } })),
    ...grupos.flatMap((t) => alunosDa(e, t.id).filter((a) => !jaTem.has(a.id)).map((a) => ({ v: `${t.id}/${a.id}`, nome: a.nome, turma: t, destino: { turmaId: t.id, alunoId: a.id } }))),
  ].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  const jaVai = (p) => turmas.some((t) => t === p.destino.turmaId || alunosDa(e, t).some((a) => a.id === p.v));
  const escolhidos = pessoas.filter((p) => alunos.includes(p.v) && !jaVai(p));
  const troca = (lista, v) => (lista.includes(v) ? lista.filter((x) => x !== v) : [...lista, v]);

  const mandar = (ev) => {
    ev.preventDefault();
    const destinos = [...turmas.map((turmaId) => ({ turmaId })), ...escolhidos.map((p) => p.destino)];
    const prazo = comPrazo && data ? deCampos(data, '23:59') : null;
    const x = {};
    if (!destinos.length) x.quem = 'Escolha uma turma ou um aluno.';
    if (comPrazo && !prazo) x.data = 'Escolha até quando entregar.';
    else if (prazo && prazo < Date.now()) x.data = 'Esta data já passou.';
    setErros(x);
    if (Object.keys(x).length) return focarErro();
    enviar(async () => {
      const ids = await acoes.enviarModelo(modelo, destinos, prazo);
      if (!ids) return;
      avisar('Enviada. Ela já aparece no início do aluno.');
      concluir(ids.length === 1 ? `/professor/acompanhar/${ids[0]}` : LISTA);
    });
  };
  if (!e.turmas.length) return <><Topo titulo="Enviar atividade" voltar={LISTA} /><Vazio titulo="Ainda não há para quem enviar"><Link className="btn" to="/professor/alunos">Cadastrar aluno</Link></Vazio></>;
  return (
    <div className="estreito">
      <Topo titulo="Enviar atividade" sub={modelo.titulo} voltar={LISTA} />
      <form className="form" style={{ gap: 26 }} noValidate onSubmit={mandar}>
        {grupos.length > 0 && <fieldset><legend>Para uma turma inteira</legend><div className="fichas">{grupos.map((t) => <Ficha key={t.id} checked={turmas.includes(t.id)} onChange={() => { setTurmas(troca(turmas, t.id)); setErros({}); }}>{t.nome}</Ficha>)}</div></fieldset>}
        {pessoas.length > 0 && (
          <fieldset>
            <legend>{grupos.length ? 'Ou só para alguns alunos' : 'Para quem'}</legend>
            <div className="fichas">{pessoas.map((p) => { const junto = jaVai(p); return <Ficha key={p.v} disabled={junto} checked={junto || alunos.includes(p.v)} onChange={() => { setAlunos(troca(alunos, p.v)); setErros({}); }}>{p.nome}{p.turma && grupos.length > 1 && <span className="suave menor">{p.turma.nome}</span>}</Ficha>; })}</div>
          </fieldset>
        )}
        <fieldset>
          <legend>Prazo</legend>
          <div className="fichas">
            <Ficha tipo="radio" name="prazo" checked={!comPrazo} onChange={() => setComPrazo(false)}>Sem prazo, para fazer na aula</Ficha>
            <Ficha tipo="radio" name="prazo" checked={comPrazo} onChange={() => setComPrazo(true)}>Escolher uma data</Ficha>
          </div>
          {comPrazo && <div style={{ marginTop: 14 }}><Campo rotulo="Entregar até" type="date" value={data} erro={erros.data} dica="Vale até o fim do dia." onChange={(ev) => { setData(ev.target.value); setErros({}); }} /></div>}
        </fieldset>
        <div className="barra-acao">{erros.quem && <p className="erro" role="alert">{erros.quem}</p>}<button className="btn forte cheio" disabled={enviando}>{enviando ? 'Enviando' : 'Enviar'}</button></div>
        <p className="suave menor">Cada envio é uma cópia. O original continua igual em Atividades predefinidas.</p>
      </form>
    </div>
  );
}
