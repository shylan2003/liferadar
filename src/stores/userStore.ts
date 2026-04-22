import { create } from 'zustand'
import type { UserConfig } from '../types'
import {
  getCurrentAccount,
  setCurrentAccount,
  logout as logoutAccount,
  updateAccountConfig,
} from '../db/accountStore'
import { closeDB } from '../db/database'

interface UserState {
  /** 当前登录的账号（null = 未登录） */
  currentUser: UserConfig | null
  /** 是否正在加载中（用于初始化时检查登录状态） */
  loading: boolean

  /** 初始化：从 localStorage 读取当前账号 */
  initialize: () => void
  /** 登录成功后调用 */
  loginSuccess: (user: UserConfig) => void
  /** 登出 */
  logout: () => void
  /** 更新当前用户配置 */
  updateUser: (updates: Partial<UserConfig>) => void
}

export const useUserStore = create<UserState>((set, get) => ({
  currentUser: null,
  loading: true,

  initialize: () => {
    const user = getCurrentAccount()
    set({ currentUser: user, loading: false })
  },

  loginSuccess: (user) => {
    setCurrentAccount(user.id)
    set({ currentUser: user })
  },

  logout: () => {
    logoutAccount()
    closeDB()
    set({ currentUser: null })
  },

  updateUser: (updates) => {
    const current = get().currentUser
    if (!current) return

    updateAccountConfig(current.id, updates)
    set({
      currentUser: {
        ...current,
        ...updates,
        updatedAt: new Date(),
      },
    })
  },
}))