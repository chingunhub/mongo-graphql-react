import { createRoot } from 'react-dom/client';
import { App } from './App';
import './styles.css';
import './components/windowCheck.css';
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

const stopPresence = installPresence();
installUnloadGuard();

const root = createRoot(document.getElementById('root')!);
root.render(<App />);

// A browser can keep this tab around after a manual stop. Unmount the editor,
// pop-outs and voice call and release the window lock before a future relaunch.
window.addEventListener('forge:stopped', () => {
  stopPresence();
  root.render(
    <main style={{ margin: '12vh auto', maxWidth: 460, padding: 24 }}>
      <h1 style={{ fontSize: 24 }}>Forge Academy stopped</h1>
      <p>Your progress is saved. Press <kbd>{navigator.platform.startsWith('Mac') ? '⌘W' : 'Ctrl+W'}</kbd> to close this window.</p>
      <p>Open Forge Academy from the desktop icon to continue.</p>
    </main>,
  );
}, { once: true });
