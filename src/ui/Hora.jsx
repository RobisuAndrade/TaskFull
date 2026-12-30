import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { Clock } from 'lucide-react';
import { lerHora } from '../lib/datas.js';

const PERIODOS = [['Manhã', 6], ['Tarde', 12], ['Noite', 18], ['Madrugada', 0]];
const MINUTOS = Array.from({ length: 12 }, (_, i) => i * 5);
const dois = (n) => String(n).padStart(2, '0');
const noToque = window.matchMedia('(pointer: coarse)');

// Campo de horário: clicar em qualquer parte abre o menu de horas. No computador também dá para digitar (1930, 19h30, 7).
// Quem usa é o Campo, com type="time". O onChange recebe { target: { value } }, com "HH:MM" ou vazio.
export function CampoHora({ value, onChange, type: _, ...resto }) {
  const id = useId();
  const [caixa, entrada, menu] = [useRef(), useRef(), useRef()];
  const [aberto, setAberto] = useState(false);
  const [texto, setTexto] = useState(null); // o que está sendo digitado; null: mostra o valor
  const antes = useRef(value);
  const [h, m] = value ? value.split(':').map(Number) : [null, 0];
  const poe = (hora, min) => { setTexto(null); onChange({ target: { value: `${dois(hora)}:${dois(min)}` } }); };
  const digitar = (ev) => {
    const novo = ev.target.value;
    setTexto(novo);
    if (texto === null) antes.current = value;
    // O que não é um horário (99, 19:7) deixa valendo o que estava antes de digitar.
    onChange({ target: { value: novo.trim() ? lerHora(novo) ?? antes.current : '' } });
  };
  const teclas = (ev) => {
    if (ev.key === 'Enter') { setTexto(null); if (aberto) { ev.preventDefault(); setAberto(false); } }
    if (ev.key === 'ArrowDown') { ev.preventDefault(); if (aberto) (menu.current.querySelector('[aria-pressed="true"]') ?? menu.current.querySelector('button')).focus(); else setAberto(true); }
  };

  // Seleciona tudo, para digitar por cima. Depois do clique, porque o navegador ainda põe o cursor onde a pessoa clicou.
  const abrir = () => { if (!aberto) { setAberto(true); setTimeout(() => entrada.current?.select()); } };

  // Fica embaixo do campo, ou em cima quando não cabe.
  useLayoutEffect(() => {
    if (!aberto) return undefined;
    const caixinha = menu.current;
    caixinha.showPopover();
    const arrumar = () => {
      const c = entrada.current.getBoundingClientRect();
      const [largura, tela] = [document.documentElement.clientWidth, window.innerHeight];
      caixinha.style.maxHeight = '';
      const alto = caixinha.offsetHeight;
      const [embaixo, emcima] = [tela - c.bottom - 14, c.top - 14];
      const sobe = alto > embaixo && emcima > embaixo;
      const cabe = Math.min(alto, Math.max(embaixo, emcima));
      caixinha.style.maxHeight = `${cabe}px`;
      caixinha.style.top = `${sobe ? c.top - 6 - cabe : c.bottom + 6}px`;
      caixinha.style.left = `${Math.max(8, Math.min(c.left, largura - caixinha.offsetWidth - 8))}px`;
      caixinha.dataset.lado = sobe ? 'cima' : 'baixo';
    };
    arrumar();
    window.addEventListener('scroll', arrumar, true);
    window.addEventListener('resize', arrumar);
    return () => { window.removeEventListener('scroll', arrumar, true); window.removeEventListener('resize', arrumar); if (caixinha.isConnected) caixinha.hidePopover(); };
  }, [aberto]);

  // Fecha ao clicar fora, com Esc e com o voltar do telefone (CloseWatcher), sem sair da tela.
  useEffect(() => {
    if (!aberto) return undefined;
    const fechar = () => setAberto(false);
    const fora = (ev) => { if (!caixa.current.contains(ev.target)) fechar(); };
    const esc = (ev) => { if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); fechar(); } };
    const vigia = 'CloseWatcher' in window ? new window.CloseWatcher() : null;
    if (vigia) vigia.onclose = fechar; else document.addEventListener('keydown', esc, true);
    document.addEventListener('pointerdown', fora, true);
    return () => { vigia?.destroy(); document.removeEventListener('keydown', esc, true); document.removeEventListener('pointerdown', fora, true); };
  }, [aberto]);

  // Escolher os minutos termina. Escolher a hora deixa aberto, para acertar os minutos.
  const terminar = () => { setAberto(false); if (menu.current.contains(document.activeElement)) entrada.current.focus(); };
  const saiu = (ev) => { if (!caixa.current.contains(ev.relatedTarget)) { setTexto(null); if (ev.relatedTarget) setAberto(false); } };
  return (
    <div className="hora-campo" ref={caixa} onBlur={saiu}>
      <input {...resto} ref={entrada} type="text" role="combobox" aria-haspopup="dialog" aria-expanded={aberto} aria-controls={id} autoComplete="off" maxLength={5} placeholder="00:00"
        inputMode={noToque.matches ? 'none' : 'numeric'} value={texto ?? value} onChange={digitar} onKeyDown={teclas} onClick={abrir} />
      <Clock size={20} aria-hidden="true" />
      {/* O mousedown não tira o cursor do campo. */}
      <div className="menu-horas" id={id} ref={menu} popover="manual" role="dialog" aria-label="Escolher horário" onMouseDown={(ev) => ev.preventDefault()}>
        {PERIODOS.map(([nome, de]) => (
          <div className="linha-horas" key={nome} role="group" aria-label={nome}>
            <span aria-hidden="true">{nome}</span>
            {Array.from({ length: 6 }, (_x, i) => de + i).map((n) => <button type="button" key={n} aria-pressed={n === h} aria-label={`${n} horas`} onClick={() => { if (n === h) terminar(); else poe(n, m); }}>{dois(n)}</button>)}
          </div>
        ))}
        <div className="linha-horas minutos" role="group" aria-label="Minutos">
          <span aria-hidden="true">Minutos</span>
          {MINUTOS.map((n) => <button type="button" key={n} disabled={h === null} aria-pressed={h !== null && n === m} aria-label={`${n} minutos`} onClick={() => { poe(h, n); terminar(); }}>:{dois(n)}</button>)}
        </div>
      </div>
    </div>
  );
}
