import { useId, useState } from 'react';
import { Download, FileText, Paperclip, X } from 'lucide-react';
import { useDados } from '../lib/contexto.jsx';
import { ACEITOS, MAX_ANEXOS, nomeCurto, recusaArquivo, rotuloArquivo, tamanhoArquivo } from '../lib/arquivos.js';

const detalhe = (a) => [rotuloArquivo(a.nome), a.tamanho && tamanhoArquivo(a.tamanho)].filter(Boolean).join(' · ');

// O que o aluno (e o professor) toca para baixar.
export function Anexo({ anexo }) {
  const { acoes } = useDados();
  const [baixando, setBaixando] = useState(false);
  const abrir = async () => { setBaixando(true); try { await acoes.baixarAnexo(anexo); } finally { setBaixando(false); } };
  return (
    <button type="button" className="anexo baixar" disabled={baixando} aria-label={`Baixar ${anexo.nome}`} onClick={abrir}>
      <FileText size={20} aria-hidden="true" />
      <span>{anexo.nome}<small className="suave">{baixando ? 'Baixando' : detalhe(anexo)}</small></span>
      <Download size={18} aria-hidden="true" />
    </button>
  );
}

// No formulário: anexo já guardado tem id; o recém-escolhido tem "arquivo" e só sobe ao salvar.
export function EscolherAnexos({ anexos, aoMudar }) {
  const id = useId();
  const [recusas, setRecusas] = useState([]);
  const cheio = anexos.length >= MAX_ANEXOS;
  const escolher = (ev) => {
    const lista = [...anexos];
    const nao = [];
    for (const x of ev.target.files) {
      const motivo = recusaArquivo(x);
      if (motivo) nao.push(motivo);
      else if (lista.length >= MAX_ANEXOS) nao.push(`“${x.name}” ficou de fora: cabem ${MAX_ANEXOS} arquivos por publicação.`);
      else lista.push({ chave: crypto.randomUUID?.() ?? `${Math.random()}`, nome: nomeCurto(x.name), tamanho: x.size, arquivo: x });
    }
    ev.target.value = '';
    setRecusas(nao);
    if (lista.length > anexos.length) aoMudar(lista);
  };
  return (
    <div className="campo">
      <span className="rotulo">Arquivos (opcional)</span>
      {anexos.map((a) => (
        <div className="anexo" key={a.chave ?? a.id}>
          <FileText size={20} aria-hidden="true" />
          <span>{a.nome}<small className="suave">{detalhe(a)}</small></span>
          <button type="button" className="btn quadrado" aria-label={`Tirar ${a.nome}`} onClick={() => { setRecusas([]); aoMudar(anexos.filter((x) => x !== a)); }}><X size={18} /></button>
        </div>
      ))}
      {!cheio && (
        <label className="soltar" htmlFor={id}>
          <input id={id} type="file" multiple accept={ACEITOS} aria-describedby={`${id}-d`} onChange={escolher} />
          <Paperclip size={18} aria-hidden="true" /><b>{anexos.length ? 'Adicionar outro' : 'Escolher arquivo'}</b><span className="suave so-mouse">ou arraste para cá</span>
        </label>
      )}
      {recusas.map((r) => <p className="erro" role="alert" key={r}>{r}</p>)}
      <p id={`${id}-d`} className="suave menor">Word, PDF, PowerPoint, Excel, imagem ou MP3. Até 5 MB cada, {MAX_ANEXOS} por publicação.</p>
    </div>
  );
}
