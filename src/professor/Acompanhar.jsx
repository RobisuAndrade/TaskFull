import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Check, X } from 'lucide-react';
import { useDados } from '../lib/contexto.jsx';
import { useVoltar } from '../lib/voltar.jsx';
import { alunosDaPub, casaDaTurma, correcaoDe, entregaDe, paraCorrigir } from '../lib/consultas.js';
import { lerNota, mostrarNota } from '../lib/correcao.js';
import { avaliar, itensDevolvidos, notaSugerida, pedeResposta, preenchidas } from '../lib/lacunas.js';
import { prazo } from '../lib/datas.js';
import { Avatar, Campo, Confirmar, NaoAchei, Selo, Topo, Vazio, focarErro, useEnvio, useTelefone } from '../ui/Pecas.jsx';
import { Conferida, Frases, ou, Preencher } from '../ui/Lacunas.jsx';

// Uma atividade já enviada: quem está fazendo, quem entregou, quantas acertou. Atualiza sozinha.
export function Acompanhar() {
  const { e, acoes, avisar } = useDados();
  const { concluir } = useVoltar();
  const [enviando, enviar] = useEnvio();
  const { id } = useParams();
  const pub = e.publicacoes.find((p) => p.id === id && p.partes);
  if (!pub) return <NaoAchei para="/professor" />;
  const turma = e.turmas.find((t) => t.id === pub.turmaId);
  const alunos = alunosDaPub(e, pub);
  const total = pub.partes.filter(pedeResposta).length;
  const linha = (a) => {
    const chave = `${id}_${a.id}`;
    const entrega = entregaDe(e, id, a.id);
    const respostas = entrega?.respostas ?? e.andamento[chave]?.respostas;
    const feitas = preenchidas(respostas);
    const itens = avaliar(pub.partes, e.gabaritos[id], respostas, e.correcoes[chave]?.itens);
    const certas = itens.filter((i) => i.certo).length;
    const rever = itens.filter((i) => i.pendente).length;
    const devolvida = entrega && correcaoDe(e, entrega.id);
    const selo = devolvida ? <Selo cor="verde">{devolvida.nota === null ? 'Corrigida' : `Nota ${mostrarNota(devolvida.nota)}`}</Selo> : entrega ? <Selo cor="sol">Entregou</Selo> : feitas ? <Selo>Fazendo</Selo> : <Selo>Não começou</Selo>;
    return (
      <li key={a.id}>
        <Avatar nome={a.nome} foto={a.foto} />
        <div className="meio"><Link to={`/professor/corrigir/${chave}`}>{a.nome}</Link><p className="suave menor numeros">{feitas ? `${feitas} de ${total} preenchidas, ${certas} ${certas === 1 ? 'certa' : 'certas'}${rever ? `, ${rever} para conferir` : ''}` : 'Nada preenchido ainda'}</p></div>
        {selo}
      </li>
    );
  };
  return (
    <>
      <Topo titulo={pub.titulo} sub={`${turma?.nome ?? ''}${pub.prazo ? ` · entrega até ${prazo(pub.prazo)}` : ' · sem prazo'}`} voltar={`${casaDaTurma(turma)}/estudo`} />
      <div className="colunas lado">
        <section className="bloco">
          <h2>Respostas ao vivo</h2>
          {alunos.length ? <ul className="lista">{alunos.map(linha)}</ul> : <Vazio titulo="Ainda não há aluno aqui">Quando alguém entrar pelo link, já encontra esta atividade.</Vazio>}
          {alunos.length > 0 && <p className="suave menor" style={{ marginTop: 10 }}>Esta tela se atualiza sozinha. Toque no nome para ver as respostas e comentar.</p>}
        </section>
        <div>
          <section className="bloco"><h2>A atividade enviada</h2><div className="cartao">{pub.texto && <p className="texto-longo" style={{ marginBottom: 14 }}>{pub.texto}</p>}<Preencher partes={pub.partes} idioma={e.ajustes.idioma} /></div></section>
          <section className="bloco"><Confirmar rotulo="Excluir este envio" pergunta={`Excluir “${pub.titulo}” para ${alunos.length === 1 ? alunos[0].nome : 'todos que receberam'}? As respostas e correções também são apagadas. O original continua em Atividades predefinidas.`} sim="Excluir de vez" disabled={enviando}
            aoConfirmar={() => enviar(async () => { concluir(`${casaDaTurma(turma)}/estudo`, { longe: true }); if (await acoes.excluirPublicacao(id) !== false) avisar('Envio excluído. O original continua guardado.'); })} /></section>
        </div>
      </div>
    </>
  );
}

