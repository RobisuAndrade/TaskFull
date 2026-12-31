import { Link } from 'react-router-dom';

// Pública: abre com ou sem conta. O Google exige este endereço para liberar a conexão com a agenda.
// Mudou o que o site guarda ou com quem fala? Mude aqui também.
const ATUALIZADA = '31 de dezembro de 2026';

export function Privacidade() {
  return (
    <div className="inicial">
      <header>
        <div className="largura"><Link className="logo" to="/">TaskFull</Link><nav aria-label="Site"><Link className="btn claro" to="/">Página inicial</Link></nav></div>
      </header>
      <main className="politica">
        <h1>Política de Privacidade</h1>
        <p className="suave">Atualizada em {ATUALIZADA}.</p>
        <p>O TaskFull é um site para professores organizarem aulas, atividades e correções com os alunos. Esta página explica o que o site guarda, para que usa e quem pode ver.</p>

        <h2>O que o site guarda</h2>
        <ul>
          <li><b>Conta:</b> nome, e-mail e, se a pessoa quiser, uma foto. A senha fica no serviço de login do Google Firebase, e ninguém do TaskFull consegue ver.</li>
          <li><b>Aulas e estudo:</b> turmas, horários, atividades, respostas, correções, notas, materiais, arquivos enviados e o que é escrito na lousa.</li>
          <li><b>Anotações do professor sobre o aluno:</b> telefone e e-mail de contato e a marcação de pagamento em dia ou pendente. O site não recebe pagamentos nem dados de cartão.</li>
          <li><b>Pedidos de horário:</b> o que a pessoa escreve ao pedir uma aula pelo link do professor, como nome e telefone.</li>
          <li><b>Uso:</b> quando o aluno entrou pela última vez, para o professor. Os serviços que hospedam o site também registram dados técnicos do acesso, como o endereço IP.</li>
        </ul>
        <p>O navegador guarda o login e algumas preferências no próprio aparelho. O site não tem anúncios nem ferramentas que seguem a pessoa em outros sites.</p>

        <h2>Conta Google, Agenda e Meet</h2>
        <p>Conectar a conta Google é opcional e só existe para professores. Ao conectar:</p>
        <ul>
          <li><b>O que o site acessa:</b> o endereço de e-mail da conta e uma agenda separada, chamada TaskFull, que o próprio site cria. Ele não vê nem muda as outras agendas e os outros compromissos.</li>
          <li><b>Para que usa:</b> criar, mudar e apagar nessa agenda as aulas marcadas no TaskFull e gerar o link do Google Meet. O evento leva o nome da turma, os nomes dos alunos, o assunto, o dia e a hora. O link da chamada aparece para os alunos daquela aula.</li>
          <li><b>O que guarda:</b> o e-mail da conta, a autorização do Google, criptografada, o código da agenda, os links do Meet e um registro das aulas já enviadas.</li>
          <li><b>Com quem compartilha:</b> com ninguém além dos alunos, que recebem o link da aula, e dos serviços que hospedam o site.</li>
          <li><b>Como parar:</b> toque em “Desconectar” na Agenda ou no perfil, ou retire o acesso em <a className="link" href="https://myaccount.google.com/permissions" target="_blank" rel="noopener noreferrer">myaccount.google.com/permissions</a>. Ao desconectar pelo site, a autorização é apagada. Os eventos já criados continuam na sua agenda, e você pode apagá-los por lá.</li>
        </ul>
        <p>O uso das informações recebidas das APIs do Google segue a <a className="link" href="https://developers.google.com/terms/api-services-user-data-policy" target="_blank" rel="noopener noreferrer">Política de Dados do Usuário dos Serviços de API do Google</a>, inclusive os requisitos de Uso Limitado. Esses dados não são vendidos, não são usados em anúncios e não treinam inteligência artificial.</p>

        <h2>Quem pode ver</h2>
        <ul>
          <li><b>O professor</b> vê o que é das turmas e dos alunos dele.</li>
          <li><b>O aluno</b> vê o que é dele e o que o professor publicou para ele ou para a turma. Ele não vê as respostas nem as notas dos colegas.</li>
          <li><b>Quem administra o site</b> vê professores, turmas, alunos, publicações e aulas. O painel não mostra respostas nem notas. Quem cuida do banco de dados pode acessar o restante só para manutenção, segurança ou para atender a um pedido seu.</li>
          <li><b>Quem tem um link</b> de convite ou de horários vê só o que ele mostra, como o nome do professor e os horários.</li>
        </ul>

        <h2>Onde ficam os dados</h2>
        <p>O site usa o Google Firebase, para login e banco de dados, e a Vercel, para hospedagem. Os dados podem ficar em servidores fora do Brasil, inclusive nos Estados Unidos. A conexão é criptografada, e o banco só entrega a cada conta o que é dela. Os dados não são vendidos e só são entregues a outras pessoas se a lei obrigar.</p>

        <h2>Por quanto tempo</h2>
        <p>Os dados ficam guardados enquanto a conta existir. Excluir uma turma ou um aluno no site esconde os dados, para poder restaurar, mas não os apaga de vez. A exclusão definitiva é feita a pedido.</p>

        <h2>Seus direitos</h2>
        <p>Pela Lei Geral de Proteção de Dados (LGPD), você pode pedir para ver, corrigir ou apagar os seus dados. Se é aluno, fale com o seu professor, que encaminha o pedido. Se conectou a conta Google, pode usar também o e-mail de suporte que aparece na tela de autorização do Google.</p>

        <h2>Menores de idade</h2>
        <p>O aluno menor de idade deve usar o site com o conhecimento e a autorização dos pais ou responsáveis, que podem pedir a exclusão dos dados dele.</p>

        <h2>Mudanças</h2>
        <p>Se esta política mudar, a versão nova aparece nesta página, com a data no alto.</p>
      </main>
    </div>
  );
}
