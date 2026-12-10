import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';

// Register lightweight network-first PWA service worker for 1-tap mobile App Install
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    const swPath = window.location.pathname.startsWith('/snowtown')
      ? '/snowtown/sw.js'
      : '/sw.js';
    navigator.serviceWorker.register(swPath).catch(() => {});
  });
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
