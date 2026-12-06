import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import silkscreen400 from '@fontsource/silkscreen/files/silkscreen-latin-400-normal.woff2';
import silkscreen700 from '@fontsource/silkscreen/files/silkscreen-latin-700-normal.woff2';
import { App } from './App';
import './styles/tokens.css';
import './styles/base.css';
import './styles/components.css';
import './styles/screens.css';

// Fonte pixel (OFL) embutida no build: só woff2, só o subconjunto latino (cobre os acentos do português).
for (const [src, weight] of [
  [silkscreen400, '400'],
  [silkscreen700, '700'],
] as const) {
  const face = new FontFace('Silkscreen', `url(${src})`, { weight, display: 'swap' });
  document.fonts.add(face);
  face.load().catch(() => undefined);
}

const root = document.getElementById('root');
if (!root) throw new Error('Elemento #root não encontrado');

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
