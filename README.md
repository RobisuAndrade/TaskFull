# TaskFull

Site para professor e aluno: atividades, correção de texto e áudio, notas, materiais e agenda.

**Hoje:** as telas funcionam com dados de exemplo, guardados só no navegador de quem abre. Login, banco e Google ainda não estão ligados.

## Rodar em qualquer computador

Precisa do [Node](https://nodejs.org) 22.12 ou mais novo.

```
npm install
npm run dev
```

Abra http://localhost:5173. Para ver professor e aluno ao mesmo tempo, abra duas abas: elas se atualizam sozinhas.

| Comando | Para que serve |
| --- | --- |
| `npm test` | Testa as regras (correção, notas, datas, links) |
| `npm run build` | Gera o site na pasta `dist` |
| `npm run previa` | Gera a demonstração em um arquivo só: `dist-previa/previa.html` |

## Onde fica cada coisa

- `src/professor` e `src/aluno`: as telas
- `src/ui`: peças usadas nos dois lados (áudio, texto corrigido, menu)
- `src/lib/dados.jsx`: único lugar que lê e grava. É ele que muda quando o banco entrar
- `src/lib/exemplo.js`: dados de exemplo
- `src/estilo.css`: cores e visual

## Cuidados para o passo do banco

- A correção em andamento fica separada da resposta (`correcoes`), porque o aluno só pode ler depois de devolvida.
- Cada aluno só pode ler as próprias respostas, notas e lembretes.
- Arquivos e áudios precisam de um lugar próprio para guardar. Hoje o arquivo salva só o nome.

Nunca colocar senha, chave ou arquivo `.env` neste repositório.
