import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { conteudoConfere } from '../src/lib/arquivos.js';
import { lerEventos } from '../src/lib/agenda.js';
import { limparNomes, linkMeet, linkSeguro } from '../src/lib/links.js';

const bytes = (t) => new TextEncoder().encode(t);

test('arquivo: o conteúdo precisa ser do tipo que o nome diz', () => {
  for (const x of ['pdf', 'docx', 'doc', 'xls', 'jpg', 'png', 'rtf', 'mp3']) for (const mau of ['<?php system($_GET[0]);', '<html><script>', 'MZ\u0000\u0001']) assert.equal(conteudoConfere(`a.${x}`, bytes(mau)), false, `${x} ${mau}`);
  assert.equal(conteudoConfere('a.php', bytes('oi')), false);
  assert.equal(conteudoConfere('a.txt', bytes('MZ')), false);
  assert.ok(conteudoConfere('a.txt', bytes('hola')));
  assert.ok(conteudoConfere('a.PDF', bytes('\n%PDF-1.7')));
  assert.ok(conteudoConfere('a.docx', bytes('PK\u0003\u0004')));
  assert.ok(conteudoConfere('a.doc', Uint8Array.of(0xd0, 0xcf, 0x11, 0xe0)));
  assert.ok(conteudoConfere('a.png', Uint8Array.of(0x89, 0x50, 0x4e, 0x47)));
  assert.ok(conteudoConfere('a.jpg', Uint8Array.of(0xff, 0xd8, 0xff, 0xe0)));
  assert.ok(conteudoConfere('a.mp3', Uint8Array.of(0xff, 0xfb, 0x90)));
});

test('nome perde < e >; o resto do que a pessoa escreve fica igual', () => {
  assert.deepEqual(limparNomes({ 'perfis/x': { nome: '<b>Zé</b> & Cia', cor: 'azul' }, 'turmas/y/nome': 'A<2', 'publicacoes/t/p': { titulo: 'a < b', respostas: ['texto'] }, z: null, n: 3 }),
    { 'perfis/x': { nome: 'bZé/b & Cia', cor: 'azul' }, 'turmas/y/nome': 'A2', 'publicacoes/t/p': { titulo: 'a < b', respostas: ['texto'] }, z: null, n: 3 });
});

test('link perigoso não vira link', () => {
  for (const x of ['javascript:alert(1)', ' JaVaScRiPt:alert(1)', 'data:text/html,<script>', 'vbscript:x']) assert.equal(linkSeguro(x), null);
  for (const x of ['https://meet.google.com.mau.com/a', 'https://mau.com/meet.google.com', 'http://meet.google.com/a']) assert.equal(linkMeet(x), null);
});

test('endereço da agenda escrito errado é recusado, sem derrubar o servidor', () => {
  for (const g of ['map', 'constructor', '', '-1', '9']) assert.equal(lerEventos(new URLSearchParams({ t: 'Aula com Ana', d: '', m: '', a: `x.${(Date.UTC(2027, 0, 1) / 60_000).toString(36)}.60.${g}` })), null, g);
});

test('cabeçalhos ligados, e arquivo que não existe não abre a página do site', () => {
  const v = JSON.parse(readFileSync('vercel.json'));
  const h = Object.fromEntries(v.headers[0].headers.map((x) => [x.key, x.value]));
  assert.ok(h['Content-Security-Policy']);
  const script = /script-src ([^;]+)/.exec(h['Content-Security-Policy'])[1];
  assert.doesNotMatch(script, /unsafe-inline|'unsafe-eval'|\*(\s|$)|data:|blob:/);
  const pagina = new RegExp(`^${v.rewrites[0].source}$`);
  for (const x of ['/', '/entrar/ABC-234', '/professor/lousa/-Oabc_1/x', '/horarios/abc']) assert.match(x, pagina);
  for (const x of ['/.env', '/.git/config', '/backup.zip', '/wp-login.php', '/api/x', '/assets/a.js.map']) assert.doesNotMatch(x, pagina);
});
