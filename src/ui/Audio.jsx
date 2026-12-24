import { useEffect, useRef, useState } from 'react';
import { Mic, Pause, Play, Square, Trash2 } from 'lucide-react';
import { relogio } from '../lib/datas.js';
import { useDados } from '../lib/contexto.jsx';

const BARRAS = 44;
const LIMITE = 180; // segundos
const picosExemplo = Array.from({ length: BARRAS }, (_, i) => 0.25 + 0.7 * Math.abs(Math.sin(i * 1.7) * Math.cos(i * 0.45)));

function resumir(lista) {
  if (!lista.length) return picosExemplo;
  const maior = Math.max(...lista, 0.02);
  return Array.from({ length: BARRAS }, (_, i) => {
    const parte = lista.slice(Math.floor((i * lista.length) / BARRAS), Math.max(Math.floor(((i + 1) * lista.length) / BARRAS), Math.floor((i * lista.length) / BARRAS) + 1));
    return Math.max(0.1, +(Math.max(...parte) / maior).toFixed(2));
  });
}

// Toca o áudio gravado. O áudio de exemplo é lido pela voz do navegador.
export function Tocador({ audio, fala = '', notas = [], aoAnotar, aoTirarNota }) {
  const { e } = useDados();
  const [tocando, setTocando] = useState(false);
  const [pos, setPos] = useState(0);
  const [anotando, setAnotando] = useState(null);
  const [texto, setTexto] = useState('');
  const som = useRef();
  const picos = audio.picos ?? picosExemplo;

  useEffect(() => {
    if (!tocando) return;
    let anterior = performance.now();
    const id = setInterval(() => {
      const agora = performance.now();
      const passou = (agora - anterior) / 1000;
      anterior = agora;
      setPos((p) => {
        const novo = audio.url ? som.current?.currentTime ?? p : p + passou;
        return Math.min(novo, audio.dur);
      });
    }, 100);
    return () => clearInterval(id);
  }, [tocando, audio]);

  useEffect(() => { if (!audio.url && tocando && pos >= audio.dur) { setTocando(false); setPos(0); } }, [pos, tocando, audio]);
  useEffect(() => () => window.speechSynthesis?.cancel(), []);

  const pausar = () => { som.current?.pause(); if (audio.exemplo) window.speechSynthesis?.cancel(); setTocando(false); };
  const tocar = async () => {
    if (audio.url) {
      try { som.current.currentTime = pos; await som.current.play(); } catch { return; }
    } else if (window.speechSynthesis && fala) {
      window.speechSynthesis.cancel();
      const f = new SpeechSynthesisUtterance(fala.slice(Math.floor((pos / audio.dur) * fala.length)));
      f.lang = e.ajustes.idioma;
      window.speechSynthesis.speak(f);
    }
    setTocando(true);
  };
  const ir = (t) => { pausar(); setPos(t); if (som.current) som.current.currentTime = t; };

  return (
    <>
      <div className="tocador">
        {audio.url && <audio ref={som} src={audio.url} preload="auto" onEnded={() => { setTocando(false); setPos(0); }} />}
        <button type="button" className="btn forte redondo" aria-label={tocando ? 'Pausar' : 'Ouvir'} onClick={tocando ? pausar : tocar}>
          {tocando ? <Pause size={20} fill="currentColor" /> : <Play size={20} fill="currentColor" />}
        </button>
        <div className="onda">
          {picos.map((h, i) => <i key={i} className={pos > 0 && i / BARRAS <= pos / audio.dur ? 'foi' : ''} style={{ height: `${h * 100}%` }} />)}
          <input type="range" min="0" max={audio.dur} step="0.5" value={pos} aria-label="Posição do áudio" aria-valuetext={relogio(pos)} onChange={(ev) => ir(Number(ev.target.value))} />
        </div>
        <span className="suave menor numeros">{relogio(pos > 0 ? pos : audio.dur)}</span>
      </div>
      {audio.exemplo && <p className="suave menor" style={{ marginTop: 6 }}>Áudio de exemplo, lido pela voz do navegador.</p>}
      {notas.map((n, i) => (
        <div className="nota-audio" key={`${n.t}-${i}`}>
          <button type="button" className="link numeros" aria-label={`Ir para ${relogio(n.t)}`} onClick={() => ir(n.t)}>{relogio(n.t)}</button>
          <span>{n.texto}</span>
          {aoTirarNota && <button type="button" className="btn perigo quadrado" aria-label="Apagar observação" onClick={() => aoTirarNota(i)}><Trash2 size={17} /></button>}
        </div>
      ))}
      {aoAnotar && (anotando === null
        ? <button type="button" className="link" onClick={() => { pausar(); setAnotando(Math.floor(pos)); }}>Anotar em {relogio(pos)}</button>
        : (
          <form className="caneta" onSubmit={(ev) => { ev.preventDefault(); if (!texto.trim()) return; aoAnotar({ t: anotando, texto: texto.trim() }); setTexto(''); setAnotando(null); }}>
            <div className="campo">
              <label htmlFor="nota-audio">O que corrigir em {relogio(anotando)}?</label>
              <input id="nota-audio" autoFocus value={texto} maxLength={200} onChange={(ev) => setTexto(ev.target.value)} />
            </div>
            <div className="fichas"><button className="btn forte" disabled={!texto.trim()}>Anotar</button><button type="button" className="btn" onClick={() => setAnotando(null)}>Cancelar</button></div>
          </form>
        ))}
    </>
  );
}

