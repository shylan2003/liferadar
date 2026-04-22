import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import * as echarts from 'echarts'
import { useUserStore } from '../stores/userStore'
import { DIMENSION_CONFIG, DEFAULT_SCORES, calcTotalScore, getScoreLevel } from '../utils/scoring'
import type { DimensionKey } from '../types'
import dayjs from 'dayjs'

// 模拟分数数据（后续各模块开发完成后替换为真实数据）
const MOCK_SCORES = {
  health: 78, finance: 72, mood: 85,
  habits: 88, plans: 76, lifestyle: 80, knowledge: 90,
}

// 模拟趋势数据
const MOCK_TRENDS: Record<DimensionKey, number> = {
  health: 3, finance: -2, mood: 8,
  habits: 5, plans: 2, lifestyle: 4, knowledge: 7,
}

// 模拟近30天综合分数
const MOCK_TREND_DATA = [
  75,77,76,78,80,79,82,81,83,80,
  78,82,85,84,83,85,87,86,84,82,
  85,88,86,89,87,85,88,90,86,82,
]

export default function Dashboard() {
  const navigate = useNavigate()
  const { currentUser } = useUserStore()
  const radarRef = useRef<HTMLDivElement>(null)
  const trendRef = useRef<HTMLDivElement>(null)
  const [period, setPeriod] = useState<'week' | 'month' | 'year'>('month')
  const [checkedIn, setCheckedIn] = useState(false)

  const scores = MOCK_SCORES
  const weights = currentUser?.weights || Object.fromEntries(
    Object.keys(DEFAULT_SCORES).map(k => [k, 1])
  ) as any

  const totalScore = calcTotalScore(scores, weights)
  const scoreLevel = getScoreLevel(totalScore)
  const today = dayjs().format('YYYY年MM月DD日 dddd')

  // 今日问候语
  const hour = dayjs().hour()
  const greeting = hour < 6 ? '夜深了' : hour < 12 ? '早上好' : hour < 18 ? '下午好' : '晚上好'

  // 初始化雷达图
  useEffect(() => {
    if (!radarRef.current) return
    const chart = echarts.init(radarRef.current)

    chart.setOption({
      tooltip: {
        backgroundColor: 'rgba(30,41,91,0.9)',
        borderColor: 'rgba(96,165,250,0.3)',
        textStyle: { color: '#fff' },
      },
      radar: {
        indicator: Object.entries(DIMENSION_CONFIG).map(([, cfg]) => ({
          name: cfg.label, max: 100,
        })),
        shape: 'polygon',
        splitNumber: 4,
        axisName: { color: 'rgba(255,255,255,0.85)', fontSize: 12, fontWeight: 500 },
        splitLine: { lineStyle: { color: 'rgba(255,255,255,0.15)' } },
        splitArea: { areaStyle: { color: ['rgba(96,165,250,0.05)', 'rgba(96,165,250,0.1)'] } },
        axisLine: { lineStyle: { color: 'rgba(255,255,255,0.2)' } },
      },
      series: [{
        type: 'radar',
        data: [{
          value: Object.values(scores),
          name: period === 'week' ? '本周得分' : period === 'month' ? '本月得分' : '本年得分',
          symbol: 'circle',
          symbolSize: 6,
          lineStyle: { color: '#60a5fa', width: 2 },
          itemStyle: { color: '#60a5fa', borderColor: '#fff', borderWidth: 2 },
          areaStyle: {
            color: {
              type: 'radial', x: 0.5, y: 0.5, r: 0.8,
              colorStops: [
                { offset: 0, color: 'rgba(96,165,250,0.5)' },
                { offset: 1, color: 'rgba(96,165,250,0.1)' },
              ],
            },
          },
        }],
      }],
    })

    const handleResize = () => chart.resize()
    window.addEventListener('resize', handleResize)
    return () => { chart.dispose(); window.removeEventListener('resize', handleResize) }
  }, [period, scores])

  // 初始化趋势图
  useEffect(() => {
    if (!trendRef.current) return
    const chart = echarts.init(trendRef.current)

    chart.setOption({
      tooltip: {
        trigger: 'axis',
        backgroundColor: 'rgba(30,41,91,0.9)',
        textStyle: { color: '#fff' },
        formatter: (params: any) => `第 ${params[0].dataIndex + 1} 天：${params[0].value} 分`,
      },
      grid: { left: 30, right: 15, top: 15, bottom: 25 },
      xAxis: {
        type: 'category',
        data: Array.from({ length: 30 }, (_, i) => i + 1),
        axisLine: { lineStyle: { color: 'rgba(255,255,255,0.2)' } },
        axisLabel: { color: 'rgba(255,255,255,0.6)', fontSize: 11 },
      },
      yAxis: {
        type: 'value', min: 60, max: 100,
        axisLine: { show: false },
        axisTick: { show: false },
        splitLine: { lineStyle: { color: 'rgba(255,255,255,0.08)' } },
        axisLabel: { color: 'rgba(255,255,255,0.6)', fontSize: 11 },
      },
      series: [{
        data: MOCK_TREND_DATA,
        type: 'line',
        smooth: true,
        symbol: 'circle',
        symbolSize: 5,
        lineStyle: { color: '#60a5fa', width: 2.5 },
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
  }, [])

  return (
    <div className="p-8">
      {/* 顶部欢迎栏 */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h2 className="text-3xl font-bold mb-1">
            👋 {greeting}，{currentUser?.username}
          </h2>
          <p className="text-blue-200/70">{today}</p>
        </div>
        <div className="flex items-center gap-3">
          {/* 周期切换 */}
          <div className="glass rounded-xl p-1 flex gap-1">
            {(['week', 'month', 'year'] as const).map((p) => (
              <button
                key={p}
                onClick={() => setPeriod(p)}
                className={`px-4 py-2 rounded-lg text-sm transition-all ${
                  period === p
                    ? 'text-white font-medium'
                    : 'text-blue-200/70 hover:text-white'
                }`}
                style={period === p ? {
                  background: 'linear-gradient(135deg,#3b82f6,#60a5fa)',
                  boxShadow: '0 4px 15px rgba(59,130,246,0.4)',
                } : {}}
              >
                {p === 'week' ? '本周' : p === 'month' ? '本月' : '本年'}
              </button>
            ))}
          </div>
          {/* 签到按钮 */}
          <button
            onClick={() => setCheckedIn(true)}
            disabled={checkedIn}
            className={`px-5 py-2.5 rounded-xl text-sm font-medium flex items-center gap-2 transition-all ${
              checkedIn ? 'opacity-60 cursor-not-allowed' : ''
            }`}
            style={{ background: 'linear-gradient(135deg,#3b82f6,#60a5fa)' }}
          >
            <span>{checkedIn ? '✅' : '✨'}</span>
            {checkedIn ? '已签到' : '今日签到'}
          </button>
        </div>
      </div>

      {/* 核心区：综合评分 + 雷达图 + 今日待办 */}
      <div className="grid grid-cols-12 gap-6 mb-6">
        {/* 综合评分卡 */}
        <div className="col-span-3 glass rounded-2xl p-6 flex flex-col justify-between">
          <div>
            <p className="text-sm text-blue-200/70 mb-2">综合生活指数</p>
            <div className="flex items-end gap-2">
              <span
                className="text-6xl font-bold"
                style={{
                  background: 'linear-gradient(135deg,#93c5fd,#ffffff)',
                  WebkitBackgroundClip: 'text',
                  WebkitTextFillColor: 'transparent',
                }}
              >
                {totalScore}
              </span>
              <span className="text-blue-200/60 mb-2">/ 100</span>
            </div>
            <div className="flex items-center gap-2 mt-1">
              <span className="text-sm font-medium" style={{ color: scoreLevel.color }}>
                {scoreLevel.label}
              </span>
            </div>
          </div>

          {/* 进度条 */}
          <div className="mt-6">
            <div className="flex justify-between text-xs mb-1.5">
              <span className="text-blue-200/70">综合进度</span>
              <span>{totalScore}%</span>
            </div>
            <div className="h-2 bg-white/10 rounded-full overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-700"
                style={{
                  width: `${totalScore}%`,
                  background: 'linear-gradient(90deg,#3b82f6,#60a5fa)',
                }}
              />
            </div>
          </div>

          <div className="mt-4 space-y-2">
            <div className="flex justify-between text-xs">
              <span className="text-blue-200/70">连续签到</span>
              <span>🔥 23 天</span>
            </div>
            <div className="flex justify-between text-xs">
              <span className="text-blue-200/70">本月签到</span>
              <span>14 / {dayjs().daysInMonth()} 天</span>
            </div>
          </div>
        </div>

        {/* 雷达图 */}
        <div className="col-span-6 glass rounded-2xl p-6">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-lg font-semibold">七维生活雷达</h3>
            <span className="text-xs text-blue-200/60">点击维度卡片查看详情</span>
          </div>
          <div ref={radarRef} style={{ width: '100%', height: '360px' }} />
        </div>

        {/* 今日待办 */}
        <div className="col-span-3 glass rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold">今日待办</h3>
            <span
              className="text-xs glass px-2 py-1 rounded-full"
              style={{ background: 'rgba(96,165,250,0.2)' }}
            >
              3/7
            </span>
          </div>
          <div className="space-y-2">
            {[
              { label: '早起 7:00', done: true },
              { label: '记录早餐', done: true },
              { label: '喝水 2L', done: true },
              { label: '完成工作报告', done: false },
              { label: '运动 30 分钟', done: false },
              { label: '阅读 30 页', done: false },
              { label: '整理桌面', done: false },
            ].map((item, i) => (
              <div key={i} className="flex items-center gap-3 p-2.5 rounded-lg hover:bg-white/5 cursor-pointer">
                <input
                  type="checkbox"
                  defaultChecked={item.done}
                  className="w-4 h-4 accent-blue-400"
                />
                <span className={`text-sm ${item.done ? 'line-through text-blue-200/50' : ''}`}>
                  {item.label}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 七维卡片 */}
      <div className="grid grid-cols-4 gap-4 mb-6">
        {(Object.keys(DIMENSION_CONFIG) as DimensionKey[]).map((key) => {
          const cfg = DIMENSION_CONFIG[key]
          const score = scores[key]
          const trend = MOCK_TRENDS[key]
          return (
            <div
              key={key}
              onClick={() => navigate(cfg.path)}
              className="glass rounded-2xl p-5 cursor-pointer transition-all duration-300 hover:-translate-y-1"
              style={{ boxShadow: 'none' }}
            >
              <div className="flex items-center justify-between mb-3">
                <div
                  className="w-10 h-10 rounded-xl flex items-center justify-center text-xl"
                  style={{ background: `${cfg.color}25` }}
                >
                  {cfg.icon}
                </div>
                <span className={`text-xs ${trend >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                  {trend >= 0 ? '↑' : '↓'} {Math.abs(trend)}
                </span>
              </div>
              <p className="text-sm text-blue-200/70 mb-1">{cfg.label}</p>
              <div className="flex items-end gap-1">
                <span className="text-3xl font-bold">{score}</span>
                <span className="text-sm text-blue-200/60 mb-1">分</span>
              </div>
              <div className="h-1 bg-white/10 rounded-full mt-3 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${score}%`,
                    background: `linear-gradient(90deg, ${cfg.color}, ${cfg.color}80)`,
                  }}
                />
              </div>
            </div>
          )
        })}

        {/* 快捷记录按钮 */}
        <div
          className="glass rounded-2xl p-5 flex flex-col items-center justify-center text-center cursor-pointer transition-all hover:scale-105"
          style={{ border: '1px dashed rgba(255,255,255,0.2)' }}
        >
          <div
            className="w-12 h-12 rounded-full flex items-center justify-center text-2xl mb-2"
            style={{ background: 'linear-gradient(135deg,#3b82f6,#60a5fa)' }}
          >
            ➕
          </div>
          <p className="text-sm font-medium">快捷记录</p>
          <p className="text-xs text-blue-200/60 mt-1">一键添加</p>
        </div>
      </div>

      {/* 底部：趋势图 + 徽章 */}
      <div className="grid grid-cols-3 gap-6">
        {/* 综合分趋势图 */}
        <div className="col-span-2 glass rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold">📈 综合分数趋势（近 30 天）</h3>
            <span className="text-xs text-blue-200/60">
              本月平均 {Math.round(MOCK_TREND_DATA.reduce((a, b) => a + b, 0) / MOCK_TREND_DATA.length)} 分
            </span>
          </div>
          <div ref={trendRef} style={{ width: '100%', height: '220px' }} />
        </div>

        {/* 最近徽章 */}
        <div className="glass rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold">🏆 最近徽章</h3>
            <button
              onClick={() => navigate('/badges')}
              className="text-xs text-blue-300 hover:text-blue-100 transition-colors"
            >
              查看全部 →
            </button>
          </div>
          <div className="grid grid-cols-3 gap-3">
            {[
              { icon: '🔥', label: '连击 23 天', unlocked: true },
              { icon: '📖', label: '阅读 5 本', unlocked: true },
              { icon: '🧘', label: '心情周优', unlocked: true },
              { icon: '🏃', label: '运动达人', unlocked: false },
              { icon: '💰', label: '理财新星', unlocked: false },
              { icon: '🎯', label: '全维均衡', unlocked: false },
            ].map((badge, i) => (
              <div
                key={i}
                className={`flex flex-col items-center gap-1 p-2 rounded-lg hover:bg-white/5 cursor-pointer transition-all ${
                  !badge.unlocked ? 'opacity-40' : ''
                }`}
              >
                <div
                  className="text-3xl"
                  style={badge.unlocked ? {
                    filter: 'drop-shadow(0 0 8px rgba(96,165,250,0.6))',
                  } : { filter: 'grayscale(1)' }}
                >
                  {badge.icon}
                </div>
                <p className="text-xs text-center leading-tight">{badge.label}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}