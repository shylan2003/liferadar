import { useState, useEffect, useRef } from 'react'
import * as echarts from 'echarts'
import { useUserStore } from '../stores/userStore'
import {
  getMoodEntries, getTodayMood, saveMoodEntry, deleteMoodEntry,
  getMonthMoodStats, getPsychTests, getLatestPsychTest, savePsychTest,
  PHQ9_QUESTIONS, GAD7_QUESTIONS, PSS10_QUESTIONS,
  PSYCH_OPTIONS, PSS_OPTIONS, getPsychLevel, getPsychLevelColor,
} from '../db/moodDB'
import type { MoodEntry, PsychTest } from '../types'
import dayjs from 'dayjs'
import PageHeader from '../components/PageHeader'
import GlassButton from '../components/GlassButton'

// 情绪 Emoji 配置
const MOOD_EMOJIS = [
  { score: 1, emoji: '😭', label: '很差' },
  { score: 3, emoji: '😞', label: '较差' },
  { score: 5, emoji: '😐', label: '一般' },
  { score: 7, emoji: '🙂', label: '不错' },
  { score: 9, emoji: '😄', label: '很好' },
]

// 情绪标签
const MOOD_TAGS = ['#工作', '#人际', '#睡眠', '#家庭', '#健康', '#运动', '#天气', '#学习']

type TestType = 'PHQ-9' | 'GAD-7' | 'PSS-10'

