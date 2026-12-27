import { Avatar } from './Pecas.jsx';

// O que o aluno vê no início. No perfil, o professor vê o mesmo cartão enquanto escreve.
export const BoasVindas = ({ ajustes: { espaco, comoChamam, foto } }) => (
  <div className="boas-vindas">
    <Avatar nome={comoChamam || espaco || '?'} foto={foto} />
    <p><span className="menor">Boas-vindas ao espaço do aluno</span><b>{espaco || 'Nome da sua página'}</b>{comoChamam && <span className="suave menor">com {comoChamam}</span>}</p>
  </div>
);
