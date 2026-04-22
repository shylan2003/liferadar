import { getDB } from './database'
import type { MoodEntry, PsychTest } from '../types'
import { generateId } from '../utils/id'
import dayjs from 'dayjs'

// ========== 情绪日记 ==========

/** 获取情绪记录列表 */
export async function getMoodEntries(
  userId: string,
  options?: { month?: string; limit?: number }
): Promise<MoodEntry[]> {
  const db = getDB(userId)
  let entries = await db.moodEntries.orderBy('date').reverse().toArray()

  if (options?.month) {
    entries = entries.filter(e =>
      dayjs(e.date).format('YYYY-MM') === options.month
    )
  }

  return entries.slice(0, options?.limit || 9999)
}

/** 获取今日情绪记录 */
export async function getTodayMood(userId: string): Promise<MoodEntry | undefined> {
  const db = getDB(userId)
  const today = dayjs().format('YYYY-MM-DD')
  const startOfDay = new Date(today + 'T00:00:00')
  const endOfDay = new Date(today + 'T23:59:59')
  const entries = await db.moodEntries
    .where('date')
    .between(startOfDay, endOfDay, true, true)
    .toArray()
  return entries[0]
}

/** 添加或更新今日情绪 */
export async function saveMoodEntry(
  userId: string,
  data: Omit<MoodEntry, 'id'>
): Promise<MoodEntry> {
  const db = getDB(userId)
  const existing = await getTodayMood(userId)

  if (existing) {
    await db.moodEntries.update(existing.id, {
      score: data.score,
      diary: data.diary,
      tags: data.tags,
    })
    return { ...existing, ...data }
  }

  const entry: MoodEntry = {
    ...data,
    id: generateId('mood'),
  }
  await db.moodEntries.add(entry)
  return entry
}

/** 删除情绪记录 */
export async function deleteMoodEntry(userId: string, id: string) {
  const db = getDB(userId)
  await db.moodEntries.delete(id)
}

/** 获取月度情绪统计 */
export async function getMonthMoodStats(userId: string, month: string) {
  const entries = await getMoodEntries(userId, { month })
  if (entries.length === 0) {
    return { avg: 0, max: 0, min: 0, count: 0, distribution: {} as Record<number, number> }
  }

  const scores = entries.map(e => e.score)
  const avg = scores.reduce((a, b) => a + b, 0) / scores.length
  const max = Math.max(...scores)
  const min = Math.min(...scores)

  const distribution: Record<number, number> = {}
  scores.forEach(s => {
    distribution[s] = (distribution[s] || 0) + 1
  })

  return { avg: parseFloat(avg.toFixed(1)), max, min, count: entries.length, distribution }
}

// ========== 心理量表 ==========

/** PHQ-9 抑郁量表题目 */
export const PHQ9_QUESTIONS = [
  '做事时提不起劲或没有兴趣',
  '感到心情低落、沮丧或绝望',
  '入睡困难、睡不安稳或睡眠过多',
  '感觉疲倦或没有活力',
  '食欲不振或吃太多',
  '觉得自己很糟糕，或觉得自己很失败，或让自己或家人失望',
  '对事物专注有困难，例如阅读报纸或看电视',
  '动作或说话速度缓慢到别人已经察觉，或正好相反，烦躁或坐立不安',
  '有不如死掉或用某种方式伤害自己的念头',
]

/** GAD-7 焦虑量表题目 */
export const GAD7_QUESTIONS = [
  '感觉紧张、焦虑或烦躁',
  '不能够停止或控制担忧',
  '对各种各样的事情担忧过多',
  '很难放松下来',
  '由于不安而无法静坐',
  '变得容易烦恼或急躁',
  '感到似乎将有可怕的事情发生而害怕',
]

/** PSS-10 压力量表题目 */
export const PSS10_QUESTIONS = [
  '因为发生了意想不到的事情而感到心烦意乱',
  '感到无法控制生活中的重要事情',
  '感到紧张和有压力',
  '顺利地处理日常生活中的恼人琐事',
  '感到能有效地应对生活中的重要变化',
  '对自己处理个人问题的能力感到有信心',
  '事情按照您期待的方向发展',
  '发现自己无法应付所有需要做的事情',
  '能够控制生活中令您恼怒的事情',
  '感到困难堆积如山，达到您无法克服的程度',
]

/** 量表答案选项 */
export const PSYCH_OPTIONS = ['完全没有', '几天', '一半以上的天数', '几乎每天']
export const PSS_OPTIONS = ['从不', '偶尔', '有时', '经常', '总是']

/** 计算量表等级 */
export function getPsychLevel(type: string, score: number): string {
  if (type === 'PHQ-9') {
    if (score <= 4) return '正常'
    if (score <= 9) return '轻度抑郁'
    if (score <= 14) return '中度抑郁'
    if (score <= 19) return '中重度抑郁'
    return '重度抑郁'
  }
  if (type === 'GAD-7') {
    if (score <= 4) return '正常'
    if (score <= 9) return '轻度焦虑'
    if (score <= 14) return '中度焦虑'
    return '重度焦虑'
  }
  if (type === 'PSS-10') {
    if (score <= 13) return '低压力'
    if (score <= 26) return '中等压力'
    return '高压力'
  }
  return '未知'
}

/** 获取量表结果颜色 */
export function getPsychLevelColor(level: string): string {
  if (level.includes('正常') || level.includes('低')) return '#4ade80'
  if (level.includes('轻度') || level.includes('中等')) return '#fbbf24'
  return '#f87171'
}

/** 保存量表结果 */
export async function savePsychTest(
  userId: string,
  type: PsychTest['type'],
  answers: number[]
): Promise<PsychTest> {
  const db = getDB(userId)
  const totalScore = answers.reduce((a, b) => a + b, 0)
  const level = getPsychLevel(type, totalScore)

  const test: PsychTest = {
    id: generateId('psych'),
    type,
    date: new Date(),
    answers,
    totalScore,
    level,
  }
  await db.psychTests.add(test)
  return test
}

/** 获取量表历史记录 */
export async function getPsychTests(
  userId: string,
  type?: PsychTest['type']
): Promise<PsychTest[]> {
  const db = getDB(userId)
  let tests = await db.psychTests.orderBy('date').reverse().toArray()
  if (type) tests = tests.filter(t => t.type === type)
  return tests
}

/** 获取某类型最新量表结果 */
export async function getLatestPsychTest(
  userId: string,
  type: PsychTest['type']
): Promise<PsychTest | undefined> {
  const tests = await getPsychTests(userId, type)
  return tests[0]
}