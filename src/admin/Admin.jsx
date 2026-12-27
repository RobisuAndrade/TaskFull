import { Link, useParams } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { useDados } from '../lib/contexto.jsx';
import { DIAS_SEMANA, horaCurta, quando } from '../lib/datas.js';
import { Avatar, Confirmar, NaoAchei, Selo, Topo, Vazio, useEnvio, useTelefone } from '../ui/Pecas.jsx';

const quantos = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
const SITUACAO = { liberado: ['verde', 'Liberado'], bloqueado: ['vermelho', 'Bloqueado'], esperando: ['sol', 'Esperando'] };
const Situacao = ({ de }) => <Selo cor={SITUACAO[de][0]}>{SITUACAO[de][1]}</Selo>;
const TIPOS = { turma: 'Turma nova', aluno: 'Aluno novo', atividade: 'Atividade', material: 'Material', aula: 'Aula' };

function Numeros({ itens }) {
  return <dl className="numeros-admin numeros">{itens.map(([rotulo, n]) => <div key={rotulo}><dt>{rotulo}</dt><dd>{n}</dd></div>)}</dl>;
}
const contagens = (t) => [['Turmas', t.turmas], ['Alunos', t.alunos], ['Atividades', t.atividades], ['Materiais', t.materiais], ['Aulas', t.aulas]];

function Acesso({ professor }) {
  const { acoes, avisar } = useDados();
  const [enviando, enviar] = useEnvio();
  const fazer = (fn, texto) => () => enviar(async () => { if (await fn(professor.id)) avisar(texto); });
  if (professor.situacao === 'liberado') return <Confirmar rotulo="Bloquear" pergunta={`Bloquear ${professor.nome}? A pessoa para de entrar na hora. Nada é apagado e dá para liberar de novo.`} sim="Bloquear" disabled={enviando} aoConfirmar={fazer(acoes.bloquear, `${professor.nome} não entra mais. Nada foi apagado.`)} />;
  return (
    <>
      {professor.situacao === 'esperando' && <button type="button" className="btn claro" disabled={enviando} aria-label={`Recusar ${professor.nome}`} onClick={fazer(acoes.recusar, 'Pedido recusado.')}>Recusar</button>}
      <button type="button" className="btn forte" disabled={enviando} aria-label={`${professor.situacao === 'esperando' ? 'Aceitar' : 'Liberar'} ${professor.nome}`} onClick={fazer(acoes.liberar, `${professor.nome} já pode usar o site.`)}>{professor.situacao === 'esperando' ? 'Aceitar' : 'Liberar'}</button>
    </>
  );
}

export function Pedidos({ sempre }) {
  const { admin } = useDados();
  const pedidos = admin.professores.filter((p) => p.situacao === 'esperando');
  if (!pedidos.length && !sempre) return null;
  return (
    <section className="bloco">
      <h2>Pedidos de professores</h2>
      {!pedidos.length && <Vazio titulo="Ninguém esperando">Quem cria conta de professor sem link aparece aqui para você aceitar ou recusar.</Vazio>}
      {pedidos.length > 0 && <ul className="lista">
        {pedidos.map((p) => (
          <li key={p.id}>
            <Avatar nome={p.nome} />
            <div className="meio"><b>{p.nome}</b><span className="suave menor">{p.email}{p.pediuEm && <><br />Pediu {quando(p.pediuEm)}</>}</span></div>
            <div className="acesso"><Acesso professor={p} /></div>
          </li>
        ))}
      </ul>}
    </section>
  );
}

function Novidades({ itens, comProfessor }) {
  const { admin } = useDados();
  if (!itens.length) return <Vazio titulo="Nada por enquanto">Turmas, atividades, materiais e aulas aparecem aqui quando forem criados.</Vazio>;
  return (
    <ul className="lista">
      {itens.map((n) => {
        const professor = admin.professores.find((p) => p.id === n.professorId)?.nome;
        return (
          <li key={`${n.tipo}-${n.id}`}>
            <div className="meio"><b>{n.titulo}</b><span className="suave menor">{[comProfessor && professor, !['turma', 'aluno'].includes(n.tipo) && n.turma, quando(n.em)].filter(Boolean).join(' · ')}</span></div>
            <Selo>{TIPOS[n.tipo]}</Selo>
          </li>
        );
      })}
    </ul>
  );
}

