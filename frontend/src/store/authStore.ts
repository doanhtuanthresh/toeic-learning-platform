import { create } from 'zustand';
import { api } from '../api/client';
import { useDataCacheStore } from './dataCacheStore';

export interface User {
  id: string;
  email: string;
  name: string;
  targetScore: number;
  dailyGoal: number;
  createdAt: string;
}

interface AuthState {
  user: User | null;
  token: string | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string, targetScore?: number) => Promise<void>;
  logout: () => void;
  fetchMe: () => Promise<void>;
  setUser: (user: User) => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  token: localStorage.getItem('toeic_token'),
  loading: false,

  login: async (email, password) => {
    useDataCacheStore.getState().clearAll();
    const res = await api.post('/auth/login', { email, password });
    const { user, token } = res.data.data;
    localStorage.setItem('toeic_token', token);
    set({ user, token });
  },

  register: async (name, email, password, targetScore) => {
    useDataCacheStore.getState().clearAll();
    const res = await api.post('/auth/register', { name, email, password, targetScore });
    const { user, token } = res.data.data;
    localStorage.setItem('toeic_token', token);
    set({ user, token });
  },

  logout: () => {
    localStorage.removeItem('toeic_token');
    useDataCacheStore.getState().clearAll();
    set({ user: null, token: null });
  },

  fetchMe: async () => {
    const token = localStorage.getItem('toeic_token');
    if (!token) return;
    set({ loading: true });
    try {
      const res = await api.get('/auth/me');
      set({ user: res.data.data, loading: false });
    } catch {
      localStorage.removeItem('toeic_token');
      set({ user: null, token: null, loading: false });
    }
  },

  setUser: (user) => set({ user }),
}));
