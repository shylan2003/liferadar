import { getDB } from './database'
import type { Account, Transaction, Category, Budget } from '../types'
import { generateId } from '../utils/id'

// ========== 账户管理 ==========

/** 获取所有账户 */
export async function getAccounts(userId: string): Promise<Account[]> {
  const db = getDB(userId)
  return await db.accounts.toArray()
}

/** 添加账户 */
export async function addAccount(userId: string, data: Omit<Account, 'id' | 'createdAt'>): Promise<Account> {
  const db = getDB(userId)
  const account: Account = {
    ...data,
    id: generateId('acc'),
    createdAt: new Date(),
  }
  await db.accounts.add(account)
  return account
}

/** 更新账户余额 */
export async function updateAccountBalance(userId: string, accountId: string, newBalance: number) {
  const db = getDB(userId)
  await db.accounts.update(accountId, { balance: newBalance })
}

/** 删除账户 */
export async function deleteAccount(userId: string, accountId: string) {
  const db = getDB(userId)
  await db.accounts.delete(accountId)
}

// ========== 分类管理 ==========

/** 获取所有分类 */
export async function getCategories(userId: string): Promise<Category[]> {
  const db = getDB(userId)
  const cats = await db.categories.toArray()
  if (cats.length === 0) {
    // 初始化默认分类
    await initDefaultCategories(userId)
    return await db.categories.toArray()
  }
  return cats
}

/** 初始化默认分类 */
async function initDefaultCategories(userId: string) {
  const db = getDB(userId)
  const defaults: Category[] = [
    // 支出分类
    { id: generateId('cat'), name: '餐饮', icon: '🍔', type: 'expense', isDefault: true },
    { id: generateId('cat'), name: '交通', icon: '🚗', type: 'expense', isDefault: true },
    { id: generateId('cat'), name: '购物', icon: '🛒', type: 'expense', isDefault: true },
    { id: generateId('cat'), name: '娱乐', icon: '🎮', type: 'expense', isDefault: true },
    { id: generateId('cat'), name: '居住', icon: '🏠', type: 'expense', isDefault: true },
    { id: generateId('cat'), name: '医疗', icon: '🏥', type: 'expense', isDefault: true },
    { id: generateId('cat'), name: '教育', icon: '📚', type: 'expense', isDefault: true },
    { id: generateId('cat'), name: '人情', icon: '🎁', type: 'expense', isDefault: true },
    { id: generateId('cat'), name: '其他', icon: '📦', type: 'expense', isDefault: true },
    // 收入分类
    { id: generateId('cat'), name: '工资', icon: '💼', type: 'income', isDefault: true },
    { id: generateId('cat'), name: '奖金', icon: '🎯', type: 'income', isDefault: true },
    { id: generateId('cat'), name: '投资', icon: '📈', type: 'income', isDefault: true },
    { id: generateId('cat'), name: '兼职', icon: '💡', type: 'income', isDefault: true },
    { id: generateId('cat'), name: '其他', icon: '💰', type: 'income', isDefault: true },
  ]
  await db.categories.bulkAdd(defaults)
}

// ========== 记账管理 ==========

/** 获取交易记录（按日期倒序） */
export async function getTransactions(
  userId: string,
  options?: {
    month?: string       // YYYY-MM
    type?: 'income' | 'expense' | 'transfer'
    limit?: number
  }
): Promise<Transaction[]> {
  const db = getDB(userId)
  let collection = db.transactions.orderBy('date').reverse()

  const all = await collection.toArray()

  return all.filter(t => {
    if (options?.month) {
      const tMonth = new Date(t.date).toISOString().slice(0, 7)
      if (tMonth !== options.month) return false
    }
    if (options?.type && t.type !== options.type) return false
    return true
  }).slice(0, options?.limit || 9999)
}

/** 添加交易记录 */
export async function addTransaction(
  userId: string,
  data: Omit<Transaction, 'id'>
): Promise<Transaction> {
  const db = getDB(userId)
  const transaction: Transaction = {
    ...data,
    id: generateId('txn'),
  }
  await db.transactions.add(transaction)

  // 更新账户余额
  const account = await db.accounts.get(data.accountId)
  if (account) {
    const delta = data.type === 'income' ? data.amount : -data.amount
    await db.accounts.update(data.accountId, { balance: account.balance + delta })
  }

  return transaction
}

/** 删除交易记录 */
export async function deleteTransaction(userId: string, id: string) {
  const db = getDB(userId)
  const txn = await db.transactions.get(id)
  if (!txn) return

  // 回滚账户余额
  const account = await db.accounts.get(txn.accountId)
  if (account) {
    const delta = txn.type === 'income' ? -txn.amount : txn.amount
    await db.accounts.update(txn.accountId, { balance: account.balance + delta })
  }

  await db.transactions.delete(id)
}

// ========== 预算管理 ==========

/** 获取某月预算 */
export async function getBudgets(userId: string, month: string): Promise<Budget[]> {
  const db = getDB(userId)
  return await db.budgets.where('month').equals(month).toArray()
}

/** 设置预算 */
export async function setBudget(
  userId: string,
  data: Omit<Budget, 'id'>
): Promise<Budget> {
  const db = getDB(userId)
  // 检查是否已存在
  const existing = await db.budgets
    .where({ type: data.type, month: data.month, category: data.category || '' })
    .first()

  if (existing) {
    await db.budgets.update(existing.id, { amount: data.amount })
    return { ...existing, amount: data.amount }
  }

  const budget: Budget = { ...data, id: generateId('bud') }
  await db.budgets.add(budget)
  return budget
}

// ========== 统计计算 ==========

/** 计算某月收支统计 */
export async function getMonthStats(userId: string, month: string) {
  const transactions = await getTransactions(userId, { month })

  const income = transactions
    .filter(t => t.type === 'income')
    .reduce((sum, t) => sum + t.amount, 0)

  const expense = transactions
    .filter(t => t.type === 'expense')
    .reduce((sum, t) => sum + t.amount, 0)

  // 支出分类统计
  const expenseByCategory: Record<string, number> = {}
  transactions
    .filter(t => t.type === 'expense')
    .forEach(t => {
      expenseByCategory[t.category] = (expenseByCategory[t.category] || 0) + t.amount
    })

  return { income, expense, balance: income - expense, expenseByCategory }
}