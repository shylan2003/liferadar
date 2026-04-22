/**
 * 统计数据卡片组件
 * 用于显示各维度分数、数据统计等
 */
interface StatCardProps {
  title: string
  value: string | number
  unit?: string
  trend?: number      // 正数=上升，负数=下降
  trendLabel?: string // 如"较上月"
  icon?: string
  color?: string      // 进度条颜色
  progress?: number   // 0-100 进度条
  onClick?: () => void
}

export default function StatCard({
  title,
  value,
  unit,
  trend,
  trendLabel = '较上月',
  icon,
  color = '#60a5fa',
  progress,
  onClick,
}: StatCardProps) {
  return (
    <div
      className={`glass rounded-2xl p-5 transition-all duration-300 ${onClick ? 'cursor-pointer hover:-translate-y-1' : ''}`}
      style={{ boxShadow: onClick ? undefined : undefined }}
      onClick={onClick}
    >
      {/* 顶部：图标 + 趋势 */}
      {(icon || trend !== undefined) && (
        <div className="flex items-center justify-between mb-3">
          {icon && (
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center text-xl"
              style={{ background: `${color}20` }}
            >
              {icon}
            </div>
          )}
          {trend !== undefined && (
            <span className={`text-xs ml-auto ${trend >= 0 ? 'text-green-400' : 'text-red-400'}`}>
              {trend >= 0 ? '↑' : '↓'} {Math.abs(trend)}
            </span>
          )}
        </div>
      )}

      {/* 标题 */}
      <p className="text-sm text-blue-200/70 mb-1">{title}</p>

      {/* 数值 */}
      <div className="flex items-end gap-1">
        <span className="text-3xl font-bold">{value}</span>
        {unit && <span className="text-sm text-blue-200/60 mb-1">{unit}</span>}
      </div>

      {/* 趋势文字 */}
      {trend !== undefined && (
        <p className={`text-xs mt-1 ${trend >= 0 ? 'text-green-400' : 'text-red-400'}`}>
          {trend >= 0 ? '↑' : '↓'} {Math.abs(trend)} {trendLabel}
        </p>
      )}

      {/* 进度条 */}
      {progress !== undefined && (
        <div className="h-1 bg-white/10 rounded-full mt-3 overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-500"
            style={{
              width: `${Math.min(100, Math.max(0, progress))}%`,
              background: `linear-gradient(90deg, ${color}, ${color}99)`,
            }}
          />
        </div>
      )}
    </div>
  )
}