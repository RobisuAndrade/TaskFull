// Dia ocupado, folga ou imprevisto: marcar na agenda e avisar os alunos.
import { useState } from 'react';
import { Mail, MessageCircle } from 'lucide-react';
import { useDados } from '../lib/contexto.jsx';
import { aulasNoPeriodo, linkEmail, linkWhats, mensagemFolga, periodoFolga, quemAvisar, TIPOS_FOLGA, turmasAvisar } from '../lib/folgas.js';
import { diaMes, hora, nomeDia, paraCampoData } from '../lib/datas.js';
import { Avatar, Campo, Confirmar, Ficha, Selo, useEnvio, useTelefone } from '../ui/Pecas.jsx';
import { contatoDe, FormContato } from './Contato.jsx';

const quantas = (n) => (n === 1 ? '1 aula' : `${n} aulas`);
const diaHora = (a) => `${nomeDia(a.inicio)}, ${diaMes(a.inicio)}, ${hora(a.inicio)}`;

// folga: já existe e está sendo editada. aula: começou pelo botão "Não vou dar esta aula".
export function FormFolga({ folga, aula, dia, aoFechar, aoSalvar }) {
  const { e, acoes, avisar } = useDados();
  const [enviando, enviar] = useEnvio();
  const [f, setF] = useState(() => {
    const de = paraCampoData(aula?.inicio ?? dia ?? Date.now());
    return folga ? { tipo: folga.tipo, de: folga.de, ate: folga.ate === folga.de ? '' : folga.ate, recado: folga.recado } : { tipo: aula ? 'imprevisto' : 'folga', de, ate: '', recado: '' };
  });
  const aulasDe = (x) => aulasNoPeriodo(e, { de: x.de, ate: x.ate || x.de }, folga?.id);
  // Aulas que continuam valendo, mesmo no dia marcado.
  const [mantidas, setMantidas] = useState(() => new Set(aulasDe(f).filter((a) => (aula ? a.id !== aula.id : folga && !a.semAula)).map((a) => a.id)));
  const [erros, setErros] = useState({});
  const muda = (k) => (ev) => { setF({ ...f, [k]: ev.target.value }); setErros({}); };
  const aulas = aulasDe(f);
  const saem = aulas.filter((a) => !mantidas.has(a.id));
  const trocar = (id) => setMantidas((x) => { const n = new Set(x); if (!n.delete(id)) n.add(id); return n; });
  const salvar = (ev) => {
    ev.preventDefault();
    const ate = f.ate || f.de;
    const x = {};
    if (!f.de) x.de = 'Escolha o dia.';
    else if (ate < f.de) x.ate = 'O último dia precisa ser depois do primeiro.';
    else if (ate < paraCampoData(Date.now())) x[f.ate ? 'ate' : 'de'] = 'Esse dia já passou.';
    setErros(x);
    if (Object.keys(x).length) return;
    const ids = saem.map((a) => a.id);
    const recado = f.recado.trim();
    // Se a mensagem mudou, ninguém foi avisado da versão nova.
    const antes = folga ? e.aulas.filter((a) => a.semAula?.marca === folga.id).map((a) => a.id) : [];
    const igual = folga && folga.tipo === f.tipo && folga.recado === recado && antes.length === ids.length && ids.every((i) => antes.includes(i));
    enviar(async () => {
      const id = await acoes.salvarFolga({ id: folga?.id, tipo: f.tipo, de: f.de, ate, recado, avisados: igual ? folga.avisados : {} }, ids);
      if (!id) return;
      avisar(ids.length ? 'Marcado. Agora avise os alunos.' : 'Marcado na sua agenda.');
      aoSalvar({ id, de: f.de });
    });
  };
  return (
    <form className="cartao form" noValidate onSubmit={salvar}>
      <h2>{folga ? 'Editar dia sem aula' : 'Dia sem aula'}</h2>
      <fieldset>
        <legend>O que aconteceu</legend>
        <div className="fichas">{Object.entries(TIPOS_FOLGA).map(([k, t]) => <Ficha key={k} tipo="radio" name="tipo-folga" checked={f.tipo === k} onChange={() => setF({ ...f, tipo: k })}>{t.nome}</Ficha>)}</div>
      </fieldset>
      <Campo rotulo="Dia" type="date" value={f.de} erro={erros.de} onChange={muda('de')} />
      <Campo rotulo="Até (opcional)" type="date" min={f.de} value={f.ate} erro={erros.ate} dica="Só se for mais de um dia." onChange={muda('ate')} />
      <Campo rotulo="Recado para os alunos (opcional)" filho="textarea" style={{ minHeight: 76 }} maxLength={300} value={f.recado} placeholder="Depois combinamos outro horário." onChange={muda('recado')} />
      {aulas.length > 0 ? (
        <fieldset>
          <legend>Aulas que não vão acontecer</legend>
          {aulas.map((a) => (
            <label className="marcar" key={a.id}><input type="checkbox" checked={!mantidas.has(a.id)} onChange={() => trocar(a.id)} /><span>{e.turmas.find((t) => t.id === a.turmaId)?.nome}<small className="suave" style={{ display: 'block' }}>{diaHora(a)}</small></span></label>
          ))}
        </fieldset>
      ) : f.de && <p className="suave">Nenhuma aula marcada neste período.</p>}
      <div className="fichas"><button className="btn forte" disabled={enviando}>{saem.length && !folga ? 'Marcar e avisar' : 'Salvar'}</button><button type="button" className="btn" onClick={aoFechar}>Cancelar</button></div>
    </form>
  );
}

