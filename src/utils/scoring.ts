import type { DimensionKey, DimensionWeights } from '../types'

/**
 * 七维评分系统
 * 根据需求文档的评分算法实现
 */

export interface DimensionScores {
  health: number
  finance: number
  mood: number
  habits: number
  plans: number
  lifestyle: number
  knowledge: number
}

/** 维度显示配置 */
export const DIMENSION_CONFIG: Record<DimensionKey, {
  label: string
  icon: string
  color: string
  path: string
}> = {
  health:    { label: '身体健康', icon: '💪', color: '#f87171', path: '/health' },
  finance:   { label: '经济管理', icon: '💰', color: '#fbbf24', path: '/finance' },
  mood:      { label: '心理情绪', icon: '🧠', color: '#a78bfa', path: '/mood' },
  habits:    { label: '行为习惯', icon: '🔄', color: '#4ade80', path: '/habits' },
  plans:     { label: '计划执行', icon: '📋', color: '#60a5fa', path: '/plans' },
  lifestyle: { label: '生活品质', icon: '🏠', color: '#22d3ee', path: '/lifestyle' },
  knowledge: { label: '思维认知', icon: '📚', color: '#818cf8', path: '/knowledge' },
}

/**
 * 计算加权综合得分
 */
export function calcTotalScore(
  scores: DimensionScores,
  weights: DimensionWeights
): number {
  const keys = Object.keys(scores) as DimensionKey[]
  const totalWeight = keys.reduce((sum, key) => sum + (weights[key] || 1), 0)
  const weightedSum = keys.reduce(
    (sum, key) => sum + scores[key] * (weights[key] || 1),
    0
  )
  return totalWeight > 0 ? Math.round(weightedSum / totalWeight) : 0
}

/**
 * 获取分数对应的等级描述
 */
export function getScoreLevel(score: number): {
  label: string
  color: string
} {
  if (score >= 90) return { label: '优秀', color: '#4ade80' }
  if (score >= 75) return { label: '良好', color: '#60a5fa' }
  if (score >= 60) return { label: '一般', color: '#fbbf24' }
  return { label: '待提升', color: '#f87171' }
}

/**
 * 默认模拟分数（在真实数据完善之前使用）
 */
export const DEFAULT_SCORES: DimensionScores = {
  health: 0,
  finance: 0,
  mood: 0,
  habits: 0,
  plans: 0,
  lifestyle: 0,
  knowledge: 0,
}