import { useEffect, useState } from 'react';
import { Camera } from 'lucide-react';
import { useDados } from '../lib/contexto.jsx';
import { abrirFoto } from '../lib/imagem.js';
import { useEtapa } from '../lib/voltar.jsx';
import { Avatar, useEnvio } from './Pecas.jsx';
import { Recorte } from './Recorte.jsx';

export function TrocarFoto({ nome, foto, quemVe }) {
  const { acoes, avisar } = useDados();
  const [enviando, enviar] = useEnvio();
  const [imagem, setImagem] = useState(null);
  const [ajustando, { abrir, fechar }] = useEtapa('foto', false);
  // Fechou, ou recarregou a página no meio do ajuste: a foto escolhida não existe mais.
  useEffect(() => {
    if (!ajustando) setImagem(null);
    else if (!imagem) fechar();
  }, [ajustando]);
  useEffect(() => () => { if (imagem) URL.revokeObjectURL(imagem.url); }, [imagem]);
  const salvar = (nova, texto) => enviar(async () => {
    if (await acoes.salvarFoto(nova) === false) return;
    avisar(texto);
    if (nova) fechar();
  });
  const escolher = (ev) => {
    const arquivo = ev.target.files[0];
    ev.target.value = '';
    if (!arquivo) return;
    enviar(async () => {
      try { setImagem(await abrirFoto(arquivo)); } catch { return avisar('Não consegui abrir esta imagem. Use uma foto JPG ou PNG.'); }
      abrir();
    });
  };
  return (
    <div className="trocar-foto">
      <Avatar nome={nome} foto={foto} />
      <div>
        <div className="fichas">
          <label className="btn">
            <input type="file" accept="image/jpeg,image/png,image/webp" disabled={enviando} onChange={escolher} />
            <Camera size={18} aria-hidden="true" />{enviando ? 'Aguarde' : foto ? 'Trocar foto' : 'Colocar foto'}
          </label>
          {foto && <button type="button" className="btn claro" disabled={enviando} onClick={() => salvar(null, 'Foto tirada.')}>Tirar</button>}
        </div>
        <p className="suave menor" style={{ marginTop: 6 }}>{quemVe}</p>
      </div>
      {ajustando && imagem && <Recorte imagem={imagem} enviando={enviando} aoSalvar={(nova) => salvar(nova, 'Foto salva.')} aoFechar={fechar} />}
    </div>
  );
}
