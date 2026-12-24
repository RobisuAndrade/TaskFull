# TaskFull

Site para professor e aluno: atividades, correção de texto e áudio, notas, materiais e agenda.

O site abre de dois jeitos:

- **Sem as variáveis do Firebase:** demonstração, com dados de exemplo guardados só no navegador.
- **Com as variáveis:** login e banco de verdade.

Ainda não estão ligados: áudio, arquivos e a conta Google (Agenda e Meet).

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
| `npm run test:banco` | Testa as regras de segurança em um banco local (precisa de Java 21) |
| `npm run emuladores` e `npm run dev:emulador` | Abre o site com login e banco locais, sem tocar no QA nem no PROD (um em cada terminal) |
| `npm run build` | Gera o site na pasta `dist` |
| `npm run previa` | Gera a demonstração em um arquivo só: `dist-previa/previa.html` |

## Onde fica cada coisa

- `src/professor` e `src/aluno`: as telas
- `src/ui`: peças usadas nos dois lados (áudio, texto corrigido, menu)
- `src/lib/dadosFirebase.jsx`: lê e grava no banco. `dadosDemo.jsx` faz o mesmo na demonstração
- `database.rules.json`: quem pode ler e gravar cada coisa
- `src/lib/exemplo.js`: dados de exemplo
- `src/estilo.css`: cores e visual

## QA e PROD

| | QA (teste) | PROD |
| --- | --- | --- |
| Branch | `dev` | `main` |
| Vercel | Preview | Production |
| Firebase | projeto de QA | projeto de PROD |

As cinco variáveis de `.env.exemplo` têm os mesmos nomes nos dois, com valores diferentes. Para rodar no computador com o banco de QA, copie `.env.exemplo` para `.env.local` e preencha.

### Regras do banco

No Firebase: Realtime Database, aba Regras, cole o conteúdo de `database.rules.json` e publique. Repita nos dois projetos sempre que o arquivo mudar.

### Liberar um professor

Qualquer pessoa pode criar conta, mas só vira professor quem for liberado:

1. A pessoa cria a conta em "Sou professor e quero criar conta" e manda o código que aparece.
2. No Firebase, em Realtime Database, aba Dados, crie `liberados`, dentro dele o código, com o valor `true` (sem aspas, tipo booleano).
3. A página da pessoa muda sozinha.

Nunca colocar senha, conta de serviço ou arquivo `.env.local` neste repositório.