export function PainelAdmin() {
  const { admin, conta } = useDados();
  return (
    <>
      <Topo titulo="Painel"><button type="button" className="btn" onClick={conta.sair}>Sair</button></Topo>
      <Pedidos />
      <Numeros itens={[['Professores', admin.total.professores], ...contagens(admin.total)]} />
      <section className="bloco"><h2>Acrescentado há pouco</h2><Novidades itens={admin.novidades.slice(0, 10)} comProfessor /></section>
    </>
  );
}

export function ProfessoresAdmin() {
  const { admin } = useDados();
  const telefone = useTelefone();
  const lista = admin.professores.filter((p) => p.situacao !== 'esperando');
  const resumo = (p) => `${quantos(p.total.turmas, 'turma', 'turmas')} · ${quantos(p.total.alunos, 'aluno', 'alunos')}`;
  const ultima = (p) => (p.ultima ? quando(p.ultima) : 'nada ainda');
  let corpo;
  if (!lista.length) corpo = <Vazio titulo="Nenhum professor liberado">Aceite um pedido ou mande um link em Contas novas.</Vazio>;
  else if (telefone) {
    corpo = (
      <ul className="lista">
        {lista.map((p) => (
          <li className="linha-toque" key={p.id}>
            <Link to={`/admin/professores/${p.id}`}>
              <Avatar nome={p.nome} />
              <span className="meio"><b>{p.nome}</b><span className="suave menor">{resumo(p)}<br />Última novidade: {ultima(p)}</span></span>
              {p.situacao === 'bloqueado' && <Situacao de="bloqueado" />}
              <ChevronRight size={20} aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    );
  } else {
    corpo = (
      <div className="rolar" tabIndex={0} role="region" aria-label="Professores">
        <table className="numeros">
          <thead><tr>{['Professor', 'Turmas', 'Alunos', 'Atividades', 'Materiais', 'Aulas', 'Última novidade', 'Acesso'].map((c) => <th scope="col" key={c}>{c}</th>)}</tr></thead>
          <tbody>
            {lista.map((p) => (
              <tr key={p.id}>
                <th scope="row"><Link to={`/admin/professores/${p.id}`}>{p.nome}</Link></th>
                {['turmas', 'alunos', 'atividades', 'materiais', 'aulas'].map((k) => <td key={k}>{p.total[k]}</td>)}
                <td>{ultima(p)}</td>
                <td><Situacao de={p.situacao} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }
  return <><Topo titulo="Professores"><Link className="btn forte" to="/admin/contas">Convidar</Link></Topo>{corpo}</>;
}

export function ProfessorAdmin() {
  const { admin } = useDados();
  const { id } = useParams();
  const p = admin.professores.find((x) => x.id === id);
  if (!p) return <NaoAchei para="/admin/professores" />;
  return (
    <>
      <Topo titulo={p.nome} sub={p.email} voltar="/admin/professores"><Acesso professor={p} /></Topo>
      {p.situacao === 'bloqueado' && <p className="recado" style={{ marginBottom: 20 }}>Este professor está bloqueado: não vê nem muda nada. Os alunos dele continuam vendo o que já foi publicado.</p>}
      <Numeros itens={contagens(p.total)} />
      <section className="bloco">
        <h2>Turmas</h2>
        {p.turmas.length ? (
          <div className="grade">
            {p.turmas.map((t) => (
              <article className="cartao" key={t.id}>
                <h3>{t.nome}</h3>
                <p className="suave menor">{DIAS_SEMANA[t.dia]}, {horaCurta(t.horario)} · {quantos(t.alunos, 'aluno', 'alunos')}</p>
                <p className="menor" style={{ marginTop: 10 }}>{quantos(t.atividades, 'atividade', 'atividades')}, {quantos(t.materiais, 'material', 'materiais')} e {quantos(t.aulas, 'aula', 'aulas')}</p>
              </article>
            ))}
          </div>
        ) : <Vazio titulo="Nenhuma turma criada" />}
      </section>
      <section className="bloco"><h2>Acrescentado há pouco</h2><Novidades itens={admin.novidades.filter((n) => n.professorId === id).slice(0, 10)} /></section>
    </>
  );
}
