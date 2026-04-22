import { useState, useEffect } from 'react'
import { useUserStore } from '../stores/userStore'
import {
  getChecklistItems, addChecklistItem, updateChecklistItem,
  deleteChecklistItem, checklistCheckIn, getItemStatus,
} from '../db/lifestyleDB'
import type { ChecklistItem } from '../types'
import dayjs from 'dayjs'
import PageHeader from '../components/PageHeader'
import GlassButton from '../components/GlassButton'

// 分类配置
const CATEGORY_CONFIG = {
  space: { label: '🏡 空间整洁', color: '#22d3ee' },
  personal: { label: '💆 个人整洁', color: '#f472b6' },
  item: { label: '🎒 用品整洁', color: '#a78bfa' },
} as const

type Category = keyof typeof CATEGORY_CONFIG

export default function Lifestyle() {
  const { currentUser } = useUserStore()
  const userId = currentUser!.id

  const [items, setItems] = useState<ChecklistItem[]>([])
  const [showAddModal, setShowAddModal] = useState(false)
  const [showEditModal, setShowEditModal] = useState<ChecklistItem | null>(null)
  const [loading, setLoading] = useState(true)

  // 表单
  const [form, setForm] = useState({
    category: 'space' as Category,
    name: '',
    icon: '✅',
    intervalDays: 7,
  })

  // 编辑间隔
  const [editInterval, setEditInterval] = useState(7)

  const loadData = async () => {
    setLoading(true)
    const allItems = await getChecklistItems(userId)
    setItems(allItems)
    setLoading(false)
  }

  useEffect(() => { loadData() }, [userId])

  // 打卡
  const handleCheckIn = async (itemId: string) => {
    await checklistCheckIn(userId, itemId)
    await loadData()
  }

  // 添加项目
  const handleAdd = async () => {
    if (!form.name.trim()) return
    await addChecklistItem(userId, {
      category: form.category,
      name: form.name.trim(),
      icon: form.icon,
      intervalDays: form.intervalDays,
    })
    setForm({ category: 'space', name: '', icon: '✅', intervalDays: 7 })
    setShowAddModal(false)
    await loadData()
  }

  // 更新间隔
  const handleUpdateInterval = async () => {
    if (!showEditModal) return
    await updateChecklistItem(userId, showEditModal.id, {
      intervalDays: editInterval,
    })
    setShowEditModal(null)
    await loadData()
  }

  // 删除
  const handleDelete = async (id: string) => {
    if (!confirm('确认删除此项目？')) return
    await deleteChecklistItem(userId, id)
    await loadData()
  }

  // 按分类分组
  const groupedItems = {
    space: items.filter(i => i.category === 'space'),
    personal: items.filter(i => i.category === 'personal'),
    item: items.filter(i => i.category === 'item'),
  }

  // 即将到期的项目
  const urgentItems = items.filter(item => {
    const status = getItemStatus(item)
    return status.status !== 'ok'
  }).sort((a, b) => {
    const sa = getItemStatus(a)
    const sb = getItemStatus(b)
    return sa.daysLeft - sb.daysLeft
  })

  // 计算各分类得分
  const getCategoryScore = (categoryItems: ChecklistItem[]) => {
    if (categoryItems.length === 0) return 0
    const scores = categoryItems.map(item => {
      const status = getItemStatus(item)
      if (status.status === 'ok') return 100
      if (status.status === 'due') return 70
      return Math.max(0, 50 + status.daysLeft * 10)
    })
    return Math.round(scores.reduce((a, b) => a + b, 0) / scores.length)
  }

  const overallScore = items.length > 0
    ? Math.round((
        getCategoryScore(groupedItems.space) +
        getCategoryScore(groupedItems.personal) +
        getCategoryScore(groupedItems.item)
      ) / 3)
    : 0

  const ICONS = ['✅', '🧹', '🛏️', '🪟', '🚿', '👕', '👟', '📱', '💊', '🌿', '🎯', '⭐']

  return (
    <div className="p-8">
      <PageHeader
        icon="🏠"
        title="生活品质"
        subtitle="把生活打理得井井有条"
        actions={
          <GlassButton variant="primary" onClick={() => setShowAddModal(true)}>
            ➕ 添加清单项
          </GlassButton>
        }
      />

      {/* 概览卡片 */}
      <div className="grid grid-cols-4 gap-4 mb-6">
        <div className="glass rounded-2xl p-5">
          <p className="text-sm text-blue-200/70 mb-1">综合得分</p>
          <div className="flex items-end gap-1">
            <span className="text-3xl font-bold">{overallScore}</span>
            <span className="text-sm text-blue-200/60 mb-1">/100</span>
          </div>
        </div>
        {(Object.keys(CATEGORY_CONFIG) as Category[]).map(cat => (
          <div key={cat} className="glass rounded-2xl p-5">
            <p className="text-sm text-blue-200/70 mb-1">
              {CATEGORY_CONFIG[cat].label}
            </p>
            <div className="flex items-end gap-1">
              <span className="text-3xl font-bold">
                {getCategoryScore(groupedItems[cat])}
              </span>
              <span className="text-sm text-blue-200/60 mb-1">分</span>
            </div>
            <div className="h-1 bg-white/10 rounded-full mt-2 overflow-hidden">
              <div
                className="h-full rounded-full transition-all"
                style={{
                  width: `${getCategoryScore(groupedItems[cat])}%`,
                  background: CATEGORY_CONFIG[cat].color,
                }}
              />
            </div>
          </div>
        ))}
      </div>

      {/* 即将到期提醒 */}
      {urgentItems.length > 0 && (
        <div
          className="glass rounded-2xl p-4 mb-6 border-l-4"
          style={{ borderLeftColor: '#fbbf24' }}
        >
          <div className="flex items-center gap-3 mb-3">
            <span className="text-xl">⏰</span>
            <p className="font-medium">
              有 {urgentItems.length} 个清单项需要处理
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {urgentItems.slice(0, 5).map(item => {
              const status = getItemStatus(item)
              return (
                <button
                  key={item.id}
                  onClick={() => handleCheckIn(item.id)}
                  className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm transition-all hover:bg-white/10"
                  style={{
                    background: 'rgba(255,255,255,0.05)',
                    border: `1px solid ${status.color}40`,
                  }}
                >
                  <span>{item.icon}</span>
                  <span>{item.name}</span>
                  <span style={{ color: status.color }} className="text-xs">
                    {status.label}
                  </span>
                  <span className="text-blue-300 text-xs">点击打卡</span>
                </button>
              )
            })}
          </div>
        </div>
      )}

      {/* 三类清单 */}
      <div className="grid grid-cols-3 gap-6">
        {(Object.keys(CATEGORY_CONFIG) as Category[]).map(cat => (
          <div key={cat} className="glass rounded-2xl p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold">
                {CATEGORY_CONFIG[cat].label}
              </h3>
              <div className="flex gap-2">
                <button
                  onClick={() => {
                    setForm(f => ({ ...f, category: cat }))
                    setShowAddModal(true)
                  }}
                  className="text-xs text-blue-300 hover:text-blue-100"
                >
                  + 添加
                </button>
              </div>
            </div>

            {loading ? (
              <div className="text-center py-4 text-blue-200/50 text-sm">加载中...</div>
            ) : (
              <div className="space-y-2">
                {groupedItems[cat].map(item => {
                  const status = getItemStatus(item)
                  const isToday = item.lastCheckedAt &&
                    dayjs(item.lastCheckedAt).format('YYYY-MM-DD') === dayjs().format('YYYY-MM-DD')

                  return (
                    <div
                      key={item.id}
                      className="flex items-center gap-3 p-3 rounded-xl transition-all group hover:bg-white/10"
                      style={{ background: 'rgba(255,255,255,0.05)' }}
                    >
                      {/* 打卡按钮 */}
                      <button
                        onClick={() => handleCheckIn(item.id)}
                        className="w-8 h-8 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-all hover:scale-110"
                        style={isToday ? {
                          background: 'linear-gradient(135deg,#4ade80,#22c55e)',
                          borderColor: 'transparent',
                        } : status.status === 'overdue' ? {
                          background: 'rgba(248,113,113,0.1)',
                          borderColor: '#f87171',
                          color: '#f87171',
                        } : {
                          borderColor: 'rgba(255,255,255,0.2)',
                          color: 'rgba(255,255,255,0.4)',
                        }}
                      >
                        {isToday ? '✓' : status.status === 'overdue' ? '!' : '○'}
                      </button>

                      {/* 信息 */}
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium">
                          {item.icon} {item.name}
                        </p>
                        <p className="text-xs" style={{ color: 'rgba(255,255,255,0.4)' }}>
                          每 {item.intervalDays} 天
                          {item.lastCheckedAt && ` · 上次 ${dayjs(item.lastCheckedAt).format('MM/DD')}`}
                        </p>
                      </div>

                      {/* 状态 */}
                      <div className="flex items-center gap-1">
                        <span
                          className="text-xs flex-shrink-0"
                          style={{ color: status.color }}
                        >
                          {isToday ? '✓ 今日' : status.label}
                        </span>

                        {/* 操作按钮 */}
                        <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-all ml-1">
                          <button
                            onClick={() => {
                              setShowEditModal(item)
                              setEditInterval(item.intervalDays)
                            }}
                            className="text-blue-200/60 hover:text-blue-200 text-xs p-1"
                            title="修改间隔"
                          >
                            ✏️
                          </button>
                          {!item.isDefault && (
                            <button
                              onClick={() => handleDelete(item.id)}
                              className="text-red-400/60 hover:text-red-400 text-xs p-1"
                              title="删除"
                            >
                              🗑️
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  )
                })}

                {/* 添加按钮 */}
                <button
                  onClick={() => {
                    setForm(f => ({ ...f, category: cat }))
                    setShowAddModal(true)
                  }}
                  className="w-full py-2.5 rounded-xl text-xs text-blue-200/50 hover:bg-white/5 transition-all"
                  style={{ border: '1px dashed rgba(255,255,255,0.15)' }}
                >
                  ＋ 添加项目
                </button>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* ===== 添加清单项弹窗 ===== */}
      {showAddModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)' }}
        >
          <div className="glass rounded-3xl p-8 w-full max-w-sm">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-xl font-semibold">添加清单项</h3>
              <button
                onClick={() => setShowAddModal(false)}
                className="text-blue-200/60 hover:text-white text-2xl"
              >
                ×
              </button>
            </div>

            <div className="space-y-4">
              {/* 分类 */}
              <div>
                <label className="text-sm text-blue-200/80 mb-2 block">分类</label>
                <div className="grid grid-cols-3 gap-2">
                  {(Object.keys(CATEGORY_CONFIG) as Category[]).map(cat => (
                    <button
                      key={cat}
                      onClick={() => setForm(f => ({ ...f, category: cat }))}
                      className="py-2 rounded-xl text-xs text-center transition-all"
                      style={form.category === cat ? {
                        background: `${CATEGORY_CONFIG[cat].color}30`,
                        border: `1px solid ${CATEGORY_CONFIG[cat].color}`,
                        color: CATEGORY_CONFIG[cat].color,
                      } : {
                        background: 'rgba(255,255,255,0.05)',
                        border: '1px solid transparent',
                      }}
                    >
                      {CATEGORY_CONFIG[cat].label}
                    </button>
                  ))}
                </div>
              </div>

              {/* 名称 */}
              <div>
                <label className="text-sm text-blue-200/80 mb-2 block">项目名称</label>
                <input
                  type="text"
                  placeholder="如：拖地、洗头..."
                  value={form.name}
                  onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                  className="w-full px-4 py-2.5 rounded-xl text-white placeholder-white/40 outline-none"
                  style={{
                    background: 'rgba(255,255,255,0.05)',
                    border: '1px solid rgba(255,255,255,0.15)',
                  }}
                />
              </div>

              {/* 图标 */}
              <div>
                <label className="text-sm text-blue-200/80 mb-2 block">图标</label>
                <div className="grid grid-cols-6 gap-2">
                  {ICONS.map(icon => (
                    <button
                      key={icon}
                      onClick={() => setForm(f => ({ ...f, icon }))}
                      className="p-2 rounded-lg text-xl text-center transition-all"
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

              {/* 间隔天数 */}
              <div>
                <label className="text-sm text-blue-200/80 mb-2 block">
                  执行间隔：每 {form.intervalDays} 天
                </label>
                <input
                  type="range"
                  min="1" max="90" step="1"
                  value={form.intervalDays}
                  onChange={e => setForm(f => ({ ...f, intervalDays: parseInt(e.target.value) }))}
                  className="w-full"
                  style={{ accentColor: '#60a5fa' }}
                />
                <div className="flex justify-between text-xs text-blue-200/40 mt-1">
                  <span>1天</span>
                  <span>每周</span>
                  <span>每月</span>
                  <span>90天</span>
                </div>
              </div>
            </div>

            <button
              onClick={handleAdd}
              disabled={!form.name.trim()}
              className="btn-primary w-full py-3 rounded-xl font-medium mt-6 disabled:opacity-50"
            >
              ✅ 添加项目
            </button>
          </div>
        </div>
      )}

      {/* ===== 编辑间隔弹窗 ===== */}
      {showEditModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)' }}
        >
          <div className="glass rounded-3xl p-8 w-full max-w-sm">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-xl font-semibold">修改间隔</h3>
              <button
                onClick={() => setShowEditModal(null)}
                className="text-blue-200/60 hover:text-white text-2xl"
              >
                ×
              </button>
            </div>

            <p className="text-blue-200/80 mb-4">
              {showEditModal.icon} {showEditModal.name}
            </p>

            <div>
              <label className="text-sm text-blue-200/80 mb-2 block">
                执行间隔：每 {editInterval} 天
              </label>
              <input
                type="range"
                min="1" max="90" step="1"
                value={editInterval}
                onChange={e => setEditInterval(parseInt(e.target.value))}
                className="w-full"
                style={{ accentColor: '#60a5fa' }}
              />
              <div className="flex justify-between text-xs text-blue-200/40 mt-1">
                <span>1天</span>
                <span>每周</span>
                <span>每月</span>
                <span>90天</span>
              </div>
            </div>

            <div className="flex gap-3 mt-6">
              <button
                onClick={() => setShowEditModal(null)}
                className="flex-1 py-3 rounded-xl text-sm"
                style={{ background: 'rgba(255,255,255,0.05)' }}
              >
                取消
              </button>
              <button
                onClick={handleUpdateInterval}
                className="flex-1 btn-primary py-3 rounded-xl text-sm"
              >
                保存
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}