import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { initI18n } from '@duotidy/i18n';
import App from './App';
import { listenForPwaInstall } from './lib/analytics';
import './styles/tokens.css';
import './styles/util.css';

initI18n();
listenForPwaInstall();

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Root element not found');
}

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
