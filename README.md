# TaskFull

Site para professor e aluno: atividades, correção de texto e áudio, notas, materiais e agenda.

O site abre de dois jeitos:

- **Sem as variáveis do Firebase:** demonstração, com dados de exemplo guardados só no navegador.
- **Com as variáveis:** login e banco de verdade.

Ainda não estão ligados: áudio e arquivo na resposta do aluno.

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

- `src/PaginaInicial.jsx`: o que vê quem abre o site sem link e sem conta aberta. O login fica em `/entrar` e o cadastro em `/criar-conta`
- `src/professor`, `src/aluno` e `src/admin`: as telas
- `src/lousa`: a lousa da aula
- `src/ui`: peças usadas nos dois lados (áudio, texto corrigido, menu)
- `src/lib/dadosFirebase.jsx`: lê e grava no banco. `dadosDemo.jsx` faz o mesmo na demonstração
- `database.rules.json`: quem pode ler e gravar cada coisa
- `src/lib/exemplo.js`: dados de exemplo
- `src/estilo.css`: cores e visual

## Campos, espera e gravação

- `src/lib/campos.js` arruma o que a pessoa digita (telefone, e-mail, nome, link) e diz o que está errado. No `Campo`, use `arrumar`, `validar` e `sugerir`: o erro aparece na hora.
- `src/ui/Esqueleto.jsx` desenha a tela enquanto os dados não chegam. Tela nova com formato diferente precisa entrar em `Miolo`.
- `gravarJa` (em `dadosFirebase.jsx`) responde na hora e salva depois; se o banco recusar, a tela volta e aparece "Tentar de novo". `gravar` espera o banco: use para links, entregas, acesso e senha.

## Voltar e próxima aula

Voltar (navegador, telefone ou seta do site) leva à última etapa. Em telas novas:

- `useVoltar()`: `voltar(para)` vai à tela anterior; `concluir(para)` sai de uma tela que acabou, sem deixá-la no caminho de volta.
- `useEtapa(nome)` e `useJanela(nome)`: para formulários e janelas que o voltar deve fechar.
- `useGuardado(nome, inicial)`: para buscas e filtros que devem continuar lá na volta.

Ficam em `src/lib/voltar.jsx`. A próxima aula aparece em todas as telas por `src/ui/ProximaAula.jsx`.

## QA e PROD

| | QA (teste) | PROD |
| --- | --- | --- |
| Branch | `dev` | `main` |
| Vercel | Preview | Production |
| Firebase | projeto de QA | projeto de PROD |

As cinco variáveis de `.env.exemplo` têm os mesmos nomes nos dois, com valores diferentes. Para rodar no computador com o banco de QA, copie `.env.exemplo` para `.env.local` e preencha.

### Regras do banco

No Firebase: Realtime Database, aba Regras, cole o conteúdo de `database.rules.json` e publique. Repita nos dois projetos sempre que o arquivo mudar.

### Administrador

O administrador tem um painel (`/admin`) com os professores, as turmas e os números de cada um. Ele não lê as respostas nem as correções dos alunos. Só dá para criar um administrador dentro do Firebase, nunca pelo site. Em cada projeto:

1. Authentication, aba Users, "Add user". Para entrar com um nome de usuário, use `nome@taskfull.local` no e-mail (em minúsculas). No site, basta digitar o nome.
2. Copie o "User UID" dessa conta.
3. Realtime Database, aba Dados: crie `admins`, dentro dele o UID, com o valor `true` (tipo booleano).

Um nome de usuário não recebe e-mail. Se esquecer a senha, apague a conta no Firebase, crie outra e troque o UID em `admins`.

### Liberar um professor

No painel, em "Contas novas":

- **Pedido:** a pessoa cria a conta em "Sou professor e quero criar conta" e o pedido aparece com os botões Aceitar e Recusar.
- **Link:** "Gerar link" cria um convite. Quem cria a conta por ele já entra como professor. Cada link serve para uma conta e vale 7 dias.

Bloquear um professor não apaga nada.

### Primeira entrada do professor

A conta nova abre em "Seu perfil", com o nome da página em destaque e uma sugestão pronta. O cartão logo abaixo mostra como o aluno vê. Enquanto a página se chamar "TaskFull", o início do professor lembra de dar um nome. Depois, o perfil abre pelo menu da foto, em "Configurações". No mesmo menu ficam "Trocar de conta" e "Sair".

Ao salvar, o início mostra "Por onde começar", com "Criar turma" e "Criar link para novo aluno". Depois do primeiro cadastro, os dois botões continuam em "Suas turmas".

### Renomear ou excluir uma turma

