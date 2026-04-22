import Dexie, { type Table } from 'dexie'
import type {
  BodyRecord,
  MedicalReport,
  Account,
  Transaction,
  Category,
  Budget,
  MoodEntry,
  PsychTest,
  Habit,
  HabitRecord,
  Plan,
  ChecklistItem,
  ChecklistRecord,
  Book,
  BookNote,
  MediaRecord,
  MediaNote,
  Note,
  NoteFolder,
  CheckIn,
  Badge,
} from '../types'

/**
 * LifeRadar 数据库
 * 每个账号对应一个独立的数据库实例
 */
export class LifeRadarDB extends Dexie {
  // 身体健康
  bodyRecords!: Table<BodyRecord, string>
  medicalReports!: Table<MedicalReport, string>

  // 经济管理
  accounts!: Table<Account, string>
  transactions!: Table<Transaction, string>
  categories!: Table<Category, string>
  budgets!: Table<Budget, string>

  // 心理情绪
  moodEntries!: Table<MoodEntry, string>
  psychTests!: Table<PsychTest, string>

  // 行为习惯
  habits!: Table<Habit, string>
  habitRecords!: Table<HabitRecord, string>

  // 计划执行
  plans!: Table<Plan, string>

  // 生活品质
  checklistItems!: Table<ChecklistItem, string>
  checklistRecords!: Table<ChecklistRecord, string>

  // 思维认知
  books!: Table<Book, string>
  bookNotes!: Table<BookNote, string>
  mediaRecords!: Table<MediaRecord, string>
  mediaNotes!: Table<MediaNote, string>
  notes!: Table<Note, string>
  noteFolders!: Table<NoteFolder, string>

  // 签到与徽章
  checkIns!: Table<CheckIn, string>
  badges!: Table<Badge, string>

  constructor(dbName: string) {
    super(dbName)

    this.version(1).stores({
      // 身体健康
      bodyRecords: 'id, date',
      medicalReports: 'id, date',

      // 经济管理
      accounts: 'id, name, type',
      transactions: 'id, type, category, accountId, date',
      categories: 'id, type, name',
      budgets: 'id, type, category, month',

      // 心理情绪
      moodEntries: 'id, date',
      psychTests: 'id, type, date',

      // 行为习惯
      habits: 'id, name, frequency',
      habitRecords: 'id, habitId, date, [habitId+date]',

      // 计划执行
      plans: 'id, category, type, status, priority, deadline, createdAt',

      // 生活品质
      checklistItems: 'id, category, name',
      checklistRecords: 'id, itemId, date',

      // 思维认知
      books: 'id, title, status, createdAt',
      bookNotes: 'id, bookId, date',
      mediaRecords: 'id, type, status, createdAt',
      mediaNotes: 'id, mediaId, date',
      notes: 'id, folder, *tags, updatedAt',
      noteFolders: 'id, name',

      // 签到与徽章
      checkIns: 'id, date',
      badges: 'id, category, unlockedAt',
    })
  }
}

/**
 * 当前活跃的数据库实例
 */
let currentDB: LifeRadarDB | null = null

/**
 * 获取某个账号的数据库实例
 * @param accountId 账号 ID
 */
export function getDB(accountId: string): LifeRadarDB {
  const dbName = `liferadar_${accountId}`

  if (!currentDB || currentDB.name !== dbName) {
    if (currentDB) {
      currentDB.close()
    }
    currentDB = new LifeRadarDB(dbName)
  }

  return currentDB
}

/**
 * 切换账号（关闭当前数据库）
 */
export function closeDB() {
  if (currentDB) {
    currentDB.close()
    currentDB = null
  }
}

/**
 * 删除某个账号的所有数据
 */
export async function deleteAccountDB(accountId: string) {
  const dbName = `liferadar_${accountId}`
  await Dexie.delete(dbName)
  if (currentDB?.name === dbName) {
    currentDB = null
  }
}