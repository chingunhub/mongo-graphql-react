let allowed = false;

/** Deliberate reloads already confirmed the interruption and saved work. */
export function allowUnload() {
  allowed = true;
}

/** Ask only about work that can still be lost. A closed or restored page
 * can skip beforeunload, so persist the latest edit on pagehide. */
export function onUnloadFlush(flush?: () => void, atRisk: () => boolean = () => true) {
  const protect = (event: BeforeUnloadEvent) => {
    if (!allowed && atRisk() && navigator.userActivation?.hasBeenActive !== false) {
      event.preventDefault();
      event.returnValue = '';
    }
  };
  window.addEventListener('beforeunload', protect);
  if (flush) window.addEventListener('pagehide', flush);
  return () => {
    window.removeEventListener('beforeunload', protect);
    if (flush) window.removeEventListener('pagehide', flush);
  };
}

export function installUnloadGuard() {
  window.addEventListener('pageshow', () => {
    allowed = false;
  });
  // Ctrl/Cmd+S is the editor shortcut, never the browser's Save Page dialog.
  window.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') e.preventDefault();
  });
}
