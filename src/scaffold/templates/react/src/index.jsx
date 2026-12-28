import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './style.css';

const container = document.getElementById('app');
if (!container) throw new Error('找不到挂载节点 #app');
createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>
);
