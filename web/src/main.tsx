import { createRoot } from 'react-dom/client';
import { App } from './App';
import './styles.css';
import '@fontsource-variable/dm-sans';
import '@fontsource-variable/space-grotesk';
import '@fontsource-variable/jetbrains-mono';
import './studio.css';
import './components/task.css';
import './components/trace.css';
import './components/home.css';
import './components/profiles.css';
import './components/project.css';
import './components/reader.css';
import './components/cases.css';
import './components/first-board.css';
import './viz/visuals.css';
import './viz/experiments.css';
import { installUnloadGuard } from './unloadGuard';
import { installPresence } from './presence';

installPresence();
installUnloadGuard();

createRoot(document.getElementById('root')!).render(<App />);
