import './index.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

// The install test writes smoke.tsx, which renders the docs demos.
import { Smoke } from './smoke';

const root = document.querySelector('#root');
if (!root) throw new Error('No #root');

createRoot(root).render(
  <StrictMode>
    <Smoke />
  </StrictMode>,
);
