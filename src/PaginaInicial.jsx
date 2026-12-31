import { Link } from 'react-router-dom';
import { BookOpen, CalendarDays, CircleDollarSign, FileText, PenLine, Presentation } from 'lucide-react';
import { TextoCorrigido } from './ui/TextoCorrigido.jsx';

const PROFESSOR = [
  [CalendarDays, 'Agenda', 'Marque as aulas e conecte sua conta Google: elas vão para o Google Agenda com o link do Meet. Avise os alunos quando tiver folga.'],
  [FileText, 'Atividades', 'Crie frases para completar ou textos para responder e envie para uma turma ou um aluno só.'],
  [PenLine, 'Correção', 'Risque a palavra errada, escreva a certa, comente e dê a nota.'],
  [BookOpen, 'Materiais', 'Guarde links e arquivos da aula e escolha quem pode ver.'],
  [Presentation, 'Lousa', 'Escreva e desenhe durante a aula. Tudo fica salvo para a próxima.'],
  [CircleDollarSign, 'Financeiro', 'Anote quem está em dia e quem está pendente. O site não cobra ninguém.'],
];
const ALUNO = ['Vê a próxima aula e entra na chamada', 'Responde às atividades', 'Recebe a correção, os comentários e a nota', 'Salva as aulas na agenda do telefone'];
const EXEMPLO = { texto: 'Ontem eu foi ao mercado e comprei dois pão.', marcas: [{ ini: 4, fim: 4, novo: 'fui' }, { ini: 16, fim: 16, novo: 'pães' }] };

// O que vê quem chega sem link e sem conta aberta. Convites e quem já entrou não passam por aqui.
export function PaginaInicial() {
  return (
    <div className="inicial">
      <header>
        <div className="largura">
          <span className="logo">TaskFull</span>
          <nav aria-label="Sua conta"><Link className="btn claro" to="/entrar">Entrar</Link><Link className="btn forte" to="/criar-conta">Criar conta</Link></nav>
        </div>
      </header>
      <main>
        <section className="abertura">
          <div className="largura">
            <div>
              <h1>Aulas, atividades e correções no mesmo lugar</h1>
              <p>O TaskFull é para professores que dão aula para turmas ou alunos individuais. Cada aluno entra por um link.</p>
              <div className="acoes"><Link className="btn forte" to="/criar-conta">Criar conta de professor</Link><Link className="btn claro" to="/entrar">Entrar</Link></div>
            </div>
            <div className="exemplo">
              <h2>Exemplo de atividade corrigida</h2>
              <TextoCorrigido {...EXEMPLO} idioma="pt-BR" />
              <div className="resultado"><span className="valor">8,5</span><p>Muito bem! Revise o plural das palavras com “ão”.</p></div>
            </div>
          </div>
        </section>
        <section className="largura">
          <h2>O que o professor faz aqui</h2>
          <ul className="recursos">
            {PROFESSOR.map(([Icone, nome, texto]) => <li key={nome}><span className="icone"><Icone size={20} aria-hidden="true" /></span><div><h3>{nome}</h3><p>{texto}</p></div></li>)}
          </ul>
        </section>
        <section className="do-aluno">
          <div className="largura">
            <div><h2>O que o aluno faz aqui</h2><p>É aluno? Abra o link que o professor mandou. É por ele que você cria a sua conta.</p></div>
            <ul>{ALUNO.map((t) => <li key={t}>{t}</li>)}</ul>
          </div>
        </section>
        <section className="largura comecar">
          <div><h2>Quer dar aulas pelo TaskFull?</h2><p>Crie a conta e peça a liberação. Depois que ela for aprovada, você já pode cadastrar os alunos.</p></div>
          <Link className="btn forte" to="/criar-conta">Criar conta de professor</Link>
        </section>
      </main>
      <footer><div className="largura"><Link className="link" to="/privacidade">Política de Privacidade</Link></div></footer>
    </div>
  );
}
