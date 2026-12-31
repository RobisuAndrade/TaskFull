import { useId, useState } from 'react';
import { Download, FileText, Paperclip, X } from 'lucide-react';
import { useDados } from '../lib/contexto.jsx';
import { ACEITOS, MAX_ANEXOS, formatoNovo, leitorDe, nomeCurto, recusaArquivo, recusaConteudo, rotuloArquivo, siglaDe, tamanhoArquivo, tipoArquivo } from '../lib/arquivos.js';
import { baixar } from '../lib/imagem.js';
import { Leitor, lerUmaVez } from './Leitor.jsx';

const detalhe = (a) => [rotuloArquivo(a.nome), a.tamanho && tamanhoArquivo(a.tamanho)].filter(Boolean).join(' · ');

// O arquivo de um material ou atividade: abre aqui mesmo, e também dá para baixar.
export function Anexo({ anexo, abrirLogo }) {
  const { acoes } = useDados();
  const [baixando, setBaixando] = useState(false);
  const legivel = leitorDe(anexo.nome);
  const [aberto, setAberto] = useState(Boolean(abrirLogo && legivel));
  const id = useId();
  const novo = formatoNovo(anexo.nome);
  const baixarArquivo = async () => {
    setBaixando(true);
    try { const dados = await lerUmaVez(acoes, anexo); if (dados) baixar(dados, anexo.nome, tipoArquivo(anexo.nome)); } finally { setBaixando(false); }
  };
  return (
    <section className={`arquivo ${aberto ? 'aberto' : ''}`} aria-label={anexo.nome}>
      <div className="arquivo-topo">
        <MarcaArquivo nome={anexo.nome} />
        <span className="arquivo-nome">{anexo.nome}<small className="suave">{baixando ? 'Baixando' : detalhe(anexo)}</small></span>
        {legivel && <button type="button" className="btn" aria-expanded={aberto} aria-controls={id} aria-label={`${aberto ? 'Fechar' : 'Ver'} ${anexo.nome}`} onClick={() => setAberto(!aberto)}>{aberto ? 'Fechar' : 'Ver'}</button>}
        <button type="button" className="btn claro quadrado" disabled={baixando} aria-label={`Baixar ${anexo.nome}`} title="Baixar" onClick={baixarArquivo}><Download size={18} aria-hidden="true" /></button>
      </div>
      {!legivel && <p className="suave menor arquivo-nota">Este formato só abre baixando.{novo && ` Para ver aqui, salve o arquivo como ${novo} e envie de novo.`}</p>}
      <div id={id}>{aberto && <Leitor anexo={anexo} />}</div>
    </section>
  );
}

// Quadradinho com a cor do programa: azul Word, verde Excel, laranja PowerPoint.
export const MarcaArquivo = ({ nome }) => <span className="marca-arquivo" data-tipo={rotuloArquivo(nome)} aria-hidden="true">{siglaDe(nome)}</span>;

// No formulário: anexo já guardado tem id; o recém-escolhido tem "arquivo" e só sobe ao salvar.
export function EscolherAnexos({ anexos, aoMudar }) {
  const id = useId();
  const [recusas, setRecusas] = useState([]);
  const cheio = anexos.length >= MAX_ANEXOS;
  const escolher = async (ev) => {
    const escolhidos = [...ev.target.files]; // limpar o campo esvazia a lista dele
    ev.target.value = '';
    const lista = [...anexos];
    const nao = [];
    for (const x of escolhidos) {
      const motivo = recusaArquivo(x) ?? await recusaConteudo(x).catch(() => `Não consegui ler “${x.name}”. Escolha o arquivo de novo.`);
      if (motivo) nao.push(motivo);
      else if (lista.length >= MAX_ANEXOS) nao.push(`“${x.name}” ficou de fora: cabem ${MAX_ANEXOS} arquivos por publicação.`);
      else lista.push({ chave: crypto.randomUUID?.() ?? `${Math.random()}`, nome: nomeCurto(x.name), tamanho: x.size, arquivo: x });
    }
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
