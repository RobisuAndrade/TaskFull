// A tela responde na hora e o banco termina de salvar depois. Sem React e sem Firebase, para dar para testar.
// O Firebase já mostra a mudança antes da resposta, e desfaz sozinho se o banco recusar.
// Aqui fica o resto: quanto esperar, quando dizer "salvo" e o que fazer com o que não foi salvo.
const cruzam = (a, b) => Object.keys(a).some((x) => Object.keys(b).some((y) => x === y || x.startsWith(`${y}/`) || y.startsWith(`${x}/`)));

// mandar(mudancas) grava de verdade. recusouLogo(erro, seRecusar): o banco recusou enquanto a tela ainda esperava.
// aoMudar({ salvando, falhas }): para a tela mostrar "Salvando" e o que falhou.
export function criarEnvios({ mandar, recusouLogo, aoMudar, limite = 100 }) {
  let falhas = [];
  let ultimo = null; // o envio que a tela acabou de dar como feito
  let vez = 0; // muda quando troca a conta: o que era da outra não aparece mais
  const abertos = new Set(); // sem resposta do banco
  const lentos = new Set(); // destes, os que passaram do limite
  const mudou = () => aoMudar({ salvando: lentos.size, falhas });

  // Resolve em até um décimo de segundo: false se o banco já recusou, true nos outros casos.
  async function guardar(mudancas, { seRecusar, depois } = {}) {
    const minha = vez;
    let telaEspera = true;
    // Repetir uma mudança velha por cima desta apagaria a nova.
    if (falhas.some((f) => cruzam(f.mudancas, mudancas))) { falhas = falhas.filter((f) => !cruzam(f.mudancas, mudancas)); mudou(); }
    const envio = mandar(mudancas).then(() => { depois?.(); return true; }, (erro) => {
      if (minha !== vez) return false;
      if (telaEspera) recusouLogo(erro, seRecusar);
      else falhas = [...falhas, { mudancas, seRecusar, depois, erro }];
      return false;
    }).then((ok) => { abertos.delete(envio); lentos.delete(envio); if (minha === vez) mudou(); return ok; });
    abertos.add(envio);
    let relogio;
    const logo = await Promise.race([envio, new Promise((r) => { relogio = setTimeout(r, limite, null); })]);
    clearTimeout(relogio);
    telaEspera = false;
    if (logo === false) return false;
    if (abertos.has(envio) && minha === vez) { lentos.add(envio); mudou(); }
    // Vale só para o aviso que a tela dá em seguida, na mesma tacada.
    ultimo = envio;
    setTimeout(() => { if (ultimo === envio) ultimo = null; });
    return true;
  }

  return {
    guardar,
    // "Contato salvo." só aparece quando o banco confirmar. Se ele recusar, aparece só o aviso da falha.
    avisar: (texto, mostrar) => { if (ultimo) ultimo.then((ok) => ok && mostrar(texto)); else mostrar(texto); },
    repetir: () => { const antes = falhas; falhas = []; mudou(); for (const { mudancas, seRecusar, depois } of antes) guardar(mudancas, { seRecusar, depois }); },
    descartar: () => { falhas = []; mudou(); },
    // Espera o que falta, até ms. Devolve false se ainda sobrou algo sem salvar.
    terminar: async (ms) => { let id; await Promise.race([Promise.all(abertos), new Promise((r) => { id = setTimeout(r, ms); })]); clearTimeout(id); return abertos.size === 0; },
    temPendencia: () => abertos.size > 0 || falhas.length > 0,
    limpar: () => { vez += 1; falhas = []; ultimo = null; abertos.clear(); lentos.clear(); mudou(); },
  };
}
