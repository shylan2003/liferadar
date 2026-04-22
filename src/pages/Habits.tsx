import { useState, useEffect, useRef } from 'react'
import * as echarts from 'echarts'
import { useUserStore } from '../stores/userStore'
import {
  getHabits, addHabit, deleteHabit,
  getDayRecords, checkIn, cancelCheckIn,
  getStreakDays, getMonthCompletionRate,
  getHeatmapData,
} from '../db/habitsDB'
import type { Habit, HabitRecord } from '../types'
import dayjs from 'dayjs'
import PageHeader from '../components/PageHeader'
import GlassButton from '../components/GlassButton'

interface HabitWithStats extends Habit {
  todayRecord?: HabitRecord
  streak: number
  monthRate: number
}

export default function Habits() {
  const { currentUser } = useUserStore()
  const userId = currentUser!.id
  const today = dayjs().format('YYYY-MM-DD')
  const currentMonth = dayjs().format('YYYY-MM')

  const [habits, setHabits] = useState<HabitWithStats[]>([])
  const [showAddModal, setShowAddModal] = useState(false)
  const [showDetailModal, setShowDetailModal] = useState<HabitWithStats | null>(null)
  const [loading, setLoading] = useState(true)
  const heatmapRef = useRef<HTMLDivElement>(null)
  const barRef = useRef<HTMLDivElement>(null)

  // 新增习惯表单
  const [form, setForm] = useState({
    name: '', icon: '⭐',
    frequency: 'daily' as Habit['frequency'],
    reminder: '',
  })

  // 打卡详情表单
  const [checkInNote, setCheckInNote] = useState('')
  const [checkInExtra, setCheckInExtra] = useState({
    wakeTime: '', sleepTime: '',
    exerciseType: '', exerciseDuration: '',
  })

  // 加载数据
  const loadData = async () => {
    setLoading(true)
    const rawHabits = await getHabits(userId)
    const todayRecords = await getDayRecords(userId, today)

    const habitsWithStats = await Promise.all(
      rawHabits.map(async (h) => {
        const todayRecord = todayRecords.find(r => r.habitId === h.id)
        const streak = await getStreakDays(userId, h.id)
        const monthRate = await getMonthCompletionRate(userId, h.id, currentMonth)
        return { ...h, todayRecord, streak, monthRate }
      })
    )

    setHabits(habitsWithStats)
    setLoading(false)
  }

  useEffect(() => { loadData() }, [userId])

  // 热力图
  useEffect(() => {
    if (!heatmapRef.current || loading) return
    const initChart = async () => {
      const chart = echarts.init(heatmapRef.current!)
      const data = await getHeatmapData(userId, dayjs().year())
      const maxCount = Math.max(...data.map(d => d.count), 1)

      chart.setOption({
        tooltip: {
          backgroundColor: 'rgba(30,41,91,0.9)',
          textStyle: { color: '#fff' },
          formatter: (p: any) => {
            const v = p.data[1]
            return `${p.data[0]}：完成 ${v} 个习惯`
          },
        },
        visualMap: {
          min: 0, max: maxCount, show: false,
          inRange: {
            color: [
              'rgba(255,255,255,0.05)',
              'rgba(96,165,250,0.3)',
              'rgba(96,165,250,0.6)',
              'rgba(96,165,250,1)',
            ],
          },
        },
        calendar: {
          top: 20, left: 40, right: 20,
          cellSize: ['auto', 14],
          range: dayjs().year().toString(),
          itemStyle: {
            color: 'rgba(255,255,255,0.03)',
            borderColor: 'transparent',
            borderWidth: 3,
            borderRadius: 3,
          },
          dayLabel: { color: 'rgba(255,255,255,0.5)', fontSize: 11 },
          monthLabel: { color: 'rgba(255,255,255,0.7)', fontSize: 11 },
          yearLabel: { show: false },
          splitLine: { show: false },
        },
        series: {
          type: 'heatmap',
          coordinateSystem: 'calendar',
          data: data.map(d => [d.date, d.count]),
        },
      })

      const handleResize = () => chart.resize()
      window.addEventListener('resize', handleResize)
      return () => { chart.dispose(); window.removeEventListener('resize', handleResize) }
    }
    initChart()
  }, [loading, userId])

  // 完成率柱状图
  useEffect(() => {
    if (!barRef.current || habits.length === 0) return
    const chart = echarts.init(barRef.current)

    chart.setOption({
      tooltip: {
        backgroundColor: 'rgba(30,41,91,0.9)',
        textStyle: { color: '#fff' },
        formatter: (p: any) => `${p.name}：${p.value}%`,
      },
      grid: { left: 80, right: 20, top: 10, bottom: 20 },
      xAxis: {
        type: 'value', max: 100,
        axisLine: { show: false },
        splitLine: { lineStyle: { color: 'rgba(255,255,255,0.08)' } },
        axisLabel: { color: 'rgba(255,255,255,0.6)', formatter: '{value}%' },
      },
      yAxis: {
        type: 'category',
        data: habits.map(h => `${h.icon} ${h.name}`),
        axisLine: { lineStyle: { color: 'rgba(255,255,255,0.2)' } },
        axisLabel: { color: 'rgba(255,255,255,0.8)', fontSize: 12 },
      },
      series: [{
        type: 'bar',
        data: habits.map(h => h.monthRate),
        itemStyle: {
          color: {
            type: 'linear', x: 0, y: 0, x2: 1, y2: 0,
            colorStops: [
              { offset: 0, color: '#3b82f6' },
              { offset: 1, color: '#60a5fa' },
            ],
          },
          borderRadius: [0, 6, 6, 0],
        },
        label: {
          show: true, position: 'right',
          color: 'rgba(255,255,255,0.7)',
          formatter: '{c}%',
        },
      }],
    })

    const handleResize = () => chart.resize()
    window.addEventListener('resize', handleResize)
    return () => { chart.dispose(); window.removeEventListener('resize', handleResize) }
  }, [habits])

  // 打卡/取消打卡
  const handleToggleCheckIn = async (habit: HabitWithStats) => {
    if (habit.todayRecord?.completed) {
      // 取消打卡
      await cancelCheckIn(userId, habit.id, today)
    } else {
      // 需要额外信息的习惯弹出详情框
      if (['早起', '早睡', '运动'].includes(habit.name)) {
        setShowDetailModal(habit)
        setCheckInNote('')
        setCheckInExtra({ wakeTime: '', sleepTime: '', exerciseType: '', exerciseDuration: '' })
        return
      }
      await checkIn(userId, habit.id, today)
    }
    await loadData()
  }

  // 带详情打卡
  const handleDetailCheckIn = async () => {
    if (!showDetailModal) return
    const extra: Record<string, any> = {}
    if (showDetailModal.name === '早起') extra.wakeTime = checkInExtra.wakeTime
    if (showDetailModal.name === '早睡') extra.sleepTime = checkInExtra.sleepTime
    if (showDetailModal.name === '运动') {
      extra.exerciseType = checkInExtra.exerciseType
      extra.exerciseDuration = checkInExtra.exerciseDuration
    }
    await checkIn(userId, showDetailModal.id, today, checkInNote, extra)
    setShowDetailModal(null)
    await loadData()
  }

  // 添加习惯
  const handleAddHabit = async () => {
    if (!form.name.trim()) return
    await addHabit(userId, {
      name: form.name.trim(),
      icon: form.icon,
      frequency: form.frequency,
      reminder: form.reminder || undefined,
    })
    setForm({ name: '', icon: '⭐', frequency: 'daily', reminder: '' })
    setShowAddModal(false)
    await loadData()
  }

  // 删除习惯
  const handleDeleteHabit = async (habitId: string) => {
    if (!confirm('确认删除此习惯？相关打卡记录也会被删除。')) return
    await deleteHabit(userId, habitId)
    await loadData()
  }

  const completedToday = habits.filter(h => h.todayRecord?.completed).length
  const totalHabits = habits.length

  const ICONS = ['⭐', '💪', '📖', '🎯', '🏃', '💧', '🧘', '🌅', '🌙', '🎨', '🎵', '💻', '🌱', '🍎', '✍️']

  return (
    <div className="p-8">
      <PageHeader
        icon="🔄"
        title="行为习惯"
        subtitle="养成好习惯，塑造更好的自己"
        actions={
          <GlassButton variant="primary" onClick={() => setShowAddModal(true)}>
            ➕ 添加习惯
          </GlassButton>
        }
      />

      {/* 概览卡片 */}
      <div className="grid grid-cols-4 gap-4 mb-6">
        <div className="glass rounded-2xl p-5">
          <p className="text-sm text-blue-200/70 mb-1">今日打卡</p>
          <div className="flex items-end gap-1">
            <span className="text-3xl font-bold">{completedToday}</span>
            <span className="text-sm text-blue-200/60 mb-1">/ {totalHabits}</span>
          </div>
          <div className="h-1 bg-white/10 rounded-full mt-2 overflow-hidden">
            <div
              className="h-full rounded-full transition-all"
              style={{
                width: totalHabits > 0 ? `${(completedToday / totalHabits) * 100}%` : '0%',
                background: 'linear-gradient(90deg,#3b82f6,#60a5fa)',
              }}
            />
          </div>
        </div>
        <div className="glass rounded-2xl p-5">
          <p className="text-sm text-blue-200/70 mb-1">最长连击</p>
          <div className="flex items-end gap-1">
            <span className="text-3xl font-bold">
              {habits.length > 0 ? Math.max(...habits.map(h => h.streak)) : 0}
            </span>
            <span className="text-sm text-blue-200/60 mb-1">天</span>
          </div>
          <p className="text-xs text-blue-200/50 mt-1">
            🔥 {habits.find(h => h.streak === Math.max(...habits.map(x => x.streak)))?.name || '-'}
          </p>
        </div>
        <div className="glass rounded-2xl p-5">
          <p className="text-sm text-blue-200/70 mb-1">本月均完成率</p>
          <div className="flex items-end gap-1">
            <span className="text-3xl font-bold">
              {habits.length > 0
                ? Math.round(habits.reduce((sum, h) => sum + h.monthRate, 0) / habits.length)
                : 0}
            </span>
            <span className="text-sm text-blue-200/60 mb-1">%</span>
          </div>
        </div>
        <div className="glass rounded-2xl p-5">
          <p className="text-sm text-blue-200/70 mb-1">习惯总数</p>
          <div className="flex items-end gap-1">
            <span className="text-3xl font-bold">{totalHabits}</span>
            <span className="text-sm text-blue-200/60 mb-1">个</span>
          </div>
          <p className="text-xs text-blue-200/50 mt-1">
            {habits.filter(h => !h.isDefault).length} 个自定义
          </p>
        </div>
      </div>

      {/* 今日打卡区域 */}
      <div className="glass rounded-2xl p-6 mb-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold">✅ 今日打卡</h3>
          <span className="text-xs text-blue-200/60">
            {dayjs().format('YYYY年MM月DD日 dddd')}
          </span>
        </div>

        {loading ? (
          <div className="text-center py-8 text-blue-200/50">加载中...</div>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            {habits.map(habit => (
              <div
                key={habit.id}
                className="flex items-center gap-4 p-4 rounded-xl transition-all hover:bg-white/10 group"
                style={{ background: 'rgba(255,255,255,0.05)' }}
              >
                {/* 图标 */}
                <div
                  className="w-12 h-12 rounded-xl flex items-center justify-center text-2xl flex-shrink-0"
                  style={{
                    background: habit.todayRecord?.completed
                      ? 'rgba(96,165,250,0.2)'
                      : 'rgba(255,255,255,0.05)',
                  }}
                >
                  {habit.icon}
                </div>

                {/* 信息 */}
                <div className="flex-1 min-w-0">
                  <p className={`font-medium ${habit.todayRecord?.completed ? 'text-blue-100' : ''}`}>
                    {habit.name}
                  </p>
                  <p className="text-xs text-blue-200/60">
                    {habit.streak > 0 ? `🔥 连续 ${habit.streak} 天` : '今日未打卡'}
                    {habit.todayRecord?.extra?.wakeTime && ` · 起床 ${habit.todayRecord.extra.wakeTime}`}
                    {habit.todayRecord?.extra?.sleepTime && ` · 睡觉 ${habit.todayRecord.extra.sleepTime}`}
                    {habit.todayRecord?.extra?.exerciseType && ` · ${habit.todayRecord.extra.exerciseType} ${habit.todayRecord.extra.exerciseDuration}分钟`}
                  </p>
                  {habit.todayRecord?.note && (
                    <p className="text-xs text-blue-200/50 truncate mt-0.5">
                      "{habit.todayRecord.note}"
                    </p>
                  )}
                </div>

                {/* 操作区 */}
                <div className="flex items-center gap-2">
                  {/* 删除按钮（非默认习惯） */}
                  {!habit.isDefault && (
                    <button
                      onClick={() => handleDeleteHabit(habit.id)}
                      className="opacity-0 group-hover:opacity-100 text-red-400/70 hover:text-red-400 text-xs transition-all"
                    >
                      🗑️
                    </button>
                  )}

                  {/* 打卡按钮 */}
                  <button
                    onClick={() => handleToggleCheckIn(habit)}
                    className="w-10 h-10 rounded-full border-2 flex items-center justify-center transition-all"
                    style={habit.todayRecord?.completed ? {
                      background: 'linear-gradient(135deg,#3b82f6,#60a5fa)',
                      borderColor: 'transparent',
                      boxShadow: '0 0 15px rgba(96,165,250,0.4)',
                    } : {
                      background: 'transparent',
                      borderColor: 'rgba(255,255,255,0.2)',
                      color: 'rgba(255,255,255,0.4)',
                    }}
                  >
                    {habit.todayRecord?.completed ? '✓' : '○'}
                  </button>
                </div>
              </div>
            ))}

            {/* 添加习惯按钮 */}
            <div
              onClick={() => setShowAddModal(true)}
              className="flex items-center gap-4 p-4 rounded-xl cursor-pointer hover:bg-white/5 transition-all"
              style={{ border: '1px dashed rgba(255,255,255,0.2)' }}
            >
              <div className="w-12 h-12 rounded-xl flex items-center justify-center text-2xl text-blue-200/40">
                ➕
              </div>
              <div>
                <p className="font-medium text-blue-200/70">添加新习惯</p>
                <p className="text-xs text-blue-200/40">自定义打卡项</p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 热力图 */}
      <div className="glass rounded-2xl p-6 mb-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold">🔥 {dayjs().year()} 年度打卡热力图</h3>
          <div className="flex items-center gap-2 text-xs text-blue-200/60">
            <span>少</span>
            <div className="flex gap-1">
              {['rgba(255,255,255,0.05)', 'rgba(96,165,250,0.3)', 'rgba(96,165,250,0.6)', 'rgba(96,165,250,1)'].map((c, i) => (
                <div key={i} className="w-3 h-3 rounded-sm" style={{ background: c }} />
              ))}
            </div>
            <span>多</span>
          </div>
        </div>
        <div ref={heatmapRef} style={{ height: '160px' }} />
      </div>

      {/* 各习惯完成率 */}
      <div className="grid grid-cols-2 gap-6">
        <div className="glass rounded-2xl p-6">
          <h3 className="text-lg font-semibold mb-4">📊 本月各习惯完成率</h3>
          {habits.length > 0
            ? <div ref={barRef} style={{ height: `${Math.max(200, habits.length * 40)}px` }} />
            : <p className="text-center text-blue-200/50 py-8">暂无数据</p>
          }
        </div>

        <div className="glass rounded-2xl p-6">
          <h3 className="text-lg font-semibold mb-4">😴 作息数据</h3>
          <div className="space-y-3">
            {[
              { label: '今日起床时间', value: habits.find(h => h.name === '早起')?.todayRecord?.extra?.wakeTime || '未记录', color: 'text-blue-200' },
              { label: '今日入睡时间', value: habits.find(h => h.name === '早睡')?.todayRecord?.extra?.sleepTime || '未记录', color: 'text-blue-200' },
              { label: '今日运动', value: habits.find(h => h.name === '运动')?.todayRecord?.extra?.exerciseType
                ? `${habits.find(h => h.name === '运动')?.todayRecord?.extra?.exerciseType} ${habits.find(h => h.name === '运动')?.todayRecord?.extra?.exerciseDuration}分钟`
                : '未记录', color: 'text-blue-200' },
            ].map((item, i) => (
              <div key={i} className="p-3 rounded-xl" style={{ background: 'rgba(255,255,255,0.05)' }}>
                <div className="flex justify-between">
                  <span className="text-sm text-blue-200/70">{item.label}</span>
                  <span className={`text-sm font-medium ${item.color}`}>{item.value}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ===== 添加习惯弹窗 ===== */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)' }}>
          <div className="glass rounded-3xl p-8 w-full max-w-sm">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-xl font-semibold">添加习惯</h3>
              <button onClick={() => setShowAddModal(false)} className="text-blue-200/60 hover:text-white text-2xl">×</button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="text-sm text-blue-200/80 mb-2 block">习惯名称</label>
                <input
                  type="text"
                  placeholder="如：练字、背单词..."
                  value={form.name}
                  onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                  className="w-full px-4 py-2.5 rounded-xl text-white placeholder-white/40 outline-none"
                  style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.15)' }}
                />
              </div>

              <div>
                <label className="text-sm text-blue-200/80 mb-2 block">选择图标</label>
                <div className="grid grid-cols-5 gap-2">
                  {ICONS.map(icon => (
                    <button
                      key={icon}
                      onClick={() => setForm(f => ({ ...f, icon }))}
                      className="p-2 rounded-xl text-2xl text-center transition-all"
                      style={form.icon === icon ? {
                        background: 'rgba(96,165,250,0.3)',
                        border: '1px solid #60a5fa',
                      } : {
                        background: 'rgba(255,255,255,0.05)',
                        border: '1px solid transparent',
                      }}
                    >
                      {icon}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-sm text-blue-200/80 mb-2 block">提醒时间（可选）</label>
                <input
                  type="time"
                  value={form.reminder}
                  onChange={e => setForm(f => ({ ...f, reminder: e.target.value }))}
                  className="w-full px-4 py-2.5 rounded-xl text-white outline-none"
                  style={{
                    background: 'rgba(255,255,255,0.05)',
                    border: '1px solid rgba(255,255,255,0.15)',
                    colorScheme: 'dark',
                  }}
                />
              </div>
            </div>

            <button
              onClick={handleAddHabit}
              disabled={!form.name.trim()}
              className="btn-primary w-full py-3 rounded-xl font-medium mt-6 disabled:opacity-50"
            >
              ✅ 添加习惯
            </button>
          </div>
        </div>
      )}

      {/* ===== 打卡详情弹窗 ===== */}
      {showDetailModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)' }}>
          <div className="glass rounded-3xl p-8 w-full max-w-sm">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-xl font-semibold">
                {showDetailModal.icon} {showDetailModal.name} 打卡
              </h3>
              <button onClick={() => setShowDetailModal(null)} className="text-blue-200/60 hover:text-white text-2xl">×</button>
            </div>

            <div className="space-y-4">
              {/* 早起：记录起床时间 */}
              {showDetailModal.name === '早起' && (
                <div>
                  <label className="text-sm text-blue-200/80 mb-2 block">起床时间</label>
                  <input
                    type="time"
                    value={checkInExtra.wakeTime}
                    onChange={e => setCheckInExtra(x => ({ ...x, wakeTime: e.target.value }))}
                    className="w-full px-4 py-2.5 rounded-xl text-white outline-none"
                    style={{
                      background: 'rgba(255,255,255,0.05)',
                      border: '1px solid rgba(255,255,255,0.15)',
                      colorScheme: 'dark',
                    }}
                  />
                </div>
              )}

              {/* 早睡：记录入睡时间 */}
              {showDetailModal.name === '早睡' && (
                <div>
                  <label className="text-sm text-blue-200/80 mb-2 block">入睡时间</label>
                  <input
                    type="time"
                    value={checkInExtra.sleepTime}
                    onChange={e => setCheckInExtra(x => ({ ...x, sleepTime: e.target.value }))}
                    className="w-full px-4 py-2.5 rounded-xl text-white outline-none"
                    style={{
                      background: 'rgba(255,255,255,0.05)',
                      border: '1px solid rgba(255,255,255,0.15)',
                      colorScheme: 'dark',
                    }}
                  />
                </div>
              )}

              {/* 运动：记录类型和时长 */}
              {showDetailModal.name === '运动' && (
                <>
                  <div>
                    <label className="text-sm text-blue-200/80 mb-2 block">运动类型</label>
                    <div className="grid grid-cols-3 gap-2">
                      {['慢跑', '快走', '骑行', '游泳', '力量训练', '球类', '瑜伽', '其他'].map(type => (
                        <button
                          key={type}
                          onClick={() => setCheckInExtra(x => ({ ...x, exerciseType: type }))}
                          className="py-2 rounded-lg text-xs transition-all"
                          style={checkInExtra.exerciseType === type ? {
                            background: 'rgba(96,165,250,0.3)',
                            border: '1px solid #60a5fa',
                          } : {
                            background: 'rgba(255,255,255,0.05)',
                            border: '1px solid transparent',
                          }}
                        >
                          {type}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="text-sm text-blue-200/80 mb-2 block">时长（分钟）</label>
                    <input
                      type="number"
                      placeholder="30"
                      value={checkInExtra.exerciseDuration}
                      onChange={e => setCheckInExtra(x => ({ ...x, exerciseDuration: e.target.value }))}
                      className="w-full px-4 py-2.5 rounded-xl text-white placeholder-white/40 outline-none"
                      style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.15)' }}
                    />
                  </div>
                </>
              )}

              {/* 备注 */}
              <div>
                <label className="text-sm text-blue-200/80 mb-2 block">备注（可选）</label>
                <textarea
                  rows={2}
                  placeholder="记录一下感想..."
                  value={checkInNote}
                  onChange={e => setCheckInNote(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl text-white placeholder-white/40 outline-none resize-none"
                  style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.15)' }}
                />
              </div>
            </div>

            <button
              onClick={handleDetailCheckIn}
              className="btn-primary w-full py-3 rounded-xl font-medium mt-6"
            >
              ✅ 确认打卡
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
