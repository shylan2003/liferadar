import { getDB } from './database'
import type { Habit, HabitRecord } from '../types'
import { generateId } from '../utils/id'
import dayjs from 'dayjs'

// ========== 习惯管理 ==========

/** 获取所有习惯 */
export async function getHabits(userId: string): Promise<Habit[]> {
  const db = getDB(userId)
  const habits = await db.habits.toArray()
  if (habits.length === 0) {
    await initDefaultHabits(userId)
    return await db.habits.toArray()
  }
  return habits
}

/** 初始化默认习惯 */
async function initDefaultHabits(userId: string) {
  const db = getDB(userId)
  const defaults: Habit[] = [
    {
      id: generateId('hab'),
      name: '早起',
      icon: '🌅',
      frequency: 'daily',
      reminder: '07:00',
      isDefault: true,
      createdAt: new Date(),
    },
    {
      id: generateId('hab'),
      name: '早睡',
      icon: '🌙',
      frequency: 'daily',
      reminder: '23:00',
      isDefault: true,
      createdAt: new Date(),
    },
    {
      id: generateId('hab'),
      name: '运动',
      icon: '🏃',
      frequency: 'daily',
      isDefault: true,
      createdAt: new Date(),
    },
    {
      id: generateId('hab'),
      name: '规律饮食',
      icon: '🍽️',
      frequency: 'daily',
      isDefault: true,
      createdAt: new Date(),
    },
    {
      id: generateId('hab'),
      name: '喝水 2L',
      icon: '💧',
      frequency: 'daily',
      isDefault: true,
      createdAt: new Date(),
    },
    {
      id: generateId('hab'),
      name: '冥想',
      icon: '🧘',
      frequency: 'daily',
      isDefault: true,
      createdAt: new Date(),
    },
    {
      id: generateId('hab'),
      name: '阅读',
      icon: '📖',
      frequency: 'daily',
      isDefault: true,
      createdAt: new Date(),
    },
  ]
  await db.habits.bulkAdd(defaults)
}

/** 添加自定义习惯 */
export async function addHabit(
  userId: string,
  data: Omit<Habit, 'id' | 'createdAt' | 'isDefault'>
): Promise<Habit> {
  const db = getDB(userId)
  const habit: Habit = {
    ...data,
    id: generateId('hab'),
    isDefault: false,
    createdAt: new Date(),
  }
  await db.habits.add(habit)
  return habit
}

/** 删除习惯 */
export async function deleteHabit(userId: string, habitId: string) {
  const db = getDB(userId)
  await db.habits.delete(habitId)
  // 同时删除相关打卡记录
  await db.habitRecords.where('habitId').equals(habitId).delete()
}

// ========== 打卡记录 ==========

/** 获取某天的打卡记录 */
export async function getDayRecords(
  userId: string,
  date: string // YYYY-MM-DD
): Promise<HabitRecord[]> {
  const db = getDB(userId)
  const startOfDay = new Date(date + 'T00:00:00')
  const endOfDay = new Date(date + 'T23:59:59')
  return await db.habitRecords
    .where('date')
    .between(startOfDay, endOfDay, true, true)
    .toArray()
}

/** 打卡 */
export async function checkIn(
  userId: string,
  habitId: string,
  date: string,
  note?: string,
  extra?: Record<string, any>
): Promise<HabitRecord> {
  const db = getDB(userId)

  // 检查是否已打卡
  const existing = await getTodayRecord(userId, habitId, date)
  if (existing) {
    // 更新
    await db.habitRecords.update(existing.id, {
      completed: true,
      note,
      extra,
    })
    return { ...existing, completed: true, note, extra }
  }

  const record: HabitRecord = {
    id: generateId('rec'),
    habitId,
    date: new Date(date + 'T12:00:00'),
    completed: true,
    note,
    extra,
  }
  await db.habitRecords.add(record)
  return record
}

/** 取消打卡 */
export async function cancelCheckIn(userId: string, habitId: string, date: string) {
  const db = getDB(userId)
  const existing = await getTodayRecord(userId, habitId, date)
  if (existing) {
    await db.habitRecords.delete(existing.id)
  }
}

/** 获取某个习惯某天的打卡记录 */
export async function getTodayRecord(
  userId: string,
  habitId: string,
  date: string
): Promise<HabitRecord | undefined> {
  const db = getDB(userId)
  const startOfDay = new Date(date + 'T00:00:00')
  const endOfDay = new Date(date + 'T23:59:59')
  const records = await db.habitRecords
    .where('date')
    .between(startOfDay, endOfDay, true, true)
    .toArray()
  return records.find(r => r.habitId === habitId)
}

/** 获取某个习惯的连续打卡天数 */
export async function getStreakDays(userId: string, habitId: string): Promise<number> {
  const db = getDB(userId)
  const records = await db.habitRecords
    .where('habitId')
    .equals(habitId)
    .toArray()

  const completedDates = new Set(
    records
      .filter(r => r.completed)
      .map(r => dayjs(r.date).format('YYYY-MM-DD'))
  )

  let streak = 0
  let current = dayjs()

  while (completedDates.has(current.format('YYYY-MM-DD'))) {
    streak++
    current = current.subtract(1, 'day')
  }

  return streak
}

/** 获取本月完成率 */
export async function getMonthCompletionRate(
  userId: string,
  habitId: string,
  month: string // YYYY-MM
): Promise<number> {
  const db = getDB(userId)
  const startOfMonth = new Date(month + '-01T00:00:00')
  const endOfMonth = new Date(dayjs(month).endOf('month').format('YYYY-MM-DD') + 'T23:59:59')
  const today = dayjs()
  const daysInMonth = Math.min(
    today.date(),
    dayjs(month).daysInMonth()
  )

  const records = await db.habitRecords
    .where('date')
    .between(startOfMonth, endOfMonth, true, true)
    .toArray()

  const completed = records.filter(
    r => r.habitId === habitId && r.completed
  ).length

  return daysInMonth > 0 ? Math.round((completed / daysInMonth) * 100) : 0
}

/** 获取热力图数据（全年） */
export async function getHeatmapData(
  userId: string,
  year: number
): Promise<{ date: string; count: number }[]> {
  const db = getDB(userId)
  const startOfYear = new Date(`${year}-01-01T00:00:00`)
  const endOfYear = new Date(`${year}-12-31T23:59:59`)

  const records = await db.habitRecords
    .where('date')
    .between(startOfYear, endOfYear, true, true)
    .toArray()

  // 按日期统计完成数量
  const dateMap: Record<string, number> = {}
  records.forEach(r => {
    if (r.completed) {
      const d = dayjs(r.date).format('YYYY-MM-DD')
      dateMap[d] = (dateMap[d] || 0) + 1
    }
  })

  // 生成全年日期数组
  const result = []
  let current = dayjs(`${year}-01-01`)
  const end = dayjs(`${year}-12-31`)

  while (current.isBefore(end) || current.isSame(end, 'day')) {
    const dateStr = current.format('YYYY-MM-DD')
    result.push({ date: dateStr, count: dateMap[dateStr] || 0 })
    current = current.add(1, 'day')
  }

  return result
}