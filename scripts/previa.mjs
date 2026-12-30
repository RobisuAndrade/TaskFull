// Junta o HTML, o CSS e o JS da pasta dist-previa em um arquivo só: dist-previa/previa.html
import { readFileSync, writeFileSync } from 'node:fs';

const pasta = 'dist-previa';
const busca = 'Demonstração clicável de um site de aulas em português: o professor publica atividades, corrige texto e áudio, dá nota e marca aulas; o aluno responde e vê a correção. Dados de exemplo, tela branca com azul e amarelo.';
let html = readFileSync(`${pasta}/index.html`, 'utf8');
let js = '';
html = html
  .replace('</title>', `</title><meta name="claude:search" content="${busca}">`)
  .replace(/<link rel="(icon|apple-touch-icon|manifest)"[^>]*>\s*/g, '')
  .replace(/<link rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/g, (_, h) => `<style>${readFileSync(pasta + h, 'utf8')}</style>`)
  .replace(/<script type="module"[^>]*src="([^"]+)"[^>]*><\/script>/g, (_, s) => { js += readFileSync(pasta + s, 'utf8'); return ''; })
  .replace('</body>', () => `<script type="module">${js.replaceAll('</script', '<\\/script')}</script></body>`);
writeFileSync(`${pasta}/previa.html`, html);
console.log(`previa.html: ${Math.round(html.length / 1024)} KB`);
