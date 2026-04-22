import type { UserConfig, DimensionWeights, NotificationSettings, ThemeConfig } from '../types'

/**
 * 账号存储管理
 * 所有账号的基本信息（用户名/密码/配置）存在 localStorage
 * 账号的业务数据存在 IndexedDB
 */

const ACCOUNTS_KEY = 'liferadar_accounts'
const CURRENT_ACCOUNT_KEY = 'liferadar_current_account'

/** 默认权重（全部为 1） */
export const DEFAULT_WEIGHTS: DimensionWeights = {
  health: 1,
  finance: 1,
  mood: 1,
  habits: 1,
  plans: 1,
  lifestyle: 1,
  knowledge: 1,
}

/** 默认通知设置 */
export const DEFAULT_NOTIFICATIONS: NotificationSettings = {
  dailyReminder: true,
  monthSummary: true,
  budgetAlert: true,
  planDeadline: true,
  checklistDue: true,
  psychTest: false,
  habitReminder: true,
}

/** 默认主题 */
export const DEFAULT_THEME: ThemeConfig = {
  preset: 'blue',
  primaryColor: '#3b82f6',
}

/** SHA-256 密码哈希 */
export async function hashPassword(password: string): Promise<string> {
  const encoder = new TextEncoder()
  const data = encoder.encode(password)
  const hashBuffer = await crypto.subtle.digest('SHA-256', data)
  const hashArray = Array.from(new Uint8Array(hashBuffer))
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('')
}

/** 获取所有账号列表 */
export function getAllAccounts(): UserConfig[] {
  const data = localStorage.getItem(ACCOUNTS_KEY)
  if (!data) return []
  try {
    const accounts = JSON.parse(data) as UserConfig[]
    return accounts.map((acc) => ({
      ...acc,
      createdAt: new Date(acc.createdAt),
      updatedAt: new Date(acc.updatedAt),
    }))
  } catch {
    return []
  }
}

/** 保存账号列表 */
function saveAccounts(accounts: UserConfig[]) {
  localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts))
}

/** 创建新账号 */
export async function createAccount(
  username: string,
  password: string
): Promise<UserConfig> {
  const accounts = getAllAccounts()

  if (accounts.some((acc) => acc.username === username)) {
    throw new Error('用户名已存在')
  }

  const passwordHash = await hashPassword(password)

  const newAccount: UserConfig = {
    id: `acc_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    username,
    passwordHash,
    theme: { ...DEFAULT_THEME },
    weights: { ...DEFAULT_WEIGHTS },
    notifications: { ...DEFAULT_NOTIFICATIONS },
    createdAt: new Date(),
    updatedAt: new Date(),
  }

  accounts.push(newAccount)
  saveAccounts(accounts)

  return newAccount
}

/** 登录验证 */
export async function login(
  username: string,
  password: string
): Promise<UserConfig | null> {
  const accounts = getAllAccounts()
  const account = accounts.find((acc) => acc.username === username)
  if (!account) return null

  const passwordHash = await hashPassword(password)
  if (passwordHash !== account.passwordHash) return null

  return account
}

/** 获取当前登录的账号 ID */
export function getCurrentAccountId(): string | null {
  return localStorage.getItem(CURRENT_ACCOUNT_KEY)
}

/** 获取当前登录的账号完整信息 */
export function getCurrentAccount(): UserConfig | null {
  const id = getCurrentAccountId()
  if (!id) return null
  const accounts = getAllAccounts()
  return accounts.find((acc) => acc.id === id) || null
}

/** 设置当前登录的账号 */
export function setCurrentAccount(accountId: string) {
  localStorage.setItem(CURRENT_ACCOUNT_KEY, accountId)
}

/** 登出 */
export function logout() {
  localStorage.removeItem(CURRENT_ACCOUNT_KEY)
}

/** 修改账号密码 */
export async function changePassword(
  accountId: string,
  oldPassword: string,
  newPassword: string
): Promise<boolean> {
  const accounts = getAllAccounts()
  const accountIndex = accounts.findIndex((acc) => acc.id === accountId)

  if (accountIndex === -1) return false

  const oldHash = await hashPassword(oldPassword)
  if (oldHash !== accounts[accountIndex].passwordHash) return false

  accounts[accountIndex].passwordHash = await hashPassword(newPassword)
  accounts[accountIndex].updatedAt = new Date()
  saveAccounts(accounts)

  return true
}

/** 更新账号配置 */
export function updateAccountConfig(
  accountId: string,
  updates: Partial<UserConfig>
) {
  const accounts = getAllAccounts()
  const accountIndex = accounts.findIndex((acc) => acc.id === accountId)
  if (accountIndex === -1) return

  accounts[accountIndex] = {
    ...accounts[accountIndex],
    ...updates,
    updatedAt: new Date(),
  }
  saveAccounts(accounts)
}

/** 删除账号及其所有数据 */
export async function deleteAccount(accountId: string) {
  const accounts = getAllAccounts().filter((acc) => acc.id !== accountId)
  saveAccounts(accounts)

  if (getCurrentAccountId() === accountId) {
    logout()
  }

  const { deleteAccountDB } = await import('./database')
  await deleteAccountDB(accountId)
}