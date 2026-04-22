import { useEffect } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { useUserStore } from './stores/userStore'
import MainLayout from './layouts/MainLayout'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import Health from './pages/Health'
import Finance from './pages/Finance'
import Mood from './pages/Mood'
import Habits from './pages/Habits'
import Plans from './pages/Plans'
import Lifestyle from './pages/Lifestyle'
import Knowledge from './pages/Knowledge'
import Badges from './pages/Badges'
import Settings from './pages/Settings'

// 路由守卫：未登录跳转到登录页
function PrivateRoute({ children }: { children: React.ReactNode }) {
  const { currentUser, loading } = useUserStore()

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="text-6xl mb-4 animate-pulse">🎯</div>
          <p className="text-blue-200/70">加载中...</p>
        </div>
      </div>
    )
  }

  if (!currentUser) {
    return <Navigate to="/login" replace />
  }

  return <>{children}</>
}

function App() {
  const initialize = useUserStore((state) => state.initialize)

  // 应用启动时初始化用户状态
  useEffect(() => {
    initialize()
  }, [initialize])

  return (
    <BrowserRouter>
      <Routes>
        {/* 登录页 */}
        <Route path="/login" element={<Login />} />

        {/* 主应用（需要登录） */}
        <Route
          element={
            <PrivateRoute>
              <MainLayout />
            </PrivateRoute>
          }
        >
          <Route path="/" element={<Dashboard />} />
          <Route path="/health" element={<Health />} />
          <Route path="/finance" element={<Finance />} />
          <Route path="/mood" element={<Mood />} />
          <Route path="/habits" element={<Habits />} />
          <Route path="/plans" element={<Plans />} />
          <Route path="/lifestyle" element={<Lifestyle />} />
          <Route path="/knowledge" element={<Knowledge />} />
          <Route path="/badges" element={<Badges />} />
          <Route path="/settings" element={<Settings />} />
        </Route>

        {/* 其他路径重定向到首页 */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App