import { createRoot } from 'react-dom/client';
import { App } from './App';
import { paint } from './color';
import { CrashScreen } from './CrashScreen';
import './styles.css';

paint();
createRoot(document.getElementById('root')!).render(
  <CrashScreen>
    <App />
  </CrashScreen>,
);