export function Gravador({ audio, aoMudar, fala, convite = 'Toque para gravar' }) {
  const [fase, setFase] = useState('parado'); // parado, pedindo, gravando
  const [seg, setSeg] = useState(0);
  const [picos, setPicos] = useState([]);
  const [erro, setErro] = useState('');
  const g = useRef(null);
  const vivo = useRef(true);

  const soltar = () => {
    const x = g.current;
    if (!x) return;
    clearInterval(x.id);
    x.fluxo.getTracks().forEach((t) => t.stop());
    x.ctx?.close().catch(() => {});
    g.current = null;
  };
  useEffect(() => { vivo.current = true; return () => { vivo.current = false; soltar(); }; }, []);

  const comecar = async () => {
    setErro('');
    setFase('pedindo');
    try {
      const fluxo = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!vivo.current) { fluxo.getTracks().forEach((t) => t.stop()); return; }
      const mr = new MediaRecorder(fluxo, { audioBitsPerSecond: 32_000 });
      const partes = [];
      const niveis = [];
      const inicio = performance.now();
      let ctx = null;
      let medidor = null;
      try { ctx = new AudioContext(); medidor = ctx.createAnalyser(); medidor.fftSize = 512; ctx.createMediaStreamSource(fluxo).connect(medidor); } catch { /* sem desenho da onda, mas grava igual */ }
      const buf = new Uint8Array(512);
      const id = setInterval(() => {
        if (medidor) { medidor.getByteTimeDomainData(buf); niveis.push(Math.max(...buf.map((v) => Math.abs(v - 128))) / 128); setPicos(niveis.slice(-BARRAS)); }
        const s = (performance.now() - inicio) / 1000;
        setSeg(s);
        if (s >= LIMITE && mr.state === 'recording') mr.stop();
      }, 120);
      g.current = { mr, fluxo, id, ctx };
      mr.ondataavailable = (ev) => { if (ev.data.size) partes.push(ev.data); };
      mr.onstop = () => {
        const dur = Math.max(1, (performance.now() - inicio) / 1000);
        soltar();
        if (!vivo.current) return;
        const leitor = new FileReader();
        leitor.onload = () => { if (vivo.current) { aoMudar({ url: leitor.result, dur, picos: resumir(niveis) }); setFase('parado'); setSeg(0); } };
        leitor.readAsDataURL(new Blob(partes, { type: mr.mimeType }));
      };
      mr.start();
      setFase('gravando');
    } catch (x) {
      soltar();
      if (!vivo.current) return;
      setFase('parado');
      setErro(x?.name === 'NotFoundError' ? 'Não achei um microfone neste aparelho.' : 'O microfone está bloqueado aqui. Libere o acesso nas permissões do navegador e tente de novo.');
    }
  };

  if (audio) {
    return <><Tocador audio={audio} fala={fala} /><button type="button" className="link" onClick={() => aoMudar(null)}><Trash2 size={17} aria-hidden="true" />Apagar e gravar de novo</button></>;
  }
  const gravando = fase === 'gravando';
  return (
    <>
      <div className={`gravador ${gravando ? 'gravando' : ''}`}>
        <button type="button" className="btn redondo" disabled={fase === 'pedindo'} aria-label={gravando ? 'Parar gravação' : 'Gravar áudio'} onClick={gravando ? () => g.current?.mr.stop() : comecar}>
          {gravando ? <Square size={20} fill="currentColor" /> : <Mic size={22} />}
        </button>
        {gravando && <div className="onda" aria-hidden="true">{picos.map((h, i) => <i key={i} style={{ height: `${Math.max(8, Math.min(100, h * 160))}%` }} />)}</div>}
        <span className={gravando ? 'numeros' : ''} role="status">{gravando ? `Gravando ${relogio(seg)}` : fase === 'pedindo' ? 'Libere o microfone para começar' : convite}</span>
      </div>
      {erro && (
        <div role="alert" style={{ marginTop: 8 }}>
          <p className="erro">{erro}</p>
          <button type="button" className="link" onClick={() => { setErro(''); aoMudar({ exemplo: true, dur: 14 }); }}>Usar um áudio de exemplo para testar</button>
        </div>
      )}
    </>
  );
}
