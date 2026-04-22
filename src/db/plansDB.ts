import { getDB } from './database'
import type { Plan } from '../types'
import { generateId } from '../utils/id'
import dayjs from 'dayjs'

/** 获取所有计划 */
export async function getPlans(
  userId: string,
  options?: {
    type?: 'short' | 'long'
    status?: Plan['status']
    category?: string
  }
): Promise<Plan[]> {
  const db = getDB(userId)
  let plans = await db.plans.orderBy('priority').toArray()

  if (options?.type) plans = plans.filter(p => p.type === options.type)
  if (options?.status) plans = plans.filter(p => p.status === options.status)
  if (options?.category) plans = plans.filter(p => p.category === options.category)

  return plans
}

/** 获取本周计划 */
export async function getWeekPlans(userId: string): Promise<Plan[]> {
  const db = getDB(userId)
  const plans = await db.plans
    .where('type')
    .equals('short')
    .toArray()
  return plans.sort((a, b) => a.priority - b.priority)
}

/** 添加计划 */
export async function addPlan(
  userId: string,
  data: Omit<Plan, 'id' | 'createdAt' | 'status'>
): Promise<Plan> {
  const db = getDB(userId)

  // 获取最大优先级
  const existing = await db.plans.toArray()
  const maxPriority = existing.length > 0
    ? Math.max(...existing.map(p => p.priority))
    : 0

  const plan: Plan = {
    ...data,
    id: generateId('plan'),
    status: 'pending',
    priority: maxPriority + 1,
    createdAt: new Date(),
  }
  await db.plans.add(plan)
  return plan
}

/** 更新计划 */
export async function updatePlan(
  userId: string,
  id: string,
  updates: Partial<Plan>
): Promise<void> {
  const db = getDB(userId)
  await db.plans.update(id, updates)
}

/** 完成计划 */
export async function completePlan(
  userId: string,
  id: string,
  completionNote?: string
): Promise<void> {
  const db = getDB(userId)
  await db.plans.update(id, {
    status: 'done',
    completionNote,
    completedAt: new Date(),
  })
}

/** 放弃计划 */
export async function abandonPlan(userId: string, id: string): Promise<void> {
  const db = getDB(userId)
  await db.plans.update(id, { status: 'abandoned' })
}

/** 顺延计划 */
export async function postponePlan(
  userId: string,
  id: string,
  newDeadline?: Date
): Promise<void> {
  const db = getDB(userId)
  await db.plans.update(id, {
    status: 'pending',
    deadline: newDeadline,
  })
}

/** 删除计划 */
export async function deletePlan(userId: string, id: string): Promise<void> {
  const db = getDB(userId)
  await db.plans.delete(id)
}

/** 更新优先级排序 */
export async function updatePriorities(
  userId: string,
  orderedIds: string[]
): Promise<void> {
  const db = getDB(userId)
  await Promise.all(
    orderedIds.map((id, index) =>
      db.plans.update(id, { priority: index + 1 })
    )
  )
}

/** 获取本周完成率 */
export async function getWeekCompletionRate(userId: string): Promise<number> {
  const plans = await getWeekPlans(userId)
  if (plans.length === 0) return 0
  const done = plans.filter(p => p.status === 'done').length
  return Math.round((done / plans.length) * 100)
}

/** 检查过期计划（返回需要处理的计划） */
export async function getOverduePlans(userId: string): Promise<Plan[]> {
  const db = getDB(userId)
  const now = new Date()
  const plans = await db.plans
    .where('status')
    .equals('pending')
    .toArray()

  return plans.filter(p => p.deadline && new Date(p.deadline) < now)
}

/** 获取月度统计 */
export async function getMonthPlanStats(
  userId: string,
  month: string
): Promise<{ total: number; done: number; abandoned: number; rate: number }> {
  const db = getDB(userId)
  const startOfMonth = new Date(month + '-01T00:00:00')
  const endOfMonth = new Date(
    dayjs(month).endOf('month').format('YYYY-MM-DD') + 'T23:59:59'
  )

  const plans = await db.plans.toArray()
  const monthPlans = plans.filter(p => {
    const created = new Date(p.createdAt)
    return created >= startOfMonth && created <= endOfMonth
  })

  const done = monthPlans.filter(p => p.status === 'done').length
  const abandoned = monthPlans.filter(p => p.status === 'abandoned').length
  const total = monthPlans.length
  const rate = total > 0 ? Math.round((done / total) * 100) : 0

  return { total, done, abandoned, rate }
}