/**
 * LifeRadar 全局类型定义
 * 对应需求文档中的数据模型
 */

// ========== 七维评分相关 ==========

/** 维度类型 */
export type DimensionKey =
  | 'health'      // 身体健康
  | 'finance'     // 经济管理
  | 'mood'        // 心理情绪
  | 'habits'      // 行为习惯
  | 'plans'       // 计划执行
  | 'lifestyle'   // 生活品质
  | 'knowledge'   // 思维认知

/** 维度权重配置 */
export type DimensionWeights = Record<DimensionKey, number>

// ========== 用户账号 ==========

/** 用户配置 */
export interface UserConfig {
  id: string
  username: string
  passwordHash: string
  avatar?: string
  theme: ThemeConfig
  weights: DimensionWeights
  notifications: NotificationSettings
  createdAt: Date
  updatedAt: Date
}

/** 主题配置 */
export interface ThemeConfig {
  preset: 'blue' | 'green' | 'purple' | 'orange' | 'pink' | 'dark' | 'custom'
  primaryColor: string  // HEX 颜色，如 #3b82f6
}

/** 通知设置 */
export interface NotificationSettings {
  dailyReminder: boolean      // 每晚记录提醒
  monthSummary: boolean       // 月末总结提醒
  budgetAlert: boolean        // 超预算提醒
  planDeadline: boolean       // 计划截止提醒
  checklistDue: boolean       // 清单到期提醒
  psychTest: boolean          // 心理量表测评提醒
  habitReminder: boolean      // 习惯打卡提醒
}

// ========== 身体健康 ==========

/** 身体数据记录 */
export interface BodyRecord {
  id: string
  date: Date
  height?: number
  weight?: number
  bloodPressureSystolic?: number
  bloodPressureDiastolic?: number
  heartRate?: number
  bodyFat?: number
}

/** 体检报告 */
export interface MedicalReport {
  id: string
  date: Date
  title: string
  fileUrl?: string
  fileType: 'image' | 'pdf'
  ocrData: Record<string, number | string>
  manualData: Record<string, number | string>
  note?: string
}

// ========== 经济管理 ==========

/** 账户 */
export interface Account {
  id: string
  name: string
  type: 'cash' | 'bank' | 'alipay' | 'wechat' | 'credit' | 'other'
  icon: string
  balance: number
  createdAt: Date
}

/** 交易记录 */
export interface Transaction {
  id: string
  type: 'income' | 'expense' | 'transfer'
  amount: number
  category: string
  categoryIcon: string
  accountId: string
  toAccountId?: string  // 转账时的目标账户
  note: string
  date: Date
}

/** 分类 */
export interface Category {
  id: string
  name: string
  icon: string
  type: 'income' | 'expense'
  isDefault: boolean
}

/** 预算 */
export interface Budget {
  id: string
  type: 'total' | 'category'
  category?: string
  amount: number
  period: 'month'
  month: string  // YYYY-MM
}

// ========== 心理情绪 ==========

/** 情绪日记 */
export interface MoodEntry {
  id: string
  date: Date
  score: number         // 1-10
  diary: string
  tags: string[]
}

/** 心理量表结果 */
export interface PsychTest {
  id: string
  type: 'PHQ-9' | 'GAD-7' | 'PSS-10'
  date: Date
  answers: number[]
  totalScore: number
  level: string
}

// ========== 行为习惯 ==========

/** 习惯定义 */
export interface Habit {
  id: string
  name: string
  icon: string
  frequency: 'daily' | 'weekly'
  targetCount?: number
  reminder?: string      // HH:mm
  isDefault: boolean
  createdAt: Date
}

/** 习惯打卡记录 */
export interface HabitRecord {
  id: string
  habitId: string
  date: Date
  completed: boolean
  note?: string
  extra?: Record<string, any>  // 如睡眠时间、运动时长等
}

// ========== 计划执行 ==========

/** 计划任务 */
export interface Plan {
  id: string
  title: string
  description: string
  category: string
  categoryColor: string
  type: 'short' | 'long'
  priority: number
  deadline?: Date
  status: 'pending' | 'done' | 'abandoned' | 'postponed'
  parentId?: string
  completionNote?: string
  createdAt: Date
  completedAt?: Date
}

// ========== 生活品质 ==========

/** 清单项 */
export interface ChecklistItem {
  id: string
  category: 'space' | 'personal' | 'item'
  name: string
  icon?: string
  intervalDays: number
  lastCheckedAt?: Date
  isDefault: boolean
  createdAt: Date
}

/** 清单打卡记录 */
export interface ChecklistRecord {
  id: string
  itemId: string
  date: Date
}

// ========== 思维认知 ==========

/** 书籍 */
export interface Book {
  id: string
  title: string
  author: string
  cover?: string
  type: 'ebook' | 'paper'
  totalPages: number
  currentPage: number
  status: 'want' | 'reading' | 'done'
  createdAt: Date
  completedAt?: Date
}

/** 书籍笔记 */
export interface BookNote {
  id: string
  bookId: string
  content: string
  date: Date
}

/** 媒体记录（影视/播客/课程） */
export interface MediaRecord {
  id: string
  type: 'movie' | 'tv' | 'documentary' | 'podcast' | 'course'
  title: string
  cover?: string
  progress: string
  status: 'want' | 'watching' | 'done'
  rating?: number        // 1-5
  createdAt: Date
  completedAt?: Date
}

/** 媒体笔记 */
export interface MediaNote {
  id: string
  mediaId: string
  content: string
  date: Date
}

/** 小记 */
export interface Note {
  id: string
  folder: string
  tags: string[]
  title: string
  content: string        // Markdown
  createdAt: Date
  updatedAt: Date
}

/** 小记文件夹 */
export interface NoteFolder {
  id: string
  name: string
  icon: string
  createdAt: Date
}

// ========== 签到与徽章 ==========

/** 每日签到 */
export interface CheckIn {
  id: string
  date: Date
}

/** 徽章 */
export interface Badge {
  id: string            // 徽章标识符
  name: string
  description: string
  icon: string
  category: string      // 分类：streak / total / dimension
  condition: string     // 解锁条件描述
  unlockedAt?: Date
}