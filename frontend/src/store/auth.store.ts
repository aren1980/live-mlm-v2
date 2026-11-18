import { create } from 'zustand';
import { clearToken, getToken, setToken } from '@/utils/token';
import type { SafeUser } from '@/types/entities';

interface AuthState {
  /** 当前令牌（与 localStorage 同步） */
  token: string | null;
  /** 当前登录用户 */
  user: SafeUser | null;
  /** 登录/注册成功后写入凭证 */
  setAuth: (token: string, user: SafeUser) => void;
  /** 仅更新用户信息（刷新后 hydrate 使用） */
  setUser: (user: SafeUser) => void;
  /** 退出登录并清理凭证 */
  logout: () => void;
}

/** 认证状态（Zustand）：token 持久化到 localStorage，user 仅存内存。 */
export const useAuthStore = create<AuthState>((set) => ({
  token: getToken(),
  user: null,
  setAuth: (token, user) => {
    setToken(token);
    set({ token, user });
  },
  setUser: (user) => set({ user }),
  logout: () => {
    clearToken();
    set({ token: null, user: null });
  },
}));
