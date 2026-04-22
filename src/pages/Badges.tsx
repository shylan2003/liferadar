import { useState, useEffect } from 'react'
import { useUserStore } from '../stores/userStore'
import {
  doCheckIn, isTodayCheckedIn, getCheckIns,
  getMonthCheckIns, getStreakCount, getUnlockedBadges,
  checkAndUnlockBadges, ALL_BADGES,
} from '../db/badgesDB'
import type { Badge } from '../types'
import dayjs from 'dayjs'
import PageHeader from '../components/PageHeader'

export default function Badges() {
  const { currentUser } = useUserStore()
  const userId = currentUser!.id
  const currentMonth = dayjs().format('YYYY-MM')

  const [checkedIn, setCheckedIn] = useState(false)
  const [streak, setStreak] = useState(0)
  const [totalDays, setTotalDays] = useState(0)
  const [monthCheckIns, setMonthCheckIns] = useState<Set<number>>(new Set())
  const [unlockedBadges, setUnlockedBadges] = useState<Badge[]>([])
  const [newBadge, setNewBadge] = useState<Badge | null>(null)
  const [activeCategory, setActiveCategory] = useState<'all' | 'streak' | 'total' | 'dimension'>('all')

  const loadData = async () => {
    const [todayDone, allCheckIns, monthCIs, streakCount, unlocked] = await Promise.all([
      isTodayCheckedIn(userId),
      getCheckIns(userId),
      getMonthCheckIns(userId, currentMonth),
      getStreakCount(userId),
      getUnlockedBadges(userId),
    ])

    setCheckedIn(todayDone)
    setTotalDays(allCheckIns.length)
    setStreak(streakCount)
    setMonthCheckIns(new Set(monthCIs.map(c => new Date(c.date).getDate())))
    setUnlockedBadges(unlocked)
  }

  useEffect(() => { loadData() }, [userId])

  // 签到
  const handleCheckIn = async () => {
    if (checkedIn) return
    const success = await doCheckIn(userId)
    if (success) {
      const newBadges = await checkAndUnlockBadges(userId)
      if (newBadges.length > 0) {
        setNewBadge(newBadges[0])
      }
      await loadData()
    }
  }

  // 获取本月日历数据
  const daysInMonth = dayjs().daysInMonth()
  const firstDayOfWeek = dayjs().startOf('month').day()
  const today = dayjs().date()

  // 徽章分类
  const filteredBadges = ALL_BADGES.filter(b =>
    activeCategory === 'all' || b.category === activeCategory
  )

  const isUnlocked = (badgeId: string) =>
    unlockedBadges.some(b => b.id === badgeId)

  const getUnlockDate = (badgeId: string) =>
    unlockedBadges.find(b => b.id === badgeId)?.unlockedAt

  // 进度计算
  const getBadgeProgress = (badgeId: string): { current: number; target: number } => {
    switch (badgeId) {
      case 'streak_7': return { current: Math.min(streak, 7), target: 7 }
      case 'streak_30': return { current: Math.min(streak, 30), target: 30 }
      case 'streak_100': return { current: Math.min(streak, 100), target: 100 }
      case 'streak_365': return { current: Math.min(streak, 365), target: 365 }
      case 'total_30': return { current: Math.min(totalDays, 30), target: 30 }
      case 'total_100': return { current: Math.min(totalDays, 100), target: 100 }
      case 'total_365': return { current: Math.min(totalDays, 365), target: 365 }
      case 'total_1000': return { current: Math.min(totalDays, 1000), target: 1000 }
      default: return { current: 0, target: 1 }
    }
  }

  const CATEGORY_LABELS = {
    all: '全部', streak: '连击', total: '累计签到', dimension: '维度成就',
  }

  return (
    <div className="p-8">
      <PageHeader
        icon="🏆"
        title="徽章成就"
        subtitle="每一次坚持，都值得纪念"
      />

      {/* 概览 */}
      <div className="grid grid-cols-4 gap-4 mb-6">
        <div className="glass rounded-2xl p-5">
          <p className="text-sm text-blue-200/70 mb-1">已获徽章</p>
          <div className="flex items-end gap-1">
            <span className="text-3xl font-bold">{unlockedBadges.length}</span>
            <span className="text-sm text-blue-200/60 mb-1">/ {ALL_BADGES.length}</span>
          </div>
          <div className="h-1 bg-white/10 rounded-full mt-2 overflow-hidden">
            <div
              className="h-full bg-yellow-400 rounded-full transition-all"
              style={{ width: `${(unlockedBadges.length / ALL_BADGES.length) * 100}%` }}
            />
          </div>
        </div>
        <div className="glass rounded-2xl p-5">
          <p className="text-sm text-blue-200/70 mb-1">总签到</p>
          <div className="flex items-end gap-1">
            <span className="text-3xl font-bold">{totalDays}</span>
            <span className="text-sm text-blue-200/60 mb-1">天</span>
          </div>
        </div>
        <div className="glass rounded-2xl p-5">
          <p className="text-sm text-blue-200/70 mb-1">当前连击</p>
          <div className="flex items-end gap-1">
            <span className="text-3xl font-bold">🔥 {streak}</span>
            <span className="text-sm text-blue-200/60 mb-1">天</span>
          </div>
        </div>
        <div className="glass rounded-2xl p-5">
          <p className="text-sm text-blue-200/70 mb-1">本月签到</p>
          <div className="flex items-end gap-1">
            <span className="text-3xl font-bold">{monthCheckIns.size}</span>
            <span className="text-sm text-blue-200/60 mb-1">/ {daysInMonth} 天</span>
          </div>
          <div className="h-1 bg-white/10 rounded-full mt-2 overflow-hidden">
            <div
              className="h-full bg-blue-400 rounded-full transition-all"
              style={{ width: `${(monthCheckIns.size / daysInMonth) * 100}%` }}
            />
          </div>
        </div>
      </div>

      {/* 签到日历 */}
      <div className="glass rounded-2xl p-6 mb-6">
        <div className="flex items-center justify-between mb-5">
          <h3 className="text-lg font-semibold">
            📅 {dayjs().format('YYYY 年 MM 月')} 签到
          </h3>
          <div className="flex items-center gap-4 text-xs text-blue-200/70">
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-3 rounded-full bg-red-400/80" />
              <span>已签到</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-3 rounded-full" style={{ background: '#60a5fa', boxShadow: '0 0 8px #60a5fa' }} />
              <span>今天</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-3 rounded-full bg-white/10" />
              <span>待签到</span>
            </div>
          </div>
        </div>

        {/* 星期标题 */}
        <div className="grid grid-cols-7 gap-2 mb-3 text-center">
          {['日', '一', '二', '三', '四', '五', '六'].map(d => (
            <div key={d} className="text-xs text-blue-200/50">{d}</div>
          ))}
        </div>

        {/* 日历格 */}
        <div className="grid grid-cols-7 gap-2">
          {/* 前置空白 */}
          {Array.from({ length: firstDayOfWeek }).map((_, i) => (
            <div key={`empty-${i}`} />
          ))}

          {/* 日期 */}
          {Array.from({ length: daysInMonth }).map((_, i) => {
            const day = i + 1
            const isChecked = monthCheckIns.has(day)
            const isToday = day === today
            const isFuture = day > today

            return (
              <div key={day} className="flex justify-center">
                <div
                  onClick={isToday && !checkedIn ? handleCheckIn : undefined}
                  className="w-10 h-10 rounded-full flex items-center justify-center text-sm font-medium transition-all"
                  style={isChecked ? {
                    background: 'linear-gradient(135deg,#f87171,#ef4444)',
                    color: 'white',
                    transform: 'rotate(-8deg)',
                    boxShadow: '0 4px 15px rgba(248,113,113,0.4)',
                    fontSize: '13px',
                  } : isToday ? {
                    background: checkedIn
                      ? 'linear-gradient(135deg,#f87171,#ef4444)'
                      : 'rgba(96,165,250,0.2)',
                    border: '2px solid #60a5fa',
                    color: '#60a5fa',
                    cursor: checkedIn ? 'default' : 'pointer',
                    boxShadow: '0 0 15px rgba(96,165,250,0.4)',
                    animation: checkedIn ? 'none' : 'pulse 2s infinite',
                  } : isFuture ? {
                    background: 'rgba(255,255,255,0.05)',
                    color: 'rgba(255,255,255,0.2)',
                    border: '1px dashed rgba(255,255,255,0.1)',
                  } : {
                    background: 'rgba(255,255,255,0.05)',
                    color: 'rgba(255,255,255,0.3)',
                  }}
                >
                  {day}
                </div>
              </div>
            )
          })}
        </div>

        {/* 签到按钮 */}
        {!checkedIn && (
          <div className="mt-6 text-center">
            <button
              onClick={handleCheckIn}
              className="btn-primary px-8 py-3 rounded-xl font-medium"
              style={{ animation: 'pulse 2s infinite' }}
            >
              ✨ 点击签到（今日未签）
            </button>
          </div>
        )}
        {checkedIn && (
          <p className="text-center text-green-400 text-sm mt-4">
            ✅ 今日已签到，连续 {streak} 天！
          </p>
        )}
      </div>

      {/* 徽章分类 Tab */}
      <div className="flex gap-2 mb-4">
        {(Object.keys(CATEGORY_LABELS) as Array<keyof typeof CATEGORY_LABELS>).map(cat => (
          <button
            key={cat}
            onClick={() => setActiveCategory(cat)}
            className="px-5 py-2 rounded-xl text-sm font-medium transition-all"
            style={activeCategory === cat ? {
              background: 'linear-gradient(135deg,#3b82f6,#60a5fa)',
              color: 'white',
            } : {
              background: 'rgba(255,255,255,0.05)',
              color: 'rgba(255,255,255,0.7)',
            }}
          >
            {CATEGORY_LABELS[cat]}
          </button>
        ))}
      </div>

      {/* 徽章墙 */}
      <div className="glass rounded-2xl p-6 mb-6">
        <div className="grid grid-cols-5 gap-4">
          {filteredBadges.map(badge => {
            const unlocked = isUnlocked(badge.id)
            const unlockDate = getUnlockDate(badge.id)
            const progress = getBadgeProgress(badge.id)
            const pct = Math.round((progress.current / progress.target) * 100)

            return (
              <div
                key={badge.id}
                className="rounded-2xl p-5 text-center transition-all hover:-translate-y-1"
                style={{
                  background: unlocked
                    ? 'rgba(255,255,255,0.1)'
                    : 'rgba(255,255,255,0.04)',
                  border: unlocked
                    ? '1px solid rgba(255,255,255,0.2)'
                    : '1px solid rgba(255,255,255,0.08)',
                  opacity: unlocked ? 1 : 0.6,
                }}
              >
                <div
                  className="text-5xl mb-3"
                  style={unlocked ? {
                    filter: 'drop-shadow(0 0 12px rgba(251,191,36,0.6))',
                  } : {
                    filter: 'grayscale(1)',
                  }}
                >
                  {badge.icon}
                </div>
                <p className="font-medium text-sm mb-1">{badge.name}</p>
                <p className="text-xs text-blue-200/60 mb-2">{badge.condition}</p>

                {unlocked ? (
                  <p className="text-xs text-green-400">
                    ✓ {unlockDate ? dayjs(unlockDate).format('MM/DD') : '已获得'}
                  </p>
                ) : progress.target > 1 ? (
                  <>
                    <div className="h-1 bg-white/10 rounded-full overflow-hidden mb-1">
                      <div
                        className="h-full bg-blue-400 rounded-full transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <p className="text-xs text-blue-200/50">
                      {progress.current} / {progress.target}
                    </p>
                  </>
                ) : (
                  <p className="text-xs text-blue-200/40">未解锁</p>
                )}
              </div>
            )
          })}
        </div>
      </div>

      {/* 最近获得 */}
      {unlockedBadges.length > 0 && (
        <div className="glass rounded-2xl p-6">
          <h3 className="text-lg font-semibold mb-4">⏰ 最近获得</h3>
          <div className="space-y-3">
            {[...unlockedBadges]
              .sort((a, b) => new Date(b.unlockedAt!).getTime() - new Date(a.unlockedAt!).getTime())
              .slice(0, 5)
              .map(badge => (
                <div
                  key={badge.id}
                  className="flex items-center gap-4 p-3 rounded-xl"
                  style={{ background: 'rgba(255,255,255,0.05)' }}
                >
                  <div
                    className="text-3xl"
                    style={{ filter: 'drop-shadow(0 0 8px rgba(251,191,36,0.5))' }}
                  >
                    {badge.icon}
                  </div>
                  <div className="flex-1">
                    <p className="font-medium text-sm">{badge.name}</p>
                    <p className="text-xs text-blue-200/60">{badge.description}</p>
                  </div>
                  <span className="text-xs text-blue-200/50">
                    {dayjs(badge.unlockedAt).format('YYYY-MM-DD')}
                  </span>
                </div>
              ))}
          </div>
        </div>
      )}

      {/* ===== 新徽章解锁动画 ===== */}
      {newBadge && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center"
          style={{ background: 'rgba(0,0,0,0.8)', backdropFilter: 'blur(8px)' }}
          onClick={() => setNewBadge(null)}
        >
          <div className="text-center">
            <div
              className="text-8xl mb-6"
              style={{ filter: 'drop-shadow(0 0 30px rgba(251,191,36,0.8))' }}
            >
              {newBadge.icon}
            </div>
            <h2 className="text-3xl font-bold mb-2">🎉 新徽章解锁！</h2>
            <p className="text-2xl font-bold text-yellow-400 mb-2">{newBadge.name}</p>
            <p className="text-blue-200/70 mb-8">{newBadge.description}</p>
            <p className="text-blue-200/50 text-sm">点击任意处关闭</p>
          </div>
        </div>
      )}
    </div>
  )
}