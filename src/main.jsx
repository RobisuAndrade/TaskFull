import { createRoot } from 'react-dom/client';
import { BrowserRouter, MemoryRouter } from 'react-router-dom';
import '@fontsource-variable/dm-sans';
import './estilo.css';
import { ProvedorDados } from './lib/dados.jsx';
import { App } from './App.jsx';

// A prévia em arquivo único não tem endereços próprios, então navega só na memória.
const Rotas = import.meta.env.MODE === 'previa' ? MemoryRouter : BrowserRouter;
createRoot(document.getElementById('root')).render(<Rotas><ProvedorDados><App /></ProvedorDados></Rotas>);
