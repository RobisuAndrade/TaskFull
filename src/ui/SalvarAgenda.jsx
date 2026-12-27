import { useId, useState } from 'react';
import { createPortal } from 'react-dom';
import { CalendarPlus } from 'lucide-react';
import { useDados } from '../lib/contexto.jsx';
import { useJanela } from '../lib/voltar.jsx';
import { aindaVai } from '../lib/consultas.js';
import { diaLongo, hora } from '../lib/datas.js';
import { arquivoAgenda, eventoDaAula, linkArquivo, linkGoogleAgenda, seguidas } from '../lib/agenda.js';

// O iPad se apresenta como Mac, mas tem toque.
const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const android = /Android/.test(navigator.userAgent);
const semServidor = import.meta.env.MODE === 'previa';

// `professor` muda o nome do evento: o professor vê o aluno, o aluno vê o professor.
export function SalvarAgenda({ aula, turma, professor = false, className = 'link' }) {
  const { e } = useDados();
  const titulo = useId();
  const { caixa, abrir, fechar, fecharSemVoltar } = useJanela(`agenda${titulo}`);
  const [todas, setTodas] = useState(false);
  if (!aindaVai(aula)) return null;
  const total = seguidas(e.aulas, aula);
  const ev = eventoDaAula({
    aula, turma, professor, comoChamam: e.ajustes.comoChamam, vezes: todas ? total : 1,
    alunos: e.alunos.filter((a) => a.turmaId === aula.turmaId),
  });
  const arquivo = semServidor
    ? { href: `data:text/calendar;charset=utf-8,${encodeURIComponent(arquivoAgenda(ev))}`, download: 'aula.ics' }
    // Com o site instalado na tela inicial do iPhone, o arquivo só abre fora dele.
    : { href: linkArquivo(ev), ...(navigator.standalone ? { target: '_blank', rel: 'noopener' } : {}) };
  // Voltar no mesmo instante cancelaria o arquivo que está abrindo nesta aba.
  const opcao = (chave, rotulo, link) => <a key={chave} className="btn opcao" onClick={link.target ? fechar : fecharSemVoltar} {...link}><CalendarPlus size={20} aria-hidden="true" />{rotulo}</a>;
  const google = opcao('google', 'Google Agenda', { href: linkGoogleAgenda(ev), target: '_blank', rel: 'noopener noreferrer' });
  const iphone = opcao('iphone', 'iPhone ou iPad', arquivo);
  const samsung = opcao('samsung', 'Samsung ou outra agenda', arquivo);
  return (
    <>
      <button type="button" className={className} aria-haspopup="dialog" onClick={abrir}><CalendarPlus size={18} aria-hidden="true" />Salvar na minha agenda</button>
      {createPortal(
        <dialog className="caixa" ref={caixa} aria-labelledby={titulo} onClose={fechar} onClick={(x) => x.target === caixa.current && fechar()}>
          <div className="form">
            <div>
              <h2 id={titulo}>Salvar na minha agenda</h2>
              <p>{ev.titulo}</p>
              <p className="suave">{diaLongo(aula.inicio)}, {hora(aula.inicio)}</p>
            </div>
            {total > 1 && <label className="marcar"><input type="checkbox" checked={todas} onChange={(x) => setTodas(x.target.checked)} />Salvar as {total} aulas seguidas, uma por semana</label>}
            {apple ? [iphone, google, samsung] : [google, iphone, samsung]}
            <p className="suave menor">
              {android && 'Para Samsung ou outra agenda, abra o arquivo que baixar e escolha a agenda. '}
              {!android && !apple && 'Para salvar no iPhone ou no Samsung, abra o TaskFull no próprio telefone. No computador, essas opções baixam um arquivo. '}
              Se a aula mudar de horário, apague da agenda e salve de novo.
            </p>
            <button type="button" className="btn claro" onClick={fechar}>Fechar</button>
          </div>
        </dialog>, document.body)}
    </>
  );
}