export function MesaExercicio({ pub, aluno }) {
  const { e, acoes, avisar } = useDados();
  const [enviando, enviar] = useEnvio();
  const { concluir } = useVoltar();
  const telefone = useTelefone();
  const chave = `${pub.id}_${aluno.id}`;
  const entrega = entregaDe(e, pub.id, aluno.id);
  const [c, setC] = useState(() => ({ itens: {}, comentario: '', nota: null, devolvidaEm: null, vista: false, ...e.correcoes[chave] }));
  const [nota, setNota] = useState(() => (c.nota !== null ? mostrarNota(c.nota) : c.devolvidaEm ? '' : null)); // null: segue a nota sugerida
  const [abertas, setAbertas] = useState({});
  const [erro, setErro] = useState('');
  const respostas = entrega?.respostas ?? e.andamento[chave]?.respostas ?? {};
  const itens = avaliar(pub.partes, e.gabaritos[pub.id], respostas, c.itens);
  const porK = new Map(itens.map((i) => [i.k, i]));
  const certas = itens.filter((i) => i.certo).length;
  const pendentes = itens.filter((i) => i.pendente).length;
  const sugerida = notaSugerida(itens);
  const notaNoCampo = nota ?? (entrega && !pendentes ? mostrarNota(sugerida) : '');
  const fila = paraCorrigir(e).filter((x) => x.id !== chave);

  const espera = useRef(null);
  const gravarJa = useRef();
  gravarJa.current = () => { if (!espera.current) return; clearTimeout(espera.current.id); const { dados } = espera.current; espera.current = null; acoes.salvarCorrecaoItens(pub.id, aluno.id, dados); };
  const salvar = (mudou) => {
    const novo = { ...c, ...mudou };
    setC(novo);
    clearTimeout(espera.current?.id);
    // Já devolvida: o aluno vê a mudança, então vai no mesmo formato da devolução.
    const dados = novo.devolvidaEm ? { ...novo, itens: itensDevolvidos(avaliar(pub.partes, e.gabaritos[pub.id], respostas, novo.itens)) } : novo;
    espera.current = { dados, id: setTimeout(() => gravarJa.current(), 500) };
  };
  useEffect(() => {
    const sair = () => gravarJa.current();
    window.addEventListener('pagehide', sair);
    return () => { window.removeEventListener('pagehide', sair); sair(); };
  }, []);
  const poeItem = (k, dados) => salvar({ itens: { ...c.itens, [k]: { ...c.itens[k], ...dados } } });

  const devolver = (ev) => {
    ev.preventDefault();
    if (pendentes) {
      document.querySelector('main .retorno.rever')?.scrollIntoView({ block: 'center' });
      return avisar(pendentes === 1 ? 'Falta conferir 1 resposta: diga se está certa ou errada.' : `Falta conferir ${pendentes} respostas: diga se estão certas ou erradas.`);
    }
    const n = notaNoCampo.trim() ? lerNota(notaNoCampo) : null;
    if (notaNoCampo.trim() && n === null) { setErro('A nota vai de 0 a 10. Ex.: 8,5'); return focarErro(); }
    clearTimeout(espera.current?.id);
    espera.current = null;
    const dados = { itens: itensDevolvidos(itens), comentario: c.comentario, nota: n, devolvidaEm: Date.now(), vista: false };
    enviar(async () => {
      if (await acoes.salvarCorrecaoItens(pub.id, aluno.id, dados) === false) return;
      avisar(c.devolvidaEm ? `Correção de ${aluno.nome} atualizada.` : `Correção devolvida para ${aluno.nome}.`);
      if (c.devolvidaEm) return setC(dados);
      concluir(fila.length ? `/professor/corrigir/${fila[0].id}` : `/professor/acompanhar/${pub.id}`);
    });
  };

  const comentar = (p) => {
    const i = porK.get(p.k);
    // Aberta quando errou; as certas abrem com um toque na resposta.
    if (i.pendente) {
      const decidir = (ok) => { setAbertas((x) => ({ ...x, [p.k]: true })); poeItem(p.k, { ok, sobre: i.resposta }); };
      return (
        <div className="retorno rever" key={p.k}>
          <p>{i.certa ? <>Você esperava: <b>{ou(i.certa)}</b></> : 'Esta resposta é você quem confere.'}</p>
          <div className="fichas"><button type="button" className="btn" onClick={() => decidir(true)}><Check size={18} aria-hidden="true" />Certa</button><button type="button" className="btn perigo" onClick={() => decidir(false)}><X size={18} aria-hidden="true" />Errada</button></div>
        </div>
      );
    }
    if (!abertas[p.k] && !i.comentario && (i.certo || i.situacao === 'vazia')) return null;
    return (
      <div className={`retorno ${i.certo ? 'certa' : ''}`} key={p.k}>
        <div className="linha-titulo">
          <p>{i.resposta && !i.certo && p.tipo !== 'livre' && <><del>{i.resposta}</del> </>}<b>{ou(i.certa)}</b>{i.situacao === 'acento' && !i.certo && <span className="suave menor"> só o acento</span>}</p>
          {i.resposta && <button type="button" className="link menor" onClick={() => poeItem(p.k, { ok: !i.certo, sobre: i.resposta })}>{i.certo ? 'Marcar como errada' : 'Aceitar como certa'}</button>}
        </div>
        {i.porque && <p className="suave menor">{i.porque}</p>}
        <div className="campo"><textarea rows={1} maxLength={1000} aria-label={`Comentário sobre ${i.resposta || i.certa}`} placeholder="Comentar esta resposta" value={i.comentario} onFocus={() => setAbertas((x) => ({ ...x, [p.k]: true }))} onChange={(ev) => poeItem(p.k, { comentario: ev.target.value })} /></div>
      </div>
    );
  };

  return (
    <>
      <Topo titulo={aluno.nome} sub={`${pub.titulo} · ${entrega ? (c.devolvidaEm ? 'já devolvida' : 'entregou') : 'fazendo agora'}`} voltar={`/professor/acompanhar/${pub.id}`}>
        {fila.length > 0 && <Link className="btn" to={`/professor/corrigir/${fila[0].id}`}>{telefone ? 'Próximo' : 'Próxima para corrigir'}</Link>}
      </Topo>
      <div className="colunas lado">
        <div>
          {!entrega && <p className="recado" style={{ marginBottom: 18 }}><span>Você está vendo ao vivo: as respostas aparecem enquanto {aluno.nome} preenche. Já pode comentar.</span></p>}
          {pub.texto && <p className="texto-longo suave" style={{ marginBottom: 14 }}>{pub.texto}</p>}
          <Frases partes={pub.partes} idioma={e.ajustes.idioma}
            lacuna={(p) => { const i = porK.get(p.k); return <button type="button" className="tocar" title="Comentar" onClick={() => setAbertas((x) => ({ ...x, [p.k]: !x[p.k] }))}><Conferida certo={i.certo} pendente={i.pendente} resposta={i.resposta} /></button>; }}
            depois={(ps) => ps.map(comentar)} />
          <p className="suave menor" style={{ marginTop: 14 }}>O site compara com a resposta que você marcou. Toque em qualquer resposta para comentar ou mudar.</p>
        </div>
        <form className="form acompanha" style={{ alignContent: 'start' }} noValidate onSubmit={devolver}>
          <p className="numeros"><b>{certas} de {itens.length}</b> certas</p>
          <Campo rotulo="Comentário geral" filho="textarea" maxLength={3000} value={c.comentario} placeholder={`O que ${aluno.nome} fez bem e o que pode melhorar`} onChange={(ev) => salvar({ comentario: ev.target.value })} />
          <div className="campo">
            <label htmlFor="nota">Nota</label>
            <div className="campo-nota numeros"><input id="nota" inputMode="decimal" autoComplete="off" maxLength={5} value={notaNoCampo} aria-invalid={Boolean(erro)} aria-describedby="nota-dica" onChange={(ev) => { setNota(ev.target.value); setErro(''); if (!c.devolvidaEm) salvar({ nota: lerNota(ev.target.value) }); }} /><span className="suave">de 10</span></div>
            <p id="nota-dica" className={erro ? 'erro' : 'suave menor'}>{erro || (pendentes ? 'Aparece quando você conferir todas as respostas.' : nota === null ? 'Calculada pelos acertos. Você pode mudar ou apagar.' : 'Pode deixar vazio se não quiser dar nota.')}</p>
          </div>
          <div className="barra-acao"><button className="btn forte cheio" disabled={enviando || !entrega}>{!entrega ? `Esperando ${aluno.nome} entregar` : c.devolvidaEm ? 'Devolver de novo' : `Devolver para ${aluno.nome}`}</button></div>
          <p className="suave menor">{c.devolvidaEm ? 'O aluno já vê as mudanças que você faz nos comentários.' : 'Seus comentários ficam salvos. O aluno só vê depois que você devolver.'}</p>
        </form>
      </div>
    </>
  );
}
