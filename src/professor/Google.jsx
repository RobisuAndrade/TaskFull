import { useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useDados } from '../lib/contexto.jsx';
import { EXPLICAR } from '../lib/useGoogle.js';
import { Carregando, Confirmar, Selo } from '../ui/Pecas.jsx';

export function CartaoGoogle() {
  const { e, google, avisar } = useDados();
  const titulo = (selo) => <div className="linha-titulo"><h2>Google Agenda e Meet</h2>{selo}</div>;
  if (!google) return (
    <div className="cartao">
      {titulo(<Selo>Em breve</Selo>)}
      <p className="suave" style={{ marginTop: 8 }}>Ao conectar a conta Google, cada aula marcada aqui vai para a agenda já com o link do Meet. Por enquanto, use “Salvar na agenda”, no alto da Agenda.</p>
      <button type="button" className="btn cheio" disabled style={{ marginTop: 14 }}>Conectar conta Google</button>
    </div>
  );
  if (!google.conectada) return (
    <div className="cartao">
      {titulo()}
      <p className="suave" style={{ marginTop: 8 }}>Conecte sua conta e cada aula marcada aqui vai para o seu Google Agenda, já com o link do Meet. Se a aula mudar ou for cancelada, a agenda muda junto.</p>
      <p className="suave menor" style={{ marginTop: 8 }}>O site cria uma agenda separada, chamada TaskFull, e não vê seus outros compromissos. <Link className="link" to="/privacidade">Política de Privacidade</Link></p>
      <button type="button" className="btn forte cheio" onClick={google.conectar} style={{ marginTop: 14 }}>Conectar conta Google</button>
    </div>
  );
  const refazer = google.erro === 'reconectar' || google.erro === 'permissao';
  return (
    <div className="cartao">
      {titulo(<Selo cor={google.erro ? 'sol' : 'verde'}>{google.erro ? 'Atenção' : 'Conectada'}</Selo>)}
      {e.google.email && <p className="suave" style={{ marginTop: 8, overflowWrap: 'anywhere' }}>{e.google.email}</p>}
      <p style={{ marginTop: 8 }} role="status">{google.erro ? EXPLICAR[google.erro]
        : google.faltam ? `Enviando ${google.faltam} ${google.faltam === 1 ? 'aula' : 'aulas'} para a agenda. Deixe o site aberto até terminar.`
          : 'As aulas estão na agenda TaskFull do seu Google. O link do Meet é criado sozinho.'}</p>
      <div className="form" style={{ gap: 8, marginTop: 14 }}>
        {google.erro && <button type="button" className="btn forte cheio" onClick={refazer ? google.conectar : google.tentar}>{refazer ? 'Conectar de novo' : 'Tentar de novo'}</button>}
        <Confirmar rotulo="Desconectar" pergunta="Desconectar? O que já está na sua agenda fica lá, mas para de mudar junto com o site." sim="Desconectar" aoConfirmar={async () => avisar(await google.desconectar() ? 'Conta Google desconectada.' : 'Não consegui desconectar. Confira a internet e tente de novo.')} />
      </div>
    </div>
  );
}

// A tela do Google devolve a pessoa para cá.
export function VoltaDoGoogle() {
  const { google, avisar } = useDados();
  const { search } = useLocation();
  const ir = useNavigate();
  const foi = useRef(false);
  useEffect(() => {
    if (foi.current) return; // o código do Google só vale uma vez
    foi.current = true;
    (async () => {
      const problema = google ? await google.concluir(new URLSearchParams(search)) : EXPLICAR.configurar;
      ir('/professor/agenda', { replace: true });
      avisar(problema ?? 'Conta Google conectada. As aulas já estão indo para a sua agenda.');
    })();
  }, [google, search, ir, avisar]);
  return <Carregando />;
}