export default function Mood() {
  const { currentUser } = useUserStore()
  const userId = currentUser!.id
  const currentMonth = dayjs().format('YYYY-MM')

  const [todayMood, setTodayMood] = useState<MoodEntry | undefined>()
  const [entries, setEntries] = useState<MoodEntry[]>([])
  const [monthStats, setMonthStats] = useState({ avg: 0, max: 0, min: 0, count: 0 })
  const [psychTests, setPsychTests] = useState<Record<TestType, PsychTest | undefined>>({
    'PHQ-9': undefined, 'GAD-7': undefined, 'PSS-10': undefined,
  })
  const [showTestModal, setShowTestModal] = useState<TestType | null>(null)
  const [testAnswers, setTestAnswers] = useState<number[]>([])
  const [testResult, setTestResult] = useState<PsychTest | null>(null)
  const moodChartRef = useRef<HTMLDivElement>(null)

  // 今日打卡表单
  const [score, setScore] = useState(7)
  const [diary, setDiary] = useState('')
  const [selectedTags, setSelectedTags] = useState<string[]>([])
  const [saving, setSaving] = useState(false)

  // 加载数据
  const loadData = async () => {
    const [today, monthEntries, stats, phq9, gad7, pss10] = await Promise.all([
      getTodayMood(userId),
      getMoodEntries(userId, { month: currentMonth }),
      getMonthMoodStats(userId, currentMonth),
      getLatestPsychTest(userId, 'PHQ-9'),
      getLatestPsychTest(userId, 'GAD-7'),
      getLatestPsychTest(userId, 'PSS-10'),
    ])

    setTodayMood(today)
    setEntries(monthEntries)
    setMonthStats(stats)
    setPsychTests({ 'PHQ-9': phq9, 'GAD-7': gad7, 'PSS-10': pss10 })

    if (today) {
      setScore(today.score)
      setDiary(today.diary)
      setSelectedTags(today.tags)
    }
  }

  useEffect(() => { loadData() }, [userId])

  // 情绪柱状图
  useEffect(() => {
    if (!moodChartRef.current || entries.length === 0) return
    const chart = echarts.init(moodChartRef.current)

    // 获取本月每天的情绪分数
    const daysInMonth = dayjs().daysInMonth()
    const dayScores: (number | null)[] = Array(daysInMonth).fill(null)
    entries.forEach(e => {
      const day = dayjs(e.date).date() - 1
      dayScores[day] = e.score
    })

    chart.setOption({
      tooltip: {
        trigger: 'axis',
        backgroundColor: 'rgba(30,41,91,0.9)',
        textStyle: { color: '#fff' },
        formatter: (p: any) => {
          const v = p[0].value
          if (v === null) return `${p[0].axisValue}日：未记录`
          const emoji = MOOD_EMOJIS.find(m => Math.abs(m.score - v) <= 1)?.emoji || '😐'
          return `${p[0].axisValue}日：${emoji} ${v}分`
        },
      },
      grid: { left: 30, right: 15, top: 15, bottom: 25 },
      xAxis: {
        type: 'category',
        data: Array.from({ length: daysInMonth }, (_, i) => i + 1),
        axisLine: { lineStyle: { color: 'rgba(255,255,255,0.2)' } },
        axisLabel: { color: 'rgba(255,255,255,0.6)', fontSize: 11 },
      },
      yAxis: {
        type: 'value', min: 0, max: 10,
        axisLine: { show: false },
        splitLine: { lineStyle: { color: 'rgba(255,255,255,0.08)' } },
        axisLabel: { color: 'rgba(255,255,255,0.6)', fontSize: 11 },
      },
      series: [{
        data: dayScores,
        type: 'bar',
        itemStyle: {
          borderRadius: [4, 4, 0, 0],
          color: (params: any) => {
            const v = params.value
            if (v === null) return 'rgba(255,255,255,0.05)'
            if (v >= 8) return '#4ade80'
            if (v >= 6) return '#60a5fa'
            if (v >= 4) return '#fbbf24'
            return '#f87171'
          },
        },
      }],
    })

    const handleResize = () => chart.resize()
    window.addEventListener('resize', handleResize)
    return () => { chart.dispose(); window.removeEventListener('resize', handleResize) }
  }, [entries])

  // 保存今日情绪
  const handleSave = async () => {
    setSaving(true)
    await saveMoodEntry(userId, {
      date: new Date(),
      score,
      diary,
      tags: selectedTags,
    })
    await loadData()
    setSaving(false)
  }

  // 切换标签
  const toggleTag = (tag: string) => {
    setSelectedTags(prev =>
      prev.includes(tag) ? prev.filter(t => t !== tag) : [...prev, tag]
    )
  }

  // 开始量表测评
  const startTest = (type: TestType) => {
    const questions = type === 'PHQ-9' ? PHQ9_QUESTIONS
      : type === 'GAD-7' ? GAD7_QUESTIONS : PSS10_QUESTIONS
    setTestAnswers(new Array(questions.length).fill(0))
    setShowTestModal(type)
    setTestResult(null)
  }

  // 提交量表
  const submitTest = async () => {
    if (!showTestModal) return
    const result = await savePsychTest(userId, showTestModal, testAnswers)
    setTestResult(result)
    await loadData()
  }

  // 获取当前量表题目
  const getCurrentQuestions = () => {
    if (!showTestModal) return []
    if (showTestModal === 'PHQ-9') return PHQ9_QUESTIONS
    if (showTestModal === 'GAD-7') return GAD7_QUESTIONS
    return PSS10_QUESTIONS
  }

  const getCurrentOptions = () => {
    if (!showTestModal) return []
    return showTestModal === 'PSS-10' ? PSS_OPTIONS : PSYCH_OPTIONS
  }

  // 获取选中的 Emoji
  const selectedEmoji = MOOD_EMOJIS.reduce((prev, curr) =>
    Math.abs(curr.score - score) < Math.abs(prev.score - score) ? curr : prev
  )

  // 标签颜色
  const tagColors: Record<string, string> = {
    '#工作': 'rgba(96,165,250,0.3)', '#人际': 'rgba(236,72,153,0.3)',
    '#睡眠': 'rgba(167,139,250,0.3)', '#家庭': 'rgba(251,191,36,0.3)',
    '#健康': 'rgba(248,113,113,0.3)', '#运动': 'rgba(74,222,128,0.3)',
    '#天气': 'rgba(34,211,238,0.3)', '#学习': 'rgba(99,102,241,0.3)',
  }

  return (
    <div className="p-8">
      <PageHeader
        icon="🧠"
        title="心理情绪"
        subtitle="记录心情，关爱心理健康"
        actions={
          <GlassButton variant="primary" onClick={() => setShowTestModal('PHQ-9')}>
            📋 开始心理测评
          </GlassButton>
        }
      />

      {/* 概览卡片 */}
      <div className="grid grid-cols-4 gap-4 mb-6">
        <div className="glass rounded-2xl p-5">
          <p className="text-sm text-blue-200/70 mb-1">当前得分</p>
          <div className="flex items-end gap-1">
            <span className="text-3xl font-bold">85</span>
            <span className="text-sm text-blue-200/60 mb-1">/100</span>
          </div>
        </div>
        <div className="glass rounded-2xl p-5">
          <p className="text-sm text-blue-200/70 mb-1">本月平均心情</p>
          <div className="flex items-end gap-1">
            <span className="text-3xl font-bold">{monthStats.avg || '-'}</span>
            <span className="text-sm text-blue-200/60 mb-1">/10</span>
          </div>
          <p className="text-xs text-blue-200/50 mt-1">
            共记录 {monthStats.count} 天
          </p>
        </div>
        <div className="glass rounded-2xl p-5">
          <p className="text-sm text-blue-200/70 mb-1">本月最高/最低</p>
          <div className="flex items-end gap-1">
            <span className="text-3xl font-bold">
              {monthStats.max || '-'}/{monthStats.min || '-'}
            </span>
          </div>
        </div>
        <div className="glass rounded-2xl p-5">
          <p className="text-sm text-blue-200/70 mb-1">最新 PHQ-9</p>
          <div className="flex items-end gap-1">
            <span className="text-3xl font-bold">
              {psychTests['PHQ-9']?.totalScore ?? '-'}
            </span>
            {psychTests['PHQ-9'] && (
              <span
                className="text-sm mb-1 ml-1"
                style={{ color: getPsychLevelColor(psychTests['PHQ-9'].level) }}
              >
                {psychTests['PHQ-9'].level}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* 今日打卡 */}
      <div className="glass rounded-2xl p-6 mb-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold">
            ✨ 今天感觉怎么样？
          </h3>
          <span className="text-xs text-blue-200/60">
            {dayjs().format('YYYY-MM-DD dddd')}
            {todayMood && <span className="text-green-400 ml-2">✓ 已记录</span>}
          </span>
        </div>

        {/* Emoji 选择 */}
        <div className="flex items-center justify-around mb-6 py-4">
          {MOOD_EMOJIS.map(item => (
            <div
              key={item.score}
              onClick={() => setScore(item.score)}
              className="text-center cursor-pointer transition-all"
              style={{
                transform: score === item.score ? 'scale(1.3)' : 'scale(1)',
                filter: score === item.score
                  ? 'drop-shadow(0 0 10px rgba(96,165,250,0.6))'
                  : 'none',
              }}
            >
              <div className="text-5xl mb-2">{item.emoji}</div>
              <p className={`text-xs ${score === item.score ? 'text-blue-200' : 'text-blue-200/50'}`}>
                {item.label}
              </p>
            </div>
          ))}
        </div>

        {/* 精确分数滑块 */}
        <div className="mb-5">
          <div className="flex justify-between text-xs text-blue-200/60 mb-1">
            <span>心情分数</span>
            <span className="text-xl font-bold text-white">
              {selectedEmoji.emoji} {score} 分
            </span>
          </div>
          <input
            type="range"
            min="1" max="10" step="1"
            value={score}
            onChange={e => setScore(parseInt(e.target.value))}
            className="w-full h-2 rounded-full outline-none cursor-pointer"
            style={{
              background: `linear-gradient(90deg, #3b82f6 ${(score - 1) * 11.1}%, rgba(255,255,255,0.1) ${(score - 1) * 11.1}%)`,
              accentColor: '#60a5fa',
            }}
          />
          <div className="flex justify-between text-xs text-blue-200/40 mt-1">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => (
              <span key={n}>{n}</span>
            ))}
          </div>
        </div>

        {/* 标签选择 */}
        <div className="mb-4">
          <p className="text-sm text-blue-200/70 mb-2">影响因素（可多选）</p>
          <div className="flex flex-wrap gap-2">
            {MOOD_TAGS.map(tag => (
              <button
                key={tag}
                onClick={() => toggleTag(tag)}
                className="px-3 py-1 rounded-full text-xs transition-all"
                style={selectedTags.includes(tag) ? {
                  background: tagColors[tag] || 'rgba(96,165,250,0.3)',
                  border: '1px solid rgba(96,165,250,0.6)',
                  color: 'white',
                } : {
                  background: 'rgba(255,255,255,0.05)',
                  border: '1px solid rgba(255,255,255,0.1)',
                  color: 'rgba(255,255,255,0.6)',
                }}
              >
                {tag}
              </button>
            ))}
          </div>
        </div>

        {/* 日记 */}
        <div className="mb-4">
          <textarea
            rows={4}
            placeholder="今天发生了什么？有什么想法想记录下来..."
            value={diary}
            onChange={e => setDiary(e.target.value)}
            className="w-full px-4 py-3 rounded-xl text-sm text-white placeholder-white/40 outline-none resize-none"
            style={{
              background: 'rgba(255,255,255,0.05)',
              border: '1px solid rgba(255,255,255,0.15)',
            }}
          />
        </div>

        <div className="flex justify-end">
          <button
            onClick={handleSave}
            disabled={saving}
            className="btn-primary px-6 py-2.5 rounded-xl text-sm font-medium"
          >
            {saving ? '保存中...' : todayMood ? '💾 更新今日记录' : '💾 保存今日记录'}
          </button>
        </div>
      </div>

      {/* 情绪趋势 + 标签统计 */}
      <div className="grid grid-cols-3 gap-6 mb-6">
        <div className="col-span-2 glass rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold">📊 本月情绪分数</h3>
            <div className="flex items-center gap-3 text-xs">
              {[
                { color: '#4ade80', label: '很好(8-10)' },
                { color: '#60a5fa', label: '不错(6-7)' },
                { color: '#fbbf24', label: '一般(4-5)' },
                { color: '#f87171', label: '较差(1-3)' },
              ].map(item => (
                <div key={item.label} className="flex items-center gap-1">
                  <div className="w-2 h-2 rounded-full" style={{ background: item.color }} />
                  <span className="text-blue-200/60">{item.label}</span>
                </div>
              ))}
            </div>
          </div>
          {entries.length === 0 ? (
            <div className="flex items-center justify-center h-64 text-blue-200/50">
              还没有情绪记录，开始记录今日心情吧 ↑
            </div>
          ) : (
            <div ref={moodChartRef} style={{ height: '260px' }} />
          )}
        </div>

        {/* 标签统计 */}
        <div className="glass rounded-2xl p-6">
          <h3 className="text-lg font-semibold mb-4">🏷️ 情绪标签</h3>
          {entries.length === 0 ? (
            <p className="text-blue-200/50 text-sm">暂无数据</p>
          ) : (
            <div className="space-y-3">
              {(() => {
                const tagCount: Record<string, number> = {}
                entries.forEach(e => e.tags.forEach(t => {
                  tagCount[t] = (tagCount[t] || 0) + 1
                }))
                const sorted = Object.entries(tagCount)
                  .sort(([, a], [, b]) => b - a)
                  .slice(0, 6)
                const maxCount = sorted[0]?.[1] || 1
                return sorted.map(([tag, count]) => (
                  <div key={tag}>
                    <div className="flex justify-between text-xs mb-1">
                      <span>{tag}</span>
                      <span className="text-blue-200/60">{count} 次</span>
                    </div>
                    <div className="h-1.5 bg-white/10 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${(count / maxCount) * 100}%`,
                          background: tagColors[tag] || '#60a5fa',
                        }}
                      />
                    </div>
                  </div>
                ))
              })()}
            </div>
          )}
        </div>
      </div>

      {/* 心理量表 + 最近日记 */}
      <div className="grid grid-cols-3 gap-6">
        {/* 量表 */}
        <div className="glass rounded-2xl p-6">
          <h3 className="text-lg font-semibold mb-4">📋 心理量表</h3>
          <div className="space-y-3">
            {([
              { type: 'PHQ-9' as TestType, name: 'PHQ-9 抑郁量表', max: 27 },
              { type: 'GAD-7' as TestType, name: 'GAD-7 焦虑量表', max: 21 },
              { type: 'PSS-10' as TestType, name: 'PSS-10 压力量表', max: 40 },
            ]).map(item => {
              const latest = psychTests[item.type]
              const needsTest = !latest ||
                dayjs().diff(dayjs(latest.date), 'day') > 30
              return (
                <div
                  key={item.type}
                  onClick={() => startTest(item.type)}
                  className="p-4 rounded-xl cursor-pointer hover:bg-white/10 transition-all"
                  style={{ background: 'rgba(255,255,255,0.05)' }}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-medium text-sm">{item.name}</span>
                    {latest ? (
                      <span
                        className="text-xs px-2 py-0.5 rounded-full"
                        style={{
                          background: `${getPsychLevelColor(latest.level)}20`,
                          color: getPsychLevelColor(latest.level),
                        }}
                      >
                        {latest.level}
                      </span>
                    ) : (
                      <span className="text-xs px-2 py-0.5 rounded-full bg-white/10 text-blue-200/60">
                        未测评
                      </span>
                    )}
                  </div>
                  {latest ? (
                    <>
                      <p className="text-xs text-blue-200/60 mb-2">
                        {dayjs(latest.date).format('YYYY-MM-DD')} · {latest.totalScore} 分
                        {needsTest && <span className="text-yellow-400 ml-2">· 建议重新测评</span>}
                      </p>
                      <div className="h-1 bg-white/10 rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${(latest.totalScore / item.max) * 100}%`,
                            background: getPsychLevelColor(latest.level),
                          }}
                        />
                      </div>
                    </>
                  ) : (
                    <p className="text-xs text-blue-300">点击开始测评 →</p>
                  )}
                </div>
              )
            })}
          </div>
        </div>

        {/* 最近日记 */}
        <div className="col-span-2 glass rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold">📖 最近日记</h3>
          </div>
          {entries.length === 0 ? (
            <div className="text-center py-8 text-blue-200/50">
              还没有情绪记录
            </div>
          ) : (
            <div className="space-y-3 max-h-96 overflow-y-auto">
              {entries.slice(0, 10).map(entry => {
                const emoji = MOOD_EMOJIS.reduce((prev, curr) =>
                  Math.abs(curr.score - entry.score) < Math.abs(prev.score - entry.score) ? curr : prev
                )
                return (
                  <div
                    key={entry.id}
                    className="p-4 rounded-xl group hover:bg-white/10 transition-all"
                    style={{ background: 'rgba(255,255,255,0.05)' }}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <span className="text-2xl">{emoji.emoji}</span>
                        <span className="font-medium text-sm">{entry.score} 分</span>
                        <span className="text-xs text-blue-200/60">
                          · {dayjs(entry.date).format('MM月DD日')}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        {entry.tags.slice(0, 2).map(tag => (
                          <span
                            key={tag}
                            className="text-xs px-2 py-0.5 rounded-full"
                            style={{ background: tagColors[tag] || 'rgba(255,255,255,0.1)' }}
                          >
                            {tag}
                          </span>
                        ))}
                        <button
                          onClick={() => deleteMoodEntry(userId, entry.id).then(loadData)}
                          className="opacity-0 group-hover:opacity-100 text-red-400/70 hover:text-red-400 text-xs transition-all ml-1"
                        >
                          🗑️
                        </button>
                      </div>
                    </div>
                    {entry.diary && (
                      <p className="text-sm text-blue-100/80 leading-relaxed line-clamp-2">
                        {entry.diary}
                      </p>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>

      {/* ===== 心理量表弹窗 ===== */}
      {showTestModal && !testResult && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(8px)' }}
        >
          <div className="glass rounded-3xl p-8 w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h3 className="text-xl font-semibold">{showTestModal} 量表测评</h3>
                <p className="text-xs text-blue-200/60 mt-1">
                  {showTestModal === 'PHQ-9' && '过去两周，以下问题困扰你的频率'}
                  {showTestModal === 'GAD-7' && '过去两周，以下问题困扰你的频率'}
                  {showTestModal === 'PSS-10' && '过去一个月，以下情况发生的频率'}
                </p>
              </div>
              <button
                onClick={() => setShowTestModal(null)}
                className="text-blue-200/60 hover:text-white text-2xl"
              >
                ×
              </button>
            </div>

            <div className="space-y-4">
              {getCurrentQuestions().map((question, index) => (
                <div key={index} className="p-4 rounded-xl" style={{ background: 'rgba(255,255,255,0.05)' }}>
                  <p className="text-sm mb-3">
                    <span className="text-blue-400 font-medium mr-2">{index + 1}.</span>
                    {question}
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {getCurrentOptions().map((option, optIndex) => (
                      <button
                        key={optIndex}
                        onClick={() => {
                          const newAnswers = [...testAnswers]
                          newAnswers[index] = optIndex
                          setTestAnswers(newAnswers)
                        }}
                        className="py-2 px-3 rounded-lg text-sm text-left transition-all"
                        style={testAnswers[index] === optIndex ? {
                          background: 'rgba(96,165,250,0.3)',
                          border: '1px solid #60a5fa',
                        } : {
                          background: 'rgba(255,255,255,0.05)',
                          border: '1px solid transparent',
                        }}
                      >
                        <span className="text-blue-400 mr-2">{optIndex}.</span>
                        {option}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-6 flex gap-3">
              <button
                onClick={() => setShowTestModal(null)}
                className="flex-1 py-3 rounded-xl text-sm"
                style={{ background: 'rgba(255,255,255,0.05)' }}
              >
                取消
              </button>
              <button
                onClick={submitTest}
                disabled={testAnswers.length !== getCurrentQuestions().length}
                className="flex-1 btn-primary py-3 rounded-xl text-sm font-medium disabled:opacity-50"
              >
                提交测评
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===== 量表结果弹窗 ===== */}
      {testResult && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(8px)' }}
        >
          <div className="glass rounded-3xl p-8 w-full max-w-md text-center">
            <div className="text-6xl mb-4">
              {getPsychLevelColor(testResult.level) === '#4ade80' ? '😊' :
               getPsychLevelColor(testResult.level) === '#fbbf24' ? '😐' : '😔'}
            </div>
            <h3 className="text-2xl font-bold mb-2">{testResult.type} 测评结果</h3>
            <div className="text-5xl font-bold my-4" style={{ color: getPsychLevelColor(testResult.level) }}>
              {testResult.totalScore} 分
            </div>
            <div
              className="inline-block px-4 py-2 rounded-full text-lg font-medium mb-4"
              style={{
                background: `${getPsychLevelColor(testResult.level)}20`,
                color: getPsychLevelColor(testResult.level),
              }}
            >
              {testResult.level}
            </div>
            <p className="text-sm text-blue-200/70 mb-6">
              {getPsychLevelColor(testResult.level) === '#4ade80'
                ? '你的状态很好，继续保持积极的生活方式！'
                : getPsychLevelColor(testResult.level) === '#fbbf24'
                  ? '你有一些压力，注意休息，多运动，保持良好作息。'
                  : '建议关注自己的心理健康，可以寻求专业帮助。'}
            </p>
            <button
              onClick={() => { setTestResult(null); setShowTestModal(null) }}
              className="btn-primary w-full py-3 rounded-xl font-medium"
            >
              确认
            </button>
          </div>
        </div>
      )}
    </div>
  )
}