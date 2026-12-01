import React from 'react';
import ReactDOM from 'react-dom/client';
import '../index.css';
import './mobile.css';
import MobileApp from './MobileApp';
import ErrorBoundary from '../components/ErrorBoundary';

const rootElement = document.getElementById('root');
if (!rootElement) throw new Error('Missing root element');

ReactDOM.createRoot(rootElement).render(
  <React.StrictMode>
    <ErrorBoundary>
      <MobileApp />
    </ErrorBoundary>
  </React.StrictMode>,
);

requestAnimationFrame(() => {
  const boot = document.getElementById('boot');
  if (!boot) return;
  boot.classList.add('hide');
  window.setTimeout(() => boot.remove(), 520);
});
