import { installGuideTranslations } from './guideLocale';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { translateEditor } from './lib/editorLocale';
import { AuthProvider } from './lib/auth';
import './index.css';
import './components/Select.css';
import '@zoj/contributor-picker/styles.css';
import '@zoj/source-picker/styles.css';
installGuideTranslations(translateEditor);
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AuthProvider>
      <App />
    </AuthProvider>
  </StrictMode>,
);
