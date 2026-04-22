import { getDB } from './database'
import type { ChecklistItem, ChecklistRecord } from '../types'
import { generateId } from '../utils/id'
import dayjs from 'dayjs'

/** 默认清单项 */
const DEFAULT_ITEMS: Omit<ChecklistItem, 'id' | 'createdAt'>[] = [
  // 空间整洁
  { category: 'space', name: '床铺整理', icon: '🛏️', intervalDays: 1, isDefault: true },
  { category: 'space', name: '桌面收拾', icon: '🖥️', intervalDays: 1, isDefault: true },
  { category: 'space', name: '地面清洁', icon: '🧹', intervalDays: 3, isDefault: true },
  { category: 'space', name: '垃圾倒掉', icon: '🗑️', intervalDays: 2, isDefault: true },
  { category: 'space', name: '衣柜整理', icon: '👔', intervalDays: 30, isDefault: true },
  { category: 'space', name: '床单被套更换', icon: '🛌', intervalDays: 14, isDefault: true },
  { category: 'space', name: '窗户擦拭', icon: '🪟', intervalDays: 14, isDefault: true },
  { category: 'space', name: '冰箱清理', icon: '🧊', intervalDays: 30, isDefault: true },
  // 个人整洁
  { category: 'personal', name: '洗澡', icon: '🚿', intervalDays: 1, isDefault: true },
  { category: 'personal', name: '洗衣服', icon: '👕', intervalDays: 4, isDefault: true },
  { category: 'personal', name: '理发', icon: '✂️', intervalDays: 30, isDefault: true },
  { category: 'personal', name: '挖耳朵', icon: '👂', intervalDays: 14, isDefault: true },
  { category: 'personal', name: '剪指甲', icon: '💅', intervalDays: 7, isDefault: true },
  { category: 'personal', name: '口腔护理', icon: '🦷', intervalDays: 180, isDefault: true },
  { category: 'personal', name: '皮肤护理', icon: '🧴', intervalDays: 1, isDefault: true },
  { category: 'personal', name: '更换牙刷', icon: '🪥', intervalDays: 90, isDefault: true },
  // 用品整洁
  { category: 'item', name: '眼镜清洁', icon: '👓', intervalDays: 3, isDefault: true },
  { category: 'item', name: '鞋子清洁', icon: '👟', intervalDays: 14, isDefault: true },
  { category: 'item', name: '手机/电脑清理', icon: '📱', intervalDays: 7, isDefault: true },
  { category: 'item', name: '键盘清洁', icon: '⌨️', intervalDays: 14, isDefault: true },
  { category: 'item', name: '水杯清洗', icon: '🥤', intervalDays: 1, isDefault: true },
  { category: 'item', name: '包包整理', icon: '👜', intervalDays: 14, isDefault: true },
]

/** 初始化默认清单 */
async function initDefaultItems(userId: string) {
  const db = getDB(userId)
  const items: ChecklistItem[] = DEFAULT_ITEMS.map(item => ({
    ...item,
    id: generateId('cli'),
    createdAt: new Date(),
  }))
  await db.checklistItems.bulkAdd(items)
}

/** 获取所有清单项 */
export async function getChecklistItems(
  userId: string,
  category?: ChecklistItem['category']
): Promise<ChecklistItem[]> {
  const db = getDB(userId)
  let items = await db.checklistItems.toArray()

  if (items.length === 0) {
    await initDefaultItems(userId)
    items = await db.checklistItems.toArray()
  }

  if (category) {
    items = items.filter(i => i.category === category)
  }

  return items
}

/** 添加自定义清单项 */
export async function addChecklistItem(
  userId: string,
  data: Omit<ChecklistItem, 'id' | 'createdAt' | 'isDefault'>
): Promise<ChecklistItem> {
  const db = getDB(userId)
  const item: ChecklistItem = {
    ...data,
    id: generateId('cli'),
    isDefault: false,
    createdAt: new Date(),
  }
  await db.checklistItems.add(item)
  return item
}

/** 更新清单项间隔天数 */
export async function updateChecklistItem(
  userId: string,
  id: string,
  updates: Partial<ChecklistItem>
): Promise<void> {
  const db = getDB(userId)
  await db.checklistItems.update(id, updates)
}

/** 删除清单项 */
export async function deleteChecklistItem(
  userId: string,
  id: string
): Promise<void> {
  const db = getDB(userId)
  await db.checklistItems.delete(id)
  await db.checklistRecords.where('itemId').equals(id).delete()
}

/** 打卡 */
export async function checklistCheckIn(
  userId: string,
  itemId: string
): Promise<void> {
  const db = getDB(userId)
  const record: ChecklistRecord = {
    id: generateId('clr'),
    itemId,
    date: new Date(),
  }
  await db.checklistRecords.add(record)

  // 更新最后打卡时间
  await db.checklistItems.update(itemId, {
    lastCheckedAt: new Date(),
  })
}

/** 获取某项的状态 */
export function getItemStatus(item: ChecklistItem): {
  status: 'ok' | 'due' | 'overdue'
  daysLeft: number
  label: string
  color: string
} {
  if (!item.lastCheckedAt) {
    return {
      status: 'overdue',
      daysLeft: 0,
      label: '从未打卡',
      color: '#f87171',
    }
  }

  const lastDate = dayjs(item.lastCheckedAt)
  const nextDate = lastDate.add(item.intervalDays, 'day')
  const today = dayjs()
  const daysLeft = nextDate.diff(today, 'day')

  if (daysLeft < 0) {
    return {
      status: 'overdue',
      daysLeft,
      label: `超期 ${Math.abs(daysLeft)} 天`,
      color: '#f87171',
    }
  }
  if (daysLeft === 0) {
    return {
      status: 'due',
      daysLeft: 0,
      label: '今天到期',
      color: '#fbbf24',
    }
  }
  if (daysLeft <= 2) {
    return {
      status: 'due',
      daysLeft,
      label: `${daysLeft} 天后`,
      color: '#fbbf24',
    }
  }
  return {
    status: 'ok',
    daysLeft,
    label: `${daysLeft} 天后`,
    color: 'rgba(255,255,255,0.4)',
  }
}

/** 计算生活品质得分 */
export async function getLifestyleScore(userId: string): Promise<number> {
  const items = await getChecklistItems(userId)
  if (items.length === 0) return 0

  const scores = items.map(item => {
    const status = getItemStatus(item)
    if (status.status === 'ok') return 100
    if (status.status === 'due') return 70
    return Math.max(0, 50 + status.daysLeft * 10)
  })

  return Math.round(scores.reduce((a, b) => a + b, 0) / scores.length)
}