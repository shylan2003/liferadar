import { getDB } from './database'
import type { Badge, CheckIn } from '../types'

/** 所有徽章定义 */
export const ALL_BADGES: Omit<Badge, 'unlockedAt'>[] = [
  // 连击系列
  { id: 'streak_7', name: '初燃', description: '连续签到 7 天', icon: '🔥', category: 'streak', condition: '连续签到 7 天' },
  { id: 'streak_30', name: '渐燃', description: '连续签到 30 天', icon: '🔥', category: 'streak', condition: '连续签到 30 天' },
  { id: 'streak_100', name: '炽燃', description: '连续签到 100 天', icon: '🔥', category: 'streak', condition: '连续签到 100 天' },
  { id: 'streak_365', name: '永燃', description: '连续签到 365 天', icon: '🔥', category: 'streak', condition: '连续签到 365 天' },
  // 累计签到
  { id: 'total_30', name: '青铜会员', description: '累计签到 30 天', icon: '🥉', category: 'total', condition: '累计签到 30 天' },
  { id: 'total_100', name: '白银会员', description: '累计签到 100 天', icon: '🥈', category: 'total', condition: '累计签到 100 天' },
  { id: 'total_365', name: '黄金会员', description: '累计签到 365 天', icon: '🥇', category: 'total', condition: '累计签到 365 天' },
  { id: 'total_1000', name: '钻石会员', description: '累计签到 1000 天', icon: '💎', category: 'total', condition: '累计签到 1000 天' },
  // 维度徽章
  { id: 'finance_3m', name: '理财新星', description: '连续 3 个月不超预算', icon: '💰', category: 'dimension', condition: '连续3月不超预算' },
  { id: 'reading_5', name: '阅读达人', description: '读完 5 本书', icon: '📖', category: 'dimension', condition: '读完5本书' },
  { id: 'reading_30', name: '年度学霸', description: '年度读完 30 本', icon: '📚', category: 'dimension', condition: '年度读完30本' },
  { id: 'mood_week', name: '心情周优', description: '连续一周心情 ≥ 8 分', icon: '🧘', category: 'dimension', condition: '连续一周心情≥8分' },
  { id: 'wakeup_30', name: '早起之王', description: '早起打卡 30 天', icon: '🌅', category: 'dimension', condition: '早起打卡30天' },
  { id: 'exercise_20', name: '运动健将', description: '月度运动 20 天', icon: '🏃', category: 'dimension', condition: '月度运动20天' },
  { id: 'plan_100', name: '执行力王', description: '月度计划 100% 完成', icon: '✅', category: 'dimension', condition: '月度计划100%完成' },
  { id: 'balance_all', name: '全维均衡', description: '七维全部 ≥ 80 分', icon: '🎯', category: 'dimension', condition: '七维全部≥80分' },
  { id: 'lifestyle_full', name: '生活大师', description: '所有清单一个月全打卡', icon: '🏠', category: 'dimension', condition: '清单全打卡' },
  { id: 'king', name: '生活之王', description: '年综合分 ≥ 90', icon: '👑', category: 'dimension', condition: '年综合分≥90' },
  { id: 'monthly_full', name: '满月成就', description: '整月每天都签到', icon: '🌟', category: 'total', condition: '整月签到' },
  { id: 'health_green', name: '健康卫士', description: '体检所有指标正常', icon: '💪', category: 'dimension', condition: '体检全绿' },
]

/** 今日签到 */
export async function doCheckIn(userId: string): Promise<boolean> {
  const db = getDB(userId)
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const tomorrow = new Date(today)
  tomorrow.setDate(tomorrow.getDate() + 1)

  const existing = await db.checkIns
    .where('date').between(today, tomorrow, true, false)
    .first()

  if (existing) return false

  await db.checkIns.add({
    id: `ci_${Date.now()}`,
    date: new Date(),
  })
  return true
}

/** 是否今日已签到 */
export async function isTodayCheckedIn(userId: string): Promise<boolean> {
  const db = getDB(userId)
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const tomorrow = new Date(today)
  tomorrow.setDate(tomorrow.getDate() + 1)

  const existing = await db.checkIns
    .where('date').between(today, tomorrow, true, false)
    .first()
  return !!existing
}

/** 获取签到记录 */
export async function getCheckIns(userId: string): Promise<CheckIn[]> {
  const db = getDB(userId)
  return await db.checkIns.orderBy('date').toArray()
}

/** 获取本月签到记录 */
export async function getMonthCheckIns(
  userId: string,
  month: string
): Promise<CheckIn[]> {
  const db = getDB(userId)
  const all = await db.checkIns.toArray()
  return all.filter(c => {
    const d = new Date(c.date)
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}` === month
  })
}

/** 获取连续签到天数 */
export async function getStreakCount(userId: string): Promise<number> {
  const checkIns = await getCheckIns(userId)
  const dates = new Set(
    checkIns.map(c => {
      const d = new Date(c.date)
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    })
  )

  let streak = 0
  const today = new Date()
  const current = new Date(today)

  while (true) {
    const dateStr = `${current.getFullYear()}-${String(current.getMonth() + 1).padStart(2, '0')}-${String(current.getDate()).padStart(2, '0')}`
    if (dates.has(dateStr)) {
      streak++
      current.setDate(current.getDate() - 1)
    } else {
      break
    }
  }

  return streak
}

/** 获取已解锁徽章 */
export async function getUnlockedBadges(userId: string): Promise<Badge[]> {
  const db = getDB(userId)
  return await db.badges.toArray()
}

/** 解锁徽章 */
export async function unlockBadge(userId: string, badgeId: string): Promise<void> {
  const db = getDB(userId)
  const existing = await db.badges.get(badgeId)
  if (existing) return

  const badgeDef = ALL_BADGES.find(b => b.id === badgeId)
  if (!badgeDef) return

  await db.badges.add({
    ...badgeDef,
    unlockedAt: new Date(),
  })
}

/** 检查并解锁徽章 */
export async function checkAndUnlockBadges(userId: string): Promise<Badge[]> {
  const streak = await getStreakCount(userId)
  const totalCheckIns = (await getCheckIns(userId)).length
  const newBadges: Badge[] = []

  const checkUnlock = async (condition: boolean, badgeId: string) => {
    if (condition) {
      const db = getDB(userId)
      const existing = await db.badges.get(badgeId)
      if (!existing) {
        await unlockBadge(userId, badgeId)
        const badge = await db.badges.get(badgeId)
        if (badge) newBadges.push(badge)
      }
    }
  }

  await checkUnlock(streak >= 7, 'streak_7')
  await checkUnlock(streak >= 30, 'streak_30')
  await checkUnlock(streak >= 100, 'streak_100')
  await checkUnlock(streak >= 365, 'streak_365')
  await checkUnlock(totalCheckIns >= 30, 'total_30')
  await checkUnlock(totalCheckIns >= 100, 'total_100')
  await checkUnlock(totalCheckIns >= 365, 'total_365')
  await checkUnlock(totalCheckIns >= 1000, 'total_1000')

  return newBadges
}