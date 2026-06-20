// App.js
// Root application — registers all nodes, wraps with toast provider

import { useEffect, useState } from 'react';
import { PipelineToolbar } from './toolbar';
import { PipelineUI } from './ui';
import { SubmitButton } from './submit';
import { ToastProvider } from './components/ToastProvider';
import { registerAllNodes } from './registry/registerAllNodes';

function App() {
  const [ready, setReady] = useState(false);

  // Register all node types on mount
  useEffect(() => {
    registerAllNodes();
    setReady(true);

    // Apply saved theme on mount
    const saved = localStorage.getItem('theme');
    if (saved === 'dark' || (!saved && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
      document.documentElement.classList.add('dark');
    }
  }, []);

  if (!ready) return null;

  return (
    <ToastProvider>
      <div
        style={{
          width: '100%',
          height: '100vh',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          background: 'var(--bg-canvas)',
        }}
      >
        <PipelineToolbar />
        <PipelineUI />
        <SubmitButton />
      </div>
    </ToastProvider>
  );
}

export default App;
