import { lazy, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, MemoryRouter } from 'react-router-dom';
import '@fontsource-variable/dm-sans';
import './estilo.css';
import { faltando, semBanco } from './lib/config.js';
import { ProvedorDemo } from './lib/dadosDemo.jsx';
import { App } from './App.jsx';
import { Carregando } from './ui/Pecas.jsx';

// A prévia em arquivo único não tem endereços próprios, então navega só na memória.
const previa = import.meta.env.MODE === 'previa';
const Rotas = previa ? MemoryRouter : BrowserRouter;
const Provedor = semBanco ? ProvedorDemo : lazy(() => import('./lib/dadosFirebase.jsx'));

createRoot(document.getElementById('root')).render(
  !semBanco && faltando.length
    ? <main><h1>Falta configurar o banco</h1><p>Cadastre estas variáveis e publique de novo: {faltando.join(', ')}.</p></main>
    : <Rotas><Suspense fallback={<Carregando />}><Provedor><App /></Provedor></Suspense></Rotas>,
);
