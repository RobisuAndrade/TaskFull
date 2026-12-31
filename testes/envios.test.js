import { test } from 'node:test';
import assert from 'node:assert/strict';
import { criarEnvios } from '../src/lib/envios.js';

// Um banco de mentira que responde quando o teste manda.
function montar() {
  const pedidos = [];
  const visto = { avisos: [], logo: 0, estado: { salvando: 0, falhas: [] } };
  const envios = criarEnvios({
    limite: 10,
    mandar: (m) => new Promise((sim, nao) => pedidos.push({ m, sim, nao })),
    recusouLogo: () => { visto.logo += 1; },
    aoMudar: (x) => { visto.estado = x; },
  });
  return { envios, pedidos, visto, avisar: (t) => envios.avisar(t, (x) => visto.avisos.push(x)) };
}
const respiro = () => new Promise((r) => setTimeout(r, 5));

test('banco lento: a tela segue na hora e "salvo" só aparece depois da confirmação', async () => {
  const { envios, pedidos, visto, avisar } = montar();
  assert.equal(await envios.guardar({ a: 1 }), true);
  avisar('Salvo.');
  await respiro();
  assert.equal(visto.estado.salvando, 1);
  assert.deepEqual(visto.avisos, []);
  avisar('Outro assunto'); // não tem a ver com a gravação: aparece já
  assert.deepEqual(visto.avisos, ['Outro assunto']);
  pedidos[0].sim();
  await respiro();
  assert.deepEqual(visto.avisos, ['Outro assunto', 'Salvo.']);
  assert.equal(visto.estado.salvando, 0);
  assert.equal(envios.temPendencia(), false);
});

test('recusa rápida: devolve false e o formulário continua aberto', async () => {
  const { envios, pedidos, visto } = montar();
  const x = envios.guardar({ a: 1 });
  pedidos[0].nao(new Error('não'));
  assert.equal(await x, false);
  assert.equal(visto.logo, 1);
  assert.equal(visto.estado.falhas.length, 0);
});

test('recusa depois: nunca diz "salvo", guarda para tentar de novo e só então roda o que dependia', async () => {
  const { envios, pedidos, visto, avisar } = montar();
  let limpou = 0;
  await envios.guardar({ 'aulas/t/1': 1 }, { depois: () => { limpou += 1; } });
  avisar('Salvo.');
  pedidos[0].nao(new Error('não'));
  await respiro();
  assert.deepEqual(visto.avisos, []);
  assert.equal(limpou, 0);
  assert.equal(visto.estado.falhas.length, 1);
  assert.equal(envios.temPendencia(), true);
  envios.repetir();
  assert.deepEqual(pedidos[1].m, { 'aulas/t/1': 1 });
  pedidos[1].sim();
  await respiro();
  assert.equal(limpou, 1);
  assert.equal(envios.temPendencia(), false);
});

test('mudar de novo o mesmo lugar esquece a falha antiga, para não gravar por cima', async () => {
  const { envios, pedidos, visto } = montar();
  await envios.guardar({ 'perfis/a': 1 });
  pedidos[0].nao(new Error('não'));
  await respiro();
  envios.guardar({ 'turmas/b': 1 });
  assert.equal(visto.estado.falhas.length, 1);
  envios.guardar({ 'perfis/a/nome': 2 });
  assert.equal(visto.estado.falhas.length, 0);
});

test('sair: espera o que falta, e a conta seguinte não herda nada', async () => {
  const { envios, pedidos, visto } = montar();
  await envios.guardar({ a: 1 });
  assert.equal(await envios.terminar(5), false);
  envios.limpar();
  pedidos[0].nao(new Error('não'));
  await respiro();
  assert.equal(visto.estado.falhas.length, 0);
  assert.equal(await envios.terminar(5), true);
});
