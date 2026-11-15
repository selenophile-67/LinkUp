import { create } from 'zustand';
import { api } from '../lib/api';
import { disconnectSocket } from '../lib/socket';

export const useAuth = create((set, get) => ({
  user: null,
  loading: true,
  error: null,
  async bootstrap() {
    set({ loading: true });
    try {
      const res = await api.get('/auth/me');
      set({ user: res.data, loading: false, error: null });
    } catch {
      set({ user: null, loading: false });
    }
  },
  async login(credentials) {
    const res = await api.post('/auth/login', credentials);
    set({ user: res.data, error: null });
    return res.data;
  },
  async register(payload) {
    const res = await api.post('/auth/register', payload);
    set({ user: res.data, error: null });
    return res;
  },
  async logout() {
    try {
      await api.post('/auth/logout');
    } finally {
      disconnectSocket();
      set({ user: null });
    }
  },
  setUser(user) {
    set({ user });
  },
  patchUser(partial) {
    set({ user: { ...(get().user || {}), ...partial } });
  },
}));