Em "Turmas", cada turma tem os botões Renomear e Excluir. Excluir esconde a turma do professor e dos alunos e desliga os convites, mas não apaga atividades, respostas nem notas. "Restaurar", no fim da mesma tela, traz tudo de volta com o mesmo link. Enquanto isso, o aluno pode entrar em outra turma.

### Cadastrar um aluno com link próprio

Em "Turmas e alunos", "Novo aluno" cria o aluno e um link só dele. A turma é opcional e pode mudar depois. Antes mesmo de ele entrar, já dá para marcar aula e publicar atividade só para ele.

O professor pode já colocar WhatsApp e e-mail, os dois opcionais. O e-mail aparece sugerido no cadastro do aluno. Se o aluno informar outro, vale o dele.

Pelo link, o aluno vê os horários marcados e preenche nome, sobrenome, e-mail e senha. Ele entra pelo e-mail e recebe a confirmação do Firebase. O assunto pode ser trocado em Authentication, Templates; o texto, não.

Ao terminar, ele cai no início, com a próxima aula pulsando por 15 segundos (`src/lib/chegada.js`) e um recado de como entrar em outro aparelho, que fica até tocar em "Entendi".

Quem se cadastrou antes, sem e-mail, continua entrando com o usuário que recebeu (como `marina.silva`): abre o mesmo link e digita a senha.

Quem tem e-mail troca a senha por ele: em "Esqueci a senha", ou quando o professor toca em "Enviar e-mail para trocar a senha". Quem não tem depende do professor: "Esqueceu a senha", na página do aluno, desliga a conta e o link antigos e gera um link novo. As respostas e notas ficam no cadastro do aluno, não na conta, então continuam lá.

No banco, o aluno cadastrado é uma turma com `individual: true`, em que ele é o único aluno. `acessos/{aluno}` diz qual conta entra por ele, e `turmas/{aluno}/grupo` diz em que turma ele está.

### Guias de turma e de aluno

- No aluno: **Atividades e estudo**, **Lousa**, **Turmas**, **Próximas aulas**, **Contatos** e **Acesso**. A turma troca Turmas e Contatos por **Alunos e contatos** e **Notas**.
- **Contatos** guarda o WhatsApp e o e-mail para a professora falar com o aluno. O e-mail de entrar no site é outro, em Acesso.
- **Acesso** mostra quando o aluno entrou pela última vez (`ultimosAcessos`, só o professor lê) e tem bloquear, trocar a senha, mudar o e-mail e o nome. O link do aluno aparece pronto; só muda ao liberar senha nova ou trocar o e-mail.
- **Bloquear** vale nas regras do banco. Para o aluno cadastrado, a conta sai de `acessos` e fica guardada em `bloqueados`, e desbloquear a devolve. Para quem entrou pelo link da turma, as regras olham `bloqueados/{turma}/{conta}`.
- **Mudar o e-mail** gera um link novo com o e-mail já preenchido, e a conta antiga para. O Firebase só deixa cada pessoa mudar o próprio login; mudar o de outra exigiria um servidor. Quem entrou pelo link da turma não tem essa opção.

Cada dia da semana tem uma cor fixa (`--dia-0`, domingo, a `--dia-6`, em `estilo.css`; `SeloDia`, em `src/ui/Dias.jsx`). O nome do dia aparece sempre junto.

### Atividades predefinidas

Em "Materiais", aba "Atividades predefinidas". A professora escolhe o tipo de questão (completar a frase, escolher a correta, traduzir ou dizer o sentido), pode misturar tipos e vê ao lado como fica para o aluno. Para completar, basta tocar na palavra. "Enviar" manda uma cópia para uma turma ou para alguns alunos; o original não muda.

Enquanto o aluno preenche, a professora vê ao vivo e já pode comentar cada resposta. O site confere sozinho e sugere a nota; ela decide. Tradução e sentido escritos de um jeito diferente do esperado ficam para ela marcar como certo ou errado. O aluno só vê comentários e respostas certas depois da devolução.

### Financeiro

O professor marca à mão quem está em dia e quem está pendente. Cada aluno pode ter uma observação. O site não cobra nem recebe pagamento. No computador fica no menu; no telefone, é uma guia dentro de "Alunos".

Só o próprio professor lê e grava essas marcações (`financeiro/{professor}/{aluno}`). Nem o aluno nem o administrador têm acesso.

### Convidar um aluno

- **Link da turma** (na turma): mostra o nome do professor, a turma, o dia e o horário.
- **Convite de uma aula** (na agenda, tocando na aula): mostra também o assunto, a data e a hora. Se a aula mudar, o convite muda junto; se for desmarcada ou já tiver passado, mostra só a turma.

