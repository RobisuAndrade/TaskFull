import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useDados } from '../lib/contexto.jsx';
import { alunosDa, correcaoDe, ehPara, entregaDe } from '../lib/consultas.js';
import { mostrarNota } from '../lib/correcao.js';
import { prazo } from '../lib/datas.js';
import { Campo, IconePub, Selo, Vazio, formatoDe } from '../ui/Pecas.jsx';

function SeloPub({ pub, aluno }) {
  const { e } = useDados();
  if (pub.status === 'rascunho') return <Selo>Rascunho</Selo>;
  const alunos = aluno ? [aluno] : alunosDa(e, pub.turmaId);
  if (pub.tipo === 'material') {
    const viram = alunos.filter((a) => pub.vistoPor.includes(a.id)).length;
    return aluno ? <Selo cor={viram ? 'verde' : ''}>{viram ? 'Já viu' : 'Ainda não viu'}</Selo> : <Selo>Visto por {viram} de {alunos.length}</Selo>;
  }
  const destino = alunos.filter((a) => ehPara(pub, a.id));
  const entregas = destino.map((a) => entregaDe(e, pub.id, a.id)).filter(Boolean);
  const corrigida = destino.length > 0 && entregas.length === destino.length && entregas.every((x) => correcaoDe(e, x.id));
  if (aluno) {
    const nota = corrigida && correcaoDe(e, entregas[0].id).nota;
    return corrigida ? <Selo cor="verde">{nota === null ? 'Corrigida' : `Nota ${mostrarNota(nota)}`}</Selo> : <Selo cor="sol">{entregas.length ? 'Para corrigir' : 'Falta entregar'}</Selo>;
  }
  return corrigida ? <Selo cor="verde">Corrigida</Selo> : <Selo cor="sol">{entregas.length} de {destino.length} entregues</Selo>;
}

function Lista({ titulo, vazio, pubs, aluno }) {
  const { e } = useDados();
  const detalhe = (p) => [p.tema, p.tipo === 'material' ? formatoDe(p) : p.prazo && `entrega até ${prazo(p.prazo)}`, !aluno && p.para && `só para ${e.alunos.find((a) => a.id === p.para)?.nome ?? 'um aluno'}`].filter(Boolean).join(' · ');
  return (
    <section className="bloco">
      <h2>{titulo}</h2>
      {pubs.length ? (
        <ul className="lista">
          {pubs.map((p) => (
            <li key={p.id}>
              <IconePub pub={p} />
              <div className="meio">
                <Link to={p.tipo === 'material' ? `/professor/materiais/ver/${p.id}` : `/professor/publicar/${p.id}`}>{p.titulo || 'Sem título'}</Link>
                {p.texto && <p className="descricao">{p.texto}</p>}
                {detalhe(p) && <p className="suave menor">{detalhe(p)}</p>}
              </div>
              <SeloPub pub={p} aluno={aluno} />
            </li>
          ))}
        </ul>
      ) : <Vazio titulo={vazio} />}
    </section>
  );
}

// Manda para esta turma ou aluno algo que a professora já tem. Abre pronto para conferir antes de enviar.
function JaTenho({ destino }) {
  const { e } = useDados();
  const navegar = useNavigate();
  const [escolha, setEscolha] = useState('');
  const outras = e.publicacoes.filter((p) => p.turmaId !== destino.id && !p.partes);
  const opcoes = (ps) => ps.map((p) => <option key={p.id} value={`/professor/publicar?copiar=${p.id}&turma=${destino.id}`}>{p.titulo || 'Sem título'}</option>);
  if (!e.guardados.length && !outras.length && !e.modelos.length) return null;
  return (
    <form className="ja-tenho" onSubmit={(ev) => { ev.preventDefault(); if (escolha) navegar(escolha); }}>
      <Campo rotulo="Ou use algo que você já tem" filho="select" value={escolha} onChange={(ev) => setEscolha(ev.target.value)}>
        <option value="">Escolher</option>
        {e.guardados.length > 0 && <optgroup label="Guardados só para mim">{opcoes(e.guardados)}</optgroup>}
        {outras.length > 0 && <optgroup label="De outras turmas e alunos">{opcoes(outras)}</optgroup>}
        {e.modelos.length > 0 && <optgroup label="Atividades predefinidas">{e.modelos.map((m) => <option key={m.id} value={`/professor/materiais/predefinidas/${m.id}/enviar?para=${destino.id}`}>{m.titulo}</option>)}</optgroup>}
      </Campo>
      <button className="btn" disabled={!escolha}>Conferir e enviar</button>
    </form>
  );
}

// destino: a turma, ou o espaço individual do aluno. aluno: na página de uma pessoa, mostra só o que é dela.
export function Estudo({ destino, aluno, grupo }) {
  const { e } = useDados();
  const pubs = e.publicacoes.filter((p) => (aluno ? (destino && p.turmaId === destino.id) || p.para === aluno.id : p.turmaId === destino.id)).sort((a, b) => b.criadaEm - a.criadaEm);
  return (
    <>
      {destino ? (
        <div className="cartao form" style={{ marginBottom: 28 }}>
          <div className="fichas">
            <Link className="btn forte" to={`/professor/publicar?turma=${destino.id}`}>Nova atividade</Link>
            <Link className="btn" to={`/professor/publicar?turma=${destino.id}&tipo=material`}>Novo material</Link>
          </div>
          <JaTenho destino={destino} />
        </div>
      ) : <p className="suave" style={{ marginBottom: 24 }}>Para mandar algo só para esta pessoa, use uma <Link to="/professor/materiais/predefinidas">atividade predefinida</Link>.</p>}
      <Lista titulo="Atividades" vazio="Nenhuma atividade ainda" pubs={pubs.filter((p) => p.tipo === 'atividade')} aluno={aluno} />
      <Lista titulo="Materiais de estudo" vazio="Nenhum material ainda" pubs={pubs.filter((p) => p.tipo === 'material')} aluno={aluno} />
      {aluno && grupo && <p style={{ marginTop: 20 }}><Link className="link" to={`/professor/turmas/${grupo.id}/estudo`}>Ver também o que foi para a turma {grupo.nome}</Link></p>}
    </>
  );
}