function Avisar({ folga, pessoa, grupo }) {
  const { e, acoes } = useDados();
  const telefone = useTelefone();
  const [contato, setContato] = useState(false);
  const quem = pessoa ?? grupo;
  const c = pessoa ? contatoDe(e, pessoa) : {};
  const texto = mensagemFolga({ nome: pessoa?.nome, professor: e.ajustes.comoChamam, tipo: folga.tipo, recado: folga.recado, aulas: quem.aulas });
  const abriu = () => acoes.marcarAvisado(folga.id, quem.id);
  const nome = pessoa ? pessoa.nome : `Grupo da turma ${grupo.nome}`;
  return (
    <li>
      <Avatar nome={quem.nome} foto={pessoa?.foto} />
      <div className="meio"><b>{nome}</b><span className="suave menor">{quem.aulas.length === 1 ? diaHora(quem.aulas[0]) : quantas(quem.aulas.length)}</span></div>
      {folga.avisados[quem.id] && <Selo cor="verde">Mensagem aberta</Selo>}
      {contato ? <FormContato aluno={pessoa} aoFechar={() => setContato(false)} /> : (
        <div className="fichas" style={{ flexBasis: '100%' }}>
          <a className="btn" href={linkWhats(c.telefone, texto)} target="_blank" rel="noopener noreferrer" aria-label={`Avisar ${nome} pelo WhatsApp`} onClick={abriu}><MessageCircle size={18} aria-hidden="true" />WhatsApp</a>
          {c.email && <a className="btn" href={linkEmail(c.email, 'Aviso sobre a nossa aula', texto, telefone)} {...(telefone ? {} : { target: '_blank', rel: 'noopener noreferrer' })} aria-label={`Avisar ${nome} por e-mail`} onClick={abriu}><Mail size={18} aria-hidden="true" />E-mail</a>}
          {pessoa && !c.telefone && <button type="button" className="link" onClick={() => setContato(true)}>Salvar telefone</button>}
        </div>
      )}
    </li>
  );
}

export function PainelFolga({ folga, aoEditar, aoFechar }) {
  const { e, acoes, avisar } = useDados();
  const [enviando, enviar] = useEnvio();
  const pessoas = quemAvisar(e, folga.id);
  const grupos = turmasAvisar(e, folga.id);
  const continuam = aulasNoPeriodo(e, folga, folga.id).filter((a) => !a.semAula).length;
  const saiu = e.aulas.some((a) => a.semAula?.marca === folga.id);
  return (
    <section className="cartao" aria-label="Dia sem aula">
      <h2>{TIPOS_FOLGA[folga.tipo].nome}</h2>
      <p>{periodoFolga(folga)}</p>
      {folga.recado && <p className="suave" style={{ overflowWrap: 'anywhere' }}>{folga.recado}</p>}
      {continuam > 0 && <p style={{ marginTop: 10 }}>{continuam === 1 ? '1 aula continua marcada' : `${continuam} aulas continuam marcadas`} neste período. Para cancelar, toque em Editar.</p>}
      {pessoas.length + grupos.length > 0 && (
        <>
          <h3 style={{ marginTop: 18 }}>Avisar os alunos</h3>
          <p className="suave menor" style={{ margin: '4px 0 10px' }}>O aviso já aparece no site para eles. Aqui, a mensagem abre pronta e você só envia. Sem telefone salvo, o WhatsApp pergunta para quem mandar.</p>
          <ul className="lista">
            {grupos.map((g) => <Avisar key={g.id} folga={folga} grupo={g} />)}
            {pessoas.map((p) => <Avisar key={p.id} folga={folga} pessoa={p} />)}
          </ul>
        </>
      )}
      <div className="form" style={{ gap: 8, marginTop: 16 }}>
        <button type="button" className="btn claro" onClick={aoEditar}>Editar</button>
        <Confirmar rotulo="Tirar da agenda" pergunta={saiu ? 'Tirar? As aulas canceladas por isto voltam a valer. Avise quem já recebeu a mensagem.' : 'Tirar esta marcação da sua agenda?'} sim="Tirar" disabled={enviando}
          aoConfirmar={() => enviar(async () => { if (await acoes.excluirFolga(folga.id) !== false) { avisar(saiu ? 'Pronto. As aulas voltaram a valer.' : 'Pronto, tirei da agenda.'); aoFechar(); } })} />
        <button type="button" className="btn claro" onClick={aoFechar}>Fechar</button>
      </div>
    </section>
  );
}
