import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import App from './App';

// The "ResizeObserver loop completed with undelivered notifications" error is a
// harmless browser notification, not a bug. CRA's dev overlay promotes it to a
// full-screen ERROR. It originates inside reactflow's own ResizeObservers, so a
// window 'error' listener can't reliably suppress it (the overlay registers first).
// Fix at the root: wrap every ResizeObserver callback in requestAnimationFrame so
// observations are delivered on the next frame and never loop within a single frame.
if (typeof window !== 'undefined' && window.ResizeObserver) {
  const NativeResizeObserver = window.ResizeObserver;
  window.ResizeObserver = class extends NativeResizeObserver {
    constructor(callback) {
      let scheduled = false;
      super((entries, observer) => {
        if (scheduled) return;
        scheduled = true;
        window.requestAnimationFrame(() => {
          scheduled = false;
          callback(entries, observer);
        });
      });
    }
  };
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