Quem abre o link sem conta vê só isso. O link do Meet aparece depois de entrar na turma.

### Lousa da aula

Cada turma tem a aba "Lousa", a página de cada aluno também tem a dela, e o cartão "Próxima aula" tem o botão "Abrir lousa". O aluno encontra em Materiais as lousas dele e da turma dele, uma por dia de aula, só para ler. O interruptor "O aluno vê" (campo `aluno`) esconde uma lousa; as que não têm o campo ficam escondidas.

- Escrever, desenhar, marca-texto, borracha e imagem (também com Ctrl+V). Tudo é salvo sozinho.
- A busca abre o Google em uma janela ao lado, porque ele não deixa abrir dentro de outro site.
- As guias abrem ao passar o mouse (no telefone, no botão "Guias"). "Aulas passadas" mostra o que foi escrito antes naquela turma. As prontas ficam em `src/lib/guias.js`; o professor cria as próprias no site.
- "Fixar menu" deixa o menu sempre na tela; solto, ele aparece ao levar o mouse até a borda. Cada guia aberta também pode ser fixada, e a lousa encolhe para não ficar coberta.
- Em Materiais, a guia "Frases de apoio na lousa" tem as frases prontas e as criadas pela professora. Cada uma pode ser editada (também na própria lousa), voltar ao original e ter o interruptor "Aparece na lousa". Uma frase pronta editada fica em `guias/{uid}` com a chave dela.
- As atividades predefinidas têm o mesmo interruptor, desligado no começo.
- "Meus materiais" traz o que está em Materiais. Um material pode ser "Só para mim", sem turma nem aluno. Imagens vão para a lousa; os outros arquivos são baixados.

### Agenda do professor

- **Quadro da semana:** horários do lado e dias em cima, das 7h às 23h (cresce se houver algo fora disso). As entregas ficam embaixo do nome do dia. Clicar em um horário livre abre a aula nova já com o dia e a hora.
- **Hoje e agora:** a coluna de hoje fica destacada e uma linha marca a hora, que anda sozinha. Fora das horas do quadro, a linha fica na ponta.
- **Arrastar:** a aula muda de dia e hora. Puxar a borda de baixo muda a duração. No telefone, segure um pouco antes de arrastar. Sem arrastar: "Editar" na aula. Antes de gravar, uma janela mostra como está e como vai ficar; "Não", Esc, voltar ou um toque fora deixam tudo como estava. Vale também para "Editar" e para o dia da aula, que é clicável na agenda e em Experimentais (`useConfirmarMudanca`, em `src/professor/Mudanca.jsx`). Depois de mudar, aparecem "Desfazer" e a mensagem pronta para os alunos. O aluno vê no início dele o horário novo e o antigo (`remarcadaDe`).
- **Agenda do aluno:** o mesmo quadro, só para ver, com as horas em volta das aulas dele.
- **Repetir a aula:** 4, 6 ou 8 semanas, ou até uma data (no máximo um ano). O formulário diz quantas aulas serão criadas. Dias de folga já marcados são pulados, a não ser que o professor peça para marcar neles também. As contas ficam em `src/lib/repetir.js` e os campos em `src/professor/Repetir.jsx`.
- **Campos de horário:** clicar em qualquer parte abre o menu de horas, na cor do professor (`src/ui/Hora.jsx`). Todo `<Campo type="time">` já usa esse menu. No computador também dá para digitar (`1930`, `19h30`).
- **Dia sem aula:** "Dia inteiro" ou "Só algumas horas" (`horaDe` e `horaAte`). Com horas, só as aulas desse horário são canceladas; em mais de um dia, vale o mesmo horário em cada um.

### Compartilhar horários livres

Na Agenda, "Compartilhar horários". A professora escolhe os horários que quer oferecer e o site cria um link (`/horarios/...`), para qualquer pessoa ou para um aluno. Quem abre não precisa de conta e vê só os horários livres: nada de nomes nem de outras aulas.

- A pessoa escolhe um horário, e ele sai do link na hora. Duas pessoas não ficam com a mesma vaga: o banco recusa a segunda.
- O pedido aparece no Início e em "Compartilhar horários". A professora confirma ou recusa. Ao confirmar, a aula entra na agenda (dá para repetir toda semana). Pessoa nova vira aula experimental ou aluno.
- Marcar aula ou folga em cima de um horário oferecido tira ele do link. Isso é feito pelo site aberto na conta da professora (`acertosDeVagas`, em `src/lib/horarios.js`).
- O site não avisa a pessoa sozinho: há uma mensagem pronta para o WhatsApp, e o próprio link passa a mostrar "Aula confirmada".

