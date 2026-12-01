import React, { createContext, useContext, useState, useCallback, useMemo } from 'react';
import GlassNotification from '../components/glass/GlassNotification';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback(
    ({ type = 'info', message, duration = 4000 }) => {
      const id = Date.now().toString() + Math.random().toString(36).substring(2, 5);
      setToasts((prev) => [...prev, { id, type, message }]);

      if (duration > 0) {
        setTimeout(() => {
          removeToast(id);
        }, duration);
      }
    },
    [removeToast]
  );

  const success = useCallback((msg, duration) => addToast({ type: 'success', message: msg, duration }), [addToast]);
  const error = useCallback((msg, duration) => addToast({ type: 'error', message: msg, duration: duration || 5000 }), [addToast]);
  const info = useCallback((msg, duration) => addToast({ type: 'info', message: msg, duration }), [addToast]);
  const warning = useCallback((msg, duration) => addToast({ type: 'warning', message: msg, duration }), [addToast]);

  const value = useMemo(
    () => ({ addToast, removeToast, success, error, info, warning }),
    [addToast, removeToast, success, error, info, warning]
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="fixed bottom-5 right-5 z-[60] flex flex-col space-y-2 pointer-events-none max-w-sm w-[calc(100vw-2.5rem)] sm:w-full">
        {toasts.map((toast) => (
          <GlassNotification
            key={toast.id}
            type={toast.type}
            message={toast.message}
            onClose={() => removeToast(toast.id)}
          />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context;
}
