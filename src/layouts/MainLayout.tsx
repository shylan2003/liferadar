import { Link, Outlet, useLocation } from 'react-router-dom'

// 菜单项配置
const menuItems = [
  { path: '/', icon: '📊', label: '总览仪表盘' },
  { path: '/health', icon: '💪', label: '身体健康' },
  { path: '/finance', icon: '💰', label: '经济管理' },
  { path: '/mood', icon: '🧠', label: '心理情绪' },
  { path: '/habits', icon: '🔄', label: '行为习惯' },
  { path: '/plans', icon: '📋', label: '计划执行' },
  { path: '/lifestyle', icon: '🏠', label: '生活品质' },
  { path: '/knowledge', icon: '📚', label: '思维认知' },
]

const bottomMenuItems = [
  { path: '/badges', icon: '🏆', label: '徽章成就' },
  { path: '/settings', icon: '⚙️', label: '设置' },
]

export default function MainLayout() {
  const location = useLocation()

  const isActive = (path: string) => location.pathname === path

  return (
    <div className="relative z-10 flex min-h-screen">
      {/* 侧边栏 */}
      <aside className="w-64 glass-strong p-5 flex flex-col border-r border-white/10">
        {/* Logo */}
        <div className="flex items-center gap-3 mb-8 px-2">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-400 to-blue-600 flex items-center justify-center text-xl">
            🎯
          </div>
          <div>
            <h1 className="text-xl font-bold">LifeRadar</h1>
            <p className="text-xs text-blue-200/70">个人综合管理</p>
          </div>
        </div>

        {/* 主菜单 */}
        <nav className="flex-1 space-y-1">
          {menuItems.map((item) => (
            <Link
              key={item.path}
              to={item.path}
              className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-all duration-300 ${
                isActive(item.path)
                  ? 'bg-gradient-to-r from-blue-400/30 to-blue-400/10 border-l-[3px] border-blue-400'
                  : 'text-blue-100/80 hover:bg-white/10 hover:pl-5'
              }`}
            >
              <span className="text-lg">{item.icon}</span>
              <span className={`text-sm ${isActive(item.path) ? 'font-medium' : ''}`}>
                {item.label}
              </span>
            </Link>
          ))}

          <div className="pt-4 mt-4 border-t border-white/10">
            {bottomMenuItems.map((item) => (
              <Link
                key={item.path}
                to={item.path}
                className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-all duration-300 ${
                  isActive(item.path)
                    ? 'bg-gradient-to-r from-blue-400/30 to-blue-400/10 border-l-[3px] border-blue-400'
                    : 'text-blue-100/80 hover:bg-white/10 hover:pl-5'
                }`}
              >
                <span className="text-lg">{item.icon}</span>
                <span className={`text-sm ${isActive(item.path) ? 'font-medium' : ''}`}>
                  {item.label}
                </span>
              </Link>
            ))}
          </div>
        </nav>

        {/* 用户信息 */}
        <div className="glass rounded-xl p-3 flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-400 to-purple-500 flex items-center justify-center font-bold">
            我
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium truncate">My Account</p>
            <p className="text-xs text-blue-200/60">本地账号</p>
          </div>
        </div>
      </aside>

      {/* 主内容区 */}
      <main className="flex-1 overflow-y-auto">
        <Outlet />
      </main>
    </div>
  )
}