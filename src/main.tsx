import { createRoot } from 'react-dom/client';
import App from './app/App.tsx';
import { I18nProvider } from './lib/i18n.tsx';
import { ToastProvider } from './components/Toast.tsx';
import { LoginGate } from './components/LoginGate.tsx';
import './styles/base.css';

createRoot(document.getElementById('root')!).render(
  <I18nProvider>
    <ToastProvider>
      <LoginGate>
        <App />
      </LoginGate>
    </ToastProvider>
  </I18nProvider>,
);
