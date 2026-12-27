import { Camera } from 'lucide-react';
import { useDados } from '../lib/contexto.jsx';
import { prepararFoto } from '../lib/imagem.js';
import { Avatar, useEnvio } from './Pecas.jsx';

export function TrocarFoto({ nome, foto, quemVe }) {
  const { acoes, avisar } = useDados();
  const [enviando, enviar] = useEnvio();
  const salvar = (nova, texto) => enviar(async () => { if (await acoes.salvarFoto(nova) !== false) avisar(texto); });
  const escolher = (ev) => {
    const arquivo = ev.target.files[0];
    ev.target.value = '';
    if (!arquivo) return;
    enviar(async () => {
      let nova;
      try { nova = await prepararFoto(arquivo); } catch { return avisar('Não consegui abrir esta imagem. Use uma foto JPG ou PNG.'); }
      if (await acoes.salvarFoto(nova) !== false) avisar('Foto salva.');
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
    </div>
  );
}
