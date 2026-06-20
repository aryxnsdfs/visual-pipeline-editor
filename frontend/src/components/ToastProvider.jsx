// ToastProvider.jsx
// Toast notification system using Radix UI Toast primitives

import React, { createContext, useContext, useCallback, useState } from 'react';
import * as Toast from '@radix-ui/react-toast';
import { CheckCircle2, XCircle, Info } from 'lucide-react';

const ToastContext = createContext(null);

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
}

export const ToastProvider = ({ children }) => {
  const [toasts, setToasts] = useState([]);

  const addToast = useCallback(({ title, description, variant = 'info', duration = 5000 }) => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, title, description, variant, duration, open: true }]);
    return id;
  }, []);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const toast = {
    success: (title, description) => addToast({ title, description, variant: 'success' }),
    error: (title, description) => addToast({ title, description, variant: 'error' }),
    info: (title, description) => addToast({ title, description, variant: 'info' }),
  };

  const variantColors = {
    success: { color: '#10b981' },
    error: { color: '#ef4444' },
    info: { color: '#6366f1' },
  };

  const variantIcon = {
    success: <CheckCircle2 size={20} color={variantColors.success.color} />,
    error: <XCircle size={20} color={variantColors.error.color} />,
    info: <Info size={20} color={variantColors.info.color} />,
  };

  return (
    <ToastContext.Provider value={toast}>
      <Toast.Provider swipeDirection="right" duration={5000}>
        {children}

        {toasts.map((t) => (
          <Toast.Root
            key={t.id}
            className={`toast-root toast-${t.variant}`}
            open={t.open}
            duration={t.duration}
            onOpenChange={(open) => {
              if (!open) removeToast(t.id);
            }}
          >
            <div style={{ fontSize: 20, lineHeight: 1, flexShrink: 0 }}>
              {variantIcon[t.variant]}
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <Toast.Title
                style={{
                  fontWeight: 600,
                  fontSize: 13,
                  color: variantColors[t.variant]?.color || 'var(--text-primary)',
                  marginBottom: 2,
                }}
              >
                {t.title}
              </Toast.Title>
              {t.description && (
                <Toast.Description
                  style={{
                    fontSize: 12,
                    color: 'var(--text-secondary)',
                    lineHeight: 1.4,
                  }}
                >
                  {t.description}
                </Toast.Description>
              )}
            </div>
            <Toast.Close
              aria-label="Close"
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--text-muted)',
                cursor: 'pointer',
                fontSize: 16,
                padding: 4,
                lineHeight: 1,
                flexShrink: 0,
              }}
            >
              ×
            </Toast.Close>
          </Toast.Root>
        ))}

        <Toast.Viewport className="toast-viewport" />
      </Toast.Provider>
    </ToastContext.Provider>
  );
};
