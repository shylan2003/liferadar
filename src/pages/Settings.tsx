import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useUserStore } from '../stores/userStore'
import { getAllAccounts, changePassword } from '../db/accountStore'
import type { DimensionKey } from '../types'
import { DIMENSION_CONFIG } from '../utils/scoring'
import PageHeader from '../components/PageHeader'

// 主题预设
const THEME_PRESETS = [
  { key: 'blue', color: '#3b82f6', label: '深海蓝', gradient: 'linear-gradient(135deg,#3b82f6,#60a5fa)' },
  { key: 'green', color: '#22c55e', label: '森林绿', gradient: 'linear-gradient(135deg,#22c55e,#4ade80)' },
  { key: 'purple', color: '#8b5cf6', label: '梦幻紫', gradient: 'linear-gradient(135deg,#8b5cf6,#a78bfa)' },
  { key: 'orange', color: '#f97316', label: '日落橙', gradient: 'linear-gradient(135deg,#f97316,#fb923c)' },
  { key: 'pink', color: '#ec4899', label: '樱花粉', gradient: 'linear-gradient(135deg,#ec4899,#f472b6)' },
  { key: 'dark', color: '#1e293b', label: '极夜黑', gradient: 'linear-gradient(135deg,#1e293b,#334155)' },
]

