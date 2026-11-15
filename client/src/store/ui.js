import { create } from 'zustand';

let seq = 0;

export const useUI = create((set) => ({
  toasts: [],
  toast(message, type = 'info', ttl = 4200) {
    const id = ++seq;
    set((s) => ({ toasts: [...s.toasts, { id, message, type }] }));
    if (ttl) setTimeout(() => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })), ttl);
    return id;
  },
  dismiss(id) {
    set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
  },
}));

export const toast = (message, type, ttl) => useUI.getState().toast(message, type, ttl);
export const toastSuccess = (m) => toast(m, 'success');
export const toastError = (m) => toast(m, 'error');
