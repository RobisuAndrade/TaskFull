import { DIAS_SEMANA } from '../lib/datas.js';

// Cada dia da semana tem uma cor fixa no site todo. As cores ficam em estilo.css: ponha `data-dia` (0 = domingo)
// e use var(--dia), a forte, ou var(--dia-suave), a de fundo. O nome do dia aparece sempre: a cor é só um atalho.
export const SeloDia = ({ dia, hora }) => <span className="selo-dia" data-dia={dia}>{DIAS_SEMANA[dia]}{hora && <span className="numeros">{hora}</span>}</span>;