export default function Settings() {
  const navigate = useNavigate()
  const { currentUser, logout, updateUser } = useUserStore()

  const [accounts] = useState(getAllAccounts())
  const [activeSection, setActiveSection] = useState('account')
  const [showPasswordModal, setShowPasswordModal] = useState(false)
  const [oldPassword, setOldPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [passwordMsg, setPasswordMsg] = useState('')
  const [customColor, setCustomColor] = useState(currentUser?.theme.primaryColor || '#3b82f6')

  if (!currentUser) return null

  // 切换主题
  const handleThemeChange = (preset: string, color: string) => {
    updateUser({
      theme: { preset: preset as any, primaryColor: color },
    })
  }

  // 切换通知
  const handleNotificationToggle = (key: keyof typeof currentUser.notifications) => {
    updateUser({
      notifications: {
        ...currentUser.notifications,
        [key]: !currentUser.notifications[key],
      },
    })
  }

  // 更新权重
  const handleWeightChange = (key: DimensionKey, value: number) => {
    updateUser({
      weights: {
        ...currentUser.weights,
        [key]: value,
      },
    })
  }

  // 修改密码
  const handleChangePassword = async () => {
    if (!oldPassword || !newPassword) { setPasswordMsg('请填写所有字段'); return }
    if (newPassword.length < 6) { setPasswordMsg('新密码至少 6 位'); return }
    if (newPassword !== confirmPassword) { setPasswordMsg('两次密码不一致'); return }

    const success = await changePassword(currentUser.id, oldPassword, newPassword)
    if (success) {
      setPasswordMsg('✅ 密码修改成功')
      setTimeout(() => {
        setShowPasswordModal(false)
        setPasswordMsg('')
        setOldPassword('')
        setNewPassword('')
        setConfirmPassword('')
      }, 1500)
    } else {
      setPasswordMsg('❌ 原密码错误')
    }
  }

  // 导出数据
  const handleExport = async () => {
    const { getDB } = await import('../db/database')
    const db = getDB(currentUser.id)

    const data: Record<string, any> = {
      exportTime: new Date().toISOString(),
      user: currentUser,
    }

    const tables = [
      'bodyRecords', 'medicalReports', 'accounts', 'transactions',
      'categories', 'budgets', 'moodEntries', 'psychTests',
      'habits', 'habitRecords', 'plans', 'checklistItems',
      'checklistRecords', 'books', 'bookNotes', 'mediaRecords',
      'mediaNotes', 'notes', 'noteFolders', 'checkIns', 'badges',
    ]

    for (const table of tables) {
      try {
        data[table] = await (db as any)[table].toArray()
      } catch {
        data[table] = []
      }
    }

    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `liferadar_backup_${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  // 导入数据
  const handleImport = () => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = '.json'
    input.onchange = async (e) => {
      const file = (e.target as HTMLInputElement).files?.[0]
      if (!file) return

      const text = await file.text()
      const data = JSON.parse(text)

      if (!confirm('导入数据将覆盖当前数据，确认继续？')) return

      const { getDB } = await import('../db/database')
      const db = getDB(currentUser.id)

      const tables = [
        'bodyRecords', 'medicalReports', 'accounts', 'transactions',
        'categories', 'budgets', 'moodEntries', 'psychTests',
        'habits', 'habitRecords', 'plans', 'checklistItems',
        'checklistRecords', 'books', 'bookNotes', 'mediaRecords',
        'mediaNotes', 'notes', 'noteFolders', 'checkIns', 'badges',
      ]

      for (const table of tables) {
        if (data[table]) {
          try {
            await (db as any)[table].clear()
            await (db as any)[table].bulkAdd(data[table])
          } catch { }
        }
      }

      alert('✅ 数据导入成功，即将刷新')
      window.location.reload()
    }
    input.click()
  }

  // 清空数据
  const handleClearData = async () => {
    if (!confirm('⚠️ 此操作将清空所有数据且不可恢复，确认？')) return
    if (!confirm('再次确认：清空所有数据？')) return

    const { deleteAccountDB } = await import('../db/database')
    await deleteAccountDB(currentUser.id)
    logout()
    navigate('/login')
  }

  // 登出
  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  const SECTIONS = [
    { key: 'account', label: '👤 账号管理' },
    { key: 'theme', label: '🎨 主题颜色' },
    { key: 'weights', label: '⚖️ 评分权重' },
    { key: 'notifications', label: '🔔 提醒通知' },
    { key: 'data', label: '💾 数据管理' },
    { key: 'about', label: 'ℹ️ 关于' },
  ]

  const NOTIFICATION_LABELS: Record<keyof typeof currentUser.notifications, string> = {
    dailyReminder: '每日晚间记录提醒（22:00）',
    monthSummary: '月末总结提醒',
    budgetAlert: '超预算实时提醒',
    planDeadline: '计划截止日提醒',
    checklistDue: '生活清单到期提醒',
    psychTest: '心理量表月度测评提醒',
    habitReminder: '习惯打卡提醒',
  }

  return (
    <div className="p-8">
      <PageHeader icon="⚙️" title="设置" subtitle="个性化定制你的使用体验" />

      <div className="flex gap-6 max-w-5xl">
        {/* 左侧导航 */}
        <div className="w-48 flex-shrink-0">
          <div className="glass rounded-2xl p-3 space-y-1">
            {SECTIONS.map(section => (
              <button
                key={section.key}
                onClick={() => setActiveSection(section.key)}
                className="w-full text-left px-4 py-2.5 rounded-xl text-sm transition-all"
                style={activeSection === section.key ? {
                  background: 'rgba(96,165,250,0.2)',
                  color: 'white',
                  borderLeft: '3px solid #60a5fa',
                } : {
                  color: 'rgba(255,255,255,0.7)',
                  borderLeft: '3px solid transparent',
                }}
              >
                {section.label}
              </button>
            ))}
          </div>
        </div>

        {/* 右侧内容 */}
        <div className="flex-1 space-y-4">

          {/* ===== 账号管理 ===== */}
          {activeSection === 'account' && (
            <div className="glass rounded-2xl p-6">
              <h3 className="text-lg font-semibold mb-5">👤 账号管理</h3>
              <div className="space-y-3">
                {accounts.map(acc => (
                  <div
                    key={acc.id}
                    className="flex items-center gap-4 p-4 rounded-xl transition-all"
                    style={{
                      background: acc.id === currentUser.id
                        ? 'rgba(96,165,250,0.1)'
                        : 'rgba(255,255,255,0.05)',
                      border: acc.id === currentUser.id
                        ? '2px solid rgba(96,165,250,0.4)'
                        : '1px solid rgba(255,255,255,0.1)',
                    }}
                  >
                    <div
                      className="w-12 h-12 rounded-full flex items-center justify-center font-bold text-lg"
                      style={{ background: 'linear-gradient(135deg,#3b82f6,#8b5cf6)' }}
                    >
                      {acc.username.charAt(0).toUpperCase()}
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <p className="font-medium">{acc.username}</p>
                        {acc.id === currentUser.id && (
                          <span className="text-xs px-2 py-0.5 rounded-full bg-green-400/20 text-green-400">
                            当前使用
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-blue-200/60">
                        创建于 {new Date(acc.createdAt).toLocaleDateString('zh-CN')}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      {acc.id === currentUser.id ? (
                        <button
                          onClick={() => setShowPasswordModal(true)}
                          className="text-sm text-blue-300 hover:text-blue-100 transition-colors"
                        >
                          修改密码
                        </button>
                      ) : (
                        <button
                          onClick={() => {
                            logout()
                            navigate('/login')
                          }}
                          className="text-sm text-blue-300 hover:text-blue-100 transition-colors"
                        >
                          切换
                        </button>
                      )}
                    </div>
                  </div>
                ))}

                <button
                  onClick={() => { logout(); navigate('/login') }}
                  className="w-full py-3 rounded-xl text-sm text-blue-200/70 hover:bg-white/5 transition-all"
                  style={{ border: '1px dashed rgba(255,255,255,0.2)' }}
                >
                  ➕ 新建账号
                </button>
              </div>
            </div>
          )}

          {/* ===== 主题颜色 ===== */}
          {activeSection === 'theme' && (
            <div className="glass rounded-2xl p-6">
              <h3 className="text-lg font-semibold mb-5">🎨 主题颜色</h3>
              <p className="text-sm text-blue-200/70 mb-4">选择你喜欢的界面配色，更改后立即生效</p>

              {/* 预设主题 */}
              <div className="grid grid-cols-3 gap-3 mb-6">
                {THEME_PRESETS.map(theme => (
                  <button
                    key={theme.key}
                    onClick={() => handleThemeChange(theme.key, theme.color)}
                    className="p-3 rounded-xl flex items-center gap-3 transition-all hover:bg-white/10"
                    style={currentUser.theme.preset === theme.key ? {
                      background: 'rgba(255,255,255,0.1)',
                      border: '2px solid rgba(255,255,255,0.4)',
                    } : {
                      background: 'rgba(255,255,255,0.05)',
                      border: '1px solid rgba(255,255,255,0.1)',
                    }}
                  >
                    <div
                      className="w-8 h-8 rounded-lg flex-shrink-0"
                      style={{ background: theme.gradient }}
                    />
                    <div className="text-left">
                      <p className="text-sm font-medium">{theme.label}</p>
                      {currentUser.theme.preset === theme.key && (
                        <p className="text-xs text-blue-300">当前使用</p>
                      )}
                    </div>
                  </button>
                ))}
              </div>

              {/* 自定义颜色 */}
              <div
                className="p-4 rounded-xl"
                style={{ background: 'rgba(255,255,255,0.05)' }}
              >
                <p className="text-sm text-blue-200/80 mb-3">自定义主色</p>
                <div className="flex items-center gap-3">
                  <input
                    type="color"
                    value={customColor}
                    onChange={e => setCustomColor(e.target.value)}
                    className="w-12 h-10 rounded-lg cursor-pointer bg-transparent"
                  />
                  <input
                    type="text"
                    value={customColor}
                    onChange={e => setCustomColor(e.target.value)}
                    className="flex-1 px-3 py-2 rounded-lg text-sm text-white outline-none"
                    style={{
                      background: 'rgba(255,255,255,0.05)',
                      border: '1px solid rgba(255,255,255,0.15)',
                    }}
                  />
                  <button
                    onClick={() => handleThemeChange('custom', customColor)}
                    className="btn-primary px-4 py-2 rounded-lg text-sm"
                  >
                    应用
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ===== 评分权重 ===== */}
          {activeSection === 'weights' && (
            <div className="glass rounded-2xl p-6">
              <h3 className="text-lg font-semibold mb-2">⚖️ 评分权重</h3>
              <p className="text-sm text-blue-200/70 mb-5">
                根据个人侧重调整每个维度的权重（1-5），权重越高对综合分影响越大
              </p>
              <div className="space-y-4">
                {(Object.keys(DIMENSION_CONFIG) as DimensionKey[]).map(key => {
                  const config = DIMENSION_CONFIG[key]
                  const weight = currentUser.weights[key] || 1
                  return (
                    <div key={key}>
                      <div className="flex justify-between mb-2">
                        <span className="text-sm">
                          {config.icon} {config.label}
                        </span>
                        <span className="text-sm font-bold">{weight.toFixed(1)}</span>
                      </div>
                      <input
                        type="range"
                        min="1" max="5" step="0.1"
                        value={weight}
                        onChange={e => handleWeightChange(key, parseFloat(e.target.value))}
                        className="w-full"
                        style={{ accentColor: config.color }}
                      />
                    </div>
                  )
                })}
              </div>
              <button
                onClick={() => updateUser({
                  weights: Object.fromEntries(
                    Object.keys(DIMENSION_CONFIG).map(k => [k, 1])
                  ) as any,
                })}
                className="mt-4 text-xs text-blue-300 hover:text-blue-100 transition-colors"
              >
                重置为默认权重（全部为 1）
              </button>
            </div>
          )}

          {/* ===== 提醒通知 ===== */}
          {activeSection === 'notifications' && (
            <div className="glass rounded-2xl p-6">
              <h3 className="text-lg font-semibold mb-5">🔔 提醒通知</h3>
              <div className="space-y-3">
                {(Object.keys(NOTIFICATION_LABELS) as Array<keyof typeof currentUser.notifications>).map(key => (
                  <div
                    key={key}
                    className="flex items-center justify-between p-4 rounded-xl"
                    style={{ background: 'rgba(255,255,255,0.05)' }}
                  >
                    <div>
                      <p className="font-medium text-sm">{NOTIFICATION_LABELS[key]}</p>
                    </div>
                    <button
                      onClick={() => handleNotificationToggle(key)}
                      className="w-11 h-6 rounded-full transition-all relative flex-shrink-0"
                      style={currentUser.notifications[key] ? {
                        background: 'linear-gradient(135deg,#3b82f6,#60a5fa)',
                      } : {
                        background: 'rgba(255,255,255,0.1)',
                      }}
                    >
                      <div
                        className="absolute w-5 h-5 bg-white rounded-full top-0.5 transition-all"
                        style={{
                          left: currentUser.notifications[key] ? '22px' : '2px',
                          boxShadow: '0 1px 4px rgba(0,0,0,0.3)',
                        }}
                      />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ===== 数据管理 ===== */}
          {activeSection === 'data' && (
            <div className="glass rounded-2xl p-6">
              <h3 className="text-lg font-semibold mb-5">💾 数据管理</h3>
              <div className="grid grid-cols-2 gap-3 mb-4">
                <button
                  onClick={handleExport}
                  className="flex items-center gap-3 p-4 rounded-xl hover:bg-white/10 transition-all text-left"
                  style={{ background: 'rgba(255,255,255,0.05)' }}
                >
                  <span className="text-2xl">📤</span>
                  <div>
                    <p className="font-medium text-sm">导出数据</p>
                    <p className="text-xs text-blue-200/60">JSON 全量备份</p>
                  </div>
                </button>
                <button
                  onClick={handleImport}
                  className="flex items-center gap-3 p-4 rounded-xl hover:bg-white/10 transition-all text-left"
                  style={{ background: 'rgba(255,255,255,0.05)' }}
                >
                  <span className="text-2xl">📥</span>
                  <div>
                    <p className="font-medium text-sm">导入数据</p>
                    <p className="text-xs text-blue-200/60">从备份文件恢复</p>
                  </div>
                </button>
              </div>

              <button
                onClick={handleClearData}
                className="w-full flex items-center gap-3 p-4 rounded-xl transition-all text-left"
                style={{
                  background: 'rgba(248,113,113,0.1)',
                  border: '1px solid rgba(248,113,113,0.3)',
                }}
              >
                <span className="text-2xl">🗑️</span>
                <div>
                  <p className="font-medium text-sm text-red-300">清空所有数据</p>
                  <p className="text-xs text-red-300/70">此操作不可撤销，请谨慎</p>
                </div>
              </button>

              <div
                className="mt-4 p-4 rounded-xl flex gap-3"
                style={{ background: 'rgba(96,165,250,0.1)', border: '1px solid rgba(96,165,250,0.2)' }}
              >
                <span className="text-xl">💡</span>
                <div>
                  <p className="text-sm font-medium text-blue-200">数据存储说明</p>
                  <p className="text-xs text-blue-200/70 mt-1">
                    所有数据存储在本浏览器中（IndexedDB），不会上传到任何服务器。
                    建议定期导出备份，以防清除浏览器数据造成数据丢失。
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* ===== 关于 ===== */}
          {activeSection === 'about' && (
            <div className="glass rounded-2xl p-6">
              <h3 className="text-lg font-semibold mb-5">ℹ️ 关于 LifeRadar</h3>
              <div className="space-y-3 text-sm">
                {[
                  { label: '版本', value: 'v1.0.0' },
                  { label: '当前账号', value: currentUser.username },
                  { label: '账号创建时间', value: new Date(currentUser.createdAt).toLocaleDateString('zh-CN') },
                ].map(item => (
                  <div
                    key={item.label}
                    className="flex justify-between p-3 rounded-xl"
                    style={{ background: 'rgba(255,255,255,0.05)' }}
                  >
                    <span className="text-blue-200/70">{item.label}</span>
                    <span>{item.value}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 退出登录 */}
          <button
            onClick={handleLogout}
            className="w-full py-3 rounded-xl text-sm text-blue-200/70 hover:bg-white/5 transition-all"
            style={{ border: '1px solid rgba(255,255,255,0.1)' }}
          >
            🔒 锁定并退出
          </button>
        </div>
      </div>

      {/* ===== 修改密码弹窗 ===== */}
      {showPasswordModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)' }}
        >
          <div className="glass rounded-3xl p-8 w-full max-w-sm">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-xl font-semibold">修改密码</h3>
              <button
                onClick={() => setShowPasswordModal(false)}
                className="text-blue-200/60 hover:text-white text-2xl"
              >
                ×
              </button>
            </div>

            <div className="space-y-4">
              {[
                { label: '原密码', value: oldPassword, onChange: setOldPassword },
                { label: '新密码', value: newPassword, onChange: setNewPassword },
                { label: '确认新密码', value: confirmPassword, onChange: setConfirmPassword },
              ].map(field => (
                <div key={field.label}>
                  <label className="text-sm text-blue-200/80 mb-2 block">{field.label}</label>
                  <input
                    type="password"
                    value={field.value}
                    onChange={e => field.onChange(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl text-white outline-none"
                    style={{
                      background: 'rgba(255,255,255,0.05)',
                      border: '1px solid rgba(255,255,255,0.15)',
                    }}
                  />
                </div>
              ))}

              {passwordMsg && (
                <p className={`text-sm ${passwordMsg.startsWith('✅') ? 'text-green-400' : 'text-red-400'}`}>
                  {passwordMsg}
                </p>
              )}
            </div>

            <button
              onClick={handleChangePassword}
              className="btn-primary w-full py-3 rounded-xl font-medium mt-6"
            >
              确认修改
            </button>
          </div>
        </div>
      )}
    </div>
  )
}