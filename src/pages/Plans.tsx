import { useState, useEffect, useRef } from 'react'
import * as echarts from 'echarts'
import { useUserStore } from '../stores/userStore'
import {
  getPlans, getWeekPlans, addPlan, updatePlan,
  completePlan, abandonPlan, postponePlan, deletePlan,
  updatePriorities, getWeekCompletionRate, getOverduePlans,
  getMonthPlanStats,
} from '../db/plansDB'
import type { Plan } from '../types'
import dayjs from 'dayjs'
import PageHeader from '../components/PageHeader'
import GlassButton from '../components/GlassButton'

// 计划分类配置
const CATEGORIES = [
  { name: '工作', color: '#60a5fa', icon: '💼' },
  { name: '学习', color: '#a78bfa', icon: '📚' },
  { name: '生活', color: '#4ade80', icon: '🏠' },
  { name: '健康', color: '#f87171', icon: '💪' },
  { name: '兴趣', color: '#fbbf24', icon: '🎨' },
  { name: '其他', color: '#94a3b8', icon: '📌' },
]

type TabType = 'week' | 'long' | 'done' | 'abandoned'

export default function Plans() {
  const { currentUser } = useUserStore()
  const userId = currentUser!.id

  const [activeTab, setActiveTab] = useState<TabType>('week')
  const [plans, setPlans] = useState<Plan[]>([])
  const [weekRate, setWeekRate] = useState(0)
  const [overduePlans, setOverduePlans] = useState<Plan[]>([])
  const [monthStats, setMonthStats] = useState({ total: 0, done: 0, abandoned: 0, rate: 0 })
  const [showAddModal, setShowAddModal] = useState(false)
  const [showCompleteModal, setShowCompleteModal] = useState<Plan | null>(null)
  const [showPostponeModal, setShowPostponeModal] = useState<Plan | null>(null)
  const [completionNote, setCompletionNote] = useState('')
  const [newDeadline, setNewDeadline] = useState('')
  const [dragId, setDragId] = useState<string | null>(null)
  const rateChartRef = useRef<HTMLDivElement>(null)

  // 表单
  const [form, setForm] = useState({
    title: '',
    description: '',
    category: '工作',
    type: 'short' as Plan['type'],
    deadline: '',
  })

  // 加载数据
  const loadData = async () => {
    const currentMonth = dayjs().format('YYYY-MM')
    const [weekPlans, longPlans, donePlans, abandonedPlans, rate, overdue, stats] =
      await Promise.all([
        getWeekPlans(userId),
        getPlans(userId, { type: 'long', status: 'pending' }),
        getPlans(userId, { status: 'done' }),
        getPlans(userId, { status: 'abandoned' }),
        getWeekCompletionRate(userId),
        getOverduePlans(userId),
        getMonthPlanStats(userId, currentMonth),
      ])

    const tabData: Record<TabType, Plan[]> = {
      week: weekPlans,
      long: longPlans,
      done: donePlans,
      abandoned: abandonedPlans,
    }
    setPlans(tabData[activeTab])
    setWeekRate(rate)
    setOverduePlans(overdue)
    setMonthStats(stats)
  }

  useEffect(() => { loadData() }, [userId, activeTab])

  // 完成率趋势图
  useEffect(() => {
    if (!rateChartRef.current) return
    const chart = echarts.init(rateChartRef.current)
    chart.setOption({
      tooltip: {
        trigger: 'axis',
        backgroundColor: 'rgba(30,41,91,0.9)',
        textStyle: { color: '#fff' },
        formatter: (p: any) => `第${p[0].name}周：${p[0].value}%`,
      },
      grid: { left: 35, right: 10, top: 10, bottom: 25 },
      xAxis: {
        type: 'category',
        data: ['W1', 'W2', 'W3', 'W4', 'W5', 'W6'],
        axisLine: { lineStyle: { color: 'rgba(255,255,255,0.2)' } },
        axisLabel: { color: 'rgba(255,255,255,0.6)' },
      },
      yAxis: {
        type: 'value', max: 100,
        axisLine: { show: false },
        splitLine: { lineStyle: { color: 'rgba(255,255,255,0.08)' } },
        axisLabel: { color: 'rgba(255,255,255,0.6)', formatter: '{value}%' },
      },
      series: [{
        data: [70, 65, 78, 80, 75, weekRate],
        type: 'line', smooth: true,
        lineStyle: { color: '#60a5fa', width: 2 },
        itemStyle: { color: '#60a5fa' },
        areaStyle: {
          color: {
            type: 'linear', x: 0, y: 0, x2: 0, y2: 1,
            colorStops: [
              { offset: 0, color: 'rgba(96,165,250,0.4)' },
              { offset: 1, color: 'rgba(96,165,250,0)' },
            ],
          },
        },
      }],
    })
    const handleResize = () => chart.resize()
    window.addEventListener('resize', handleResize)
    return () => { chart.dispose(); window.removeEventListener('resize', handleResize) }
  }, [weekRate])

  // 添加计划
  const handleAdd = async () => {
    if (!form.title.trim()) return
    const cat = CATEGORIES.find(c => c.name === form.category)
    await addPlan(userId, {
      title: form.title.trim(),
      description: form.description,
      category: form.category,
      categoryColor: cat?.color || '#94a3b8',
      type: form.type,
      priority: 0,
      deadline: form.deadline ? new Date(form.deadline) : undefined,
      parentId: undefined,
    })
    setForm({ title: '', description: '', category: '工作', type: 'short', deadline: '' })
    setShowAddModal(false)
    await loadData()
  }

  // 完成计划
  const handleComplete = async () => {
    if (!showCompleteModal) return
    await completePlan(userId, showCompleteModal.id, completionNote)
    setShowCompleteModal(null)
    setCompletionNote('')
    await loadData()
  }

  // 放弃计划
  const handleAbandon = async (id: string) => {
    if (!confirm('确认放弃此计划？')) return
    await abandonPlan(userId, id)
    await loadData()
  }

  // 顺延计划
  const handlePostpone = async () => {
    if (!showPostponeModal) return
    await postponePlan(
      userId,
      showPostponeModal.id,
      newDeadline ? new Date(newDeadline) : undefined
    )
    setShowPostponeModal(null)
    setNewDeadline('')
    await loadData()
  }

  // 删除计划
  const handleDelete = async (id: string) => {
    if (!confirm('确认删除此计划？')) return
    await deletePlan(userId, id)
    await loadData()
  }

  // 拖拽排序
  const handleDragStart = (id: string) => setDragId(id)

  const handleDragOver = (e: React.DragEvent, targetId: string) => {
    e.preventDefault()
    if (!dragId || dragId === targetId) return
  }

  const handleDrop = async (targetId: string) => {
    if (!dragId || dragId === targetId) return
    const newOrder = [...plans]
    const fromIndex = newOrder.findIndex(p => p.id === dragId)
    const toIndex = newOrder.findIndex(p => p.id === targetId)
    const [moved] = newOrder.splice(fromIndex, 1)
    newOrder.splice(toIndex, 0, moved)
    setPlans(newOrder)
    await updatePriorities(userId, newOrder.map(p => p.id))
    setDragId(null)
  }

  // 获取分类配置
  const getCatConfig = (catName: string) =>
    CATEGORIES.find(c => c.name === catName) || CATEGORIES[CATEGORIES.length - 1]

  // 截止日期状态
  const getDeadlineStatus = (deadline?: Date) => {
    if (!deadline) return null
    const diff = dayjs(deadline).diff(dayjs(), 'day')
    if (diff < 0) return { label: '已过期', color: '#f87171' }
    if (diff === 0) return { label: '今天截止', color: '#fbbf24' }
    if (diff <= 2) return { label: `${diff + 1}天后`, color: '#fbbf24' }
    return { label: `${diff + 1}天后`, color: 'rgba(255,255,255,0.5)' }
  }

  const pendingWeekPlans = plans.filter(p => p.status === 'pending')
  const doneWeekPlans = plans.filter(p => p.status === 'done')

  return (
    <div className="p-8">
      <PageHeader
        icon="📋"
        title="计划执行"
        subtitle="规划未来，持续推进"
        actions={
          <>
            <GlassButton onClick={() => {}}>📊 月度总结</GlassButton>
            <GlassButton variant="primary" onClick={() => setShowAddModal(true)}>
              ➕ 新建计划
            </GlassButton>
          </>
        }
      />

      {/* 概览 */}
      <div className="grid grid-cols-4 gap-4 mb-6">
        <div className="glass rounded-2xl p-5">
          <p className="text-sm text-blue-200/70 mb-1">本周计划</p>
          <div className="flex items-end gap-1">
            <span className="text-3xl font-bold">
              {plans.filter(p => p.type === 'short').length}
            </span>
            <span className="text-sm text-blue-200/60 mb-1">个</span>
          </div>
        </div>
        <div className="glass rounded-2xl p-5">
          <p className="text-sm text-blue-200/70 mb-1">本周完成率</p>
          <div className="flex items-end gap-1">
            <span className="text-3xl font-bold">{weekRate}</span>
            <span className="text-sm text-blue-200/60 mb-1">%</span>
          </div>
          <div className="h-1 bg-white/10 rounded-full mt-2 overflow-hidden">
            <div
              className="h-full rounded-full"
              style={{
                width: `${weekRate}%`,
                background: 'linear-gradient(90deg,#3b82f6,#60a5fa)',
              }}
            />
          </div>
        </div>
        <div className="glass rounded-2xl p-5">
          <p className="text-sm text-blue-200/70 mb-1">本月完成</p>
          <div className="flex items-end gap-1">
            <span className="text-3xl font-bold">{monthStats.done}</span>
            <span className="text-sm text-blue-200/60 mb-1">/ {monthStats.total}</span>
          </div>
          <p className="text-xs text-green-400 mt-1">完成率 {monthStats.rate}%</p>
        </div>
        <div className="glass rounded-2xl p-5">
          <p className="text-sm text-blue-200/70 mb-1">即将过期</p>
          <div className="flex items-end gap-1">
            <span className={`text-3xl font-bold ${overduePlans.length > 0 ? 'text-yellow-400' : ''}`}>
              {overduePlans.length}
            </span>
            <span className="text-sm text-blue-200/60 mb-1">个</span>
          </div>
          {overduePlans.length > 0 && (
            <p className="text-xs text-yellow-400 mt-1">⚠ 需要处理</p>
          )}
        </div>
      </div>

      {/* 过期计划提醒 */}
      {overduePlans.length > 0 && (
        <div
          className="glass rounded-2xl p-4 mb-6 border-l-4"
          style={{ borderLeftColor: '#fbbf24' }}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <span className="text-xl">⏰</span>
              <div>
                <p className="font-medium text-sm">有 {overduePlans.length} 个计划已过期，需要处理</p>
                <p className="text-xs text-blue-200/60">
                  {overduePlans.map(p => p.title).join(' · ')}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 切换 */}
      <div className="flex gap-2 mb-6">
        {([
          { key: 'week', label: '📅 本周计划' },
          { key: 'long', label: '📆 长期计划' },
          { key: 'done', label: '✅ 已完成' },
          { key: 'abandoned', label: '🗑️ 已放弃' },
        ] as const).map(tab => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className="px-5 py-2 rounded-xl text-sm font-medium transition-all"
            style={activeTab === tab.key ? {
              background: 'linear-gradient(135deg,#3b82f6,#60a5fa)',
              color: 'white',
            } : {
              background: 'rgba(255,255,255,0.05)',
              color: 'rgba(255,255,255,0.7)',
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-3 gap-6">
        {/* 计划列表 */}
        <div className="col-span-2 glass rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold">
              {activeTab === 'week' && `本周计划（${pendingWeekPlans.length} 个待完成）`}
              {activeTab === 'long' && '长期目标'}
              {activeTab === 'done' && `已完成（${plans.length} 个）`}
              {activeTab === 'abandoned' && `已放弃（${plans.length} 个）`}
            </h3>
            {activeTab === 'week' && (
              <span className="text-xs text-blue-200/60">
                {dayjs().startOf('week').format('MM/DD')} ~ {dayjs().endOf('week').format('MM/DD')}
              </span>
            )}
          </div>

          {plans.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-4xl mb-3">📋</p>
              <p className="text-blue-200/50">
                {activeTab === 'week' && '本周还没有计划，点击右上角新建'}
                {activeTab === 'long' && '还没有长期目标，点击右上角新建'}
                {activeTab === 'done' && '还没有完成的计划'}
                {activeTab === 'abandoned' && '还没有放弃的计划'}
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {plans.map(plan => {
                const cat = getCatConfig(plan.category)
                const deadlineStatus = getDeadlineStatus(plan.deadline ? new Date(plan.deadline) : undefined)
                const isDone = plan.status === 'done'
                const isAbandoned = plan.status === 'abandoned'

                return (
                  <div
                    key={plan.id}
                    draggable={activeTab === 'week' && !isDone}
                    onDragStart={() => handleDragStart(plan.id)}
                    onDragOver={e => handleDragOver(e, plan.id)}
                    onDrop={() => handleDrop(plan.id)}
                    className="flex items-center gap-3 p-4 rounded-xl transition-all group hover:bg-white/10"
                    style={{
                      background: 'rgba(255,255,255,0.05)',
                      borderLeft: `3px solid ${cat.color}`,
                      opacity: dragId === plan.id ? 0.5 : 1,
                      cursor: activeTab === 'week' && !isDone ? 'grab' : 'default',
                    }}
                  >
                    {/* 拖拽图标 */}
                    {activeTab === 'week' && !isDone && (
                      <span className="text-blue-200/30 text-sm select-none">⋮⋮</span>
                    )}

                    {/* 完成勾选 */}
                    {(activeTab === 'week' || activeTab === 'long') && (
                      <button
                        onClick={() => {
                          if (!isDone) {
                            setShowCompleteModal(plan)
                            setCompletionNote('')
                          }
                        }}
                        className="w-6 h-6 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-all"
                        style={isDone ? {
                          background: 'linear-gradient(135deg,#3b82f6,#60a5fa)',
                          borderColor: 'transparent',
                        } : { borderColor: 'rgba(255,255,255,0.3)' }}
                      >
                        {isDone && <span className="text-xs">✓</span>}
                      </button>
                    )}

                    {/* 内容 */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-0.5">
                        <p className={`font-medium text-sm ${isDone || isAbandoned ? 'line-through text-blue-200/50' : ''}`}>
                          {plan.title}
                        </p>
                        <span
                          className="text-xs px-2 py-0.5 rounded-full flex-shrink-0"
                          style={{
                            background: `${cat.color}20`,
                            color: cat.color,
                          }}
                        >
                          {cat.icon} {plan.category}
                        </span>
                      </div>
                      {plan.description && (
                        <p className="text-xs text-blue-200/50 truncate">{plan.description}</p>
                      )}
                      {isDone && plan.completionNote && (
                        <p className="text-xs text-green-400/80 mt-0.5 truncate">
                          💡 "{plan.completionNote}"
                        </p>
                      )}
                      {plan.deadline && (
                        <p className="text-xs mt-0.5" style={{ color: deadlineStatus?.color }}>
                          ⏰ 截止 {dayjs(plan.deadline).format('MM/DD')} · {deadlineStatus?.label}
                        </p>
                      )}
                    </div>

                    {/* 操作按钮 */}
                    <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-all">
                      {(activeTab === 'week' || activeTab === 'long') && !isDone && (
                        <>
                          <button
                            onClick={() => { setShowPostponeModal(plan); setNewDeadline('') }}
                            className="text-xs px-2 py-1 rounded-lg hover:bg-white/10 text-blue-200/70"
                            title="顺延"
                          >
                            ↷
                          </button>
                          <button
                            onClick={() => handleAbandon(plan.id)}
                            className="text-xs px-2 py-1 rounded-lg hover:bg-white/10 text-yellow-400/70"
                            title="放弃"
                          >
                            ✗
                          </button>
                        </>
                      )}
                      <button
                        onClick={() => handleDelete(plan.id)}
                        className="text-xs px-2 py-1 rounded-lg hover:bg-white/10 text-red-400/70"
                        title="删除"
                      >
                        🗑️
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}

          {/* 添加按钮 */}
          {(activeTab === 'week' || activeTab === 'long') && (
            <button
              onClick={() => {
                setForm(f => ({ ...f, type: activeTab === 'week' ? 'short' : 'long' }))
                setShowAddModal(true)
              }}
              className="w-full mt-4 py-3 rounded-xl text-sm text-blue-200/70 hover:bg-white/5 transition-all"
              style={{ border: '1px dashed rgba(255,255,255,0.2)' }}
            >
              ＋ 添加{activeTab === 'week' ? '本周' : '长期'}计划
            </button>
          )}
        </div>

        {/* 右侧：长期目标进度 + 趋势图 */}
        <div className="space-y-6">
          {/* 长期目标进度 */}
          <div className="glass rounded-2xl p-6">
            <h3 className="text-lg font-semibold mb-4">🎯 长期目标进度</h3>
            {plans.filter(p => p.type === 'long').length === 0 ? (
              <p className="text-sm text-blue-200/50 text-center py-4">暂无长期目标</p>
            ) : (
              <div className="space-y-3">
                {plans.filter(p => p.type === 'long').slice(0, 4).map(plan => {
                  const cat = getCatConfig(plan.category)
                  return (
                    <div key={plan.id} className="p-3 rounded-xl" style={{ background: 'rgba(255,255,255,0.05)' }}>
                      <div className="flex items-center justify-between mb-2">
                        <p className="font-medium text-sm">
                          {cat.icon} {plan.title}
                        </p>
                        <span
                          className={`text-xs px-2 py-0.5 rounded-full ${plan.status === 'done' ? 'text-green-400' : 'text-blue-200/60'}`}
                          style={{ background: plan.status === 'done' ? 'rgba(74,222,128,0.2)' : 'transparent' }}
                        >
                          {plan.status === 'done' ? '✓ 完成' : '进行中'}
                        </span>
                      </div>
                      {plan.deadline && (
                        <p className="text-xs text-blue-200/50">
                          截止 {dayjs(plan.deadline).format('YYYY/MM/DD')}
                        </p>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </div>

          {/* 完成率趋势 */}
          <div className="glass rounded-2xl p-6">
            <h3 className="text-lg font-semibold mb-4">📈 完成率趋势</h3>
            <div ref={rateChartRef} style={{ height: '180px' }} />
          </div>

          {/* 分类统计 */}
          <div className="glass rounded-2xl p-6">
            <h3 className="text-lg font-semibold mb-4">🏷️ 分类统计</h3>
            <div className="space-y-2">
              {CATEGORIES.map(cat => {
                const count = plans.filter(p => p.category === cat.name && p.status === 'pending').length
                return (
                  <div key={cat.name} className="flex items-center gap-3">
                    <span className="text-sm w-16">{cat.icon} {cat.name}</span>
                    <div className="flex-1 h-1.5 bg-white/10 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: plans.length > 0 ? `${(count / plans.length) * 100}%` : '0%',
                          background: cat.color,
                        }}
                      />
                    </div>
                    <span className="text-xs text-blue-200/60 w-6">{count}</span>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </div>

      {/* ===== 新建计划弹窗 ===== */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)' }}>
          <div className="glass rounded-3xl p-8 w-full max-w-md">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-xl font-semibold">新建计划</h3>
              <button onClick={() => setShowAddModal(false)} className="text-blue-200/60 hover:text-white text-2xl">×</button>
            </div>

            <div className="space-y-4">
              {/* 类型切换 */}
              <div className="flex gap-2">
                {(['short', 'long'] as const).map(t => (
                  <button
                    key={t}
                    onClick={() => setForm(f => ({ ...f, type: t }))}
                    className="flex-1 py-2.5 rounded-xl text-sm font-medium transition-all"
                    style={form.type === t ? {
                      background: 'linear-gradient(135deg,#3b82f6,#60a5fa)',
                    } : { background: 'rgba(255,255,255,0.05)' }}
                  >
                    {t === 'short' ? '📅 本周计划' : '📆 长期目标'}
                  </button>
                ))}
              </div>

              {/* 标题 */}
              <div>
                <label className="text-sm text-blue-200/80 mb-2 block">计划标题 *</label>
                <input
                  type="text"
                  placeholder="输入计划标题..."
                  value={form.title}
                  onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
                  className="w-full px-4 py-2.5 rounded-xl text-white placeholder-white/40 outline-none"
                  style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.15)' }}
                />
              </div>

              {/* 描述 */}
              <div>
                <label className="text-sm text-blue-200/80 mb-2 block">描述（可选）</label>
                <textarea
                  rows={2}
                  placeholder="详细描述..."
                  value={form.description}
                  onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                  className="w-full px-4 py-2.5 rounded-xl text-white placeholder-white/40 outline-none resize-none"
                  style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.15)' }}
                />
              </div>

              {/* 分类 */}
              <div>
                <label className="text-sm text-blue-200/80 mb-2 block">分类</label>
                <div className="grid grid-cols-3 gap-2">
                  {CATEGORIES.map(cat => (
                    <button
                      key={cat.name}
                      onClick={() => setForm(f => ({ ...f, category: cat.name }))}
                      className="p-2 rounded-xl text-sm text-center transition-all"
                      style={form.category === cat.name ? {
                        background: `${cat.color}30`,
                        border: `1px solid ${cat.color}`,
                        color: cat.color,
                      } : {
                        background: 'rgba(255,255,255,0.05)',
                        border: '1px solid transparent',
                      }}
                    >
                      {cat.icon} {cat.name}
                    </button>
                  ))}
                </div>
              </div>

              {/* 截止日期 */}
              <div>
                <label className="text-sm text-blue-200/80 mb-2 block">截止日期（可选）</label>
                <input
                  type="date"
                  value={form.deadline}
                  onChange={e => setForm(f => ({ ...f, deadline: e.target.value }))}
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
              onClick={handleAdd}
              disabled={!form.title.trim()}
              className="btn-primary w-full py-3 rounded-xl font-medium mt-6 disabled:opacity-50"
            >
              ✅ 创建计划
            </button>
          </div>
        </div>
      )}

      {/* ===== 完成计划弹窗 ===== */}
      {showCompleteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)' }}>
          <div className="glass rounded-3xl p-8 w-full max-w-sm">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xl font-semibold">完成计划 🎉</h3>
              <button onClick={() => setShowCompleteModal(null)} className="text-blue-200/60 hover:text-white text-2xl">×</button>
            </div>
            <p className="text-blue-200/80 mb-4 text-sm">"{showCompleteModal.title}"</p>
            <div>
              <label className="text-sm text-blue-200/80 mb-2 block">
                完成感想（可选，用于复盘）
              </label>
              <textarea
                rows={4}
                placeholder="记录一下完成这个计划的感想、收获、经验..."
                value={completionNote}
                onChange={e => setCompletionNote(e.target.value)}
                className="w-full px-4 py-3 rounded-xl text-white placeholder-white/40 outline-none resize-none"
                style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.15)' }}
              />
            </div>
            <button
              onClick={handleComplete}
              className="btn-primary w-full py-3 rounded-xl font-medium mt-4"
            >
              ✅ 确认完成
            </button>
          </div>
        </div>
      )}

      {/* ===== 顺延弹窗 ===== */}
      {showPostponeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)' }}>
          <div className="glass rounded-3xl p-8 w-full max-w-sm">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xl font-semibold">顺延计划</h3>
              <button onClick={() => setShowPostponeModal(null)} className="text-blue-200/60 hover:text-white text-2xl">×</button>
            </div>
            <p className="text-blue-200/80 mb-4 text-sm">"{showPostponeModal.title}"</p>
            <div>
              <label className="text-sm text-blue-200/80 mb-2 block">新的截止日期（可选）</label>
              <input
                type="date"
                value={newDeadline}
                onChange={e => setNewDeadline(e.target.value)}
                min={dayjs().add(1, 'day').format('YYYY-MM-DD')}
                className="w-full px-4 py-2.5 rounded-xl text-white outline-none"
                style={{
                  background: 'rgba(255,255,255,0.05)',
                  border: '1px solid rgba(255,255,255,0.15)',
                  colorScheme: 'dark',
                }}
              />
            </div>
            <div className="flex gap-3 mt-6">
              <button
                onClick={() => setShowPostponeModal(null)}
                className="flex-1 py-2.5 rounded-xl text-sm"
                style={{ background: 'rgba(255,255,255,0.05)' }}
              >
                取消
              </button>
              <button
                onClick={handlePostpone}
                className="flex-1 btn-primary py-2.5 rounded-xl text-sm"
              >
                确认顺延
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}