No banco: `horarios/{codigo}` é o que o link mostra, `pedidosHorario/{codigo}` diz quem pediu (só a professora lê) e `professorHorarios/{professor}` lista os links dela.

### Salvar a aula na agenda

"Salvar na minha agenda" aparece em cada aula, para o professor e para o aluno: Google Agenda, iPhone, Samsung ou outra. Não precisa conectar conta. É uma cópia: se a aula mudar, a pessoa precisa apagar e salvar de novo.

"Salvar na agenda", no alto da Agenda e na página de cada aluno ou turma, salva todas as próximas aulas. As canceladas ficam de fora. O site guarda no navegador (`src/lib/salvas.js`) o que a pessoa já salvou por ali, para não repetir e para avisar o que apagar quando uma aula muda. Ele não enxerga a agenda da pessoa nem o que foi salvo em outro aparelho.

- **Google no computador:** baixa um arquivo e importa. O Google não repete uma aula já importada.
- **Google no telefone:** o aplicativo não importa arquivo, então há um botão para cada sequência semanal. Abrir o mesmo link duas vezes cria duas aulas.
- **iPhone e Samsung:** um arquivo com todas.

O arquivo para iPhone e Samsung sai de `api/agenda.js` (na Vercel) ou do próprio Vite (no computador).

### Conta Google do professor (Agenda e Meet)

Em Configurações ou na Agenda, "Conectar conta Google". O site cria uma agenda separada, "TaskFull", e só enxerga essa. Cada próxima aula vira um evento com link do Meet, que aparece também para o aluno. Mudou, cancelou ou desmarcou: o evento acompanha. Um link do Meet colado pelo professor é mantido.

- A cópia é feita pelo navegador do professor (`src/lib/useGoogle.js`). Se ele fechar o site antes, o resto vai na próxima vez que abrir.
- O que mudar direto no Google não volta para o site.
- `google/{professor}` guarda o que já foi enviado e a autorização, trancada com a chave secreta. Só `api/google.js` abre. Se a chave secreta mudar, cada professor conecta de novo.

Para ligar, em cada projeto do Google Cloud (o mesmo do Firebase):

1. Ative a Google Calendar API.
2. Google Auth Platform: preencha o nome e o e-mail, público Externo. Em Data Access, inclua `.../auth/calendar.app.created`, `openid` e `.../auth/userinfo.email`.
3. No QA, cadastre em Audience os e-mails que vão testar; nesse modo a autorização vence em 7 dias. No PROD, preencha em Branding a página inicial e a política (`https://taskfull.com.br/privacidade`, em `src/Privacidade.jsx`) e use "Publish app": qualquer professor conecta sozinho.
4. Clients, novo cliente "Web application", com os endereços de volta `https://SEU-SITE/professor/google` e, no QA, `http://localhost:5173/professor/google`.
5. Ponha `VITE_GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET` no `.env.local` ou na Vercel. A chave secreta nunca leva `VITE_` no nome.
6. Publique as regras do banco.

### Fotos e documentos

Ficam no próprio Realtime Database, que funciona no plano grátis. O Cloud Storage do Firebase exige o plano Blaze.

- **Foto** (`fotos`): a pessoa escolhe o recorte e o navegador encolhe para 256 × 256 antes de enviar. Só o professor e a própria pessoa veem a foto do aluno.
- **Documento** (`arquivos`): Word, PDF, PowerPoint, Excel, imagem ou MP3, até 5 MB cada e 5 por publicação. Só é baixado quando alguém toca nele. "Usar de novo" aproveita o mesmo arquivo, e ele é apagado quando nenhuma publicação usa mais.

O plano grátis tem 1 GB guardado e 10 GB baixados por mês, somando tudo. Um documento ocupa no banco um terço a mais do que no computador. Para arquivos maiores, cole um link do Google Drive.

Nunca colocar senha, conta de serviço ou arquivo `.env.local` neste repositório.

### Segurança

- **Banco:** quem manda são as regras de `database.rules.json`, não as telas. Mudou as regras: rode `npm run test:banco` e publique nos dois projetos do Firebase. `testes/banco/seguranca.test.js` tenta os ataques direto no banco.
- **Página:** `vercel.json` liga a CSP, que só deixa rodar código do próprio site. Serviço novo de fora precisa entrar nela, senão o navegador bloqueia.
- **Chave do Firebase:** aparece no navegador, e é assim mesmo. Ela só diz qual é o projeto. O que protege são as regras do banco e a restrição da chave aos endereços do site.
- **Nomes** não levam `<` nem `>`, e **arquivos** são conferidos pelo conteúdo, não só pelo final do nome.
