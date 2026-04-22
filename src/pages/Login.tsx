import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useUserStore } from '../stores/userStore'
import { login, createAccount, getAllAccounts } from '../db/accountStore'

export default function Login() {
  const navigate = useNavigate()
  const loginSuccess = useUserStore((state) => state.loginSuccess)

  // 当前模式：login=登录，register=注册，switch=切换账号
  const [mode, setMode] = useState<'login' | 'register' | 'switch'>('login')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [rememberMe, setRememberMe] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [showPassword, setShowPassword] = useState(false)

  const accounts = getAllAccounts()

  // 登录
  const handleLogin = async () => {
    if (!username.trim()) { setError('请输入账号'); return }
    if (!password.trim()) { setError('请输入密码'); return }

    setLoading(true)
    setError('')

    try {
      const user = await login(username.trim(), password)
      if (!user) {
        setError('账号或密码错误')
        return
      }
      loginSuccess(user)
      navigate('/')
    } catch {
      setError('登录失败，请重试')
    } finally {
      setLoading(false)
    }
  }

  // 注册
  const handleRegister = async () => {
    if (!username.trim()) { setError('请输入账号名'); return }
    if (username.trim().length < 2) { setError('账号名至少 2 个字符'); return }
    if (!password.trim()) { setError('请输入密码'); return }
    if (password.length < 6) { setError('密码至少 6 位'); return }
    if (password !== confirmPassword) { setError('两次密码不一致'); return }

    setLoading(true)
    setError('')

    try {
      const user = await createAccount(username.trim(), password)
      loginSuccess(user)
      navigate('/')
    } catch (err: any) {
      setError(err.message || '注册失败，请重试')
    } finally {
      setLoading(false)
    }
  }

  // 按回车提交
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      mode === 'login' ? handleLogin() : handleRegister()
    }
  }

  return (
    <div className="relative min-h-screen flex items-center justify-center p-6 overflow-hidden">

      {/* 背景装饰 */}
      <div className="fixed inset-0 pointer-events-none">
        <div
          className="absolute rounded-full"
          style={{
            top: '-20%', left: '-10%',
            width: '700px', height: '700px',
            background: 'radial-gradient(circle, rgba(96,165,250,0.3) 0%, transparent 70%)',
            animation: 'float 8s ease-in-out infinite',
          }}
        />
        <div
          className="absolute rounded-full"
          style={{
            bottom: '-20%', right: '-10%',
            width: '800px', height: '800px',
            background: 'radial-gradient(circle, rgba(147,197,253,0.2) 0%, transparent 70%)',
            animation: 'float 10s ease-in-out infinite reverse',
          }}
        />
      </div>

      <div className="relative z-10 w-full max-w-md">

        {/* Logo */}
        <div className="text-center mb-8">
          <div className="inline-flex w-20 h-20 rounded-3xl bg-gradient-to-br from-blue-400 to-blue-600 items-center justify-center text-4xl mb-4 shadow-2xl">
            🎯
          </div>
          <h1 className="text-4xl font-bold bg-gradient-to-r from-white to-blue-200 bg-clip-text text-transparent">
            LifeRadar
          </h1>
          <p className="text-blue-200/70 mt-2">让生活可记录、可量化、可优化</p>
        </div>

        {/* 登录/注册卡片 */}
        {mode !== 'switch' && (
          <div className="glass rounded-3xl p-8">
            <h2 className="text-xl font-semibold mb-6 text-center">
              {mode === 'login' ? '欢迎回来' : '创建账号'}
            </h2>

            <div className="space-y-4" onKeyDown={handleKeyDown}>
              {/* 账号输入 */}
              <div>
                <label className="text-sm text-blue-200/80 mb-2 block">账号</label>
                <input
                  type="text"
                  placeholder="输入账号名"
                  value={username}
                  onChange={(e) => { setUsername(e.target.value); setError('') }}
                  className="w-full px-4 py-3 rounded-xl text-white placeholder-white/40 outline-none transition-all"
                  style={{
                    background: 'rgba(255,255,255,0.05)',
                    border: '1px solid rgba(255,255,255,0.15)',
                  }}
                  onFocus={(e) => {
                    e.target.style.background = 'rgba(255,255,255,0.1)'
                    e.target.style.borderColor = 'rgba(96,165,250,0.6)'
                    e.target.style.boxShadow = '0 0 20px rgba(96,165,250,0.2)'
                  }}
                  onBlur={(e) => {
                    e.target.style.background = 'rgba(255,255,255,0.05)'
                    e.target.style.borderColor = 'rgba(255,255,255,0.15)'
                    e.target.style.boxShadow = 'none'
                  }}
                />
              </div>

              {/* 密码输入 */}
              <div>
                <label className="text-sm text-blue-200/80 mb-2 block">密码</label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    placeholder={mode === 'login' ? '输入密码' : '设置密码（至少 6 位）'}
                    value={password}
                    onChange={(e) => { setPassword(e.target.value); setError('') }}
                    className="w-full px-4 py-3 pr-12 rounded-xl text-white placeholder-white/40 outline-none transition-all"
                    style={{
                      background: 'rgba(255,255,255,0.05)',
                      border: '1px solid rgba(255,255,255,0.15)',
                    }}
                    onFocus={(e) => {
                      e.target.style.background = 'rgba(255,255,255,0.1)'
                      e.target.style.borderColor = 'rgba(96,165,250,0.6)'
                      e.target.style.boxShadow = '0 0 20px rgba(96,165,250,0.2)'
                    }}
                    onBlur={(e) => {
                      e.target.style.background = 'rgba(255,255,255,0.05)'
                      e.target.style.borderColor = 'rgba(255,255,255,0.15)'
                      e.target.style.boxShadow = 'none'
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-blue-200/60 hover:text-blue-200 transition-colors"
                  >
                    {showPassword ? '🙈' : '👁️'}
                  </button>
                </div>
              </div>

              {/* 确认密码（注册时显示） */}
              {mode === 'register' && (
                <div>
                  <label className="text-sm text-blue-200/80 mb-2 block">确认密码</label>
                  <input
                    type="password"
                    placeholder="再次输入密码"
                    value={confirmPassword}
                    onChange={(e) => { setConfirmPassword(e.target.value); setError('') }}
                    className="w-full px-4 py-3 rounded-xl text-white placeholder-white/40 outline-none transition-all"
                    style={{
                      background: 'rgba(255,255,255,0.05)',
                      border: '1px solid rgba(255,255,255,0.15)',
                    }}
                    onFocus={(e) => {
                      e.target.style.background = 'rgba(255,255,255,0.1)'
                      e.target.style.borderColor = 'rgba(96,165,250,0.6)'
                    }}
                    onBlur={(e) => {
                      e.target.style.background = 'rgba(255,255,255,0.05)'
                      e.target.style.borderColor = 'rgba(255,255,255,0.15)'
                    }}
                  />
                </div>
              )}

              {/* 记住我（登录时显示） */}
              {mode === 'login' && (
                <div className="flex items-center justify-between text-sm">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="accent-blue-400"
                    />
                    <span className="text-blue-200/80">记住我</span>
                  </label>
                </div>
              )}

              {/* 错误提示 */}
              {error && (
                <div className="flex items-center gap-2 px-4 py-3 rounded-xl text-sm"
                  style={{ background: 'rgba(248,113,113,0.1)', border: '1px solid rgba(248,113,113,0.3)' }}>
                  <span>⚠️</span>
                  <span className="text-red-300">{error}</span>
                </div>
              )}

              {/* 提交按钮 */}
              <button
                onClick={mode === 'login' ? handleLogin : handleRegister}
                disabled={loading}
                className="btn-primary w-full py-3 rounded-xl font-medium mt-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? '处理中...' : mode === 'login' ? '🔓 解锁进入' : '🚀 创建并进入'}
              </button>

              {/* 分割线 */}
              <div className="relative py-2">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full" style={{ borderTop: '1px solid rgba(255,255,255,0.1)' }} />
                </div>
                <div className="relative flex justify-center text-xs">
                  <span className="px-3 text-blue-200/50" style={{ background: 'transparent' }}>或</span>
                </div>
              </div>

              {/* 切换模式 */}
              {mode === 'login' ? (
                <button
                  onClick={() => { setMode('register'); setError('') }}
                  className="w-full py-3 rounded-xl text-sm font-medium transition-all hover:bg-white/5"
                  style={{ border: '1px solid rgba(255,255,255,0.2)' }}
                >
                  ➕ 创建新账号
                </button>
              ) : (
                <button
                  onClick={() => { setMode('login'); setError('') }}
                  className="w-full py-3 rounded-xl text-sm font-medium transition-all hover:bg-white/5"
                  style={{ border: '1px solid rgba(255,255,255,0.2)' }}
                >
                  ← 返回登录
                </button>
              )}
            </div>

            <p className="text-center text-xs text-blue-200/50 mt-6">
              🔒 数据仅存储在本地，安全可靠
            </p>
          </div>
        )}

        {/* 切换账号列表 */}
        {mode === 'switch' && (
          <div className="glass rounded-3xl p-8">
            <h2 className="text-xl font-semibold mb-6 text-center">选择账号</h2>
            <div className="space-y-3">
              {accounts.map((acc) => (
                <button
                  key={acc.id}
                  onClick={() => {
                    setUsername(acc.username)
                    setMode('login')
                  }}
                  className="w-full flex items-center gap-4 p-4 rounded-xl transition-all hover:bg-white/10"
                  style={{ border: '1px solid rgba(255,255,255,0.1)' }}
                >
                  <div className="w-12 h-12 rounded-full bg-gradient-to-br from-blue-400 to-purple-500 flex items-center justify-center font-bold text-lg">
                    {acc.username.charAt(0).toUpperCase()}
                  </div>
                  <div className="text-left">
                    <p className="font-medium">{acc.username}</p>
                    <p className="text-xs text-blue-200/60">
                      创建于 {new Date(acc.createdAt).toLocaleDateString('zh-CN')}
                    </p>
                  </div>
                  <span className="ml-auto text-blue-200/40">→</span>
                </button>
              ))}

              <button
                onClick={() => { setMode('register'); setError('') }}
                className="w-full py-3 rounded-xl text-sm text-blue-200/70 transition-all hover:bg-white/5"
                style={{ border: '1px dashed rgba(255,255,255,0.2)' }}
              >
                ➕ 创建新账号
              </button>

              <button
                onClick={() => setMode('login')}
                className="w-full py-3 rounded-xl text-sm text-blue-200/70"
              >
                ← 返回
              </button>
            </div>
          </div>
        )}

        {/* 底部账号切换 */}
        {mode !== 'switch' && accounts.length > 0 && (
          <div className="text-center mt-6 text-sm text-blue-200/60">
            已有 {accounts.length} 个账号 ·{' '}
            <button
              onClick={() => setMode('switch')}
              className="text-blue-300 hover:text-blue-100 transition-colors"
            >
              切换账号
            </button>
          </div>
        )}
      </div>
    </div>
  )
}